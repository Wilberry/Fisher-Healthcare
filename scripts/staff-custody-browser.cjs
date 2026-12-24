// Synthetic-only continuation of the browser collection journey from packaging
// through separately authenticated receipt, lab results and finance approvals.
// Never run against a hosted site or a database containing real records.
const assert=require('node:assert/strict');
const {createServer}=require('node:http');
const {createHash,randomBytes,randomUUID}=require('node:crypto');
const {generateKeyPair,exportJWK,SignJWT}=require('../apps/api/node_modules/jose');
const {Pool}=require('../apps/api/node_modules/pg');
const {spawn}=require('node:child_process');
const path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const dbUrl=new URL(process.env.DATABASE_URL||'postgresql://invalid.invalid/invalid');
if(process.env.FISHER_SYNTHETIC_BROWSER_ACK!=='synthetic-only'||
 process.env.FISHER_DISPOSABLE_DB_ACK!=='disposable-test-only'||
 !['localhost','127.0.0.1'].includes(dbUrl.hostname)||dbUrl.pathname!=='/fisher_test')
 throw Error('Refusing non-disposable staff verification');
const logs=fs.mkdtempSync(path.join(os.tmpdir(),'fisher-staff-browser-'));
const documentDir=fs.mkdtempSync('/tmp/fisher-healthcare-phase4-private-');
const operations='http://localhost:33610',field='http://localhost:33611',provider='http://localhost:33612',api='http://localhost:33613';
const issuer='https://synthetic-staff.example.test',audience='fisher-api';
const actors={};
for(const actor of ['owner','collector','courier','outsider','dispatcher','lab','review','finance','financeReview','admin']){
 actors[actor]={subject:'synthetic-staff-'+actor+'-'+randomUUID(),user:randomUUID(),staff:randomUUID()};
}
const ids=Object.fromEntries(['patient','lab','order','test','item','zone','slot','collectorShift','courierShift','assignment','a','b','intake'].map(k=>[k,randomUUID()]));
const pdf=Buffer.from('%PDF-1.4\nSYNTHETIC ONLY\n%%EOF\n');
fs.writeFileSync(path.join(documentDir,ids.intake+'.pdf'),pdf);
const digest=v=>createHash('sha256').update(v).digest('base64url');
const checksum=createHash('sha256').update(pdf).digest('hex');
const env={PATH:process.env.PATH,HOME:process.env.HOME,DATABASE_URL:process.env.DATABASE_URL,
 FISHER_PHASE3_OPERATION_MODE:'synthetic-only',FISHER_PHASE4_OPERATION_MODE:'synthetic-only',
 FISHER_DISPOSABLE_DB_ACK:'disposable-test-only',FISHER_PHASE4_DOCUMENT_MODE:'synthetic-only',FISHER_PHASE4_PRIVATE_DOCUMENT_DIR:documentDir,
 FISHER_STAFF_AUTH_ALLOW_LOOPBACK_HTTP:'synthetic-only',FISHER_ALLOW_HTTP_JWKS_FOR_TESTS:'true',FISHER_API_SERVER_URL:api,
 OIDC_ISSUER:issuer,OIDC_JWKS_URI:provider+'/jwks',OIDC_AUDIENCE:audience,
 FISHER_STAFF_OIDC_AUTHORIZATION_URL:provider+'/authorize',FISHER_STAFF_OIDC_TOKEN_URL:provider+'/token',
 NEXT_TELEMETRY_DISABLED:'1'};
