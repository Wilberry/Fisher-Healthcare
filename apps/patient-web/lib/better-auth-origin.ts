import type { FisherAuthConfig } from './better-auth-config';

/** Next's internal request URL can contain its bind host and port behind TLS.
 * Only the private, explicitly configured Fisher ingress may canonicalize it.
 * The gateway overwrites these headers, and the web runtime is not exposed
 * directly. The configured origin is still the only origin used for redirects,
 * provider callbacks and POST Origin comparisons. */
export function fisherAuthRequestUrl(request:Pick<Request,'url'|'headers'>,config:Pick<FisherAuthConfig,'origin'|'local'|'trustProxy'>):URL|null{
 try{
  const incoming=new URL(request.url),expected=new URL(config.origin);
  if(incoming.origin===expected.origin)return incoming;
  if(config.local||!config.trustProxy||expected.protocol!=='https:'||
   !['http:','https:'].includes(incoming.protocol)||
   request.headers.get('host')!==expected.host||
   request.headers.get('x-forwarded-host')!==expected.host||
   request.headers.get('x-forwarded-proto')!=='https'||
   request.headers.get('x-fisher-forwarded-origin')!==expected.origin)return null;
  expected.pathname=incoming.pathname;expected.search=incoming.search;
  return expected;
 }catch{return null;}
}
