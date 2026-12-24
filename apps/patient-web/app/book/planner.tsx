'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { LabPreview, ZonePreview, TestPreview, SlotPreview, QuotedPrice } from '../../lib/public-api';
import { naira } from '../../lib/public-api';
import { formatLagosWindow, parseQuote, parseSlots, requestMessage } from './planner-model';

type Props={tests:TestPreview[];labs:LabPreview[];zones:ZonePreview[];initialTier?:'regular'|'premium';initialTestId?:string;initialLabId?:string;bookingEnabled?:boolean;guestAvailable?:boolean};
type Task='availability'|'quote';
async function post(route:string,data:unknown,signal:AbortSignal):Promise<unknown>{
 const response=await fetch(route,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data),signal});
 const body:unknown=await response.json().catch(()=>null);
 if(!response.ok)throw new Error(requestMessage(response.status,body));
 return body;
}
export function BookingPlanner({tests,labs,zones,initialTier='regular',initialTestId='',initialLabId='',bookingEnabled=true,guestAvailable=false}:Props){
 const [labId,setLabId]=useState(labs.some(l=>l.id===initialLabId)?initialLabId:labs[0]?.id??'');
 const [zoneId,setZoneId]=useState(zones[0]?.id??'');
 const [tier,setTier]=useState(initialTier);
 const [selected,setSelected]=useState<string[]>(tests.some(t=>t.id===initialTestId)?[initialTestId]:[]);
 const [slots,setSlots]=useState<SlotPreview[]>([]);
 const [searched,setSearched]=useState(false);
 const [slotId,setSlotId]=useState('');
 const [quote,setQuote]=useState<QuotedPrice|null>(null);
 const [quoteExpired,setQuoteExpired]=useState(false);
 const [busy,setBusy]=useState<Task|null>(null);
 const [error,setError]=useState('');
 const request=useRef<AbortController|null>(null);
 const currentSlot=slots.find(slot=>slot.id===slotId);
 const currentStep=quote?4:slotId||searched?3:selected.length?2:1;
 const stopRequest=()=>{request.current?.abort();request.current=null;setBusy(null);};
 const clearQuote=()=>{setQuote(null);setQuoteExpired(false);};
 const refresh=()=>{stopRequest();setSlots([]);setSearched(false);setSlotId('');clearQuote();setError('');};
 useEffect(()=>()=>request.current?.abort(),[]);
 useEffect(()=>{
  if(!quote)return;
  const timer=window.setTimeout(()=>setQuoteExpired(true),Math.max(0,Date.parse(quote.expiresAt)-Date.now()));
  return ()=>window.clearTimeout(timer);
 },[quote]);
 function start(task:Task){
  if(request.current)return null;
  const controller=new AbortController();request.current=controller;setBusy(task);setError('');
  return controller;
 }
 function finish(controller:AbortController){
  if(request.current===controller){request.current=null;setBusy(null);}
 }
 async function availability(){
  if(!bookingEnabled||!selected.length||!labId||!zoneId)return;
  const controller=start('availability');if(!controller)return;
  clearQuote();setSlots([]);setSlotId('');setSearched(false);
  try{
   const data=parseSlots(await post('/api/phase2/availability',{labId,zoneId,serviceTier:tier,testIds:selected},controller.signal));
   if(request.current===controller){setSlots(data);setSearched(true);}
  }catch(e){if(request.current===controller)setError(e instanceof Error?e.message:'Collection service unavailable');}
  finally{finish(controller);}
 }
 async function createQuote(){
  if(!bookingEnabled||!currentSlot||!selected.length)return;
  const controller=start('quote');if(!controller)return;
  clearQuote();
  try{
   const q=parseQuote(await post('/api/phase2/quotes',{labId,zoneId,slotId,serviceTier:tier,testIds:selected},controller.signal));
   if(request.current===controller)setQuote(q);
  }catch(e){if(request.current===controller)setError(e instanceof Error?e.message:'Quotation unavailable');}
  finally{finish(controller);}
 }
 return <div className="fisher-planner-layout">
  <div className="fisher-booking-planner">
   <ol className="fisher-planner-progress" aria-label="Booking progress">
    {['Tests','Collection','Window','Quotation'].map((label,i)=><li key={label} aria-current={currentStep===i+1?'step':undefined} className={currentStep>i+1?'is-complete':''}><span>{i+1}</span><strong>{label}</strong></li>)}
   </ol>
   <fieldset><legend><span>01</span> Select your diagnostic tests</legend>
    <p className="fisher-field-intro">Choose one or more tests. The final fee depends on the laboratory and collection service.</p>
    <div className="fisher-test-choice fisher-test-grid">{tests.map(test=><label key={test.id} className={selected.includes(test.id)?'is-selected':''}>
     <input type="checkbox" checked={selected.includes(test.id)} disabled={!selected.includes(test.id)&&selected.length>=30} onChange={e=>{
      setSelected(current=>e.target.checked?[...current,test.id]:current.filter(id=>id!==test.id));refresh();
     }}/>
     <span>{test.name}<small>From {naira(test.starting_from_kobo)}</small></span>
    </label>)}</div>
    <p className="fisher-selection-caption" role="status">{selected.length} {selected.length===1?'test':'tests'} selected. You may select up to 30.</p>
   </fieldset>
   <fieldset><legend><span>02</span> Location, laboratory and collection</legend>
    <p className="fisher-field-intro">Choose the collection area, preferred laboratory and service.</p>
    <div className="fisher-booking-controls">
     <label>Service area<select value={zoneId} onChange={e=>{setZoneId(e.target.value);refresh();}}>{zones.map(z=><option key={z.id} value={z.id}>{z.name}</option>)}</select></label>
     <label>Laboratory<select value={labId} onChange={e=>{setLabId(e.target.value);refresh();}}>{labs.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
    </div>
    <div className="fisher-tier-grid" role="group" aria-label="Collection tier">
     {(['regular','premium'] as const).map(t=><label key={t} className={tier===t?'is-selected':''}><input type="radio" name="service-tier" checked={tier===t} onChange={()=>{setTier(t);refresh();}}/><span className="fisher-visually-hidden">Collection tier: </span><span><strong>{t==='regular'?'Regular':'Premium'}</strong><small>{t==='regular'?'Scheduled collection':'Priority where available'}</small></span></label>)}
    </div>
    <button className="fisher-button fisher-button--primary" type="button" disabled={!bookingEnabled||!labId||!zoneId||!selected.length||!!busy} onClick={availability}>{busy==='availability'?'Checking windows…':'Find collection windows'}</button>
    {!bookingEnabled&&<p className="fisher-selection-caption">Collection availability is not enabled yet.</p>}
   </fieldset>
   <fieldset><legend><span>03</span> Collection window</legend>
    <p className="fisher-field-intro">All appointment times are shown in Lagos time. Availability is checked again before a booking is reserved.</p>
    {!slots.length?<div className="fisher-planner-empty" role="status">{busy==='availability'?'Checking available windows…':searched?'No collection windows are available for this selection. Try another service or laboratory.':'Select tests and search for available collection windows.'}</div>:
     <div className="fisher-test-choice fisher-slot-grid">{slots.map(slot=>{const label=formatLagosWindow(slot);return <label key={slot.id} className={slotId===slot.id?'is-selected':''}>
      <input type="radio" name="slot" value={slot.id} checked={slotId===slot.id} onChange={()=>{stopRequest();setSlotId(slot.id);clearQuote();setError('');}}/>
      <span className="fisher-visually-hidden">Collection window: </span><span><strong>{label.day}</strong><small>{label.time}</small><small>{slot.remaining} {slot.remaining===1?'place':'places'} at last check</small></span>
     </label>;})}</div>}
    <button type="button" className="fisher-button fisher-button--primary" disabled={!bookingEnabled||!!busy||!currentSlot||!selected.length} onClick={createQuote}>{busy==='quote'?'Preparing quotation…':'Request a price quotation'}</button>
   </fieldset>
   {error&&<p role="alert" className="fisher-planner-error">{error}</p>}
  </div>
  <aside className="fisher-planner-summary" aria-label="Booking summary">
   <p className="fisher-eyebrow">Your collection</p>
   <h2>Booking summary</h2>
   <div className="fisher-summary-row"><span>Selected tests</span><strong>{selected.length}</strong></div>
   {selected.length>0&&<ul className="fisher-summary-tests">{tests.filter(t=>selected.includes(t.id)).map(t=><li key={t.id}>{t.name}</li>)}</ul>}
   <div className="fisher-summary-row"><span>Area</span><strong>{zones.find(z=>z.id===zoneId)?.name??'Not selected'}</strong></div>
   <div className="fisher-summary-row"><span>Laboratory</span><strong>{labs.find(l=>l.id===labId)?.name??'Not selected'}</strong></div>
   <div className="fisher-summary-row"><span>Service</span><strong>{tier==='premium'?'Premium':'Regular'}</strong></div>
   <div className="fisher-summary-row"><span>Window</span><strong>{currentSlot?formatLagosWindow(currentSlot).day:'Not selected'}</strong></div>
   {currentSlot&&<p className="fisher-selection-caption">{formatLagosWindow(currentSlot).time}</p>}
   {quote?<section className="fisher-quote-summary" aria-live="polite">
    <h3>Provisional quotation</h3>
    <dl>{quote.items.map(item=><div key={item.testId}><dt>{item.name}</dt><dd>{naira(item.priceKobo)}</dd></div>)}<div><dt>Collection fee</dt><dd>{naira(quote.logisticsFeeKobo)}</dd></div>
     <div className="fisher-price-total"><dt>Total</dt><dd>{naira(quote.totalKobo)}</dd></div></dl>
    {quoteExpired?<p role="alert" className="fisher-planner-error">This quotation has expired. Request a new price quotation.</p>:<>
     <p className="fisher-selection-caption">Valid until {new Date(quote.expiresAt).toLocaleString('en-NG',{timeZone:'Africa/Lagos',dateStyle:'medium',timeStyle:'short'})} (Lagos time), unless the slot fills first.</p>
     <Link className="fisher-button fisher-button--primary fisher-full-width" href={'/book/confirm?quoteId='+encodeURIComponent(quote.quoteId)}>Continue with verified patient</Link>
     {guestAvailable&&<p className="fisher-account-link"><Link href={'/book/guest?quoteId='+encodeURIComponent(quote.quoteId)}>Continue as a guest · assisted request</Link></p>}
    </>}
   </section>:<p className="fisher-summary-note">Your total will appear after requesting a quotation. A collection window is not reserved at this step.</p>}
   <Link className="fisher-summary-help" href="/support">Need help with your collection?</Link>
  </aside>
 </div>;
}
