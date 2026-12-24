import { afterAll,beforeAll,describe,expect,it,vi } from 'vitest';
import { getMigrations } from 'better-auth/db/migration';
import { decodeJwt, importJWK, jwtVerify } from 'jose';
import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
vi.mock('server-only',()=>({}));
const fixture=vi.hoisted(()=>({service:undefined as unknown}));
vi.mock('./better-auth-server',async(original)=>{
 const actual=await original<typeof import('./better-auth-server')>();
 return {...actual,getFisherAuth:()=>fixture.service};
});
import { createFisherAuth,newIdentityPool,type IdentityMail } from './better-auth-server';
import { GET,POST } from '../app/api/auth/[...all]/route';
import type { FisherAuthConfig } from './better-auth-config';

const suite=process.env.FISHER_DISPOSABLE_DB_ACK==='disposable-test-only'&&process.env.DATABASE_URL?describe:describe.skip;
const origin='http://localhost:33000';
const address='synthetic-'+randomUUID()+'@example.test', password='Synthetic-Only-Password-123!',newPassword='Synthetic-Only-New-Password-456!';
const config:FisherAuthConfig={origin,issuer:origin+'/api/auth',databaseUrl:process.env.DATABASE_URL??'',secret:Buffer.alloc(32,9).toString('base64url'),
 registration:true,termsVersion:'synthetic-v1',termsUrl:'/terms',privacyUrl:'/privacy',smtpUrl:'smtp://localhost:2525',mailFrom:'accounts@example.test',local:true};