const procs=[];
function child(name,args,extra,cwd){
 const fd=fs.openSync(path.join(logs,name+'.log'),'w');
 const p=spawn(process.execPath,args,{cwd,env:{...env,...extra},stdio:['ignore',fd,fd]});
 fs.closeSync(fd);procs.push(p);return p;
}
async function seed(pool){
 assert.equal((await pool.query('SELECT current_database() AS name')).rows[0].name,'fisher_test');
 const roles={collector:'phlebotomist',courier:'courier',outsider:'courier',dispatcher:'dispatcher',
  lab:'lab_coordinator',review:'result_release',finance:'finance',financeReview:'finance',admin:'administrator'};
 for(const [key,value] of Object.entries(actors)){
  await pool.query('INSERT INTO users(id,identity_subject) VALUES($1,$2)',[value.user,value.subject]);
  if(roles[key])await pool.query('INSERT INTO staff(id,user_id,role,active) VALUES($1,$2,$3,true)',[value.staff,value.user,roles[key]]);
 }
 await pool.query("INSERT INTO patients(id,display_name) VALUES($1,'Synthetic Browser Patient')",[ids.patient]);
 await pool.query("INSERT INTO laboratories(id,name,active) VALUES($1,'Synthetic Browser Laboratory',true)",[ids.lab]);
 await pool.query("INSERT INTO tests(id,code,name,specimen_type,active) VALUES($1,$2,'Synthetic Test','blood',true)",[ids.test,'SYN-'+ids.test]);
 const scope='staff-browser-'+ids.zone;
 await pool.query("INSERT INTO service_zones(id,code,name,active,regular_fee_kobo,premium_fee_kobo) VALUES($1,$2,'Synthetic Browser Zone',true,0,0)",[ids.zone,scope]);
 await pool.query("INSERT INTO collection_slots(id,zone_id,lab_id,tier,starts_at,ends_at,cutoff_at,capacity,active) VALUES($1,$2,$3,'regular',now()+interval '2 hours',now()+interval '3 hours',now()+interval '1 hour',1,true)",[ids.slot,ids.zone,ids.lab]);
 await pool.query("INSERT INTO phase3_staff_shifts(id,staff_id,zone_code,starts_at,ends_at) VALUES($1,$2,$3,now()+interval '1 hour',now()+interval '6 hours'),($4,$5,$3,now()+interval '1 hour',now()+interval '6 hours')",[ids.collectorShift,actors.collector.staff,scope,ids.courierShift,actors.courier.staff]);
 await pool.query("INSERT INTO orders(id,patient_id,booked_by,lab_id,status,tier,total_kobo,slot_id,collection_window_start,collection_window_end) SELECT $1,$2,$3,$4,'collection_in_progress','regular',10000,id,starts_at,ends_at FROM collection_slots WHERE id=$5",[ids.order,ids.patient,actors.owner.user,ids.lab,ids.slot]);
 await pool.query("INSERT INTO payments(order_id,provider_reference,amount_kobo,status) VALUES($1,$2,10000,'paid')",[ids.order,'syn-'+randomUUID()]);
 await pool.query('INSERT INTO order_items(id,order_id,test_id,price_kobo) VALUES($1,$2,$3,10000)',[ids.item,ids.order,ids.test]);
 await pool.query("INSERT INTO phase3_assignments(id,order_id,staff_id,shift_id,status,event_version) VALUES($1,$2,$3,$4,'collecting',2)",[ids.assignment,ids.order,actors.collector.staff,ids.collectorShift]);
 await pool.query("INSERT INTO specimens(id,order_id,barcode,status,custody_version) VALUES($1,$2,$3,'packaged',2),($4,$2,$5,'packaged',2)",[ids.a,ids.order,'syn-'+ids.a,ids.b,'syn-'+ids.b]);
 await pool.query('INSERT INTO phase3_lab_staff_access(lab_id,staff_id,granted_by,active) VALUES($1,$2,$3,true)',[ids.lab,actors.lab.staff,actors.dispatcher.user]);
}
async function main(){
 const pool=new Pool({connectionString:process.env.DATABASE_URL});
 const txs=new Map(),codes=new Map();
 const {publicKey,privateKey}=await generateKeyPair('RS256'),jwk={...await exportJWK(publicKey),kid:'synthetic-staff-browser',alg:'RS256'};
 const json=(res,v,status=200)=>{res.statusCode=status;res.setHeader('Content-Type','application/json');res.end(JSON.stringify(v));};
 const redirect=(res,u)=>{res.statusCode=303;res.setHeader('Location',u);res.end();};
 const server=createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,provider);
   if(url.pathname==='/jwks')return json(res,{keys:[jwk]});
   let b='';for await(const chunk of req)b+=chunk;
   const p=new URLSearchParams(b);
   if(url.pathname==='/authorize'){
    const tx=Object.fromEntries(url.searchParams);
    assert.ok(['operations-local','field-local'].includes(tx.client_id));
    assert.equal(tx.code_challenge_method,'S256');
    assert.equal(tx.redirect_uri,(tx.client_id==='operations-local'?operations:field)+'/auth/callback');
    const id=randomBytes(16).toString('hex');txs.set(id,tx);
    res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>Synthetic staff identity</title><form method="post" action="/choose"><input type="hidden" name="tx" value="'+id+'"><label>Synthetic staff <select name="actor">'+Object.keys(actors).map(a=>'<option>'+a+'</option>').join('')+'</select></label><button>Sign in synthetic staff</button></form>');return;
   }
   if(url.pathname==='/choose'){
    const tx=txs.get(p.get('tx')),actor=actors[p.get('actor')];if(!tx||!actor)return json(res,{},400);
    txs.delete(p.get('tx'));const code=randomBytes(18).toString('hex');codes.set(code,{tx,actor});
    const callback=new URL(tx.redirect_uri);callback.searchParams.set('code',code);callback.searchParams.set('state',tx.state);
    return redirect(res,callback.toString());
   }
   if(url.pathname==='/token'){
    const record=codes.get(p.get('code'));if(!record)return json(res,{},400);codes.delete(p.get('code'));
    if(digest(p.get('code_verifier')||'')!==record.tx.code_challenge||p.get('client_id')!==record.tx.client_id||p.get('redirect_uri')!==record.tx.redirect_uri)return json(res,{},400);
    const accessToken=await new SignJWT({amr:['mfa']}).setProtectedHeader({alg:'RS256',kid:jwk.kid}).setIssuer(issuer).setAudience(audience).setSubject(record.actor.subject).setIssuedAt().setExpirationTime('10m').sign(privateKey);
    return json(res,{token_type:'Bearer',access_token:accessToken,expires_in:600});
   }
   return json(res,{},404);
  }catch(e){console.error('Synthetic identity fixture:',e.message);return json(res,{},500);}
 });
 let browser;
 try{
  await seed(pool);
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(33612,'localhost',resolve)});
  child('api',[path.join(root,'apps/api/dist/main.js')],{NODE_ENV:'test',PORT:'33613',FISHER_API_BIND_HOST:'localhost'},root);
  for(const [name,origin,port] of [['operations-web',operations,'33610'],['field-pwa',field,'33611']]){
   child(name,[path.join(root,'apps',name,'node_modules/next/dist/bin/next'),'dev','-p',port,'-H','localhost'],{
    NODE_ENV:'development',FISHER_STAFF_WEB_ORIGIN:origin,FISHER_STAFF_OIDC_REDIRECT_URI:origin+'/auth/callback',
    FISHER_STAFF_OIDC_CLIENT_ID:name==='operations-web'?'operations-local':'field-local',FISHER_STAFF_WEB_SESSION_KEY:randomBytes(32).toString('base64url')
   },path.join(root,'apps',name));
  }
  for(const url of [api+'/api/v1/health',operations+'/',field+'/']){
   let ok=false;for(let i=0;i<100;i++){try{if((await fetch(url)).ok){ok=true;break}}catch{}await new Promise(r=>setTimeout(r,800));}assert.ok(ok,'ready '+url);
  }
  const executablePath=process.env.FISHER_CHROMIUM_EXECUTABLE;
  browser=await chromium.launch({...(executablePath?{executablePath}:{}),args:['--no-sandbox','--disable-dev-shm-usage'],headless:true});
  async function login(origin,actor,route,width=390){
   const context=await browser.newContext({viewport:{width,height:850}}),page=await context.newPage();
   await page.goto(origin+'/auth/login?next='+encodeURIComponent(route));
   await page.getByLabel('Synthetic staff').selectOption(actor);
   await page.getByRole('button',{name:'Sign in synthetic staff'}).click();
   await page.waitForURL(origin+route,{timeout:60000});
   await page.waitForLoadState('domcontentloaded');
   await page.waitForTimeout(600);
   return page;
  }
  const result=async(sql,params)=>(await pool.query(sql,params)).rows;
  const overflow=async(page)=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow at '+page.url());
  async function waitRows(sql,params,validator){for(let i=0;i<60;i++){const rows=await result(sql,params);if(validator(rows))return rows;await new Promise(r=>setTimeout(r,250));}throw Error('Database condition not reached: '+sql);}
  const collector=await login(field,'collector','/visits/'+ids.assignment);
  await collector.getByLabel('Eligible receiving courier').selectOption(actors.courier.staff);
  await collector.getByRole('button',{name:'Offer handoff — receiving courier must acknowledge'}).click();
  const [offer]=await waitRows('SELECT id,status FROM phase3_handoff_offers WHERE assignment_id=$1',[ids.assignment],r=>r.length===1&&r[0].status==='offered');
  assert.equal((await result('SELECT status FROM specimens WHERE order_id=$1',[ids.order])).filter(s=>s.status==='packaged').length,2);
  console.log('PASS collector browser offers the frozen packaged set without advancing custody');await collector.context().close();
  const outsider=await login(field,'outsider','/handoffs/'+offer.id);
  await outsider.getByText('Handoff access restricted').waitFor();
  assert.equal(await outsider.getByRole('checkbox').count(),0);await outsider.context().close();
  const courier=await login(field,'courier','/handoffs/'+offer.id);
  await overflow(courier);
  const checks=courier.getByRole('checkbox');
  assert.equal(await checks.count(),2);
  const ack=courier.getByRole('button',{name:'Acknowledge as receiving courier'});
  assert.equal(await ack.isDisabled(),true);
  await checks.first().check();assert.equal(await ack.isDisabled(),true);
  await checks.last().check();assert.equal(await ack.isDisabled(),false);
  let courierPayload;
  await courier.route('**/api/phase3/field/handoff-offers/'+offer.id+'/ack',async route=>{
   const upstream=await route.fetch();assert.ok(upstream.ok());courierPayload=route.request().postDataJSON();
   await route.fulfill({status:503,contentType:'application/json',body:'{}'});
  },{times:1});
  await ack.click();await courier.getByText('Handoff outcome unknown.',{exact:false}).waitFor();
  assert.equal(await checks.first().isDisabled(),true);
  let retryCourier;
  await courier.route('**/api/phase3/field/handoff-offers/'+offer.id+'/ack',async route=>{retryCourier=route.request().postDataJSON();await route.continue();},{times:1});
  await courier.getByRole('button',{name:'Retry same acknowledgment'}).click();
  await courier.getByText('This handoff is not ready for acknowledgment.',{exact:false}).waitFor();
  assert.deepEqual(retryCourier,courierPayload);
  assert.equal((await result('SELECT status FROM specimens WHERE order_id=$1',[ids.order])).filter(s=>s.status==='in_transit').length,2);
  console.log('PASS courier checks every member, rejects foreign courier, recovers lost response with identical key');await courier.context().close();
  const dispatch=await login(operations,'dispatcher','/lab-manifests',768);
  await dispatch.getByLabel('Laboratory UUID').fill(ids.lab);
  await dispatch.getByLabel('Specimen UUIDs').fill(ids.a+'\n'+ids.b);
  const createManifest=dispatch.waitForResponse(r=>r.url().endsWith('/api/phase3/ops/lab-manifests')&&r.request().method()==='POST');
  await dispatch.getByRole('button',{name:'Prepare manifest'}).click();
  try{assert.ok((await createManifest).ok(),'Manifest preparation failed');}catch(error){console.error('Manifest form:',await dispatch.locator('main').innerText(),await dispatch.locator('#lab-id').inputValue(),await dispatch.locator('#manifest-specimens').inputValue());throw error;}
  const [manifest]=await waitRows('SELECT id,status FROM phase3_lab_manifests WHERE lab_id=$1',[ids.lab],r=>r.length===1&&r[0].status==='prepared');
  await dispatch.goto(operations+'/lab-manifests/'+manifest.id);
  await dispatch.getByText('View only',{exact:true}).waitFor();
  assert.equal(await dispatch.getByRole('radio').count(),0);await dispatch.context().close();
  const admin=await login(operations,'admin','/lab-manifests/'+manifest.id);
  await admin.getByText('View only',{exact:true}).waitFor();
  assert.equal(await admin.getByRole('radio').count(),0);await admin.context().close();
  const lab=await login(operations,'lab','/lab-manifests');
  assert.equal(await lab.getByRole('button',{name:'Prepare manifest'}).count(),0);
  await lab.goto(operations+'/lab-manifests/'+manifest.id);
  await overflow(lab);
  const accept=lab.getByRole('radio',{name:'Physically accepted'}),reject=lab.getByRole('radio',{name:'Physically rejected'});
  const receive=lab.getByRole('button',{name:'Confirm laboratory receipt'});
  assert.equal(await receive.isDisabled(),true);await accept.first().check();assert.equal(await receive.isDisabled(),true);
  await reject.last().check();assert.equal(await receive.isDisabled(),true);
  await lab.getByLabel('Reason for physical rejection').selectOption('label_mismatch');assert.equal(await receive.isDisabled(),false);
  await accept.last().check();assert.equal(await receive.isDisabled(),false);
  let labPayload,retryLab;
  await lab.route('**/api/phase3/ops/lab-manifests/'+manifest.id+'/receipt',async route=>{
   const upstream=await route.fetch();assert.ok(upstream.ok());labPayload=route.request().postDataJSON();
   await route.fulfill({status:503,contentType:'application/json',body:'{}'});
  },{times:1});
  await receive.click();await lab.getByText('Receipt outcome unknown.',{exact:false}).waitFor();
  assert.equal(await accept.first().isDisabled(),true);
  await lab.route('**/api/phase3/ops/lab-manifests/'+manifest.id+'/receipt',async route=>{retryLab=route.request().postDataJSON();await route.continue();},{times:1});
  await lab.getByRole('button',{name:'Retry same receipt'}).click();
  await lab.getByText('This manifest is already finalized; no new receipt may be submitted.').waitFor();
  assert.deepEqual(labPayload,retryLab);assert.equal(labPayload.rejectedIds.length,0);
  assert.equal((await result('SELECT status FROM specimens WHERE order_id=$1',[ids.order])).filter(s=>s.status==='lab_received').length,2);
  console.log('PASS scoped manifest preparation and receipt, explicit complete choices, controlled rejection and identical lost-response replay');
  await lab.goto(operations+'/results');await lab.waitForTimeout(600);
  await lab.getByLabel('Ordered test UUID').fill(ids.item);
  await lab.getByLabel('Accepted specimen UUID').fill(ids.a);
  await lab.getByLabel('Stable intake UUID').fill(ids.intake);
  await lab.getByLabel('Approved synthetic document SHA-256').fill(checksum);
  await lab.getByLabel('Synthetic validation reference').fill('SYN-VALIDATED-STAFF');
  await lab.getByRole('button',{name:'Record intake'}).click();
  const [intake]=await waitRows('SELECT result_id FROM phase4_result_intakes WHERE intake_key=$1',[ids.intake],r=>r.length===1);
  assert.equal(await lab.getByRole('button',{name:'Release after authorized review'}).count(),0);await lab.context().close();
  const reviewer=await login(operations,'review','/results');
  await reviewer.getByRole('button',{name:'Release after authorized review'}).click();
  await waitRows('SELECT released_by FROM results WHERE id=$1',[intake.result_id],r=>r[0]?.released_by===actors.review.user);
  console.log('PASS accepted specimen result intake and independent MFA release of exact synthetic PDF');await reviewer.context().close();
  const finance=await login(operations,'finance','/finance',1024);
  await finance.getByLabel('Released result UUID').fill(intake.result_id);
  await finance.getByLabel('Agreed lab amount (kobo)').fill('3500');
  await finance.getByLabel('Synthetic contract reference').fill('SYN-AGREEMENT-0001');
  await finance.getByRole('button',{name:'Record verified payable'}).click();
  const [payable]=await waitRows('SELECT id FROM phase4_lab_payables WHERE result_id=$1',[intake.result_id],r=>r.length===1);
  await finance.getByLabel('Laboratory UUID').fill(ids.lab);
  await finance.getByLabel('Payable UUIDs (comma separated)').fill(payable.id);
  await finance.getByRole('button',{name:'Submit batch for review'}).click();
  const [batch]=await waitRows('SELECT id FROM phase4_lab_settlement_batches WHERE lab_id=$1',[ids.lab],r=>r.length===1);
  await finance.getByLabel('Decision justification (10–240 characters)').fill('Synthetic independent verification');
  await finance.getByRole('button',{name:'Approve',exact:true}).click();
  await finance.getByText('Independent finance authorization required.').waitFor();await finance.context().close();
  const approver=await login(operations,'financeReview','/finance',1024);
  await approver.getByLabel('Decision justification (10–240 characters)').fill('Synthetic independent verification');
  await approver.getByRole('button',{name:'Approve',exact:true}).click();
  await waitRows('SELECT status FROM phase4_lab_settlement_batches WHERE id=$1',[batch.id],r=>r[0]?.status==='approved');
  console.log('PASS synthetic payable, same-actor review refused, independent settlement approval recorded; no transfer');
  console.log('STAFF_CUSTODY_BROWSER_OK');
 }finally{
  await browser?.close();for(const p of procs)p.kill('SIGTERM');
  await pool.end();if(server.listening)await new Promise(resolve=>server.close(resolve));fs.rmSync(documentDir,{recursive:true,force:true});
 }
}
main().catch(e=>{console.error(e);console.error('Synthetic logs:',logs);process.exitCode=1;});
