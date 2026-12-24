import { NextResponse, type NextRequest } from 'next/server';
import { betterAuthSelected, getFisherAuthConfig } from '../../../lib/better-auth-config';
import { authCookieOptions, cookieNames, crossSiteRequest } from '../../../lib/patient-auth';
export async function POST(request:NextRequest){
 if(crossSiteRequest(request))return NextResponse.json({error:'Origin verification failed'},{status:403});
 const response=NextResponse.redirect(new URL('/account?auth=signed_out',getFisherAuthConfig()?.origin??request.url),303);
 response.cookies.set(cookieNames().session,'',{...authCookieOptions(0),expires:new Date(0)});
 response.cookies.set(cookieNames().pending,'',{...authCookieOptions(0),expires:new Date(0)});
 if(betterAuthSelected()){
  const {getFisherAuth}=await import('../../../lib/better-auth-server');
  const service=getFisherAuth();if(!service)return NextResponse.json({error:'Sign-out unavailable'},{status:503});
  try{
   const upstream=await service.auth.handler(new Request(service.config.origin+'/api/auth/sign-out',{method:'POST',headers:{cookie:request.headers.get('cookie')??'',origin:service.config.origin,'content-type':'application/json'},body:'{}'}));
   if(!upstream.ok)return NextResponse.json({error:'Sign-out could not be completed. Please retry.'},{status:503});
   for(const cookie of upstream.headers.getSetCookie())response.headers.append('Set-Cookie',cookie);
  }catch{return NextResponse.json({error:'Sign-out could not be completed. Please retry.'},{status:503});}
 }
 response.headers.set('Clear-Site-Data','"cache", "storage"');
 response.headers.set('Cache-Control','private, no-store');
 return response;
}
