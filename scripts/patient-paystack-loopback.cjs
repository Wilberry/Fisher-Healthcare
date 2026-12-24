// Child process preload for the synthetic Patient Web journey only.
// Never contacts Paystack or any other external destination.
const assert=require('node:assert/strict');
const db=new URL(process.env.DATABASE_URL||'postgresql://invalid.invalid/invalid');
assert.equal(process.env.FISHER_SYNTHETIC_BROWSER_ACK,'synthetic-only');
assert.equal(process.env.FISHER_SYNTHETIC_PATIENT_JOURNEY_ACK,'synthetic-only');
assert.equal(process.env.FISHER_DISPOSABLE_DB_ACK,'disposable-test-only');
assert.equal(process.env.NODE_ENV,'test');
assert.ok(['127.0.0.1','localhost'].includes(db.hostname)&&db.pathname==='/fisher_test');
assert.equal(process.env.PAYSTACK_SECRET_KEY,'sk_test_local_fixture_never_real');
const original=globalThis.fetch;
const transactions=new Map();
globalThis.fetch=async(input,init)=>{
 const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url);
 if(url.origin==='https://api.paystack.co'){
  assert.equal(new Headers(init?.headers).get('authorization'),'Bearer sk_test_local_fixture_never_real');
  if(url.pathname==='/transaction/initialize'){
   assert.equal(init?.method,'POST');
   const body=JSON.parse(init.body);
   assert.ok(body.email.endsWith('@example.test')&&body.currency==='NGN'&&body.amount===35000&&body.reference.startsWith('fisher-staging-'));
   assert.ok(!transactions.has(body.reference));transactions.set(body.reference,body);
   return Response.json({status:true,data:{reference:body.reference,authorization_url:'https://checkout.paystack.com/synthetic-only'}});
  }
  const reference=decodeURIComponent(url.pathname.replace('/transaction/verify/',''));
  assert.ok(url.pathname.startsWith('/transaction/verify/')&&transactions.has(reference));
  const body=transactions.get(reference);
  return Response.json({status:true,data:{reference,amount:body.amount,currency:'NGN',status:'success',domain:'test',paid_at:new Date().toISOString()}});
 }
 if(url.protocol!=='http:'||!['localhost','127.0.0.1'].includes(url.hostname))throw Error('External fetch blocked in synthetic patient journey');
 return original(input,init);
};
