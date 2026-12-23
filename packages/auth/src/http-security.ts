/** Browser-neutral HTTP security primitives, shared by all three BFFs and API. */
export class BodyReadError extends Error {
  constructor(readonly status: 400|413|415) { super('Request body rejected'); this.name='BodyReadError'; }
}
type BodySource = Pick<Request,'headers'|'body'>;

/** Bound streams before allocation, including chunked requests and decompressed responses. */
export async function readBoundedBytes(source:BodySource, limit:number):Promise<Uint8Array<ArrayBuffer>> {
  const declared=source.headers.get('content-length');
  if(declared!==null&&(!/^\d+$/.test(declared)||!Number.isSafeInteger(Number(declared))))
    throw new BodyReadError(400);
  if(declared!==null&&Number(declared)>limit)throw new BodyReadError(413);
  if(!source.body)return new Uint8Array();
  const reader=source.body.getReader();
  const output=new Uint8Array(limit);
  let written=0;
  try{
    for(;;){
      const chunk=await reader.read();
      if(chunk.done)break;
      if(written+chunk.value.byteLength>limit){
        void reader.cancel('Body size limit exceeded').catch(()=>{});
        throw new BodyReadError(413);
      }
      output.set(chunk.value,written);
      written+=chunk.value.byteLength;
    }
  }catch(error){
    if(error instanceof BodyReadError)throw error;
    throw new BodyReadError(400);
  }finally{reader.releaseLock();}
  return output.subarray(0,written);
}
export async function readBoundedText(source:BodySource,limit:number):Promise<string>{
  const bytes=await readBoundedBytes(source,limit);
  try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes);}
  catch{throw new BodyReadError(400);}
}
export async function readJsonText(source:BodySource,limit:number):Promise<string>{
  if(source.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()!=='application/json')
    throw new BodyReadError(415);
  return readBoundedText(source,limit);
}
export function bodyErrorStatus(error:unknown):400|413|415 {
  return error instanceof BodyReadError?error.status:400;
}
export function bodyErrorMessage(error:unknown):string {
  const status=bodyErrorStatus(error);
  return status===413?'Request exceeds permitted size':status===415?'JSON required':'Invalid request';
}

export function verifiedOrigin(raw:string|undefined,allowLoopback:boolean):URL|null{
  if(!raw)return null;
  try{
    const url=new URL(raw);
    if(url.username||url.password||url.hash||url.search||url.pathname!=='/')return null;
    if(url.protocol==='https:'||(allowLoopback&&url.protocol==='http:'&&
      ['localhost','127.0.0.1'].includes(url.hostname)))return url;
  }catch{/* fail closed */}
  return null;
}
export function rejectsCrossOrigin(request:Pick<Request,'headers'|'url'>,
  configured:string|undefined,allowLoopback:boolean):boolean{
  const trusted=verifiedOrigin(configured,allowLoopback);
  if(!trusted)return true;
  try{return request.headers.get('origin')!==trusted.origin||new URL(request.url).origin!==trusted.origin;}
  catch{return true;}
}
export function secureLocalReturn(raw:string|null|undefined,fallback:string):string{
  if(!raw||raw.length>300||!raw.startsWith('/')||raw.startsWith('//')||
    raw.includes('\\')||[...raw].some(ch=>ch.charCodeAt(0)<32||ch.charCodeAt(0)===127))return fallback;
  try{
    const trusted='https://fisher.invalid';
    const resolved=new URL(raw,trusted);
    return resolved.origin===trusted?raw:fallback;
  }catch{return fallback;}
}
export function documentCsp(nonce:string,development:boolean):string{
  if(!/^[A-Za-z0-9+/]{24}$/.test(nonce))throw new Error('Invalid CSP nonce');
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development?" 'unsafe-eval'":''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src 'self'${development?' ws: wss:':''}`,
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    "frame-src 'none'",
    "form-action 'self'",
    "manifest-src 'self'",
    "worker-src 'self' blob:"
  ].join('; ');
}
export function browserHeaders(field:boolean,production:boolean):{key:string;value:string}[]{
  return [
    {key:'X-Content-Type-Options',value:'nosniff'},
    {key:'X-Frame-Options',value:'DENY'},
    {key:'Referrer-Policy',value:'same-origin'},
    {key:'Permissions-Policy',value:field?'camera=(self), geolocation=(self), microphone=()':'camera=(), microphone=(), geolocation=()'},
    ...(production?[{key:'Strict-Transport-Security',value:'max-age=31536000'}]:[])
  ];
}
