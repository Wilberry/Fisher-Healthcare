import { readBoundedText, secureLocalReturn } from '@fisher/auth';
import { isIP } from 'node:net';
import { getFisherAuth } from '../../../../lib/better-auth-server';
import { fisherAuthRequestUrl } from '../../../../lib/better-auth-origin';
import { isFisherQaEmail } from '../../../../lib/better-auth-config';

export const runtime='nodejs';
export const dynamic='force-dynamic';
const ROOT='/api/auth/';
const noStore={'Cache-Control':'private, no-store, max-age=0','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
function reply(value:Record<string,unknown>,status=200,source?:Response){
 const response=Response.json(value,{status,headers:noStore});
 for(const cookie of source?.headers.getSetCookie()??[])response.headers.append('Set-Cookie',cookie);
 if(source?.headers.has('retry-after'))response.headers.set('Retry-After',source.headers.get('retry-after')!);
 return response;
}
const email=(value:unknown)=>typeof value==='string'&&value.length<=320&&/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)?value.trim().toLowerCase():null;
const pass=(value:unknown)=>typeof value==='string'&&value.length>=12&&value.length<=128?value:null;
const text=(value:unknown,limit:number)=>typeof value==='string'&&value.trim().length>0&&value.trim().length<=limit?value.trim():null;
const endpoint=(url:URL)=>url.pathname.startsWith(ROOT)?url.pathname.slice(ROOT.length):'';
const safeNext=(value:unknown)=>secureLocalReturn(typeof value==='string'?value:null,'/account');
function completeUrl(origin:string,next:unknown){return origin+'/auth/complete?next='+encodeURIComponent(safeNext(next));}
function redirectResponse(upstream:Response,origin:string){
 const target=upstream.headers.get('location');
 if(target){
  try{if(new URL(target,origin).origin!==origin)return reply({error:'Authentication redirect rejected'},400);}catch{return reply({error:'Authentication redirect rejected'},400);}
 }
 const headers=new Headers(noStore);
 if(target)headers.set('Location',target);
 for(const cookie of upstream.headers.getSetCookie())headers.append('Set-Cookie',cookie);
 if(!target)return reply({error:'Authentication could not be completed'},upstream.ok?400:upstream.status,upstream);
 return new Response(null,{status:upstream.status,headers});
}
export async function GET(request:Request){
 const service=getFisherAuth();if(!service)return reply({error:'Authentication unavailable'},503);
 const cfg=service.config,url=fisherAuthRequestUrl(request,cfg);
 if(!url||url.search.length>8192)return reply({error:'Invalid request'},400);
 const path=endpoint(url);
 if(path==='jwks'){
  const result=await service.auth.handler(new Request(url,{headers:request.headers}));
  // Only public signing keys are returned; no session header.
  if(!result.ok)return reply({error:'Keys unavailable'},503);
  return new Response(result.body,{status:200,headers:{...noStore,'Content-Type':'application/json'}});
 }
 if(path==='verify-email'){
  if(cfg.qaDirect)return reply({error:'Verification is not required for QA accounts'},404);
  const token=url.searchParams.get('token');if(!token||token.length>4096)return reply({error:'Invalid verification link'},400);
  const clean=new URL(ROOT+'verify-email',cfg.origin);clean.searchParams.set('token',token);clean.searchParams.set('callbackURL',cfg.origin+'/sign-in?auth=verified');
  const result=await service.auth.handler(new Request(clean,{headers:request.headers}));
  const location=result.headers.get('location');
  if(!result.ok&&(!location||new URL(location,cfg.origin).searchParams.has('error'))){
   const response=Response.redirect(cfg.origin+'/sign-in?auth=failed');
   return new Response(null,{status:response.status,headers:{...noStore,Location:cfg.origin+'/sign-in?auth=failed'}});
  }
  return redirectResponse(result,cfg.origin);
 }
 if(/^reset-password\/[A-Za-z0-9_-]{1,256}$/.test(path)){
  url.search='';url.searchParams.set('callbackURL',cfg.origin+'/reset-password');
  return redirectResponse(await service.auth.handler(new Request(url,{headers:request.headers})),cfg.origin);
 }
 if((path==='callback/google'&&cfg.google)||(path==='callback/apple'&&cfg.apple))
  return redirectResponse(await service.auth.handler(new Request(url,{headers:request.headers})),cfg.origin);
 return reply({error:'Not found'},404);
}
export async function POST(request:Request){
 const service=getFisherAuth();if(!service)return reply({error:'Authentication unavailable'},503);
 const cfg=service.config,url=fisherAuthRequestUrl(request,cfg);
 if(!url)return reply({error:'Invalid request'},400);
 const path=endpoint(url);
 if(path==='callback/apple'&&cfg.apple){
  if(request.headers.get('origin')!=='https://appleid.apple.com')return reply({error:'Invalid callback'},403);
  try{
   const body=await readBoundedText(request,16384);
   return redirectResponse(await service.auth.handler(new Request(url,{method:'POST',headers:request.headers,body})),cfg.origin);
  }catch{return reply({error:'Invalid callback'},400);}
 }
 if(!['sign-up/email','sign-in/email','sign-in/social','request-password-reset','reset-password','send-verification-email'].includes(path))return reply({error:'Not found'},404);
 if(request.headers.get('origin')!==cfg.origin)return reply({error:'Origin verification failed'},403);
 if(!cfg.local&&!isIP(request.headers.get('x-fisher-client-ip')??''))return reply({error:'Authentication unavailable'},503);
 if(request.headers.get('content-type')?.split(';')[0]!=='application/json')return reply({error:'JSON required'},415);
 let body:Record<string,unknown>;
 try{const parsed:unknown=JSON.parse(await readBoundedText(request,8192));if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw Error();body=parsed as Record<string,unknown>;}catch{return reply({error:'Invalid request'},400);}
 let data:Record<string,unknown>;
 const address=email(body.email);
 const password=pass(body.password),next=safeNext(body.next);
 if(cfg.qaDirect&&['sign-up/email','sign-in/email','request-password-reset','send-verification-email'].includes(path)&&(!address||!isFisherQaEmail(address)))return reply({error:'Use an @example.test email address on QA.'},400);
 if(cfg.qaDirect&&path==='send-verification-email')return reply({error:'Verification is not required for QA accounts'},404);
 switch(path){
  case 'sign-up/email':{
   if(!cfg.registration)return reply({error:'Registration unavailable'},503);
   const first=text(body.firstName,80),last=text(body.lastName,80);
   if(!first||!last||!address||!password||password!==body.confirmPassword||(!cfg.qaDirect&&body.acceptTerms!==true))return reply({error:cfg.qaDirect?'Please complete all registration fields.':'Please complete all registration fields and accept the terms.'},400);
   data={name:first+' '+last,email:address,password,callbackURL:cfg.origin+'/sign-in?auth=verified'};break;
  }
  case 'sign-in/email':
   if(!address||!password)return reply({error:'Incorrect email or password.'},400);
   data={email:address,password,rememberMe:body.rememberMe===true,callbackURL:completeUrl(cfg.origin,next)};break;
  case 'sign-in/social':{
   const provider=body.provider;
   if(!(provider==='google'&&cfg.google)&&!(provider==='apple'&&cfg.apple))return reply({error:'Provider unavailable'},503);
   const register=body.register===true;
   if(register&&(!cfg.registration||body.acceptTerms!==true))return reply({error:'Please accept the terms before registering.'},400);
   data={provider,requestSignUp:register,callbackURL:completeUrl(cfg.origin,next),errorCallbackURL:cfg.origin+'/sign-in?auth=failed',disableRedirect:true};break;
  }
  case 'request-password-reset':
   if(!address)return reply({error:'Enter a valid email address.'},400);
   data={email:address,redirectTo:cfg.origin+'/reset-password'};break;
  case 'send-verification-email':
   if(!address)return reply({error:'Enter a valid email address.'},400);
   data={email:address,callbackURL:cfg.origin+'/sign-in?auth=verified'};break;
  case 'reset-password':{
   const token=text(body.token,4096);
   if(!password||password!==body.confirmPassword||!token)return reply({error:'Enter matching passwords of at least 12 characters.'},400);
   data={newPassword:password,token};break;
  }
  default:return reply({error:'Not found'},404);
 }
 try{
  const headers=new Headers(request.headers);headers.delete('content-length');
  if(cfg.local)headers.set('x-fisher-client-ip','127.0.0.1');
  const upstream=await service.auth.handler(new Request(new URL(ROOT+path,cfg.origin),{method:'POST',headers,body:JSON.stringify(data)}));
  if(upstream.status===429)return reply({error:'Too many attempts. Please try again later.'},429,upstream);
  if(!upstream.ok){
   // Verification, registration and recovery requests never distinguish known email addresses.
   if(['sign-up/email','request-password-reset','send-verification-email'].includes(path)&&upstream.status<500)return reply({ok:true},200,upstream);
   const error=path==='sign-in/email'?(cfg.qaDirect?'Incorrect email or password.':'Could not sign in. Check your email verification and password.'):path==='reset-password'?'The password reset could not be completed. Request a new link.':'Authentication could not be completed.';
   return reply({error},upstream.status,upstream);
  }
  if(path==='sign-in/social'){
   const result:unknown=await upstream.json();
   const raw=result&&typeof result==='object'&&'url' in result?result.url:null;
   if(typeof raw!=='string')return reply({error:'Provider unavailable'},503);
   const target=new URL(raw);
   if(target.protocol!=='https:'||!['accounts.google.com','appleid.apple.com'].includes(target.hostname))return reply({error:'Provider redirect rejected'},400);
   return reply({ok:true,url:target.toString()},200,upstream);
  }
  // Do not forward Better Auth's JSON session token, user object or JWT response header.
  return reply({ok:true,...(path==='sign-in/email'?{url:completeUrl(cfg.origin,next)}:{})},200,upstream);
 }catch{return reply({error:'Authentication unavailable'},503);}
}
