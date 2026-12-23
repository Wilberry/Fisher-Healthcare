import {describe,it,expect} from 'vitest';
import {bodyErrorStatus,readBoundedText,readBoundedBytes,readJsonText,rejectsCrossOrigin,documentCsp,secureLocalReturn,verifiedOrigin,browserHeaders} from './http-security';
describe('HTTP security primitives',()=>{
 it('stops a chunked stream as soon as the byte limit is exceeded',async()=>{
  let cancelled=false,reads=0;
  const stream=new ReadableStream<Uint8Array<ArrayBuffer>>({pull(c){reads++;c.enqueue(new Uint8Array(6));},
    cancel(){cancelled=true;}});
  await expect(readBoundedBytes({headers:new Headers(),body:stream},10)).rejects.toMatchObject({status:413});
  expect(cancelled).toBe(true);expect(reads).toBeLessThanOrEqual(4);
 });
 it('checks bytes, media type and malformed UTF-8 before parsing',async()=>{
  await expect(readJsonText(new Request('https://fisher.invalid',{method:'POST',body:'{}'}),10)).rejects.toMatchObject({status:415});
  await expect(readBoundedText(new Response('ééé'),5)).rejects.toMatchObject({status:413});
  await expect(readBoundedText(new Response(new Uint8Array([255])),8)).rejects.toMatchObject({status:400});
  await expect(readBoundedBytes(new Response('ok',{headers:{'content-length':'500'}}),8)).rejects.toMatchObject({status:413});
  expect(await readJsonText(new Request('https://fisher.invalid',{method:'POST',headers:{'content-type':'application/json; charset=utf-8'},body:'{}'}),8)).toBe('{}');
  expect(bodyErrorStatus(new Error())).toBe(400);
 });
 it('pins both Origin and request host to a configured trusted origin',()=>{
  const make=(url:string,origin?:string)=>new Request(url,{headers:origin?{origin}:{}});
  expect(rejectsCrossOrigin(make('https://fisher.invalid/account','https://fisher.invalid'),'https://fisher.invalid',false)).toBe(false);
  for(const req of [make('https://attacker.invalid','https://attacker.invalid'),make('https://fisher.invalid','https://attacker.invalid'),make('https://fisher.invalid')])
   expect(rejectsCrossOrigin(req,'https://fisher.invalid',false)).toBe(true);
  expect(rejectsCrossOrigin(make('https://fisher.invalid','https://fisher.invalid'),undefined,false)).toBe(true);
  expect(verifiedOrigin('http://localhost:3000',true)?.origin).toBe('http://localhost:3000');
  expect(verifiedOrigin('http://localhost:3000',false)).toBeNull();
  for(const url of ['https://name:pass@fisher.invalid','https://fisher.invalid/path','https://fisher.invalid/?x=1'])expect(verifiedOrigin(url,false)).toBeNull();
 });
 it('uses only bounded local return paths and a nonce CSP without production unsafe script directives',()=>{
  expect(secureLocalReturn('/book/confirm?quoteId=abc','/account')).toBe('/book/confirm?quoteId=abc');
  for(const url of ['//attacker.invalid','/\\attacker.invalid','https://attacker.invalid','/\n/attacker.invalid','/'+('a'.repeat(301))])expect(secureLocalReturn(url,'/account')).toBe('/account');
  const csp=documentCsp('abcdefghijklmnopqrstuvwx',false);
  expect(csp).toContain("frame-ancestors 'none'");expect(csp).toContain("'strict-dynamic'");expect(csp).not.toContain("'unsafe-eval'");
  expect(csp.split('; ').find(v=>v.startsWith('script-src'))).not.toContain("'unsafe-inline'");
  expect(()=>documentCsp("invalid'; script-src *",false)).toThrow();
  expect(browserHeaders(false,true).find(h=>h.key==='Strict-Transport-Security')?.value).toBe('max-age=31536000');
 });
});
