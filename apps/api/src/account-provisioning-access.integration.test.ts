import { Pool } from 'pg';
import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AccountProvisioningService } from './account-provisioning.service';
import { PatientsService } from './patients.service';
import type { AuthenticatedIdentity } from './identity';

const suite=process.env.FISHER_DISPOSABLE_DB_ACK==='disposable-test-only'&&process.env.DATABASE_URL?describe:describe.skip;

suite.sequential('independent verified patient account provisioning',()=>{
 const issuer='https://synthetic-id.example.test', client='patient-test-client';
 const subject='synthetic-auth-'+randomUUID();
 const principal:AuthenticatedIdentity={subject,issuer,clientId:client,authenticationMethods:[],verifiedEmail:'synthetic@example.test'};
 let pool:Pool, accounts:AccountProvisioningService, patients:PatientsService;
 beforeAll(async()=>{
  pool=new Pool({connectionString:process.env.DATABASE_URL!,max:2});
  expect((await pool.query('SELECT current_database() AS name')).rows[0]?.name).toBe('fisher_test');
  accounts=new AccountProvisioningService();patients=new PatientsService();
 });
 beforeEach(()=>{vi.stubEnv('FISHER_ACCOUNT_ACCESS_MODE','enabled');vi.stubEnv('FISHER_PHASE2_BOOKING_MODE',undefined);vi.stubEnv('OIDC_ISSUER',issuer);vi.stubEnv('FISHER_OIDC_CLIENT_ID',client);});
 afterEach(()=>vi.unstubAllEnvs());
 afterAll(async()=>{await accounts?.onModuleDestroy();await patients?.onModuleDestroy();await pool?.end();});
 it('is independently disabled by default and rejects unverified or wrong-client subjects',async()=>{
  vi.stubEnv('FISHER_ACCOUNT_ACCESS_MODE',undefined);
  await expect(accounts.provision(principal)).rejects.toThrow('not enabled');
  vi.stubEnv('FISHER_ACCOUNT_ACCESS_MODE','enabled');
  const noEmail:AuthenticatedIdentity={subject,issuer,clientId:client,authenticationMethods:[]};
  await expect(accounts.provision(noEmail)).rejects.toThrow('Verified account identity required');
  await expect(accounts.provision({...principal,clientId:'staff-client'})).rejects.toThrow('Verified account identity required');
  await expect(accounts.provision({...principal,issuer:'https://other.example.test'})).rejects.toThrow('Verified account identity required');
  expect((await pool.query('SELECT id FROM users WHERE identity_subject=$1',[subject])).rows).toHaveLength(0);
 });
 it('creates exactly one account across repeated and concurrent login without granting clinical access',async()=>{
  const results=await Promise.all([accounts.provision(principal),accounts.provision(principal),accounts.provision(principal)]);
  expect(new Set(results.map(r=>r.accountId)).size).toBe(1);
  expect(results.every(r=>r.verifiedContactEmail)).toBe(true);
  const row=await pool.query('SELECT id,email FROM users WHERE identity_subject=$1',[subject]);
  expect(row.rows).toHaveLength(1);expect(row.rows[0]?.email).toBe('synthetic@example.test');
  const roles=await pool.query('SELECT id FROM staff WHERE user_id=$1',[results[0]!.accountId]);
  const rels=await pool.query('SELECT id FROM patient_relationships WHERE user_id=$1',[results[0]!.accountId]);
  expect(roles.rows).toHaveLength(0);expect(rels.rows).toHaveLength(0);
  expect((await patients.list(subject)).data).toHaveLength(0);
  await expect(patients.create(subject,{displayName:'Synthetic person',relationship:'self'})).rejects.toThrow('not activated');
 });
 it('requires a dedicated writer URL in the production configuration',async()=>{
  vi.stubEnv('NODE_ENV','production');vi.stubEnv('FISHER_ACCOUNT_DATABASE_URL',undefined);
  const noWriter=new AccountProvisioningService();
  try{await expect(noWriter.provision(principal)).rejects.toThrow('Database unavailable');}
  finally{await noWriter.onModuleDestroy();}
 });
 it('uses a least-privilege account writer that cannot edit clinical tables',async()=>{
  const role='fisher_account_qa_'+randomUUID().replaceAll('-','');
  await pool.query('CREATE ROLE '+role+' LOGIN');
  const url=new URL(process.env.DATABASE_URL!);url.username=role;url.password='';
  // Local disposable Postgres is the only test environment granting this role.
  await pool.query('GRANT USAGE ON SCHEMA public TO '+role);
  await pool.query('GRANT SELECT (id, identity_subject, email, updated_at), INSERT (identity_subject, email), UPDATE (email, updated_at) ON users TO '+role);
  vi.stubEnv('FISHER_ACCOUNT_DATABASE_URL',url.toString());vi.stubEnv('NODE_ENV','production');
  const writer=new AccountProvisioningService();const restricted=new Pool({connectionString:url.toString()});
  try{
   const result=await writer.provision({...principal,subject:subject+'-dedicated'});
   expect(result.verifiedContactEmail).toBe(true);
   await expect(restricted.query('INSERT INTO patients(display_name) VALUES($1)',['Synthetic rejected'])).rejects.toThrow('permission denied');
   await expect(restricted.query('SELECT id FROM staff')).rejects.toThrow('permission denied');
  }finally{await writer.onModuleDestroy();await restricted.end();await pool.query('DROP OWNED BY '+role);await pool.query('DROP ROLE '+role);}
 });
 it('provisions the separate Better Auth patient namespace only for the approved patient issuer and client',async()=>{
  vi.stubEnv('FISHER_PATIENT_AUTH_PROVIDER','better-auth');vi.stubEnv('FISHER_BETTER_AUTH_ISSUER','https://fisher.example.test/api/auth');
  await expect(accounts.provision(principal)).rejects.toThrow('Verified account identity required');
  const patient={...principal,subject:'better-patient:'+randomUUID(),issuer:'https://fisher.example.test/api/auth',clientId:'fisher-patient-web'};
  const result=await accounts.provision(patient);expect(result.verifiedContactEmail).toBe(true);
  expect((await patients.list(patient.subject)).data).toHaveLength(0);
  await expect(accounts.provision({...patient,subject:'synthetic-staff'})).rejects.toThrow();
 });
 it('does not link distinct verified identities based on matching email',async()=>{
  const one=await accounts.provision(principal);
  const other=await accounts.provision({...principal,subject:subject+'-another'});
  expect(other.accountId).not.toBe(one.accountId);
 });
});
