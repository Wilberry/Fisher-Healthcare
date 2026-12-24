import Link from 'next/link';
import { Notice, StatusPill } from '@fisher/ui';
import { SiteShell } from '../../../../components/patient-site-shell';
import { readSession } from '../../../../lib/patient-auth';
import { patientApi } from '../../../../lib/patient-api';
import { naira } from '../../../../lib/public-api';
import { syntheticBookingAvailable, syntheticCheckoutAvailable } from '../../../../lib/patient-workflow-mode';
import { BookingActions } from './booking-actions';
export const dynamic='force-dynamic';
export default async function BookingDetail({params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 const valid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
 const signedIn=await readSession();
 const response=valid&&signedIn?await patientApi('bookings/'+id):null;
 const data=response?.ok && response.data && typeof response.data==='object' &&
  'data' in response.data?response.data.data as Record<string,unknown>:null;
 const canChange=syntheticBookingAvailable()&&data?.status==='awaiting_payment'&&!data.payment_id&&typeof data.payment_expires_at==='string'&&Date.parse(data.payment_expires_at)>Date.now();
 const checkoutMode=syntheticCheckoutAvailable();
 const canCheckout=canChange&&checkoutMode;
 let resumeUrl:string|null=null;
 if(checkoutMode&&data?.status==='awaiting_payment'&&data.payment_status==='pending'&&typeof data.payment_id==='string'&&/^[0-9a-f-]{36}$/i.test(data.payment_id)){
  const latest=await patientApi('payments/'+data.payment_id+'/checkout');
  if(latest.ok&&latest.data&&typeof latest.data==='object'&&'authorizationUrl' in latest.data&&typeof latest.data.authorizationUrl==='string'){
   try{const url=new URL(latest.data.authorizationUrl);if(url.origin==='https://checkout.paystack.com'&&!url.username&&!url.password)resumeUrl=url.href;}catch{/* No verified link available. */}
  }
 }
 let slots:{id:string;startsAt:string;remaining:number}[]=[];
 if(canChange && data && typeof data.zone_id==='string' && typeof data.lab_id==='string'
   && (data.tier==='regular'||data.tier==='premium')){
  try{
   const root=process.env.FISHER_API_SERVER_URL;
   if(root){
    const target=new URL('/api/v1/availability/search',root);
    const r=await fetch(target,{method:'POST',headers:{'content-type':'application/json'},
     body:JSON.stringify({zoneId:data.zone_id,labId:data.lab_id,serviceTier:data.tier}),
     cache:'no-store',signal:AbortSignal.timeout(5000)});
    const payload:unknown=await r.json();
    if(r.ok&&payload&&typeof payload==='object'&&'data' in payload&&Array.isArray(payload.data)){
     slots=payload.data.filter((v):v is {id:string;startsAt:string;remaining:number} =>
      !!v&&typeof v==='object'&&typeof v.id==='string'&&typeof v.startsAt==='string'&&
       typeof v.remaining==='number'&&v.id!==data.slot_id);
    }
   }
  }catch{/* Fail closed with no available schedule alternatives. */}
 }
 return <SiteShell scope="account" subtitle="Booking details" navigation={[
  {href:'/account',label:'My account'},{href:'/book',label:'New booking'}
 ]}>
  <section className="fisher-section"><div className="fisher-container">
   <Link href="/account">← Back to account</Link>
   <h1 className="fisher-section-title">Booking details</h1>
   {!signedIn?<Notice title="Sign-in required">Please sign in again to access your booking records. <Link href={'/sign-in?next='+encodeURIComponent('/account/bookings/'+id)}>Sign in</Link>.</Notice>:
    !data?<Notice title="Booking unavailable">This booking is not found or cannot be accessed with your current permissions.</Notice>:
    <div className="fisher-card fisher-detail-card">
     <div className="fisher-detail-top"><div><p className="fisher-eyebrow">Collection reference</p><h2>Booking {String(data.id).slice(0,8).toUpperCase()}</h2></div>
      <StatusPill tone={data.status==='confirmed'?'positive':data.status==='awaiting_payment'?'caution':'neutral'}>{String(data.status).replaceAll('_',' ')}</StatusPill></div>
     <dl className="fisher-detail-list">
     <div><dt>Service</dt><dd>{data.tier==='premium'?'Premium collection':'Regular collection'}</dd></div>
     <div><dt>Amount</dt><dd>{typeof data.total_kobo==='number'?naira(data.total_kobo):'Not available'}</dd></div>
     {typeof data.collection_window_start==='string'&&
      <div><dt>Collection window (Lagos time)</dt><dd>{new Date(data.collection_window_start).toLocaleString('en-NG',{timeZone:'Africa/Lagos',dateStyle:'medium',timeStyle:'short'})}{typeof data.collection_window_end==='string'?' – '+new Date(data.collection_window_end).toLocaleString('en-NG',{timeZone:'Africa/Lagos',dateStyle:'medium',timeStyle:'short'}):''}</dd></div>}
     {typeof data.payment_status==='string'&&<div><dt>Payment</dt><dd>{data.payment_status.replaceAll('_',' ')}</dd></div>}
     {typeof data.payment_expires_at==='string'&&data.status==='awaiting_payment'&&
      <div><dt>Payment deadline (Lagos time)</dt><dd>{new Date(data.payment_expires_at).toLocaleString('en-NG',{timeZone:'Africa/Lagos',dateStyle:'medium',timeStyle:'short'})}</dd></div>}
     </dl>
     {data.payment_status==='paid'&&
      <p><Link className="fisher-button fisher-button--secondary" href={'/account/bookings/'+id+'/receipt'}>View verified payment receipt</Link></p>}
     <BookingActions id={id} status={String(data.status)} paymentId={typeof data.payment_id==='string'?data.payment_id:null} paymentStatus={typeof data.payment_status==='string'?data.payment_status:null} available={slots} canChange={canChange} canCheckout={canCheckout} canReconcile={checkoutMode} resumeUrl={resumeUrl}/>
     <p>Only verified payments can confirm bookings. Laboratory results are governed by a separate release and permission process.</p>
    </div>}
  </div></section>
 </SiteShell>;
}
