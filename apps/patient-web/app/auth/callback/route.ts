import { NextResponse, type NextRequest } from 'next/server';
import { authCookieOptions, cookieNames, exchangeCode, loginConfig, patientLoginAvailable, unseal, seal, safeLocalRedirect, provisionPatientAccount } from '../../../lib/patient-auth';
export async function GET(request:NextRequest){
 const cfg=loginConfig();
 if(!cfg||!patientLoginAvailable()||request.nextUrl.origin!==cfg.origin)return NextResponse.json({error:'Patient sign-in unavailable'},{status:503});
 const encrypted=request.cookies.get(cookieNames().pending)?.value;
 const pending=unseal(encrypted);
 const failed=()=>{
  const path=pending?.type==='pending'&&pending.intent==='register'?'/register':'/sign-in';
  const target=new URL(path,cfg.origin);
  target.searchParams.set('auth','failed');
  if(pending?.type==='pending')target.searchParams.set('next',safeLocalRedirect(pending.next));
  const response=NextResponse.redirect(target);
  response.headers.set('Cache-Control','private, no-store, max-age=0');
  response.headers.set('Referrer-Policy','no-referrer');
  return response;
 };
 const state=request.nextUrl.searchParams.get('state');
 const code=request.nextUrl.searchParams.get('code');
 if(pending?.type!=='pending' || !state || state!==pending.state || !code || code.length>4096){
  const response=failed();
  response.cookies.set(cookieNames().pending,'',{...authCookieOptions(0),expires:new Date(0)});
  return response;
 }
 try{
  const session=await exchangeCode(code,pending);
  const encryptedSession=seal(session);
  // Browser cookie limits must fail closed rather than provision a session that cannot persist.
  if(encryptedSession.length>3800)throw new Error('Session exceeds browser cookie limit');
  await provisionPatientAccount(session.accessToken);
  const destination=new URL(safeLocalRedirect(pending.next),cfg.origin);
  const response=NextResponse.redirect(destination);
  response.headers.set('Cache-Control','private, no-store, max-age=0');
  response.headers.set('Referrer-Policy','no-referrer');
  response.cookies.set(cookieNames().pending,'',{...authCookieOptions(0),expires:new Date(0)});
  response.cookies.set(cookieNames().session,encryptedSession,
   authCookieOptions(Math.max(1,Math.min(3600,session.expires-Math.floor(Date.now()/1000)))));
  return response;
 }catch{
  const response=failed();
  response.cookies.set(cookieNames().pending,'',{...authCookieOptions(0),expires:new Date(0)});
  response.cookies.set(cookieNames().session,'',{...authCookieOptions(0),expires:new Date(0)});
  return response;
 }
}
