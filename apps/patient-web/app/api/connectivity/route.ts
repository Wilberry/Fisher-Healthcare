export const dynamic='force-dynamic';

/** A minimal same-origin reachability probe: no credentials, data or writes. */
export function GET(){
  return new Response(null,{status:204,headers:{'Cache-Control':'no-store, max-age=0','X-Content-Type-Options':'nosniff'}});
}
