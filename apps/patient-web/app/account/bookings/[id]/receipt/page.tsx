import Link from 'next/link';
import { BrandMark, Notice, StatusPill } from '@fisher/ui';
import { SiteShell } from '../../../../../components/patient-site-shell';
import { patientApi } from '../../../../../lib/patient-api';
import { naira, uuidQuery } from '../../../../../lib/public-api';
import { PrintReceipt } from './print-receipt';
export const dynamic='force-dynamic';
export default async function Receipt({params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 const response=uuidQuery(id)?await patientApi('bookings/'+id+'/receipt'):null;
 const raw=response?.ok&&response.data&&typeof response.data==='object'&&
  'data' in response.data&&response.data.data&&typeof response.data.data==='object'
  ?response.data.data as Record<string,unknown>:null;
 const record=raw&&typeof raw.booking_id==='string'&&typeof raw.total_kobo==='number'&&
  Number.isSafeInteger(raw.total_kobo)&&raw.total_kobo>=0&&raw.currency==='NGN'&&
  typeof raw.provider_reference==='string'&&typeof raw.paid_at==='string'&&
  Number.isFinite(Date.parse(raw.paid_at))?raw:null;
 return <SiteShell scope="account" subtitle="Payment receipt" navigation={[{href:'/account',label:'My account'}]}>
  <section className="fisher-section"><div className="fisher-container">
   <Link className="fisher-receipt-back" href={'/account/bookings/'+id}>← Booking details</Link><h1 className="fisher-section-title fisher-receipt-page-title">Payment receipt</h1>
   {!record?<Notice title="Receipt not available">The payment is not verified, the booking is unavailable, or your current account does not have access.</Notice>:
    <article className="fisher-receipt">
     <div className="fisher-receipt-banner"><div><div className="fisher-receipt-brand"><span className="fisher-receipt-logo"><BrandMark/></span><div>Fisher <span>Clinical Care</span></div></div><h2>Payment receipt</h2><p>Verified test payment</p></div><StatusPill tone="positive">Paid</StatusPill></div>
     <div className="fisher-receipt-body">
      <p className="fisher-eyebrow">Amount paid (NGN)</p><strong className="fisher-receipt-amount">{naira(record.total_kobo as number)}</strong>
      <dl className="fisher-detail-list">
       <div><dt>Booking reference</dt><dd>{String(record.booking_id)}</dd></div>
       <div><dt>Service</dt><dd>{record.tier==='premium'?'Premium collection':'Regular collection'}</dd></div>
       <div><dt>Provider reference</dt><dd>{String(record.provider_reference)}</dd></div>
       <div><dt>Verified at (Lagos time)</dt><dd>{new Date(String(record.paid_at)).toLocaleString('en-NG',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Lagos'})}</dd></div>
      </dl>
      <Notice title="Test payment only">This records a verified test-mode transaction, not a live payment.</Notice>
      <PrintReceipt/>
     </div>
    </article>}
  </div></section>
 </SiteShell>;
}
