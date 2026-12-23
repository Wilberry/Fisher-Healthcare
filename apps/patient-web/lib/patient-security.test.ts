import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {NextRequest} from 'next/server';
vi.mock('server-only',()=>({}));
const mocks=vi.hoisted(()=>({patientApi:vi.fn()}));
vi.mock('./patient-api',()=>({patientApi:mocks.patientApi}));
import {cookieNames,authCookieOptions,crossSiteRequest,loginConfig,safeLocalRedirect} from './patient-auth';
import {POST as logout} from '../app/auth/logout/route';
import {POST as privateAction} from '../app/api/phase2/private/[action]/route';
import {phase2PublicPost} from './phase2-proxy';

const origin='https://patient.example.test';
function request(path:string,url=origin,requestOrigin:string|undefined=origin,body='{}',extra:Record<string,string>={}){
 return new NextRequest(url+path,{method:'POST',headers:{
  'content-type':'application/json',...(requestOrigin?{origin:requestOrigin}:{}),...extra
 },body});
}
describe('patient web security boundaries',()=>{
 beforeEach(()=>{vi.stubEnv('NODE_ENV','production');vi.stubEnv('FISHER_WEB_ORIGIN',origin);vi.clearAllMocks();});
 afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
 it('rejects a matching forged host, cross-site and missing Origin',()=>{
  expect(crossSiteRequest(request('/auth/logout'))).toBe(false);
  expect(crossSiteRequest(request('/auth/logout','https://evil.example.test','https://evil.example.test'))).toBe(true);
  expect(crossSiteRequest(request('/auth/logout',origin,'https://evil.example.test'))).toBe(true);
  expect(crossSiteRequest(new NextRequest(origin+'/auth/logout',{method:'POST'}))).toBe(true);
  vi.stubEnv('FISHER_WEB_ORIGIN',undefined);expect(crossSiteRequest(request('/auth/logout'))).toBe(true);
 });
 it('expires both __Host- cookies with Secure, HttpOnly, Path=/ and no-store',async()=>{
  expect(cookieNames().session.startsWith('__Host-')).toBe(true);
  expect(authCookieOptions(0)).toMatchObject({secure:true,httpOnly:true,path:'/',maxAge:0});
  const response=await logout(request('/auth/logout'));
  expect(response.status).toBe(303);
  const cookies=response.headers.get('set-cookie')??'';
  expect(cookies).toContain(cookieNames().session+'=');
  expect(cookies).toContain(cookieNames().pending+'=');
  expect(cookies.match(/Secure/g)).toHaveLength(2);
  expect(cookies.match(/HttpOnly/g)).toHaveLength(2);
  expect(response.headers.get('cache-control')).toContain('no-store');
  expect(response.headers.get('clear-site-data')).toContain('"storage"');
 });
 it('rejects unsafe redirect paths and malformed identity configuration',()=>{
  expect(safeLocalRedirect('//evil.example.test')).toBe('/account');
  expect(safeLocalRedirect('/\\evil.example.test')).toBe('/account');
  expect(safeLocalRedirect('/book/confirm?quoteId=synthetic')).toBe('/book/confirm?quoteId=synthetic');
  vi.stubEnv('OIDC_ISSUER','https://identity.example.test');vi.stubEnv('OIDC_JWKS_URI','https://identity.example.test/jwks');
  vi.stubEnv('OIDC_AUDIENCE','fisher-api');vi.stubEnv('FISHER_OIDC_CLIENT_ID','patient');
  vi.stubEnv('FISHER_OIDC_AUTHORIZATION_URL','https://identity.example.test/authorize');vi.stubEnv('FISHER_OIDC_TOKEN_URL','https://identity.example.test/token');
  vi.stubEnv('FISHER_OIDC_REDIRECT_URI',origin+'/auth/callback');
  expect(loginConfig()?.origin).toBe(origin);
  vi.stubEnv('FISHER_OIDC_REDIRECT_URI',origin+'/auth/callback?unexpected=1');expect(loginConfig()).toBeNull();
 });
 it('rejects inherited or unknown route keys and oversize BFF bodies before API calls',async()=>{
  const params=(action:string)=>({params:Promise.resolve({action})});
  expect((await privateAction(request('/api/phase2/private/constructor'),params('constructor'))).status).toBe(404);
  expect((await privateAction(request('/api/phase2/private/draft',origin,origin,'{}',{'content-length':'12001'}),params('draft'))).status).toBe(413);
  expect((await privateAction(request('/api/phase2/private/draft',origin,origin,'{}',{'content-type':'text/plain'}),params('draft'))).status).toBe(415);
  expect(mocks.patientApi).not.toHaveBeenCalled();
 });
 it('refuses production HTTP upstream rather than sending booking data unencrypted',async()=>{
  vi.stubEnv('FISHER_API_SERVER_URL','http://localhost:4000');const fetcher=vi.fn();vi.stubGlobal('fetch',fetcher);
  expect((await phase2PublicPost('availability',request('/api/phase2/availability'))).status).toBe(503);
  expect(fetcher).not.toHaveBeenCalled();
 });
});
