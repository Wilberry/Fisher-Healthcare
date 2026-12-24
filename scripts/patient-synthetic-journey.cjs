// Runs inside the existing guarded Better Auth synthetic browser harness.
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
async function run({page,app,pool,accountId}){
 const db=new URL(process.env.DATABASE_URL||'postgresql://invalid.invalid/invalid');
 assert.equal(process.env.FISHER_SYNTHETIC_PATIENT_JOURNEY_ACK,'synthetic-only');
 assert.equal(process.env.FISHER_DISPOSABLE_DB_ACK,'disposable-test-only');
 assert.ok(['127.0.0.1','localhost'].includes(db.hostname)&&db.pathname==='/fisher_test');
 const ids={lab:randomUUID(),test:randomUUID(),zone:randomUUID(),initial:randomUUID(),next:randomUUID(),reviewer:randomUUID()};
 await pool.query("INSERT INTO laboratories(id,name,active) VALUES($1,'Synthetic Laboratory',true)",[ids.lab]);
 await pool.query("INSERT INTO tests(id,code,name,specimen_type,active) VALUES($1,$2,'Synthetic Diagnostic','blood',true)",[ids.test,'synthetic-'+ids.test]);
 await pool.query("INSERT INTO lab_offerings(lab_id,test_id,price_kobo,turnaround_hours,active) VALUES($1,$2,25000,24,true)",[ids.lab,ids.test]);
 await pool.query("INSERT INTO service_zones(id,code,name,active,regular_fee_kobo,premium_fee_kobo) VALUES($1,$2,'Synthetic Zone',true,10000,20000)",[ids.zone,'synthetic-'+ids.zone]);
 for(const [slot,offset] of [[ids.initial,1],[ids.next,2]]){
  await pool.query(`INSERT INTO collection_slots(id,zone_id,lab_id,tier,starts_at,ends_at,cutoff_at,capacity,active)
    VALUES($1,$2,$3,'regular',now()+$4::integer*interval '1 day',now()+$4::integer*interval '1 day'+interval '1 hour',now()+interval '12 hours',2,true)`,[slot,ids.zone,ids.lab,offset]);
 }
 const reviewerSubject='synthetic-reviewer-'+ids.reviewer;
 await pool.query('INSERT INTO users(id,identity_subject,email) VALUES($1,$2,$3)',[ids.reviewer,reviewerSubject,'reviewer@example.test']);
 await pool.query("INSERT INTO staff(user_id,role,active) VALUES($1,'administrator',true)",[ids.reviewer]);
 const {AccessService}=require('../apps/api/dist/access.service.js');
 const {BookingVerificationService}=require('../apps/api/dist/booking-verification.service.js');
 const previousMode=process.env.FISHER_PHASE2_BOOKING_MODE;
 process.env.FISHER_PHASE2_BOOKING_MODE='synthetic';
 const access=new AccessService(),verification=new BookingVerificationService(access);
 const reviewer={subject:reviewerSubject,issuer:'https://synthetic-reviewer.example.test',authenticationMethods:['mfa']};
 try{
  await page.getByRole('link',{name:'Add a family profile'}).click();
  await page.getByLabel('Patient name').fill('Synthetic Patient');
  await page.getByRole('button',{name:'Submit for verification'}).click();
  await page.getByRole('heading',{name:'Profile request recorded'}).waitFor();
  const record=(await pool.query('SELECT id,patient_id,can_book,can_view_results,verified_at FROM patient_relationships WHERE user_id=$1',[accountId])).rows[0];
  assert.equal(record.can_book,false);assert.equal(record.can_view_results,false);assert.equal(record.verified_at,null);
  await page.getByRole('link',{name:'Return to your account'}).click();
  await page.getByText('Verification required',{exact:false}).waitFor();
  assert.equal(await page.getByRole('link',{name:'Request collection address for Synthetic Patient'}).count(),0);
  await verification.approve(reviewer,record.id,'synthetic-qa-relationship-review');
  await page.reload();
  await page.getByRole('link',{name:'Request collection address for Synthetic Patient'}).click();
  await page.getByRole('button',{name:'Request coverage review'}).click();
  await page.getByRole('heading',{name:'Coverage review requested'}).waitFor();
  const address=(await pool.query('SELECT id,verified_at FROM patient_addresses WHERE owner_user_id=$1 AND patient_id=$2',[accountId,record.patient_id])).rows[0];
  assert.equal(address.verified_at,null);
  await verification.approveAddress(reviewer,address.id,'synthetic-qa-address-review');
  assert.equal((await pool.query('SELECT can_view_results FROM patient_relationships WHERE id=$1',[record.id])).rows[0].can_view_results,false);
  console.log('PASS actual Better Auth patient profile request and separate synthetic staff relationship and address review; no result authority granted');
  await page.goto(app+'/support');
  await page.getByRole('button',{name:'Create support request'}).click();
  await page.getByRole('heading',{name:'Support case recorded'}).waitFor();
  await page.getByRole('link',{name:'View account'}).click();
  await page.getByRole('heading',{name:'Support history'}).waitFor();
  await page.getByText('booking',{exact:true}).waitFor();
  assert.equal((await pool.query('SELECT count(*)::int AS n FROM support_cases WHERE user_id=$1 AND booking_id IS NULL',[accountId])).rows[0].n,1);
  console.log('PASS generic support request and server-authorized account history');
  for(const paid of [false,true]){
   await page.goto(app+'/tests');
   await page.getByRole('heading',{name:'Synthetic Diagnostic'}).waitFor();
   await page.getByRole('link',{name:'View offering'}).click();
   await page.getByRole('link',{name:'Choose this laboratory'}).click();
   await page.getByRole('button',{name:'Find collection windows'}).click();
   await page.locator('input[type=radio][name=slot]').first().check();
   await page.getByRole('button',{name:'Request a price quotation'}).click();
   await page.getByRole('link',{name:'Continue with verified patient'}).waitFor();
   assert.equal(await page.getByRole('link',{name:'Continue as a guest',exact:false}).count(),0,'SMTP-only guest capability must remain off');
   await page.getByRole('link',{name:'Continue with verified patient'}).click();
   await page.waitForURL('**/book/confirm?*');const quoteUrl=page.url();await page.getByRole('checkbox').check();
   await page.getByRole('button',{name:'Reserve collection and create booking'}).click();
   await page.getByRole('heading',{name:'Booking created'}).waitFor();
   await page.getByRole('link',{name:'View your booking'}).click();
   await page.getByRole('heading',{name:'Booking details'}).waitFor();
   const id=page.url().split('/').at(-1);assert.match(id,/^[a-f0-9-]{36}$/);
   await page.goto(quoteUrl);await page.getByText('Booking already created',{exact:true}).waitFor();
   assert.equal((await pool.query('SELECT count(*)::int AS n FROM orders WHERE id=$1',[id])).rows[0].n,1);
   await page.getByRole('link',{name:'View your booking'}).click();
   if(!paid){
    await page.getByLabel('Alternative collection window').selectOption(ids.next);
    await page.getByRole('button',{name:'Request unpaid reschedule'}).click();
    await page.getByText('Your booking record was updated.').waitFor();
    assert.equal((await pool.query('SELECT slot_id FROM orders WHERE id=$1',[id])).rows[0].slot_id,ids.next);
    await page.getByRole('button',{name:'Cancel unpaid booking'}).click();
    await page.getByRole('button',{name:'Keep booking'}).click();
    await page.getByRole('button',{name:'Cancel unpaid booking'}).click();
    await page.getByRole('button',{name:'Yes, cancel booking'}).click();
    await page.getByText('Your booking record was updated.').waitFor();
    assert.equal((await pool.query('SELECT status FROM orders WHERE id=$1',[id])).rows[0].status,'cancelled');
    console.log('PASS catalogue, availability, quote, authorized reservation, refresh-safe booking, reschedule and cancel');
   }else{
    await page.getByRole('button',{name:'Continue to test checkout'}).click();
    await page.getByRole('link',{name:'Open secure test checkout'}).waitFor();
    assert.equal(await page.getByRole('link',{name:'Open secure test checkout'}).getAttribute('href'),'https://checkout.paystack.com/synthetic-only');
    await page.reload();await page.getByRole('link',{name:'Resume secure test checkout'}).waitFor();
    await page.getByRole('button',{name:'Verify payment status with Paystack'}).click();
    await page.getByRole('link',{name:'View verified payment receipt'}).click();
    await page.getByText('Verified test payment').waitFor();
    const row=(await pool.query('SELECT o.status,p.status AS payment,p.id FROM orders o JOIN payments p ON p.order_id=o.id WHERE o.id=$1',[id])).rows[0];
    assert.equal(row.status,'confirmed');assert.equal(row.payment,'paid');
    assert.equal((await pool.query('SELECT sum(amount_kobo)::int AS balance FROM ledger_entries WHERE transaction_id=$1',[row.id])).rows[0].balance,0);
    console.log('PASS simulated checkout initialization, resume, reconciliation, paid receipt and balanced ledger without outbound provider call');
   }
  }
 }finally{
  await verification.onModuleDestroy();await access.onModuleDestroy();
  if(previousMode===undefined)delete process.env.FISHER_PHASE2_BOOKING_MODE;else process.env.FISHER_PHASE2_BOOKING_MODE=previousMode;
 }
}
module.exports={run};
