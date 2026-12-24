import {afterEach,describe,expect,it,vi} from 'vitest';
import {getFisherAuthConfig,isFisherQaEmail} from './better-auth-config';
const qa={
 NODE_ENV:'production',FISHER_PATIENT_AUTH_PROVIDER:'better-auth',FISHER_ACCOUNT_ACCESS_MODE:'enabled',
 FISHER_WEB_ORIGIN:'https://qa.fisherclinicalcare.com',FISHER_API_SERVER_URL:'https://api-tls',
 FISHER_BETTER_AUTH_DATABASE_URL:'postgresql://fisher_qa_identity:synthetic@postgres:5432/fisher_auth_qa',
 FISHER_BETTER_AUTH_SECRET:Buffer.alloc(32,5).toString('base64url'),FISHER_AUTH_SMTP_URL:'smtp://qa:synthetic@mailpit:1025',
 FISHER_AUTH_MAIL_FROM:'accounts@example.test',FISHER_AUTH_PUBLIC_REGISTRATION:'enabled',FISHER_AUTH_QA_DIRECT_SIGNUP:'synthetic-only'
};
function set(overrides:Record<string,string|undefined>={}){for(const [k,v] of Object.entries({...qa,...overrides}))vi.stubEnv(k,v);}
afterEach(()=>vi.unstubAllEnvs());
describe('isolated synthetic QA direct signup',()=>{
 it('enables only the exact QA origin, identity DB role and test SMTP without production legal flags',()=>{set();expect(getFisherAuthConfig()?.qaDirect).toBe(true);});
 it.each([
  {FISHER_WEB_ORIGIN:'https://fisherclinicalcare.com'},
  {FISHER_BETTER_AUTH_DATABASE_URL:'postgresql://fisher_qa_identity:synthetic@postgres/fisher_prelaunch'},
  {FISHER_BETTER_AUTH_DATABASE_URL:'postgresql://fisher_identity:synthetic@postgres/fisher_auth_qa'},
  {FISHER_AUTH_SMTP_URL:'smtp://qa:synthetic@external.example.com:1025'},
  {FISHER_PHASE2_BOOKING_MODE:'synthetic'},
  {FISHER_AUTH_GOOGLE_CLIENT_ID:'unexpected'}
 ])('fails closed if the direct QA flag is applied outside its fixed boundary: %j',overrides=>{set(overrides);expect(getFisherAuthConfig()).toBeNull();});
 it('requires normal review when direct QA mode is absent',()=>{set({FISHER_AUTH_QA_DIRECT_SIGNUP:undefined});expect(getFisherAuthConfig()).toBeNull();});
 it('allows only reserved fictional test addresses',()=>{expect(isFisherQaEmail('patient+1@example.test')).toBe(true);for(const value of ['patient@gmail.com','a@example.test.com','@example.test','a@fisherclinicalcare.com'])expect(isFisherQaEmail(value)).toBe(false);});
});
