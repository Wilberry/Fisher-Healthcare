import Link from 'next/link';
import { Notice } from '@fisher/ui';
import { SiteShell } from '../../../components/patient-site-shell';
import { patientAccountData, patientApi } from '../../../lib/patient-api';
import { naira, quoteDetail, uuidQuery } from '../../../lib/public-api';
import { readSession } from '../../../lib/patient-auth';
import { syntheticBookingAvailable, syntheticCheckoutAvailable } from '../../../lib/patient-workflow-mode';
import { BookingConfirmation } from './confirmation';
export const dynamic='force-dynamic';
export default async function Confirm({searchParams}:{searchParams:Promise<{quoteId?:string|string[]}>}){
 const quoteId=uuidQuery((await searchParams).quoteId);
 const valid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(quoteId);
 const enabled=syntheticBookingAvailable();
 const quote=enabled&&valid?await quoteDetail(quoteId):null;
 const session=await readSession();
 const account=session?await patientAccountData():null;
 const canConfirm=account?.sections.patients&&account?.sections.bookings;
 const existingBooking=account?.sections.bookings&&valid?account.bookings.find(b=>b.quote_id===quoteId):undefined;
 const eligible=account?.patients.filter(v=>v.verified&&v.can_book)??[];
 const choices=quote && canConfirm?
  await Promise.all(eligible.map(async patient=>{
   const r=await patientApi('patients/'+patient.id+'/addresses');
   const items=r.ok && r.data && typeof r.data==='object' && 'data' in r.data &&
     Array.isArray(r.data.data)?r.data.data:[];
   const addresses=items.filter((v):v is Record<string,unknown> =>
     !!v&&typeof v==='object'&&!Array.isArray(v)).filter(v=>
      v.verified===true && v.zone_id===quote.zone_id &&
      typeof v.id==='string'&&typeof v.label==='string').map(v=>({
       id:v.id as string,label:v.label as string
      }));
   return {id:patient.id,label:patient.display_name,addresses};
  })):[]; 
 const hasVerifiedAddress=choices.some(v=>v.addresses.length>0); 
 const paymentAvailable=syntheticCheckoutAvailable();
 return <SiteShell>
  <section className="fisher-section"><div className="fisher-container">
   <h1 className="fisher-section-title">Confirm patient and collection</h1>
   {quote&&<div className="fisher-confirm-summary"><div><p className="fisher-eyebrow">Your quotation</p><strong>{quote.tier==='premium'?'Premium collection':'Regular collection'}</strong><p>Expires {new Date(quote.expires_at).toLocaleString('en-NG',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Lagos'})} (Lagos time)</p></div><div><span>Total (NGN)</span><strong>{naira(quote.total_kobo)}</strong></div></div>}
   {existingBooking?<Notice title="Booking already created">This quotation is linked to an existing booking. <Link className="fisher-button fisher-button--secondary" href={'/account/bookings/'+existingBooking.id}>View your booking</Link></Notice>:
   !enabled?<Notice title="Booking unavailable">Collection reservations are not open yet. <Link href="/book">Return to booking planner</Link>.</Notice>:
   !quote?<Notice title="Invalid or expired quotation">Return to the booking planner to obtain a fresh quote. <Link href="/book">Request a new quotation</Link>.</Notice>:
   !session?<div>
    <Notice title="Verify your identity">To reserve a slot, you must sign in and have current booking authority for the patient.</Notice>
    <Link href={'/sign-in?next='+encodeURIComponent('/book/confirm?quoteId='+quoteId)} className="fisher-button fisher-button--primary">Sign in to continue</Link>
   </div>:!canConfirm?<Notice title="Account unavailable">The patient service could not verify your account. Please try again after the service is available.</Notice>:
   eligible.length===0?<Notice title="Patient authorization required">No approved patient booking profile is linked to this account. Submit a patient profile for verification or contact Fisher Clinical Care support. <Link href="/account/patients/new">Request a patient profile</Link>.</Notice>:
   !hasVerifiedAddress?<div>
    <Notice title="Collection location verification required">No approved collection address is linked to these patients in the quoted service zone. Request collection address verification for coverage review before committing the booking.</Notice>
    <Link href={'/account/patients/'+eligible[0]!.id+'/addresses/new'} className="fisher-button fisher-button--secondary">Request address verification</Link>
   </div>:
    <BookingConfirmation quoteId={quoteId} eligible={choices.filter(v=>v.addresses.length>0)} paymentAvailable={paymentAvailable}/>}
  </div></section>
 </SiteShell>;
}
