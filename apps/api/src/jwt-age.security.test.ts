import {createServer} from 'node:http';
import {generateKeyPair,exportJWK,SignJWT} from 'jose';
import {describe,it,expect,vi} from 'vitest';
import {IdentityVerifier} from './identity';

describe('signed identity token freshness',()=>{
 it('accepts valid fixture JWT and rejects future-issued, expired, long-lived and wrong-audience tokens',async()=>{
  const {publicKey,privateKey}=await generateKeyPair('RS256');
  const publicJwk={...await exportJWK(publicKey),kid:'qa',alg:'RS256',use:'sig'};
  const server=createServer((_request,response)=>response.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify({keys:[publicJwk]})));
  await new Promise<void>(resolve=>server.listen(0,'localhost',resolve));
  try{
   const address=server.address();
   if(!address||typeof address==='string')throw new Error('Local fixture unavailable');
   vi.stubEnv('NODE_ENV','test');vi.stubEnv('OIDC_ISSUER','https://identity.example.test');
   vi.stubEnv('OIDC_AUDIENCE','fisher-api');vi.stubEnv('OIDC_JWKS_URI',`http://localhost:${address.port}/jwks`);
   vi.stubEnv('FISHER_ALLOW_HTTP_JWKS_FOR_TESTS','true');
   const verifier=new IdentityVerifier(),now=Math.floor(Date.now()/1000);
   const token=(iat:number,exp:number,audience='fisher-api')=>new SignJWT({amr:['pwd','mfa']})
    .setProtectedHeader({alg:'RS256',kid:'qa'}).setIssuer('https://identity.example.test').setAudience(audience)
    .setSubject('synthetic-staff').setIssuedAt(iat).setExpirationTime(exp).sign(privateKey);
   expect((await verifier.verify('Bearer '+await token(now,now+600))).subject).toBe('synthetic-staff');
   for(const t of [await token(now+120,now+600),await token(now-500,now-30),await token(now,now+3601),await token(now,now+600,'other-api')]){
    await expect(verifier.verify('Bearer '+t)).rejects.toThrow('Invalid or expired identity token');
   }
  }finally{vi.unstubAllEnvs();await new Promise<void>(resolve=>server.close(()=>resolve()));}
 });
});
