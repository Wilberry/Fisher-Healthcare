import { NextResponse, type NextRequest } from 'next/server';
import { documentCsp } from '@fisher/auth';

/** Fresh per-document nonce. No auth data or secrets enter middleware. */
export function middleware(request:NextRequest){
  const nonce=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))));
  const csp=documentCsp(nonce,process.env.NODE_ENV!=='production');
  const headers=new Headers(request.headers);
  headers.set('Content-Security-Policy',csp);
  const response=NextResponse.next({request:{headers}});
  response.headers.set('Content-Security-Policy',csp);
  response.headers.set('Cache-Control','private, no-store, max-age=0');
  return response;
}
export const config={
  matcher:['/((?!_next/static|_next/image|api/|auth/|favicon.ico|icon.svg|field-icon.svg|manifest.webmanifest|images/).*)']
};
