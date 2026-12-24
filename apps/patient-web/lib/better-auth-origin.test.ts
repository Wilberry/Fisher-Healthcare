import {describe,expect,it} from 'vitest';
import {fisherAuthRequestUrl} from './better-auth-origin';
const origin='https://qa.fisher.example.test',host=new URL(origin).host;
const config={origin,local:false,trustProxy:true};
const internal='https://0.0.0.0:3000/api/auth/jwks?test=1';
const headers={'host':host,'x-forwarded-host':host,'x-forwarded-proto':'https','x-fisher-forwarded-origin':origin};
describe('explicit private ingress canonical origin',()=>{
 it('keeps direct configured origins and canonicalizes a fully attested bind-host URL',()=>{
  expect(fisherAuthRequestUrl(new Request(origin+'/api/auth/jwks'),config)?.href).toBe(origin+'/api/auth/jwks');
  expect(fisherAuthRequestUrl(new Request(internal,{headers}),config)?.href).toBe(origin+'/api/auth/jwks?test=1');
 });
 it('rejects unconfigured proxy and synthetic proxy overrides',()=>{
  expect(fisherAuthRequestUrl(new Request(internal,{headers}),{...config,trustProxy:false})).toBeNull();
  expect(fisherAuthRequestUrl(new Request(internal,{headers}),{...config,local:true})).toBeNull();
 });
 it.each(['host','x-forwarded-host','x-forwarded-proto','x-fisher-forwarded-origin'])('requires exact %s set by private ingress',name=>{
  const changed=new Headers(headers);changed.delete(name);
  expect(fisherAuthRequestUrl(new Request(internal,{headers:changed}),config)).toBeNull();
  changed.set(name,'attacker.example.test');
  expect(fisherAuthRequestUrl(new Request(internal,{headers:changed}),config)).toBeNull();
 });
 it('keeps the configured origin even with a double-slash pathname',()=>{
  const result=fisherAuthRequestUrl(new Request('https://0.0.0.0:3000//attacker.example.test/a',{headers}),config);
  expect(result?.origin).toBe(origin);
 });
});
