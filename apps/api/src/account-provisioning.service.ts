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
  if(enabled&&(!identity.verifiedEmail||identity.issuer!==process.env.OIDC_ISSUER||!process.env.FISHER_OIDC_CLIENT_ID||identity.clientId!==process.env.FISHER_OIDC_CLIENT_ID||!identity.subject||identity.subject.length>255))
   throw new ForbiddenException('Verified account identity required');
  if(!this.pool)throw new ServiceUnavailableException('Database unavailable');
  const result=await this.pool.query<{id:string;email:string|null}>(`INSERT INTO users(identity_subject,email)
   VALUES($1,$2)
   ON CONFLICT(identity_subject) DO UPDATE
     SET email=COALESCE(EXCLUDED.email,users.email),updated_at=now()
   RETURNING id,email`,[identity.subject,identity.verifiedEmail??null]);
  return {accountId:result.rows[0]!.id,verifiedContactEmail:Boolean(result.rows[0]?.email)};
 }
}