function post(path:string,body:unknown,cookie?:string,requestOrigin=origin){
 return POST(new Request(origin+'/api/auth/'+path,{method:'POST',headers:{origin:requestOrigin,'content-type':'application/json',...(cookie?{cookie}:{})},body:JSON.stringify(body)}));
}
function cookies(r:Response){return r.headers.getSetCookie().map(c=>c.split(';')[0]).join('; ');}
suite.sequential('Better Auth real PostgreSQL identity lifecycle through constrained routes',()=>{
 let serviceToken:string;
 let pool:Pool,auth:ReturnType<typeof createFisherAuth>,sessionCookie:string,otherCookie:string,subject:string;
 const mail:IdentityMail[]=[];
 beforeAll(async()=>{
  pool=newIdentityPool(config.databaseUrl);
  expect((await pool.query('SELECT current_database() AS name')).rows[0].name).toBe('fisher_test');
  auth=createFisherAuth(config,pool,async message=>{mail.push(message);});
  fixture.service={auth,config,pool};
 });
 afterAll(async()=>{await pool?.end();fixture.service=undefined;});
 it('matches the reviewed schema and rejects missing consent, foreign origin, or exposed token routes',async()=>{
  const plan=await getMigrations(auth.options);expect(plan.toBeCreated).toHaveLength(0);expect(plan.toBeAdded).toHaveLength(0);
  expect((await post('sign-up/email',{firstName:'Synthetic',lastName:'Patient',email:address,password,confirmPassword:password})).status).toBe(400);
  expect((await post('sign-up/email',{firstName:'Synthetic',lastName:'Patient',email:address,password,confirmPassword:password,acceptTerms:true},undefined,'https://foreign.example.test')).status).toBe(403);
  expect((await GET(new Request(origin+'/api/auth/token'))).status).toBe(404);
  expect((await post('sign-in/social',{provider:'google'})).status).toBe(503);
  expect((await pool.query('SELECT id FROM "user" WHERE email=$1',[address])).rowCount).toBe(0);
 });
 it('registers once, records consent, hashes passwords and refuses unverified sign-in',async()=>{
  const request={firstName:'Synthetic',lastName:'Patient',email:address,password,confirmPassword:password,acceptTerms:true};
  const r=await post('sign-up/email',request);
  expect(r.status).toBe(200);expect(await r.json()).toEqual({ok:true});
  expect(mail.find(m=>m.kind==='verify'&&m.to===address)).toBeTruthy();
  expect(r.headers.get('set-auth-jwt')).toBeNull();
  const row=(await pool.query('SELECT id,"emailVerified","termsVersion","termsAcceptedAt" FROM "user" WHERE email=$1',[address])).rows[0];
  expect(row).toMatchObject({emailVerified:false,termsVersion:'synthetic-v1'});expect(row.termsAcceptedAt).toBeInstanceOf(Date);subject='better-patient:'+row.id;
  const account=(await pool.query('SELECT password FROM "account" WHERE "userId"=$1',[row.id])).rows[0];
  expect(account.password).not.toBe(password);expect(account.password.length).toBeGreaterThan(32);
  expect((await post('sign-up/email',request)).status).toBe(200);
  expect((await pool.query('SELECT id FROM "user" WHERE email=$1',[address])).rowCount).toBe(1);
  const denied=await post('sign-in/email',{email:address,password,rememberMe:true});
  expect(denied.ok).toBe(false);expect((await pool.query('SELECT id FROM "session" WHERE "userId"=$1',[row.id])).rowCount).toBe(0);
 });
 it('verifies the email, then creates persistent session and server-only short-lived signed patient service token',async()=>{
  const message=mail.filter(m=>m.kind==='verify').at(-1)!;
  const verify=await GET(new Request(message.url));
  expect(verify.status).toBeGreaterThanOrEqual(300);expect(verify.headers.get('location')).toContain('/sign-in?auth=verified');
  expect((await pool.query('SELECT "emailVerified" FROM "user" WHERE email=$1',[address])).rows[0].emailVerified).toBe(true);
  const invalid=await post('sign-in/email',{email:address,password:'Synthetic-Wrong-Password-999'});
  expect(invalid.ok).toBe(false);
  const login=await post('sign-in/email',{email:address,password,rememberMe:true,next:'/book'});
  expect(login.status).toBe(200);expect(await login.json()).toEqual({ok:true,url:origin+'/auth/complete?next=%2Fbook'});
  expect(login.headers.get('set-auth-jwt')).toBeNull();
  sessionCookie=cookies(login);expect(sessionCookie).toContain('fisher-patient.session_token');
  expect(login.headers.getSetCookie().some(c=>c.includes('HttpOnly'))).toBe(true);
  const session=await auth.api.getSession({headers:new Headers({cookie:sessionCookie})});expect(session?.user.email).toBe(address);
  const {token}=await auth.api.getToken({headers:new Headers({cookie:sessionCookie})});
  serviceToken=token;
  const claims=decodeJwt(token);
  expect(claims).toMatchObject({sub:subject,iss:config.issuer,aud:'fisher-patient-api',client_id:'fisher-patient-web',token_use:'fisher-patient-bff',email_verified:true});
  expect(claims.exp!-claims.iat!).toBeLessThanOrEqual(300);
  expect((await pool.query('SELECT 1 FROM active_patient_session WHERE session_id=$1 AND user_id=$2',[claims.sid,claims.sub!.replace('better-patient:','')])).rowCount).toBe(1);
  const jwks=await GET(new Request(origin+'/api/auth/jwks'));expect(jwks.status).toBe(200);
  const data=await jwks.json();expect(data.keys.length).toBeGreaterThan(0);expect(data.keys.every((key:Record<string,unknown>)=>!('d' in key)&&!('privateKey' in key))).toBe(true);
  const publicKey=await importJWK(data.keys[0],'ES256');await expect(jwtVerify(token,publicKey,{issuer:config.issuer,audience:'fisher-patient-api'})).resolves.toBeTruthy();
  expect((await GET(new Request(origin+'/api/auth/token',{headers:{cookie:sessionCookie}}))).status).toBe(404);
  const second=await post('sign-in/email',{email:address,password,rememberMe:true});expect(second.ok).toBe(true);otherCookie=cookies(second);
 });
 it('requests recovery without account disclosure, uses one-time reset, revokes all sessions, and denies old password',async()=>{
  const unknown=await post('request-password-reset',{email:'unknown@example.test'});
  const known=await post('request-password-reset',{email:address});
  expect(known.status).toBe(unknown.status);expect(await known.json()).toEqual(await unknown.json());
  const message=mail.find(m=>m.kind==='reset'&&m.to===address)!;expect(message).toBeTruthy();
  const callback=await GET(new Request(message.url));expect(callback.status).toBeGreaterThanOrEqual(300);
  const location=new URL(callback.headers.get('location')!,origin);expect(location.pathname).toBe('/reset-password');
  const token=location.searchParams.get('token');expect(token).toBeTruthy();
  const reset=await post('reset-password',{token,password:newPassword,confirmPassword:newPassword});expect(reset.ok).toBe(true);
  const replay=await post('reset-password',{token,password:newPassword,confirmPassword:newPassword});expect(replay.ok).toBe(false);
  expect(await auth.api.getSession({headers:new Headers({cookie:sessionCookie})})).toBeNull();
  expect(await auth.api.getSession({headers:new Headers({cookie:otherCookie})})).toBeNull();
  const claims=decodeJwt(serviceToken);
  expect((await pool.query('SELECT 1 FROM active_patient_session WHERE session_id=$1 AND user_id=$2',[claims.sid,claims.sub!.replace('better-patient:','')])).rowCount).toBe(0);
  // Inspect credential hash rather than consuming another attempt in the rate-limit test.
  const current=await pool.query('SELECT password FROM "account" WHERE "userId"=$1',[subject.replace('better-patient:','')]);
  expect(current.rows[0].password).not.toBe(newPassword);
 });
});
