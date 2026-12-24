import { ForbiddenException, Injectable, OnModuleDestroy, UnauthorizedException } from '@nestjs/common';
import { Pool } from 'pg';
import { createRemoteJWKSet, decodeJwt, jwtVerify, type JWTPayload } from 'jose';

export interface AuthenticatedIdentity {
  subject: string;
  issuer: string;
  authenticationMethods: readonly string[];
  verifiedEmail?: string;
  clientId?: string;
}

function bearerToken(authorization: string | undefined): string {
  if (!authorization) throw new UnauthorizedException('Bearer token required');
  const match = /^Bearer ([A-Za-z0-9._~+/-]+=*)$/.exec(authorization);
  if (!match) throw new UnauthorizedException('Invalid authorization header');
  return match[1]!;
}

export function requireStaffMfa(identity: AuthenticatedIdentity): void {
  if (!identity.authenticationMethods.includes('mfa')) {
    throw new ForbiddenException('Staff multi-factor authentication required');
  }
}

@Injectable()
export class IdentityVerifier implements OnModuleDestroy {
  private readonly jwks: ReturnType<typeof createRemoteJWKSet> | undefined;
  private readonly issuer: string | undefined;
  private readonly audience: string | undefined;
  private readonly patientJwks: ReturnType<typeof createRemoteJWKSet> | undefined;
  private readonly patientIssuer: string | undefined;
  private readonly patientSessionPool: Pool | undefined;

  constructor() {
    this.issuer = process.env.OIDC_ISSUER;
    this.audience = process.env.OIDC_AUDIENCE;
    if(process.env.FISHER_PATIENT_AUTH_PROVIDER==='better-auth'&&process.env.FISHER_ACCOUNT_ACCESS_MODE==='enabled'){
      const patientIssuer=process.env.FISHER_BETTER_AUTH_ISSUER;
      const patientKeys=process.env.FISHER_BETTER_AUTH_JWKS_URI;
      const sessionDb=process.env.FISHER_BETTER_AUTH_SESSION_DATABASE_URL;
      if(!patientIssuer||!patientKeys||!sessionDb)throw new Error('Patient identity issuer, keys and session verifier required');
      const issuer=new URL(patientIssuer),keys=new URL(patientKeys);
      const local=process.env.NODE_ENV==='test'&&process.env.FISHER_ALLOW_HTTP_JWKS_FOR_TESTS==='true';
      for(const url of [issuer,keys]){
       if(url.username||url.password||url.search||url.hash||
        (url.protocol!=='https:'&&!(local&&url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname))))throw new Error('Secure patient issuer and keys required');
      }
      if(issuer.pathname!=='/api/auth'||keys.pathname!=='/api/auth/jwks'||patientIssuer===this.issuer)throw new Error('Distinct patient identity issuer required');
      this.patientIssuer=patientIssuer;this.patientJwks=createRemoteJWKSet(keys);
      this.patientSessionPool=new Pool({connectionString:sessionDb,max:4});
    }
    const uri = process.env.OIDC_JWKS_URI;

    if (this.issuer && this.audience && uri) {
      if (!this.issuer.startsWith('https://')) throw new Error('OIDC issuer must be HTTPS');
      const url = new URL(uri);
      const localTest = process.env.NODE_ENV === 'test' &&
        process.env.FISHER_ALLOW_HTTP_JWKS_FOR_TESTS === 'true' &&
        url.hostname === 'localhost';
      if (url.protocol !== 'https:' && !(url.protocol === 'http:' && localTest)) {
        throw new Error('OIDC JWKS must use HTTPS');
      }
      this.jwks = createRemoteJWKSet(url);
    }
  }

  async onModuleDestroy(){await this.patientSessionPool?.end();}

  async verify(authorization: string | undefined): Promise<AuthenticatedIdentity> {
    try {
      const token=bearerToken(authorization);
      if(token.length>8192)throw new Error('Invalid token length');
      // Unverified issuer selects a configured verifier only; it never establishes trust.
      if(this.patientIssuer&&this.patientJwks&&decodeJwt(token).iss===this.patientIssuer){
       const {payload}=await jwtVerify(token,this.patientJwks,{issuer:this.patientIssuer,audience:'fisher-patient-api',
        algorithms:['ES256'],clockTolerance:5,maxTokenAge:'5m'});
       if(payload.aud!=='fisher-patient-api'||payload.token_use!=='fisher-patient-bff'||payload.client_id!=='fisher-patient-web'||
        typeof payload.sub!=='string'||!/^better-patient:[A-Za-z0-9_-]{1,100}$/.test(payload.sub)||
        typeof payload.sid!=='string'||!(/^[A-Za-z0-9_-]{1,100}$/.test(payload.sid))||
        typeof payload.iat!=='number'||typeof payload.exp!=='number'||payload.exp<=payload.iat||payload.exp-payload.iat>300||
        payload.email_verified!==true||typeof payload.email!=='string'||payload.email.length>320||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(payload.email))
        throw new Error('Patient token claims invalid');
       const session=await this.patientSessionPool?.query('SELECT 1 FROM fisher_identity.active_patient_session WHERE session_id=$1 AND user_id=$2',[payload.sid,payload.sub.slice('better-patient:'.length)]);
       if(session?.rowCount!==1)throw new Error('Patient session expired or revoked');
       return {subject:payload.sub,issuer:this.patientIssuer,authenticationMethods:[],verifiedEmail:payload.email,clientId:'fisher-patient-web'};
      }
      if(!this.jwks||!this.issuer||!this.audience)throw new Error('Identity service not configured');
      const { payload }: { payload: JWTPayload } = await jwtVerify(token, this.jwks, {
        issuer: this.issuer,
        audience: this.audience,
        algorithms: ['RS256', 'ES256'],
        clockTolerance: 5,
        maxTokenAge: '1h'
      });
      if (!payload.sub || payload.sub.startsWith('better-patient:') || typeof payload.iat !== 'number' || typeof payload.exp !== 'number') {
        throw new Error('Required JWT claims missing');
      }
      if (payload.exp <= payload.iat || payload.exp - payload.iat > 3600) {
        throw new Error('Token lifetime exceeds authorized maximum');
      }
      const methods: unknown = payload.amr;
      const authenticationMethods = Array.isArray(methods)
        ? methods.filter((method): method is string => typeof method === 'string')
        : [];
      // Some providers place verified contact in an explicitly configured namespaced
      // access-token claim. Never take email or verification from a request body.
      const namespace=process.env.FISHER_OIDC_CONTACT_CLAIM_NAMESPACE;
      const prefix=namespace??'';
      const namespaceValid=!namespace||/^https:\/\/[A-Za-z0-9.-]+(?:\/[A-Za-z0-9.-]+)*\/$/.test(namespace);
      const email=payload[prefix+'email'], emailVerified=payload[prefix+'email_verified'];
      const verifiedEmail=namespaceValid&&emailVerified===true&&typeof email==='string'&&email.length<=320&&
        /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)?email:undefined;
      const rawClient=payload.azp??payload.client_id;
      const clientId=typeof rawClient==='string'&&rawClient.length<=255&&
        (payload.azp===undefined||payload.client_id===undefined||payload.azp===payload.client_id)?rawClient:undefined;
      return { subject: payload.sub, issuer: this.issuer, authenticationMethods,
        ...(verifiedEmail ? { verifiedEmail } : {}), ...(clientId ? {clientId} : {}) };
    } catch {
      throw new UnauthorizedException('Invalid or expired identity token');
    }
  }
}
export { bearerToken };
