import { createServer,type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { exportJWK,generateKeyPair,SignJWT } from 'jose';
import { afterAll,afterEach,beforeAll,beforeEach,describe,expect,it,vi } from 'vitest';
const mock=vi.hoisted(()=>({active:true,query:vi.fn()}));
vi.mock('pg',()=>({Pool:class{query(...args:unknown[]){mock.query(...args);return Promise.resolve({rowCount:mock.active?1:0});}async end(){}}}));
import { IdentityVerifier,requireStaffMfa } from './identity';

let server:Server,issuer:string,jwks:string,patient:Awaited<ReturnType<typeof generateKeyPair>>,staff:Awaited<ReturnType<typeof generateKeyPair>>;
const staffIssuer='https://staff.synthetic.example.test';
beforeAll(async()=>{
 patient=await generateKeyPair('ES256');staff=await generateKeyPair('RS256');
 const keys=[{...await exportJWK(patient.publicKey),kid:'patient-test',alg:'ES256'},{...await exportJWK(staff.publicKey),kid:'staff-test',alg:'RS256'}];
 server=createServer((req,res)=>{if(req.url==='/api/auth/jwks'){res.setHeader('content-type','application/json');res.end(JSON.stringify({keys:[keys[0]]}));}else if(req.url==='/staff/jwks'){res.setHeader('content-type','application/json');res.end(JSON.stringify({keys:[keys[1]]}));}else{res.statusCode=404;res.end();}});
 await new Promise<void>(resolve=>server.listen(0,resolve));const base='http://localhost:'+(server.address() as AddressInfo).port;
 issuer=base+'/api/auth';jwks=base+'/api/auth/jwks';
});
afterAll(async()=>{await new Promise<void>(resolve=>server.close(()=>resolve()));});
beforeEach(()=>{
 mock.active=true;mock.query.mockClear();
 vi.stubEnv('NODE_ENV','test');vi.stubEnv('FISHER_ALLOW_HTTP_JWKS_FOR_TESTS','true');vi.stubEnv('FISHER_PATIENT_AUTH_PROVIDER','better-auth');vi.stubEnv('FISHER_ACCOUNT_ACCESS_MODE','enabled');
 vi.stubEnv('FISHER_BETTER_AUTH_SESSION_DATABASE_URL','postgresql://synthetic@localhost/fisher_test');
 vi.stubEnv('FISHER_BETTER_AUTH_ISSUER',issuer);vi.stubEnv('FISHER_BETTER_AUTH_JWKS_URI',jwks);
 vi.stubEnv('OIDC_ISSUER',staffIssuer);vi.stubEnv('OIDC_AUDIENCE','staff-api');vi.stubEnv('OIDC_JWKS_URI',new URL('/staff/jwks',jwks).toString());
});
afterEach(()=>vi.unstubAllEnvs());
async function patientToken(claims:Record<string,unknown>={},audience='fisher-patient-api',sub='better-patient:synthetic-id',lifetime=300){
 return new SignJWT({sid:'synthetic-session',email:'synthetic@example.test',email_verified:true,token_use:'fisher-patient-bff',client_id:'fisher-patient-web',...claims}).setProtectedHeader({alg:'ES256',kid:'patient-test'}).setIssuer(issuer).setAudience(audience).setSubject(sub).setIssuedAt().setExpirationTime(Math.floor(Date.now()/1000)+lifetime).sign(patient.privateKey);
}
async function staffToken(sub='synthetic-staff'){
 return new SignJWT({amr:['pwd','mfa']}).setProtectedHeader({alg:'RS256',kid:'staff-test'}).setIssuer(staffIssuer).setAudience('staff-api').setSubject(sub).setIssuedAt().setExpirationTime('5m').sign(staff.privateKey);
}
describe('distinct Better Auth patient BFF identity issuer',()=>{
 it('accepts only the explicit patient service token without giving staff authentication methods',async()=>{
  const verifier=new IdentityVerifier();const token=await patientToken({amr:['mfa'],role:'administrator'});
  const identity=await verifier.verify('Bearer '+token);
  expect(identity).toMatchObject({subject:'better-patient:synthetic-id',issuer,clientId:'fisher-patient-web',verifiedEmail:'synthetic@example.test',authenticationMethods:[]});
  expect(()=>requireStaffMfa(identity)).toThrow('multi-factor');
 });
 it('rejects wrong audience, token purpose, client, namespace, lifetime and unverified email',async()=>{
  const verifier=new IdentityVerifier();
  const bad=[await patientToken({},'staff-api'),await patientToken({token_use:'session'}),await patientToken({client_id:'staff-web'}),await patientToken({},'fisher-patient-api','synthetic-staff'),await patientToken({},'fisher-patient-api','better-patient:synthetic-id',600),await patientToken({email_verified:false})];
  for(const token of bad)await expect(verifier.verify('Bearer '+token)).rejects.toThrow('Invalid or expired identity token');
 });
 it('preserves the preexisting staff issuer but never accepts a staff token with a patient subject namespace',async()=>{
  const verifier=new IdentityVerifier();
  const identity=await verifier.verify('Bearer '+await staffToken());expect(()=>requireStaffMfa(identity)).not.toThrow();
  await expect(verifier.verify('Bearer '+await staffToken('better-patient:synthetic-id'))).rejects.toThrow();
 });
 it('rejects an otherwise-valid signed token immediately after its session is revoked',async()=>{
  const verifier=new IdentityVerifier();const auth='Bearer '+await patientToken();
  await expect(verifier.verify(auth)).resolves.toBeTruthy();
  expect(mock.query).toHaveBeenCalledWith(expect.stringContaining('active_patient_session'),['synthetic-session','synthetic-id']);
  mock.active=false;await expect(verifier.verify(auth)).rejects.toThrow('Invalid or expired identity token');
  await verifier.onModuleDestroy();
 });
 it('rejects patient tokens when the account integration is not activated',async()=>{
  vi.stubEnv('FISHER_ACCOUNT_ACCESS_MODE',undefined);
  await expect(new IdentityVerifier().verify('Bearer '+await patientToken())).rejects.toThrow();
 });
});
