import {strict as assert} from 'node:assert';
import {describe,it} from 'node:test';
import {runFisherQaSmoke} from './fisher-qa-public-smoke.mjs';

const docs={
 'https://fisherclinicalcare.com/':'Something big Fisher Clinical Care',
 'https://qa.fisherclinicalcare.com/':'fisher-patient-footer Laboratory tests, Customer care',
 'https://qa.fisherclinicalcare.com/sign-in':'you@example.test name="password" fisher-account-entry-tabs',
 'https://qa.fisherclinicalcare.com/register':'you@example.test name="firstName" name="password"',
 'https://qa.fisherclinicalcare.com/tests':'Explore supported tests fisher-patient-footer',
 'https://qa.fisherclinicalcare.com/book':'Plan your diagnostic collection Bookings unavailable',
 'https://qa.fisherclinicalcare.com/account':'Sign in securely Your account',
 'https://qa.fisherclinicalcare.com/support':'Request help from Fisher Clinical Care Online support unavailable',
};
function fixture(overrides={}){
 return async(url,init)=>{
  assert.equal(init.method,'GET');assert.equal(init.redirect,'manual');assert.equal(init.credentials,'omit');
  assert.ok(!init.headers.Authorization&&!init.headers.Cookie);
  if(Object.hasOwn(overrides,url))return overrides[url]();
  if(url.endsWith('/qa-inbox'))return new Response(null,{status:302,headers:{Location:'/qa-inbox/'}});
  if(url.endsWith('/qa-inbox/')||url.endsWith('/staff'))return new Response(null,{status:401});
  if(url==='https://fisherclinicalcare.com/sign-in')return new Response(null,{status:302,headers:{Location:'/'}});
  assert.ok(Object.hasOwn(docs,url),'only fixed approved paths');
  return new Response(docs[url],{headers:{'Content-Type':'text/html; charset=utf-8'}});
 };
}
describe('signed-out hosted Fisher QA smoke',()=>{
 it('uses fixed hosts, no credentials and recognizes the expected safe state',async()=>{
  const report=await runFisherQaSmoke(fixture());
  assert.equal(report.passed,true);assert.equal(report.checks.length,12);
  assert.equal(report.authenticatedFlowVerified,false);
  assert.equal(report.clinicalOperationsAuthorized,false);
  assert.equal(report.paymentsAuthorized,false);assert.equal(report.productionLaunchAuthorized,false);
 });
 it('rejects public staff exposure without reading protected bodies',async()=>{
  let read=false;
  const exposed=()=>new Response(new ReadableStream({pull(c){read=true;c.close();}},{highWaterMark:0}),{status:200});
  const result=await runFisherQaSmoke(fixture({'https://qa.fisherclinicalcare.com/staff':exposed}));
  assert.equal(result.passed,false);
  assert.equal(result.checks.find(c=>c.check==='private-staff').passed,false);
  assert.equal(read,false);
 });
 it('rejects a redirect off the approved host',async()=>{
  const result=await runFisherQaSmoke(fixture({'https://fisherclinicalcare.com/sign-in':()=>new Response(null,{status:302,headers:{Location:'https://example.org/'}})}));
  assert.equal(result.passed,false);assert.equal(result.checks[1].reason,'Unexpected redirect');
 });
 it('rejects booking activation and disabled registration',async()=>{
  const report=await runFisherQaSmoke(fixture({
   'https://qa.fisherclinicalcare.com/book':()=>new Response('Plan your diagnostic collection Controlled testing only',{headers:{'Content-Type':'text/html'}}),
   'https://qa.fisherclinicalcare.com/register':()=>new Response('Registration is not available yet',{headers:{'Content-Type':'text/html'}}),
  }));
  assert.equal(report.passed,false);
  assert.equal(report.checks.filter(c=>!c.passed).length,2);
 });
 it('does not report arbitrary response body or network exception content',async()=>{
  const report=await runFisherQaSmoke(fixture({'https://qa.fisherclinicalcare.com/tests':()=>{throw Error('sensitive exception content');}}));
  assert.equal(report.passed,false);
  assert.ok(!JSON.stringify(report).includes('sensitive exception content'));
 });
 it('rejects an oversized response',async()=>{
  const report=await runFisherQaSmoke(fixture({'https://qa.fisherclinicalcare.com/tests':()=>new Response('a'.repeat(2*1024*1024+1),{headers:{'Content-Type':'text/html'}})}));
  assert.equal(report.passed,false);
  assert.equal(report.checks.find(c=>c.check==='catalogue-signed-out').reason,'Response exceeded safety bound');
 });
});
