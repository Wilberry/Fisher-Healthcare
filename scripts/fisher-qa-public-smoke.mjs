/**
 * Bounded, signed-out HTTPS smoke test for the owner-approved single-stack QA
 * deployment. No secrets, credentials, test users, mutations, provider calls,
 * or production activation. Do not use this as clinical launch approval.
 */
import {pathToFileURL} from 'node:url';

const main='https://fisherclinicalcare.com';
const qa='https://qa.fisherclinicalcare.com';
const maxBytes=2*1024*1024;
const checks=[
 {name:'main-teaser',url:main+'/',status:200,contains:['Something big','Fisher Clinical Care'],excludes:['fisher-account-entry-tabs','name="password"']},
 {name:'main-sign-in-redirect',url:main+'/sign-in',status:302,redirectTo:main+'/'},
 {name:'patient-home',url:qa+'/',status:200,contains:['fisher-patient-footer','Laboratory tests,','Customer care']},
 {name:'patient-sign-in',url:qa+'/sign-in',status:200,contains:['you@example.test','name="password"','fisher-account-entry-tabs'],excludes:['Sign-in is not available yet','Account privacy comes first.']},
 {name:'patient-register',url:qa+'/register',status:200,contains:['you@example.test','name="firstName"','name="password"'],excludes:['Registration is not available yet']},
 {name:'catalogue-signed-out',url:qa+'/tests',status:200,contains:['Explore supported tests','fisher-patient-footer'],excludes:['Catalogue temporarily unavailable']},
 {name:'booking-disabled',url:qa+'/book',status:200,contains:['Plan your diagnostic collection','Bookings unavailable'],excludes:['Controlled testing only','Collection options unavailable']},
 {name:'account-signed-out',url:qa+'/account',status:200,contains:['Sign in securely','Your account'],excludes:['Account information unavailable','Sign out</button>']},
 {name:'customer-care',url:qa+'/support',status:200,contains:['Request help from Fisher Clinical Care','Online support unavailable'],excludes:['Sign in to request help']},
 {name:'private-inbox-canonical-redirect',url:qa+'/qa-inbox',status:302,redirectTo:qa+'/qa-inbox/'},
 {name:'private-inbox',url:qa+'/qa-inbox/',status:401},
 {name:'private-staff',url:qa+'/staff',status:401},
];

async function readLimited(response){
 if(!(response.headers.get('content-type')||'').toLowerCase().includes('text/html'))throw new Error('Expected an HTML document');
 const reader=response.body?.getReader();
 if(!reader)throw new Error('HTML response missing');
 const decoder=new TextDecoder();
 let total=0,html='';
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   total+=value.byteLength;
   if(total>maxBytes)throw new Error('Response exceeded safety bound');
   html+=decoder.decode(value,{stream:true});
  }
  return html+decoder.decode();
 }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
}

export async function runFisherQaSmoke(request=fetch){
 const results=[];
 for(const check of checks){
  let response;
  try{
   response=await request(check.url,{
    method:'GET',redirect:'manual',cache:'no-store',credentials:'omit',
    headers:{Accept:'text/html','Cache-Control':'no-cache'},
    signal:AbortSignal.timeout(12000),
   });
   if(response.status!==check.status)throw new Error('Unexpected HTTP status');
   if(check.redirectTo){
    const location=response.headers.get('location');
    if(!location||new URL(location,check.url).href!==check.redirectTo)throw new Error('Unexpected redirect');
   }
   if(check.contains){
    const html=await readLimited(response);
    if(check.contains.some(marker=>!html.includes(marker))||check.excludes?.some(marker=>html.includes(marker)))
     throw new Error('Expected page or safety state not present');
   }
   results.push({check:check.name,status:response.status,passed:true});
  }catch(error){
   const reason=error instanceof Error&&['Unexpected HTTP status','Unexpected redirect','Expected page or safety state not present','Expected an HTML document','HTML response missing','Response exceeded safety bound'].includes(error.message)?error.message:'Request failed';
   results.push({check:check.name,status:response?.status??null,passed:false,reason});
  }finally{
   // Do not read or expose protected response bodies, even if ingress returns 200.
   if(response?.body&&!response.body.locked)await response.body.cancel().catch(()=>{});
  }
 }
 return {scope:'signed-out-fisher-qa-https-smoke',checks:results,passed:results.every(result=>result.passed),
  patientDataAccessed:false,authenticatedFlowVerified:false,clinicalOperationsAuthorized:false,
  paymentsAuthorized:false,productionLaunchAuthorized:false};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.env.FISHER_QA_SMOKE_ACK!=='signed-out-read-only'||process.argv.length!==2){
  console.error('Set FISHER_QA_SMOKE_ACK=signed-out-read-only; no arguments or alternative hosts permitted.');
  process.exitCode=2;
 }else{
  const report=await runFisherQaSmoke();
  console.log(JSON.stringify(report,null,2));
  if(!report.passed)process.exitCode=1;
 }
}
