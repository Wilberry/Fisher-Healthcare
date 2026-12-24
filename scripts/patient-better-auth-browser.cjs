// Actual Better Auth + Fisher API + disposable PostgreSQL + local synthetic SMTP.
// Run only with FISHER_DISPOSABLE_DB_ACK and FISHER_SYNTHETIC_BROWSER_ACK set,
// all reviewed migrations applied, workspace builds, Playwright and Chromium.
const assert=require('node:assert/strict');
const net=require('node:net');
const {randomBytes}=require('node:crypto');
const {Pool}=require('../apps/api/node_modules/pg');
const {spawn}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {chromium}=require('playwright');
const base=Number(process.env.FISHER_SYNTHETIC_BROWSER_PORT_BASE||33000);
if(!Number.isInteger(base)||base<1024||base>65532)throw Error('Invalid synthetic port range');
const journey=process.env.FISHER_SYNTHETIC_PATIENT_JOURNEY_ACK==='synthetic-only';
const root=path.resolve(__dirname,'..'), app='http://localhost:'+base,api='http://localhost:'+(base+2),smtp='smtp://127.0.0.1:'+(base+3);
const db=new URL(process.env.DATABASE_URL||'postgresql://invalid.invalid/invalid');
if(process.env.FISHER_DISPOSABLE_DB_ACK!=='disposable-test-only'||process.env.FISHER_SYNTHETIC_BROWSER_ACK!=='synthetic-only'||!['localhost','127.0.0.1'].includes(db.hostname)||db.pathname!=='/fisher_test')throw Error('Disposable loopback fisher_test database required');
const logDir=fs.mkdtempSync(path.join(os.tmpdir(),'fisher-better-auth-qa-'));
const email='synthetic-'+randomBytes(6).toString('hex')+'@example.test';
const pass='Synthetic-Only-Password-1234!',newPass='Synthetic-Only-New-Password-4567!';
const messages=[];
const server=net.createServer(socket=>{
 socket.setEncoding('utf8');socket.write('220 localhost Fisher synthetic SMTP\r\n');
 let buf='',data=false,lines=[];
 socket.on('data',chunk=>{
  buf+=chunk;
  for(;;){
   const end=buf.indexOf('\r\n');if(end<0)break;
   const line=buf.slice(0,end);buf=buf.slice(end+2);
   if(data){
    if(line==='.') {data=false;messages.push(lines.join('\r\n'));lines=[];socket.write('250 queued synthetic message\r\n');}
    else lines.push(line.startsWith('..')?line.slice(1):line);
    continue;
   }
   const command=line.split(' ')[0].toUpperCase();
   if(command==='EHLO')socket.write('250-localhost\r\n250 8BITMIME\r\n');
   else if(command==='HELO'||command==='MAIL'||command==='RCPT'||command==='RSET'||command==='NOOP')socket.write('250 OK\r\n');
   else if(command==='DATA'){data=true;socket.write('354 End with dot\r\n');}
   else if(command==='QUIT'){socket.end('221 Bye\r\n');}
   else socket.write('502 Unsupported synthetic command\r\n');
  }
 });
});
function decoded(raw){return raw.replace(/=\r\n/g,'').replace(/=([0-9A-F]{2})/g,(_,hex)=>String.fromCharCode(parseInt(hex,16)));}
async function findLink(kind){
 for(let i=0;i<80;i++){
  for(const raw of messages.slice().reverse()){
   const msg=decoded(raw);if(!msg.includes(email))continue;
   const url=msg.match(new RegExp(app+'\\/api\\/auth\\/'+(kind==='verify'?'verify-email\\?':'reset-password\\/')+'[^\\s<>]+'));
   if(url)return url[0];
  }
  await new Promise(r=>setTimeout(r,250));
 }
 throw Error('Synthetic '+kind+' email was not received');
}
async function main(){
 for(const port of [base,base+2,base+3]){
  const probe=net.createServer();await new Promise((resolve,reject)=>{probe.once('error',reject);probe.listen(port,'localhost',()=>probe.close(resolve));});
 }
 const pool=new Pool({connectionString:db.toString()});
 assert.equal((await pool.query('SELECT current_database() AS name')).rows[0].name,'fisher_test');
 const suffix=randomBytes(6).toString('hex'),identityRole='identity_qa_'+suffix,writerRole='account_qa_'+suffix,sessionRole='session_qa_'+suffix;
 // Disposable DB only. Exercise separate least-privilege roles, not a shared production account.
 await pool.query('CREATE ROLE '+identityRole+' LOGIN');
 await pool.query('GRANT USAGE ON SCHEMA fisher_identity TO '+identityRole);
 await pool.query('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA fisher_identity TO '+identityRole);
 await pool.query('CREATE ROLE '+writerRole+' LOGIN');
 await pool.query('GRANT USAGE ON SCHEMA public TO '+writerRole);
 await pool.query('GRANT SELECT (id,identity_subject,email,updated_at), INSERT (identity_subject,email), UPDATE (email,updated_at) ON users TO '+writerRole);
 await pool.query('CREATE ROLE '+sessionRole+' LOGIN');
 await pool.query('GRANT USAGE ON SCHEMA fisher_identity TO '+sessionRole);
 await pool.query('GRANT SELECT ON fisher_identity.active_patient_session TO '+sessionRole);
 const roleUrl=role=>{const url=new URL(db);url.username=role;url.password='';return url.toString()};
 const env={PATH:process.env.PATH,HOME:process.env.HOME,TMPDIR:process.env.TMPDIR,DATABASE_URL:db.toString(),FISHER_ACCOUNT_DATABASE_URL:roleUrl(writerRole),FISHER_BETTER_AUTH_DATABASE_URL:roleUrl(identityRole),FISHER_BETTER_AUTH_SESSION_DATABASE_URL:roleUrl(sessionRole),
  FISHER_PATIENT_AUTH_PROVIDER:'better-auth',FISHER_ACCOUNT_ACCESS_MODE:'enabled',FISHER_AUTH_PUBLIC_REGISTRATION:'enabled',FISHER_AUTH_ALLOW_LOOPBACK_HTTP:'synthetic-only',FISHER_ALLOW_HTTP_JWKS_FOR_TESTS:'true',FISHER_WEB_ORIGIN:app,FISHER_API_SERVER_URL:api,
  FISHER_BETTER_AUTH_SECRET:randomBytes(32).toString('base64url'),FISHER_BETTER_AUTH_ISSUER:app+'/api/auth',FISHER_BETTER_AUTH_JWKS_URI:app+'/api/auth/jwks',
  FISHER_AUTH_SMTP_URL:smtp,FISHER_AUTH_MAIL_FROM:'accounts@example.test',FISHER_AUTH_TERMS_VERSION:'synthetic-qa',FISHER_AUTH_TERMS_URL:'/policies/booking',FISHER_AUTH_PRIVACY_URL:'/policies/booking',NEXT_TELEMETRY_DISABLED:'1',...(journey?{FISHER_PHASE2_BOOKING_MODE:'synthetic',FISHER_PUBLIC_RATE_PEPPER:randomBytes(32).toString('base64url'),FISHER_PHASE2_PAYMENT_MODE:'staging',FISHER_STAGING_CHECKOUT_ALLOWLIST:email,PAYSTACK_SECRET_KEY:'sk_test_local_fixture_never_real',FISHER_SYNTHETIC_BROWSER_ACK:'synthetic-only',FISHER_DISPOSABLE_DB_ACK:'disposable-test-only',FISHER_SYNTHETIC_PATIENT_JOURNEY_ACK:'synthetic-only'}:{})};
 const children=[];
 function child(name,args,extra,cwd){
  const fd=fs.openSync(path.join(logDir,name+'.log'),'w');
  const processChild=spawn(process.execPath,args,{cwd,env:{...env,...extra},stdio:['ignore',fd,fd]});fs.closeSync(fd);children.push(processChild);
 }
 let browser;
 try{
  await new Promise(resolve=>server.listen(base+3,'127.0.0.1',resolve));
  child('api',[...(journey?['--require',path.join(root,'scripts/patient-paystack-loopback.cjs')]:[]),path.join(root,'apps/api/dist/main.js')],{NODE_ENV:'test',PORT:String(base+2),FISHER_API_BIND_HOST:'localhost'},root);
  child('web',[path.join(root,'apps/patient-web/node_modules/next/dist/bin/next'),'dev','-p',String(base),'-H','localhost'],{NODE_ENV:'development'},path.join(root,'apps/patient-web'));
  for(const url of [api+'/api/v1/health',app+'/register']){
   let ok=false;for(let i=0;i<60;i++){try{if((await fetch(url)).ok){ok=true;break}}catch{}await new Promise(r=>setTimeout(r,1000));}
   assert.ok(ok,'Ready '+url);
  }
  // Compile both entry routes and the auth handler before exercising in-place
  // history on Next dev. A first-time dev compilation may hot-refresh the
  // active route; a real production build does not have HMR.
  assert.ok((await fetch(app+'/sign-in')).ok);
  assert.equal((await fetch(app+'/api/auth/token')).status,404);
  browser=await chromium.launch({...(process.env.FISHER_CHROMIUM_EXECUTABLE?{executablePath:process.env.FISHER_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage'],headless:true});
  const ctx=await browser.newContext({viewport:{width:390,height:820}}),page=await ctx.newPage();
  const wait=pathname=>page.waitForURL(u=>u.pathname===pathname,{timeout:30000});
  await page.goto(app+'/sign-in?next=%2Faccount',{waitUntil:'networkidle'});
  await page.getByLabel('Password',{exact:true}).fill('Synthetic-not-retained-999');
  await page.evaluate(()=>{window.authSwitchDocument='original';});
  const tabs=page.getByRole('navigation',{name:'Account access'});
  await tabs.getByRole('link',{name:'Create account',exact:true}).click();
  await page.getByLabel('Confirm password',{exact:true}).waitFor();
  assert.equal(await page.getByLabel('Password',{exact:true}).inputValue(),'');
  assert.equal(await page.evaluate(()=>window.authSwitchDocument),'original');
  await tabs.getByRole('link',{name:'Sign in',exact:true}).click();
  await page.getByRole('button',{name:'Sign in',exact:true}).waitFor();
  assert.equal(await page.getByLabel('Password',{exact:true}).inputValue(),'');
  await tabs.getByRole('link',{name:'Create account',exact:true}).click();
  await page.getByLabel('First name',{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>window.authSwitchDocument),'original');
  console.log('PASS active Better Auth form switches in place and clears credentials; registration and login remain independent');
  await page.getByLabel('First name',{exact:true}).fill('Synthetic');
  await page.getByLabel('Last name',{exact:true}).fill('Patient');
  await page.getByLabel('Email address',{exact:true}).fill(email);
  await page.getByLabel('Password',{exact:true}).fill(pass);
  await page.getByLabel('Confirm password',{exact:true}).fill(pass);
  await page.getByRole('checkbox').check();
  assert.ok(await page.getByRole('button',{name:'Continue with Google'}).isDisabled());assert.ok(await page.getByRole('button',{name:'Continue with Apple'}).isDisabled());
  await page.getByRole('button',{name:'Create account',exact:true}).click();
  await page.getByText('Check your email for a verification link before signing in.').waitFor();
  assert.equal((await pool.query('SELECT id FROM fisher_identity."user" WHERE email=$1',[email])).rowCount,1);
  const user=(await pool.query('SELECT id,"emailVerified","termsVersion" FROM fisher_identity."user" WHERE email=$1',[email])).rows[0];
  assert.equal(user.emailVerified,false);assert.equal(user.termsVersion,'synthetic-qa');
  assert.equal((await pool.query('SELECT id FROM users WHERE identity_subject=$1',['better-patient:'+user.id])).rowCount,0);
  console.log('PASS local browser registration, consent and verification email; no clinical account before verification');
  await page.goto(await findLink('verify'));await wait('/sign-in');await page.getByText('Your email is verified. Sign in to continue.').waitFor();
  assert.equal((await pool.query('SELECT "emailVerified" FROM fisher_identity."user" WHERE email=$1',[email])).rows[0].emailVerified,true);
  async function login(password){
   await page.getByLabel('Email address',{exact:true}).fill(email);
   await page.getByLabel('Password',{exact:true}).fill(password);
   await page.getByRole('button',{name:'Sign in',exact:true}).click();
  }
  await login('Synthetic-Wrong-Password-999');
  await page.getByText('Could not sign in. Check your email verification and password.').waitFor();
  await login(pass);await wait('/account');await page.getByRole('button',{name:'Sign out'}).waitFor({timeout:30000});
  const subject='better-patient:'+user.id;
  const account=await pool.query('SELECT id FROM users WHERE identity_subject=$1',[subject]);assert.equal(account.rowCount,1);
  assert.equal((await pool.query('SELECT id FROM staff WHERE user_id=$1',[account.rows[0].id])).rowCount,0);
  assert.equal((await pool.query('SELECT id FROM patient_relationships WHERE user_id=$1',[account.rows[0].id])).rowCount,0);
  await page.reload();await page.getByRole('button',{name:'Sign out'}).waitFor();
  assert.equal((await pool.query('SELECT id FROM users WHERE identity_subject=$1',[subject])).rowCount,1);
  if(journey){
   await require('./patient-synthetic-journey.cjs').run({page,app,pool,accountId:account.rows[0].id});
   return;
  }
  console.log('PASS verified sign-in -> real Better Auth session -> signed server-only JWT -> actual Fisher API and account DB; reload/no duplicate/no grants');
  const tokenRoute=await ctx.request.get(app+'/api/auth/token');assert.equal(tokenRoute.status(),404);
  const otherTab=await ctx.newPage();
  await otherTab.goto(app+'/account',{waitUntil:'networkidle'});
  await otherTab.getByRole('button',{name:'Sign out'}).waitFor();
  await page.getByRole('button',{name:'Sign out'}).click();await page.getByRole('link',{name:'Sign in securely'}).waitFor();
  await otherTab.getByRole('link',{name:'Sign in securely'}).waitFor();
  assert.ok(page.url().includes('auth=signed_out'),'Signing-out tab must not redirect itself');
  await otherTab.close();
  assert.ok(!(await ctx.cookies()).some(c=>c.name.includes('fisher-patient.session_token')&&c.value));
  console.log('PASS logout invalidates session, clears credential and other tabs without redirecting itself');
  await page.goto(app+'/forgot-password');await page.getByLabel('Email address',{exact:true}).fill(email);await page.getByRole('button',{name:'Send reset link'}).click();
  await page.getByText('If an account exists, a reset link will be sent to that email address.').waitFor();
  await page.goto(await findLink('reset'));await wait('/reset-password');
  await page.getByLabel('New password',{exact:true}).fill(newPass);await page.getByLabel('Confirm password',{exact:true}).fill(newPass);
  await page.getByRole('button',{name:'Set new password'}).click();await wait('/sign-in');
  await page.getByText('Your password has been reset. Sign in again.').waitFor();await login(newPass);await wait('/account');await page.getByRole('button',{name:'Sign out'}).waitFor();
  assert.equal((await pool.query('SELECT id FROM users WHERE identity_subject=$1',[subject])).rowCount,1);
  console.log('PASS synthetic email password reset, new-password login, same account; real external providers remain disabled');
  const limited=new Pool({connectionString:roleUrl(identityRole)});
  try{await assert.rejects(limited.query('SELECT * FROM public.users'),/permission denied/);}finally{await limited.end();}
  const verifier=new Pool({connectionString:roleUrl(sessionRole)});
  try{await assert.rejects(verifier.query('SELECT token FROM fisher_identity."session"'),/permission denied/);await assert.rejects(verifier.query('SELECT password FROM fisher_identity."account"'),/permission denied/);}finally{await verifier.end();}
  console.log('PASS identity DB role cannot read clinical user table; session verifier cannot read tokens or passwords');
 }finally{
  await browser?.close();for(const child of children)child.kill('SIGTERM');
  await new Promise(resolve=>server.close(resolve));
  await pool.end();
 }
}
main().catch(e=>{console.error(e.message);console.error('Synthetic logs: '+logDir);process.exitCode=1;});
