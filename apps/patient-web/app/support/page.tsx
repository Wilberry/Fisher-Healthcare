import Link from 'next/link';
import { Notice, PageIntro } from '@fisher/ui';
import { SiteShell } from '../../components/patient-site-shell';
import { syntheticBookingAvailable } from '../../lib/patient-workflow-mode';
import { readSession } from '../../lib/patient-auth';
import { SupportRequestForm } from './support-form';
export const dynamic='force-dynamic';
export default async function SupportPage(){
 const session=await readSession();
 const enabled=syntheticBookingAvailable();
 return <SiteShell>
  <section className="fisher-section"><div className="fisher-container">
   <PageIntro eyebrow="Bookings and account assistance" title="Request help from Fisher Clinical Care"
    description="Our team can review questions about scheduling, payment or account access when the service is operational."/>
   {enabled&&<Notice title="Contact and privacy">Online support intake is currently limited to controlled testing. Selecting WhatsApp records a preferred contact method; it does not send a message. Do not submit real health information.</Notice>}
   {!enabled?<Notice title="Online support unavailable">Online support intake is not open yet. <Link href="/account">Return to your account</Link>.</Notice>:!session?<Link className="fisher-button fisher-button--primary" href="/sign-in?next=%2Fsupport">Sign in to request help</Link>:
    <SupportRequestForm/>}
  </div></section>
 </SiteShell>;
}
