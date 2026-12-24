import Link from 'next/link';
import { Notice } from '@fisher/ui';
import { SiteShell } from '../../../components/patient-site-shell';
import { quoteDetail, uuidQuery } from '../../../lib/public-api';
import { syntheticGuestAvailable } from '../../../lib/patient-workflow-mode';
import { GuestIntake } from './guest-intake';
export const dynamic='force-dynamic';
export default async function GuestBooking({searchParams}:{searchParams:Promise<{quoteId?:string|string[]}>}){
 const quoteId=uuidQuery((await searchParams).quoteId);
 const enabled=syntheticGuestAvailable();
 const quote=enabled?await quoteDetail(quoteId):null;
 return <SiteShell>
  <section className="fisher-section"><div className="fisher-container">
   <h1 className="fisher-section-title">Continue as a guest</h1>
   <p className="fisher-lead">Verify your contact email and request help to complete an appointment without signing in.</p>
   <Notice title="Assisted booking only">A guest request does not reserve a collection slot, approve a patient profile or charge any payment. A staff member must verify identity, collection coverage and patient authority before confirming an appointment. Only approved test recipients can use this flow.</Notice>
   {!enabled?<Notice title="Guest requests unavailable">Assisted booking is not open yet. <Link href="/book">Return to booking planner</Link>.</Notice>:!quote?<Notice title="Quotation unavailable">Return to the planner to select a fresh test quotation.</Notice>:
    <GuestIntake quoteId={quoteId}/>}
  </div></section>
 </SiteShell>;
}
