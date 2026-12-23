'use client';
import Link from 'next/link';
import { useRef, useState } from 'react';
type Profile={id:string;label:string;addresses:{id:string;label:string}[]};
type Props={quoteId:string;eligible:Profile[];paymentAvailable:boolean};
async function post(path:string,body:unknown,key?:string){
 const reply=await fetch(path,{method:'POST',headers:{'content-type':'application/json',
  ...(key?{'idempotency-key':key}:{})},body:JSON.stringify(body),credentials:'same-origin'});
 const data:unknown=await reply.json().catch(()=>null);
 if(!reply.ok)throw new Error(reply.status===409?'This quotation or collection window is no longer available. Please restart the booking.':
  reply.status===401?'Your session expired. Please sign in again.':'Could not complete this step. No booking should be assumed.');
 return data as Record<string,unknown>;
}
export function BookingConfirmation({quoteId,eligible,paymentAvailable}:Props){
 const [consent,setConsent]=useState(false);
 const [patientId,setPatientId]=useState(eligible[0]?.id??'');
 const availableAddresses=eligible.find(p=>p.id===patientId)?.addresses??[];
 const [addressId,setAddressId]=useState(eligible[0]?.addresses[0]?.id??'');
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const [selectionLocked,setSelectionLocked]=useState(false);
 const [created,setCreated]=useState<{bookingId:string;status:string}|null>(null);
 const [checkout,setCheckout]=useState('');
 const checkoutKey=useRef<string|null>(null);
 const draftRef=useRef<string|null>(null);
 const commitKey=useRef<string|null>(null);
 const pending=useRef(false);
 async function commit(){
  if(pending.current||!patientId||!addressId||!consent||created)return;
  pending.current=true;setBusy(true);setSelectionLocked(true);setError('');
  try{
   if(!draftRef.current){
    const draft=await post('/api/phase2/private/draft',{quoteId,patientId,addressId,
      policyAccepted:true,policyVersion:'synthetic-2026-10'});
    if(typeof draft.draftId!=='string')throw new Error('Draft creation incomplete');
    draftRef.current=draft.draftId;
   }
   commitKey.current??=crypto.randomUUID();
   const booking=await post('/api/phase2/private/commit',{draftId:draftRef.current},commitKey.current);
   if(typeof booking.bookingId!=='string'||typeof booking.status!=='string')
    throw new Error('Unable to confirm booking status');
   setCreated({bookingId:booking.bookingId,status:booking.status});
  }catch(e){setError(e instanceof Error?e.message:'Booking unavailable');}
  finally{pending.current=false;setBusy(false);}
 }
 async function startCheckout(){
  if(pending.current||!created)return;
  pending.current=true;setBusy(true);setError('');
  try{
   checkoutKey.current??=crypto.randomUUID();
   const result=await post('/api/phase2/private/checkout',{bookingId:created.bookingId},checkoutKey.current);
   if(typeof result.authorizationUrl!=='string'||!result.authorizationUrl.startsWith('https://checkout.paystack.com/'))
    throw new Error('Trusted checkout link unavailable');
   setCheckout(result.authorizationUrl);
  }catch(e){setError(e instanceof Error?e.message:'Checkout unavailable');}
  finally{pending.current=false;setBusy(false);}
 }
 return <div className="fisher-booking-planner">
  {!created?<fieldset disabled={busy}><legend>Authorized patient</legend>
   <label className="fisher-booking-label" htmlFor="patient">Who is the appointment for?</label>
   <select id="patient" disabled={selectionLocked} value={patientId} onChange={e=>{
     const next=e.target.value;setPatientId(next);draftRef.current=null;commitKey.current=null;
     setAddressId(eligible.find(v=>v.id===next)?.addresses[0]?.id??'');
    }}>
    {eligible.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}
   </select>
   <label className="fisher-booking-label" htmlFor="collection-address">Verified collection location</label>
   <select id="collection-address" disabled={selectionLocked} value={addressId} onChange={e=>{setAddressId(e.target.value);draftRef.current=null;commitKey.current=null;}}>
    {availableAddresses.map(a=><option key={a.id} value={a.id}>{a.label}</option>)}
   </select>
   <label className="fisher-booking-label"><input type="checkbox" disabled={selectionLocked} checked={consent}
     onChange={e=>setConsent(e.target.checked)}/>
    I have read the <Link href="/policies/booking" target="_blank" rel="noreferrer">booking terms</Link>
    and understand that permission, collection coverage and payment are verified separately.
   </label>
   <p>Quotation validity and slot capacity will be checked again on the server. Payment must be independently verified.</p>
   <button type="button" className="fisher-button fisher-button--primary" disabled={busy||!patientId||!addressId||!consent} onClick={commit}>
    {busy?'Reserving…':selectionLocked?'Retry this booking':'Reserve collection and create booking'}</button>
   {selectionLocked&&<p className="fisher-selection-caption">Your selection stays fixed during retries to avoid duplicate reservations. <Link href="/book">Return to collection planning</Link> if you need a different selection.</p>}
  </fieldset>:
   <div className="fisher-quote" aria-live="polite">
    <h2>Booking created</h2>
    <p>Reference: <strong>{created.bookingId.slice(0,8).toUpperCase()}</strong></p>
    <p>Current status: {created.status.replaceAll('_',' ')}. A booking is not confirmed until verified payment succeeds.</p>
    <Link href={'/account/bookings/'+created.bookingId}>View your booking</Link>
    {paymentAvailable&&!checkout&&<p><button type="button" className="fisher-button fisher-button--secondary" disabled={busy} onClick={startCheckout}>Continue to test checkout</button></p>}
    {checkout&&<p><a className="fisher-button fisher-button--primary" href={checkout} rel="noreferrer">Open secure test checkout</a></p>}
    {!paymentAvailable&&<p>Payment is not available for this booking.</p>}
   </div>}
  {error&&<p role="alert" className="fisher-planner-error">{error}</p>}
 </div>;
}
