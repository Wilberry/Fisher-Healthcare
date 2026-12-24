import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createHash, randomBytes } from 'node:crypto';
import { exportJWK, generateKeyPair, jwtVerify, SignJWT } from 'jose';
import { NextRequest } from 'next/server';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('server-only',()=>({}));
import { GET as start } from '../app/auth/login/route';
import { GET as callback } from '../app/auth/callback/route';
import { POST as logout } from '../app/auth/logout/route';
import { cookieNames,unseal } from './patient-auth';

const app='http://localhost:33000';
let issuer:string, server:Server;
let issued:Awaited<ReturnType<typeof generateKeyPair>>;
let jwk:Awaited<ReturnType<typeof exportJWK>>;
let nextCode:{code:string;challenge:string;nonce:string;subject:string;verified:boolean;invalidAudience:boolean;invalidNonce:boolean;wrongClient:boolean;used:boolean}|undefined;
let bootstraps=0, rejectBootstrap=false;
const accounts=new Set<string>();
const challenge=(v:string)=>createHash('sha256').update(v).digest('base64url');

beforeAll(async()=>{
 issued=await generateKeyPair('RS256');jwk={...await exportJWK(issued.publicKey),kid:'synthetic-only',alg:'RS256'};
 server=createServer(async(req,res)=>{
  try{
   if(req.url==='/jwks'){res.setHeader('content-type','application/json');res.end(JSON.stringify({keys:[jwk]}));return;}
   if(req.url==='/token'&&req.method==='POST'){
    let body='';for await(const chunk of req)body+=chunk;
    const form=new URLSearchParams(body), record=nextCode;
    if(!record||record.used||form.get('code')!==record.code||challenge(form.get('code_verifier')??'')!==record.challenge||
     form.get('client_id')!=='patient'||form.get('redirect_uri')!==app+'/auth/callback'){
     res.statusCode=400;res.end('{}');return;
    }
    record.used=true;
    const jwt=(aud:string,claims:Record<string,unknown>)=>new SignJWT(claims).setProtectedHeader({alg:'RS256',kid:'synthetic-only'}).setIssuer(issuer).setAudience(aud).setSubject(record.subject).setIssuedAt().setExpirationTime('10m').sign(issued.privateKey);
    const id_token=await jwt('patient',{nonce:record.invalidNonce?'wrong':record.nonce,email:'synthetic@example.test',email_verified:record.verified});
    const access_token=await jwt(record.invalidAudience?'other-audience':'fisher-api',{azp:record.wrongClient?'staff-client':'patient',email:'synthetic@example.test',email_verified:record.verified});
    res.setHeader('content-type','application/json');res.end(JSON.stringify({id_token,access_token,token_type:'Bearer'}));return;
   }
   // This test exercises the real web-to-API HTTP handoff with an isolated signed-token
   // verifier, not a real provider or persistent clinical database.
   if(req.url==='/api/v1/me/bootstrap'&&req.method==='POST'){
    const {payload}=await jwtVerify((req.headers.authorization??'').replace(/^Bearer /,''),issued.publicKey,{issuer,audience:'fisher-api',algorithms:['RS256']});
    if(rejectBootstrap||payload.email_verified!==true){res.statusCode=403;res.end('{}');return;}
    bootstraps++;accounts.add(payload.sub!);
    res.setHeader('content-type','application/json');res.end(JSON.stringify({accountId:payload.sub}));return;
   }
   res.statusCode=404;res.end('{}');
  }catch{res.statusCode=401;res.end('{}');}
 });
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
 issuer='http://127.0.0.1:'+(server.address() as AddressInfo).port;
});
afterAll(async()=>{await new Promise<void>(resolve=>server.close(()=>resolve()));});
beforeEach(()=>{
 vi.stubEnv('NODE_ENV','test');vi.stubEnv('FISHER_AUTH_ALLOW_LOOPBACK_HTTP','synthetic-only');
 vi.stubEnv('FISHER_ACCOUNT_ACCESS_MODE','enabled');
 vi.stubEnv('FISHER_WEB_ORIGIN',app);vi.stubEnv('FISHER_WEB_SESSION_KEY',Buffer.alloc(32,9).toString('base64url'));
 vi.stubEnv('OIDC_ISSUER',issuer);vi.stubEnv('OIDC_JWKS_URI',issuer+'/jwks');vi.stubEnv('OIDC_AUDIENCE','fisher-api');
 vi.stubEnv('FISHER_OIDC_CLIENT_ID','patient');vi.stubEnv('FISHER_OIDC_AUTHORIZATION_URL',issuer+'/authorize');
 vi.stubEnv('FISHER_OIDC_TOKEN_URL',issuer+'/token');vi.stubEnv('FISHER_OIDC_REDIRECT_URI',app+'/auth/callback');
 vi.stubEnv('FISHER_API_SERVER_URL',issuer);vi.stubEnv('FISHER_OIDC_REGISTRATION_MODE','prompt-create');
 vi.stubEnv('FISHER_OIDC_REQUEST_AUDIENCE','true');
 vi.stubEnv('FISHER_OIDC_SOCIAL_PARAMETER','connection');vi.stubEnv('FISHER_OIDC_GOOGLE_CONNECTION','google-test');
 vi.stubEnv('FISHER_OIDC_APPLE_CONNECTION',undefined);
 nextCode=undefined;bootstraps=0;rejectBootstrap=false;accounts.clear();
});
afterEach(()=>vi.unstubAllEnvs());
async function begin(path:string,subject='synthetic-patient'){
 const response=await start(new NextRequest(app+'/auth/login?'+path));
 expect(response.status).toBe(307);
 const auth=new URL(response.headers.get('location')!);
 const pending=response.cookies.get(cookieNames().pending)!;
 nextCode={code:randomBytes(20).toString('hex'),challenge:auth.searchParams.get('code_challenge')!,nonce:auth.searchParams.get('nonce')!,subject,verified:true,invalidAudience:false,invalidNonce:false,wrongClient:false,used:false};
 return {auth,pending,complete:(overrides:Record<string,string>={})=>callback(new NextRequest(app+'/auth/callback?'+new URLSearchParams({code:nextCode!.code,state:auth.searchParams.get('state')!,...overrides}),{headers:{cookie:pending.name+'='+pending.value}}))};
}
describe('patient authorization-code lifecycle with signed synthetic identity',()=>{
 it('registers, signs in again as the same account, retains local return and signs out',async()=>{
  const register=await begin('intent=register&next=%2Fbook');
  expect(register.auth.searchParams.get('prompt')).toBe('create');
  expect(register.auth.searchParams.get('audience')).toBe('fisher-api');
  const first=await register.complete();
  expect(first.headers.get('location')).toBe(app+'/book');
  expect(first.headers.get('cache-control')).toContain('no-store');
  expect(first.cookies.get(cookieNames().pending)?.maxAge).toBe(0);
  const session=first.cookies.get(cookieNames().session);
  expect(unseal(session?.value)).toMatchObject({type:'session',subject:'synthetic-patient'});
  expect(session?.httpOnly).toBe(true);
  const login=await begin('next=%2Faccount');
  expect(login.auth.searchParams.get('prompt')).toBe('login');
  const repeat=await login.complete();
  expect(unseal(repeat.cookies.get(cookieNames().session)?.value)).toMatchObject({type:'session',subject:'synthetic-patient'});
  expect(bootstraps).toBe(2);expect(accounts.size).toBe(1);
  const signedOut=await logout(new NextRequest(app+'/auth/logout',{method:'POST',headers:{origin:app,cookie:session!.name+'='+session!.value}}));
  expect(signedOut.status).toBe(303);expect(signedOut.cookies.get(cookieNames().session)?.maxAge).toBe(0);
 });
 it('refuses an unverified registration, invalid nonce and wrong audience before provisioning',async()=>{
  for(const invalid of ['verified','invalidNonce','invalidAudience','wrongClient'] as const){
   const flow=await begin('intent=register&next=%2Fbook');nextCode![invalid]=invalid!=='verified';
   const failed=await flow.complete();
   expect(failed.headers.get('location')).toBe(app+'/register?auth=failed&next=%2Fbook');
   expect(failed.cookies.get(cookieNames().session)?.maxAge).toBe(0);
  }
  expect(bootstraps).toBe(0);
 });
 it('rejects forged state and replay; failed API provisioning never starts a session',async()=>{
  const invalid=await begin('next=%2Faccount');
  expect((await invalid.complete({state:'forged'})).cookies.get(cookieNames().session)).toBeUndefined();
  expect(nextCode!.used).toBe(false);
  const good=await begin('next=%2Faccount');expect((await good.complete()).cookies.get(cookieNames().session)?.value).toBeTruthy();
  expect((await good.complete()).cookies.get(cookieNames().session)?.maxAge).toBe(0);
  rejectBootstrap=true;
  const rejected=await begin('next=%2Faccount','new-user');expect((await rejected.complete()).cookies.get(cookieNames().session)?.maxAge).toBe(0);
  expect(accounts.has('new-user')).toBe(false);
 });
 it('sends only configured provider hints; chooses supported registration mode; closed when disabled',async()=>{
  const google=await begin('provider=google&intent=register');
  expect(google.auth.searchParams.get('connection')).toBe('google-test');
  expect((await start(new NextRequest(app+'/auth/login?provider=apple'))).status).toBe(503);
  expect((await start(new NextRequest(app+'/auth/login?provider=untrusted'))).status).toBe(400);
  vi.stubEnv('FISHER_OIDC_REGISTRATION_MODE','screen-hint');
  const signup=await begin('intent=register');
  expect(signup.auth.searchParams.get('screen_hint')).toBe('signup');
  expect(signup.auth.searchParams.get('prompt')).toBeNull();
  vi.stubEnv('FISHER_API_SERVER_URL',undefined);expect((await start(new NextRequest(app+'/auth/login'))).status).toBe(503);
  vi.stubEnv('FISHER_API_SERVER_URL',issuer);vi.stubEnv('FISHER_ACCOUNT_ACCESS_MODE',undefined);
  expect((await start(new NextRequest(app+'/auth/login'))).status).toBe(503);
 });
});
