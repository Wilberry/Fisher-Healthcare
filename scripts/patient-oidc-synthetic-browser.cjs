// Disposable identity-provider fixture, never a real authentication service.
// Requires built workspace packages, PostgreSQL fisher_test on loopback, and Playwright.
const assert=require('node:assert/strict');
const { createServer }=require('node:http');
const net=require('node:net');
const { createHash,randomBytes }=require('node:crypto');
const { generateKeyPair,exportJWK,SignJWT }=require('../apps/patient-web/node_modules/jose');
const { Pool }=require('../apps/api/node_modules/pg');
const { spawn }=require('node:child_process');
const path=require('node:path');
const fs=require('node:fs');
const { chromium }=require('playwright');
const root=path.resolve(__dirname,'..');
const logDir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'fisher-auth-browser-'));
const app='http://localhost:33000', provider='http://localhost:33001', api='http://localhost:33002', issuer='https://synthetic-only.example.test';
const client='patient-only-test',audience='fisher-api';
const password='synthetic-only-Passphrase-1234',email='synthetic-qa@example.test',subject='qa-patient-'+randomBytes(10).toString('hex');
const env={PATH:process.env.PATH,HOME:process.env.HOME,TMPDIR:process.env.TMPDIR,DATABASE_URL:process.env.DATABASE_URL,FISHER_ACCOUNT_DATABASE_URL:process.env.DATABASE_URL,FISHER_ACCOUNT_ACCESS_MODE:'enabled',FISHER_PHASE2_BOOKING_MODE:'',FISHER_AUTH_ALLOW_LOOPBACK_HTTP:'synthetic-only',FISHER_ALLOW_HTTP_JWKS_FOR_TESTS:'true',FISHER_WEB_ORIGIN:app,FISHER_API_SERVER_URL:api,OIDC_ISSUER:issuer,OIDC_JWKS_URI:provider+'/jwks',OIDC_AUDIENCE:audience,FISHER_OIDC_CLIENT_ID:client,FISHER_OIDC_AUTHORIZATION_URL:provider+'/authorize',FISHER_OIDC_TOKEN_URL:provider+'/token',FISHER_OIDC_REDIRECT_URI:app+'/auth/callback',FISHER_OIDC_REGISTRATION_MODE:'prompt-create',FISHER_OIDC_SOCIAL_PARAMETER:'connection',FISHER_OIDC_GOOGLE_CONNECTION:'google-synthetic',FISHER_OIDC_APPLE_CONNECTION:'apple-synthetic',FISHER_WEB_SESSION_KEY:randomBytes(32).toString('base64url'),NEXT_TELEMETRY_DISABLED:'1'};
const dbUrl=new URL(process.env.DATABASE_URL||'postgresql://invalid.invalid/invalid');
if(process.env.FISHER_SYNTHETIC_BROWSER_ACK!=='synthetic-only'||process.env.FISHER_DISPOSABLE_DB_ACK!=='disposable-test-only'||!['localhost','127.0.0.1'].includes(dbUrl.hostname)||dbUrl.pathname!=='/fisher_test')throw Error('Disposable loopback test database and explicit synthetic-only acknowledgement required');
const txs=new Map(), codes=new Map(), accounts=new Map();
const digest=v=>createHash('sha256').update(v).digest('base64url');
const esc=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
async function main(){
 for(const port of [33000,33001,33002]){
  const probe=net.createServer();
  await new Promise((resolve,reject)=>{probe.once('error',reject);probe.listen(port,'localhost',()=>probe.close(resolve));});
 }
 const {publicKey,privateKey}=await generateKeyPair('RS256');
 const jwk={...await exportJWK(publicKey),kid:'synthetic-qa',alg:'RS256'};
 const json=(res,v,status=200)=>{res.statusCode=status;res.setHeader('Content-Type','application/json');res.end(JSON.stringify(v));};
 const redirect=(res,u)=>{res.statusCode=303;res.setHeader('Location',u);res.end();};
 const server=createServer(async(req,res)=>{
  try {
   const url=new URL(req.url,provider);
   if(url.pathname==='/jwks')return json(res,{keys:[jwk]});
   if(url.pathname==='/authorize'){
    const p=url.searchParams;
    assert.equal(p.get('client_id'),client);assert.equal(p.get('redirect_uri'),app+'/auth/callback');assert.equal(p.get('code_challenge_method'),'S256');assert.equal(p.get('response_type'),'code');
    const id=randomBytes(16).toString('hex');txs.set(id,Object.fromEntries(p));
    const reg=p.get('prompt')==='create';
    res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>Synthetic QA identity</title><h1>'+(reg?'Synthetic registration':'Synthetic login')+'</h1><form action="/submit" method="post"><input type="hidden" name="tx" value="'+esc(id)+'"><label>Email <input type="email" name="email" required></label><label>Password <input type="password" name="password" required></label><button>'+(reg?'Register synthetic account':'Sign in synthetic account')+'</button></form>');return;
   }
   let b='';for await(const chunk of req)b+=chunk;
   const p=new URLSearchParams(b);
   if(url.pathname==='/submit'){
    const tx=txs.get(p.get('tx'));if(!tx)return json(res,{},400);txs.delete(p.get('tx'));
    const callback=new URL(tx.redirect_uri);callback.searchParams.set('state',tx.state);
    const address=p.get('email'), pass=p.get('password');
    if(tx.prompt==='create'&&address===email&&pass===password)accounts.set(address,{subject,hash:digest(pass)});
    const identity=accounts.get(address);
    if(!identity||identity.hash!==digest(pass??'')){callback.searchParams.set('error','access_denied');return redirect(res,callback.toString());}
    const code=randomBytes(18).toString('hex');codes.set(code,{tx,subject:identity.subject,email:address});callback.searchParams.set('code',code);return redirect(res,callback.toString());
   }
   if(url.pathname==='/token'){
    const record=codes.get(p.get('code'));if(!record)return json(res,{},400);
    codes.delete(p.get('code'));
    if(digest(p.get('code_verifier')??'')!==record.tx.code_challenge||p.get('client_id')!==client||p.get('redirect_uri')!==app+'/auth/callback')return json(res,{},400);
    const make=(aud,claims)=>new SignJWT(claims).setProtectedHeader({alg:'RS256',kid:'synthetic-qa'}).setIssuer(issuer).setAudience(aud).setSubject(record.subject).setIssuedAt().setExpirationTime('10m').sign(privateKey);
    const shared={email:record.email,email_verified:true,azp:client};
    return json(res,{token_type:'Bearer',id_token:await make(client,{...shared,nonce:record.tx.nonce}),access_token:await make(audience,shared)});
   }
   return json(res,{},404);
  }catch(e){console.error('fixture error',e.message);return json(res,{},500);}
 });
 await new Promise(resolve=>server.listen(33001,resolve));
 const pool=new Pool({connectionString:process.env.DATABASE_URL});
 assert.equal((await pool.query('SELECT current_database() AS name')).rows[0].name,'fisher_test');
 const logs=[];
 function child(name,args,extra,cwd){
  const log=fs.openSync(path.join(logDir,name+'.log'),'w');
  const p=spawn(process.execPath,args,{cwd,env:{...env,...extra},stdio:['ignore',log,log]});fs.closeSync(log);logs.push(p);return p;
 }
 child('api-qa',[path.join(root,'apps/api/dist/main.js')],{NODE_ENV:'test',PORT:'33002',FISHER_API_BIND_HOST:'localhost'},root);
 child('web-qa',[path.join(root,'apps/patient-web/node_modules/next/dist/bin/next'),'dev','-p','33000','-H','localhost'],{NODE_ENV:'development'},path.join(root,'apps/patient-web'));
 let browser;
 try{
  for(const url of [api+'/api/v1/health',app+'/register']){
   let ok=false;for(let i=0;i<60;i++){try{const r=await fetch(url);if(r.ok){ok=true;break}}catch{}await new Promise(r=>setTimeout(r,1000));}assert.ok(ok,'ready '+url);
  }
   const executablePath=process.env.FISHER_CHROMIUM_EXECUTABLE;
  browser=await chromium.launch({...(executablePath?{executablePath}:{}),args:['--no-sandbox','--disable-dev-shm-usage'],headless:true});
  const ctx=await browser.newContext({viewport:{width:390,height:820}}),page=await ctx.newPage();
  const wait=pathname=>page.waitForURL(u=>u.pathname===pathname,{timeout:30000});
  await page.goto(app+'/register');await page.getByRole('link',{name:'Create account securely'}).click();await wait('/authorize');
  await page.getByLabel('Email').fill(email);await page.getByLabel('Password').fill(password);await page.getByRole('button',{name:'Register synthetic account'}).click();await wait('/account');
  await page.getByRole('button',{name:'Sign out'}).waitFor({timeout:30000});
  assert.equal((await pool.query('SELECT id FROM users WHERE identity_subject=$1',[subject])).rowCount,1);
  console.log('PASS registration -> authorization code -> actual API -> PostgreSQL account -> signed-in portal');
  await page.reload();await page.getByRole('button',{name:'Sign out'}).waitFor();
  console.log('PASS session retained after reload');
  await page.getByRole('button',{name:'Sign out'}).click();await page.getByRole('link',{name:'Sign in securely'}).waitFor();
  assert.ok(!(await ctx.cookies()).some(c=>c.name==='fisher_patient_session'&&c.value));
  console.log('PASS local logout clears session');
  await page.getByRole('link',{name:'Sign in securely'}).click();await page.getByRole('link',{name:'Continue to secure sign-in'}).click();await wait('/authorize');
  await page.getByLabel('Email').fill(email);await page.getByLabel('Password').fill('synthetic-wrong');await page.getByRole('button',{name:'Sign in synthetic account'}).click();await wait('/sign-in');
  await page.getByText('We couldn’t complete account access.').waitFor();assert.ok(!(await ctx.cookies()).some(c=>c.name==='fisher_patient_session'&&c.value));
  console.log('PASS wrong password returns safe retry on login screen without session');
  await page.getByRole('link',{name:'Continue to secure sign-in'}).click();await wait('/authorize');
  await page.getByLabel('Email').fill(email);await page.getByLabel('Password').fill(password);await page.getByRole('button',{name:'Sign in synthetic account'}).click();await wait('/account');await page.getByRole('button',{name:'Sign out'}).waitFor();
  assert.equal((await pool.query('SELECT id FROM users WHERE identity_subject=$1',[subject])).rowCount,1);
  console.log('PASS repeat login uses same account, no duplicate');
  assert.equal((await pool.query('SELECT r.id FROM patient_relationships r JOIN users u ON r.user_id=u.id WHERE identity_subject=$1',[subject])).rowCount,0);
  console.log('PASS no clinical or staff permission granted');
  await page.getByRole('button',{name:'Sign out'}).click();await page.getByRole('link',{name:'Sign in securely'}).waitFor();
  for(const [label,connection] of [['Google','google-synthetic'],['Apple','apple-synthetic']]){
   await page.goto(app+'/sign-in');
   await page.getByRole('link',{name:'Continue with '+label}).click();await wait('/authorize');
   assert.equal(new URL(page.url()).searchParams.get('connection'),connection);
   console.log('PASS '+label+' button selects configured synthetic provider connection (not real social login)');
  }
  await page.goto(app+'/sign-in');await page.getByRole('link',{name:'Forgot password?'}).click();await wait('/forgot-password');
  await page.getByRole('link',{name:'Continue to password recovery'}).click();await wait('/authorize');
  console.log('PASS recovery handoff reaches synthetic identity service (not real reset email)');

 }finally{await browser?.close();await pool.end();for(const p of logs)p.kill('SIGTERM');await new Promise(resolve=>server.close(resolve));}
}
main().catch(e=>{console.error(e);console.error('Synthetic logs: '+logDir);process.exitCode=1;});
