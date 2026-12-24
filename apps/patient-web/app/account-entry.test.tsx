import {renderToStaticMarkup} from 'react-dom/server';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {NextRequest} from 'next/server';
vi.mock('server-only',()=>({}));
import {AccountEntry} from '../components/account-entry';
import {GET as login} from './auth/login/route';
import {cookieNames,patientRegistrationAvailable,unseal} from '../lib/patient-auth';

const origin='https://patient.example.test';
const configure=()=>{
 vi.stubEnv('NODE_ENV','production');vi.stubEnv('FISHER_ACCOUNT_ACCESS_MODE','enabled');vi.stubEnv('FISHER_API_SERVER_URL','https://api.example.test');vi.stubEnv('FISHER_WEB_ORIGIN',origin);
 vi.stubEnv('OIDC_ISSUER','https://identity.example.test');vi.stubEnv('OIDC_JWKS_URI','https://identity.example.test/jwks');
 vi.stubEnv('OIDC_AUDIENCE','fisher-api');vi.stubEnv('FISHER_OIDC_CLIENT_ID','patient');
 vi.stubEnv('FISHER_OIDC_AUTHORIZATION_URL','https://identity.example.test/authorize');vi.stubEnv('FISHER_OIDC_TOKEN_URL','https://identity.example.test/token');
 vi.stubEnv('FISHER_OIDC_REDIRECT_URI',origin+'/auth/callback');
 vi.stubEnv('FISHER_WEB_SESSION_KEY',Buffer.alloc(32,7).toString('base64url'));
};
describe('Patient account entry and provider signup',()=>{
 beforeEach(()=>{configure();vi.stubEnv('FISHER_OIDC_REGISTRATION_MODE',undefined);});
 afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
 it('shows distinct honest prelaunch sign-in and registration pages without collecting credentials',()=>{
  for(const mode of ['login','register'] as const){
   const html=renderToStaticMarkup(<AccountEntry mode={mode} next="/account" signedIn={false} enabled={false}/>);
   for(const copy of ['Your private space for managing collections, family profiles and authorized results.','Access your bookings, authorized family profiles and released laboratory results in one secure place.','Registration is not available yet','Sign-in is not available yet','Account access opens when authentication is connected. Do not enter real credentials.'])expect(html).not.toContain(copy);
   expect(html).not.toContain('fisher-auth-availability');
   expect(html).not.toContain('Account privacy comes first.');
   expect(html).not.toContain('Account help');
   expect(html).not.toContain('<form');
   expect(html).toContain('disabled=""');
   expect(html).toContain('href="/register"');
   expect(html).toContain('href="/sign-in"');
   expect(html).not.toContain('name="password"');
   expect(html).not.toContain('Care, on your terms.');
   expect(html).not.toContain('fisher-account-entry-visual');
   expect(html).not.toContain('Collection history');
   expect(html).not.toContain('href="/auth/login?');
  }
 });
 it('renders accurate provider handoff routes and preserves the sanitized return path',()=>{
  const registration=renderToStaticMarkup(<AccountEntry mode="register" next="/book" signedIn={false} enabled/>);
  expect(registration).toContain('/auth/login?intent=register&amp;next=%2Fbook');
  expect(registration).toMatch(/<a[^>]*aria-current="page"[^>]*>Create account<\/a>/);
  const signIn=renderToStaticMarkup(<AccountEntry mode="login" next="/book" signedIn={false} enabled/>);
  expect(signIn).toContain('/auth/login?next=%2Fbook');
  expect(signIn).not.toContain('intent=register');
  expect(signIn).toMatch(/<a[^>]*aria-current="page"[^>]*>Sign in<\/a>/);
 });
 it('does not let a registration intent bypass explicit provider-capability opt-in',async()=>{
  expect(patientRegistrationAvailable()).toBe(false);
  const rejected=await login(new NextRequest(origin+'/auth/login?intent=register'));
  expect(rejected.status).toBe(503);
  expect(rejected.headers.get('set-cookie')).toBeNull();
  vi.stubEnv('FISHER_OIDC_REGISTRATION_MODE','prompt-create');vi.stubEnv('FISHER_WEB_SESSION_KEY','invalid');
  expect(patientRegistrationAvailable()).toBe(false);
  expect((await login(new NextRequest(origin+'/auth/login?intent=register'))).status).toBe(503);
 });
 it('uses standard prompt=create only after opt-in; PKCE, state, nonce and secure cookies remain',async()=>{
  vi.stubEnv('FISHER_OIDC_REGISTRATION_MODE','prompt-create');
  expect(patientRegistrationAvailable()).toBe(true);
  const response=await login(new NextRequest(origin+'/auth/login?intent=register&next=%2Fbook'));
  expect(response.status).toBe(307);
  const url=new URL(response.headers.get('location')!);
  expect(url.origin).toBe('https://identity.example.test');
  expect(url.searchParams.get('prompt')).toBe('create');
  expect(url.searchParams.get('response_type')).toBe('code');
  expect(url.searchParams.get('code_challenge_method')).toBe('S256');
  expect(url.searchParams.get('state')).toHaveLength(43);
  expect(url.searchParams.get('nonce')).toHaveLength(43);
  expect(response.headers.get('cache-control')).toContain('no-store');
  const cookie=response.cookies.get(cookieNames().pending);
  expect(cookie?.httpOnly).toBe(true);expect(cookie?.secure).toBe(true);
  const pending=unseal(cookie?.value);
  expect(pending).toMatchObject({type:'pending',next:'/book',state:url.searchParams.get('state'),nonce:url.searchParams.get('nonce')});
  const regular=await login(new NextRequest(origin+'/auth/login?next=%2F%2Fevil.example.test'));
  expect(new URL(regular.headers.get('location')!).searchParams.get('prompt')).toBe('login');
  expect(unseal(regular.cookies.get(cookieNames().pending)?.value)).toMatchObject({type:'pending',next:'/account'});
 });
 it('denies foreign origins and unrecognized registration intents without a pending cookie',async()=>{
  vi.stubEnv('FISHER_OIDC_REGISTRATION_MODE','prompt-create');
  const foreign=await login(new NextRequest('https://evil.example.test/auth/login?intent=register'));
  expect(foreign.status).toBe(503);expect(foreign.headers.get('set-cookie')).toBeNull();
  const invalid=await login(new NextRequest(origin+'/auth/login?intent=constructor'));
  expect(invalid.status).toBe(400);expect(invalid.headers.get('set-cookie')).toBeNull();
 });
 it('shows safe continuation for an already authenticated user',()=>{
  const html=renderToStaticMarkup(<AccountEntry mode="register" next="/account" signedIn enabled={false}/>);
  expect(html).toContain('Continue to your account');expect(html).not.toContain('Registration is not available yet');
 });
});
