import {afterAll,beforeAll,describe,expect,it,vi} from 'vitest';
import {randomUUID} from 'node:crypto';
import type {Pool} from 'pg';
vi.mock('server-only',()=>({}));
const fixture=vi.hoisted(()=>({service:undefined as unknown}));
vi.mock('./better-auth-server',async original=>({...await original<typeof import('./better-auth-server')>(),getFisherAuth:()=>fixture.service}));
import {createFisherAuth,newIdentityPool,type IdentityMail} from './better-auth-server';
import type {FisherAuthConfig} from './better-auth-config';
import {POST} from '../app/api/auth/[...all]/route';
const suite=process.env.FISHER_DISPOSABLE_DB_ACK==='disposable-test-only'&&process.env.DATABASE_URL?describe:describe.skip;
const origin='http://localhost:33000',address='qa-'+randomUUID()+'@example.test',password='Synthetic-Qa-Password-123!';
const config:FisherAuthConfig={origin,issuer:origin+'/api/auth',databaseUrl:process.env.DATABASE_URL??'',secret:Buffer.alloc(32,8).toString('base64url'),registration:true,termsVersion:'',termsUrl:'',privacyUrl:'',smtpUrl:'smtp://localhost:2525',mailFrom:'accounts@example.test',local:true,qaDirect:true};
function post(path:string,body:unknown){return POST(new Request(origin+'/api/auth/'+path,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)}));}
suite.sequential('QA-only direct registration with actual Better Auth and disposable PostgreSQL',()=>{
 let pool:Pool,auth:ReturnType<typeof createFisherAuth>;
 const emails:IdentityMail[]=[];
 beforeAll(async()=>{pool=newIdentityPool(config.databaseUrl);expect((await pool.query('SELECT current_database() AS name')).rows[0].name).toBe('fisher_test');auth=createFisherAuth(config,pool,async m=>{emails.push(m)});fixture.service={auth,config,pool};});
 afterAll(async()=>{fixture.service=undefined;await pool?.end();});
 it('rejects non-QA addresses and accepts a fictional account without real policy or inbox',async()=>{
  const form={firstName:'Synthetic',lastName:'Tester',email:address,password,confirmPassword:password};
  expect((await post('sign-up/email',{...form,email:'someone@gmail.com'})).status).toBe(400);
  const signup=await post('sign-up/email',form);expect(signup.status).toBe(200);expect(await signup.json()).toEqual({ok:true});
  const row=(await pool.query('SELECT "emailVerified","termsVersion","termsAcceptedAt" FROM "user" WHERE email=$1',[address])).rows[0];
  expect(row).toMatchObject({emailVerified:true,termsVersion:null,termsAcceptedAt:null});expect(emails).toHaveLength(0);
  expect((await post('sign-up/email',form)).status).toBe(200);
  expect((await pool.query('SELECT count(*)::int AS n FROM "user" WHERE email=$1',[address])).rows[0].n).toBe(1);
 });
 it('uses real password and session checks, not a fake sign-in',async()=>{
  expect((await post('sign-in/email',{email:address,password:'Incorrect-Synthetic-Password'})).ok).toBe(false);
  const login=await post('sign-in/email',{email:address,password,rememberMe:true,next:'/account'});
  expect(login.ok).toBe(true);expect(await login.json()).toEqual({ok:true,url:origin+'/auth/complete?next=%2Faccount'});
  const cookie=login.headers.getSetCookie().map(c=>c.split(';')[0]).join('; ');
  expect((await auth.api.getSession({headers:new Headers({cookie})}))?.user.email).toBe(address);
  expect(emails).toHaveLength(0);
 });
});
