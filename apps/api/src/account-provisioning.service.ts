import { ForbiddenException, Injectable, OnModuleDestroy, ServiceUnavailableException } from '@nestjs/common';
import { Pool } from 'pg';
import type { AuthenticatedIdentity } from './identity';
@Injectable()
export class AccountProvisioningService implements OnModuleDestroy {
 private readonly pool?:Pool;
 constructor(){
  // In production the account writer must be separately scoped; the shared
  // clinical API can remain read-only. Never fall back to its URL.
  const connection=process.env.FISHER_ACCOUNT_DATABASE_URL??
   (process.env.NODE_ENV!=='production'?process.env.DATABASE_URL:undefined);
  if(connection)this.pool=new Pool({connectionString:connection,max:4});
 }
 async onModuleDestroy(){await this.pool?.end();}
 async provision(identity:AuthenticatedIdentity){
  const enabled=process.env.FISHER_ACCOUNT_ACCESS_MODE==='enabled';
  const synthetic=process.env.NODE_ENV!=='production'&&process.env.FISHER_PHASE2_BOOKING_MODE==='synthetic';
  if(!enabled&&!synthetic)throw new ServiceUnavailableException('Patient onboarding not enabled');
  const better=process.env.FISHER_PATIENT_AUTH_PROVIDER==='better-auth';
  const approvedIssuer=better?process.env.FISHER_BETTER_AUTH_ISSUER:process.env.OIDC_ISSUER;
  const approvedClient=better?'fisher-patient-web':process.env.FISHER_OIDC_CLIENT_ID;
  if(enabled&&(!identity.verifiedEmail||!approvedIssuer||identity.issuer!==approvedIssuer||!approvedClient||identity.clientId!==approvedClient||!identity.subject||identity.subject.length>255||
   (better&&!/^better-patient:[A-Za-z0-9_-]{1,100}$/.test(identity.subject))))
   throw new ForbiddenException('Verified account identity required');
  if(!this.pool)throw new ServiceUnavailableException('Database unavailable');
  const result=await this.pool.query<{id:string;email:string|null}>(`INSERT INTO users(identity_subject,email)
   VALUES($1,$2)
   ON CONFLICT(identity_subject) DO UPDATE
     SET email=COALESCE(EXCLUDED.email,users.email),updated_at=now()
   WHERE EXCLUDED.email IS NOT NULL AND users.email IS DISTINCT FROM EXCLUDED.email
   RETURNING id,email`,[identity.subject,identity.verifiedEmail??null]);
  const account=result.rows[0]??(await this.pool.query<{id:string;email:string|null}>('SELECT id,email FROM users WHERE identity_subject=$1',[identity.subject])).rows[0];
  if(!account)throw new ServiceUnavailableException('Patient account unavailable');
  return {accountId:account.id,verifiedContactEmail:Boolean(account.email)};
 }
}
