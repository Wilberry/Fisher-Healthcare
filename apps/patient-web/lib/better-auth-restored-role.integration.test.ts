import {afterAll,beforeAll,describe,expect,it,vi} from 'vitest';
import {createHmac,randomUUID} from 'node:crypto';
import {decodeJwt} from 'jose';
import {Pool} from 'pg';
import type {FisherAuthConfig} from './better-auth-config';

vi.mock('server-only',()=>({}));
const fixture=vi.hoisted(()=>({service:undefined as unknown}));
vi.mock('./better-auth-server',async original=>({...await original<typeof import('./better-auth-server')>(),getFisherAuth:()=>fixture.service}));
import {createFisherAuth,newIdentityPool} from './better-auth-server';
import {POST} from '../app/api/auth/[...all]/route';

const raw=process.env.FISHER_QA_RESTORE_TEST_DATABASE_URL;
const suite=raw&&process.env.FISHER_QA_RESTORE_TEST_ACK==='disposable-restore-only'?describe:describe.skip;
suite.sequential('restored QA identity permissions with actual Better Auth',()=>{
 const origin='http://localhost:33077';
 const email='restore-'+randomUUID()+'@example.test',password='Synthetic-Restore-Password-123!';
 let identity:Pool,session:Pool,auth:ReturnType<typeof createFisherAuth>;
 function roleUrl(role:string){
  const url=new URL(raw!);
  expect(['127.0.0.1','localhost']).toContain(url.hostname);
  expect(url.pathname).toBe('/fisher_restore_test');
  const key=process.env.FISHER_QA_RESTORE_TEST_ROLE_KEY??'';
  if(!/^[0-9a-f]{64}$/.test(key))throw new Error('Ephemeral role key required');
  url.username=role;url.password=createHmac('sha256',key).update(role).digest('hex');
  return url.toString();
 }
 beforeAll(async()=>{
  const databaseUrl=roleUrl('fisher_qa_identity');
  identity=newIdentityPool(databaseUrl);
  session=new Pool({connectionString:roleUrl('fisher_qa_session'),max:1});
  expect((await identity.query('SELECT current_database() AS db,current_user AS role')).rows[0]).toEqual({db:'fisher_restore_test',role:'fisher_qa_identity'});
  expect((await session.query('SELECT current_user AS role')).rows[0].role).toBe('fisher_qa_session');
  const config:FisherAuthConfig={origin,issuer:origin+'/api/auth',databaseUrl,secret:Buffer.alloc(32,19).toString('base64url'),registration:true,termsVersion:'',termsUrl:'',privacyUrl:'',smtpUrl:'smtp://localhost:2525',mailFrom:'accounts@example.test',local:true,qaDirect:true};
  auth=createFisherAuth(config,identity,async()=>{throw new Error('QA recovery must not send external email');});
  fixture.service={auth,config,pool:identity};
 });
 afterAll(async()=>{fixture.service=undefined;await identity?.end();await session?.end();});
 function post(path:string,body:unknown){return POST(new Request(origin+'/api/auth/'+path,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)}));}
 it('creates a new synthetic identity, signs in, issues a token and revokes the restored-role session',async()=>{
  const registration=await post('sign-up/email',{firstName:'Synthetic',lastName:'Recovery',email,password,confirmPassword:password});
  expect(registration.status).toBe(200);
  expect((await identity.query('SELECT "emailVerified","termsAcceptedAt" FROM "user" WHERE email=$1',[email])).rows[0]).toEqual({emailVerified:true,termsAcceptedAt:null});
  const login=await post('sign-in/email',{email,password,rememberMe:true,next:'/account'});
  expect(login.status).toBe(200);
  const cookie=login.headers.getSetCookie().map(value=>value.split(';')[0]).join('; ');
  const user=await auth.api.getSession({headers:new Headers({cookie})});
  expect(user?.user.email).toBe(email);
  const {token}=await auth.api.getToken({headers:new Headers({cookie})});
  const claims=decodeJwt(token);
  const subject=claims.sub?.replace('better-patient:','');
  expect(claims.sid).toBe(user?.session.id);
  expect((await session.query('SELECT 1 FROM fisher_identity.active_patient_session WHERE session_id=$1 AND user_id=$2',[claims.sid,subject])).rowCount).toBe(1);
  const logout=await auth.handler(new Request(origin+'/api/auth/sign-out',{method:'POST',headers:{cookie,origin,'content-type':'application/json'},body:'{}'}));
  expect(logout.ok).toBe(true);
  expect((await session.query('SELECT 1 FROM fisher_identity.active_patient_session WHERE session_id=$1 AND user_id=$2',[claims.sid,subject])).rowCount).toBe(0);
  await expect(session.query('SELECT "privateKey" FROM fisher_identity.jwks')).rejects.toThrow('permission denied');
  await expect(identity.query('SELECT id FROM public.users')).rejects.toThrow('permission denied');
 });
});
