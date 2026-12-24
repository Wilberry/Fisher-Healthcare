import { Notice } from '@fisher/ui';
import { SiteShell } from '../../components/patient-site-shell';
import { ConnectionScreen } from '../../components/connection-screen';
import { labCatalogue, testCatalogue, zoneCatalogue, uuidQuery } from '../../lib/public-api';
import { BookingPlanner } from './planner';
import Link from 'next/link';
export const dynamic='force-dynamic';
export default async function BookPage({searchParams}:{searchParams:Promise<{tier?:string|string[];test?:string|string[];lab?:string|string[]}>}){
 const params=await searchParams;
 const [offered,partners,areas]=await Promise.all([testCatalogue(),labCatalogue(),zoneCatalogue()]);
 const bookingEnabled=process.env.FISHER_PHASE2_BOOKING_MODE==='synthetic'&&process.env.NODE_ENV!=='production';
 const unavailable=!offered.available||!partners.available||!areas.available;
 const retryParams=new URLSearchParams();
 if(params.tier==='premium'||params.tier==='regular')retryParams.set('tier',params.tier);
 if(uuidQuery(params.test))retryParams.set('test',uuidQuery(params.test));
 if(uuidQuery(params.lab))retryParams.set('lab',uuidQuery(params.lab));
 const retryHref='/book'+(retryParams.size?'?'+retryParams.toString():'');
 return <SiteShell navigation={[{href:'/',label:'Home'},{href:'/tests',label:'Tests & pricing'},{href:'/support',label:'Customer care'}]} secondaryAction={{href:'/sign-in',label:'Sign in'}}>
  <section className="fisher-planner-hero"><div className="fisher-container">
   <p className="fisher-eyebrow">Home and workplace collection</p><h1 className="fisher-section-title">Plan your diagnostic collection</h1>
   <p className="fisher-lead">Choose your tests, collection service and available window. Review your quotation before verifying patient details.</p>
  </div></section>
  <section className="fisher-section fisher-planner-section"><div className="fisher-container">
   {bookingEnabled?<Notice title="Controlled testing only">Only approved synthetic bookings and test payments may be used here. Do not enter real patient information.</Notice>:
    <Notice title="Online booking is not yet open">You can explore approved catalogue options. Collection reservations and payments remain disabled.</Notice>}
   {unavailable?<ConnectionScreen compact kind="service" title="Collection options unavailable" description="We could not load the collection catalogue. Please try again shortly." retryHref={retryHref}/>:
    offered.items.length&&partners.items.length&&areas.items.length?
     <BookingPlanner tests={offered.items} labs={partners.items} zones={areas.items} initialTier={params.tier==='premium'?'premium':'regular'} initialTestId={uuidQuery(params.test)} initialLabId={uuidQuery(params.lab)} bookingEnabled={bookingEnabled}/>:
     <div className="fisher-quiet-state"><h2>Collection options are being prepared</h2><p>Approved tests, laboratories, service zones and collection capacity must be configured before appointment planning opens.</p><Link href="/tests" className="fisher-button fisher-button--secondary">Explore the test catalogue</Link></div>}
  </div></section>
 </SiteShell>;
}
