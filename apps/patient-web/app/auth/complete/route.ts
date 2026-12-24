import { NextResponse,type NextRequest } from 'next/server';
import { getFisherAuthConfig } from '../../../lib/better-auth-config';
import { fisherAuthRequestUrl } from '../../../lib/better-auth-origin';
import { readSession,safeLocalRedirect } from '../../../lib/patient-auth';

export async function GET(request:NextRequest){
 const config=getFisherAuthConfig();
 const url=config&&fisherAuthRequestUrl(request,config);
 if(!config||!url)return NextResponse.json({error:'Authentication unavailable'},{status:503});
 const next=safeLocalRedirect(url.searchParams.get('next'));
 const session=await readSession();
 const target=session?new URL(next,config.origin):new URL('/sign-in?auth=failed&next='+encodeURIComponent(next),config.origin);
 const response=NextResponse.redirect(target);
 response.headers.set('Cache-Control','private, no-store, max-age=0');
 response.headers.set('Referrer-Policy','no-referrer');
 return response;
}
