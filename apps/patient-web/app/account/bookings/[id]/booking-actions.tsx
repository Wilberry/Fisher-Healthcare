'use client';
import Link from 'next/link';
import { useRef,useState } from 'react';
import { useRouter } from 'next/navigation';
type Slot={id:string;startsAt:string;remaining:number};
export function BookingActions({id,status,paymentId,paymentStatus,available,canChange,canCheckout,canReconcile,resumeUrl}:{
 id:string;status:string;paymentId:string|null;paymentStatus:string|null;available:Slot[];canChange:boolean;canCheckout:boolean;canReconcile:boolean;resumeUrl:string|null}){
 const router=useRouter();
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const [slotId,setSlotId]=useState(available[0]?.id??'');
 const retryKey=useRef<string|null>(null);
 const checkoutKey=useRef<string|null>(null),pending=useRef(false);
 const [confirmCancel,setConfirmCancel]=useState(false),[checkout,setCheckout]=useState('');
 async function action(kind:'cancel'|'reschedule'|'reconcile'){
  if(pending.current)return;
  pending.current=true;setBusy(true);setError('');setMessage('');
  try{
   const idForRoute=kind==='reconcile'?paymentId:id;
   if(!idForRoute)throw new Error('Payment reference unavailable');
   const key=kind==='reschedule'?(retryKey.current??=crypto.randomUUID()):undefined;
   const url='/api/phase2/private/bookings/'+idForRoute+'/'+kind;
   const res=await fetch(url,{
    method:'POST',headers:{'content-type':'application/json',...(key?{'idempotency-key':key}:{})},
    body:JSON.stringify(kind==='reschedule'?{slotId}:{}),credentials:'same-origin'
   });
   if(!res.ok)throw new Error(res.status===409?
    'This change requires Fisher Clinical Care support review.':'The action could not be completed. Check your booking status.');
   setMessage(kind==='reconcile'?'Provider status checked. The confirmed state will appear only after payment verification.':
    'Your booking record was updated.');
   retryKey.current=null;setConfirmCancel(false);
   router.refresh();
  }catch(e){setError(e instanceof Error?e.message:'Action unavailable');}
  finally{pending.current=false;setBusy(false);}
 }
 async function startCheckout(){
  if(pending.current||!canCheckout)return;
  pending.current=true;setBusy(true);setError('');
  try{
   checkoutKey.current??=crypto.randomUUID();
   const result=await fetch('/api/phase2/private/checkout',{method:'POST',
    headers:{'content-type':'application/json','idempotency-key':checkoutKey.current},
    body:JSON.stringify({bookingId:id}),credentials:'same-origin'});
   const data:unknown=await result.json();
   if(!result.ok||!data||typeof data!=='object'||!('authorizationUrl' in data)||
    typeof data.authorizationUrl!=='string'||!data.authorizationUrl.startsWith('https://checkout.paystack.com/'))
     throw new Error('Checkout could not be opened. Check your booking status or contact support.');
   setCheckout(data.authorizationUrl);
  }catch(e){setError(e instanceof Error?e.message:'Checkout unavailable');}
  finally{pending.current=false;setBusy(false);}
 }
 return <div className="fisher-booking-actions">
  {canCheckout&&!checkout&&<p><button type="button" className="fisher-button fisher-button--primary" disabled={busy} onClick={startCheckout}>Continue to test checkout</button></p>}
  {(checkout||resumeUrl)&&<p><a className="fisher-button fisher-button--primary" href={checkout||resumeUrl!} rel="noreferrer">{checkout?'Open secure test checkout':'Resume secure test checkout'}</a></p>}
  {canChange&&!checkout&&<section>
   <h3>Manage an unpaid booking</h3>
   <p>Cancellation and rescheduling are available only before checkout starts. Paid changes are handled by support.</p>
   <button type="button" className="fisher-button fisher-button--secondary" disabled={busy} onClick={()=>setConfirmCancel(true)}>
    Cancel unpaid booking</button>
   {confirmCancel&&<div role="group" aria-label="Confirm cancellation"><p>This will release your collection window. Cancel this booking?</p>
    <button type="button" className="fisher-button fisher-button--primary" disabled={busy} onClick={()=>action('cancel')}>Yes, cancel booking</button>{' '}
    <button type="button" className="fisher-button fisher-button--secondary" disabled={busy} onClick={()=>setConfirmCancel(false)}>Keep booking</button>
   </div>}
   {available.length>0&&<div>
    <label className="fisher-booking-label" htmlFor="alternative-window">Alternative collection window</label>
    <select id="alternative-window" disabled={busy||confirmCancel} value={slotId} onChange={e=>{setSlotId(e.target.value);retryKey.current=null;}}>
     {available.map(s=><option key={s.id} value={s.id}>
      {new Date(s.startsAt).toLocaleString('en-NG',{timeZone:'Africa/Lagos',dateStyle:'medium',timeStyle:'short'})} · {s.remaining} left
     </option>)}
    </select>
    <p><button type="button" className="fisher-button fisher-button--secondary" disabled={busy||confirmCancel||!slotId} onClick={()=>action('reschedule')}>
     Request unpaid reschedule</button></p>
   </div>}
  </section>}
  {canReconcile&&paymentId&&status==='awaiting_payment'&&paymentStatus!=='paid'&&
   <p><button type="button" className="fisher-button fisher-button--secondary" disabled={busy} onClick={()=>action('reconcile')}>
    Verify payment status with Paystack</button></p>}
  <p><Link href="/support">Need cancellation, refund or payment assistance? Open a support case.</Link></p>
  {message&&<p role="status">{message}</p>}
  {error&&<p role="alert" className="fisher-planner-error">{error}</p>}
 </div>;
}
