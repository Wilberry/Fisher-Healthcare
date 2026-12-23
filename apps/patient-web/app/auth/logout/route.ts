import { NextResponse, type NextRequest } from 'next/server';
import { authCookieOptions, cookieNames, crossSiteRequest } from '../../../lib/patient-auth';
export async function POST(request:NextRequest){
 if(crossSiteRequest(request))return NextResponse.json({error:'Origin verification failed'},{status:403});
 const response=NextResponse.redirect(new URL('/account?auth=signed_out',request.url),303);
 response.cookies.set(cookieNames().session,'',{...authCookieOptions(0),expires:new Date(0)});
 response.cookies.set(cookieNames().pending,'',{...authCookieOptions(0),expires:new Date(0)});
 response.headers.set('Clear-Site-Data','"cache", "storage"');
 response.headers.set('Cache-Control','private, no-store');
 return response;
}
