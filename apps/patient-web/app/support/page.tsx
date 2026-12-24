import Link from 'next/link';
import { Notice, PageIntro } from '@fisher/ui';
import { SiteShell } from '../../components/patient-site-shell';
import { readSession } from '../../lib/patient-auth';
import { SupportRequestForm } from './support-form';
export const dynamic='force-dynamic';
export default async function SupportPage(){
 const session=await readSession();
 return <SiteShell subtitle="Customer assistance" navigation={[
  {href:'/',label:'Home'},{href:'/book',label:'Booking planner'},{href:'/account',label:'My account'}
 ]}>
  <section className="fisher-section"><div className="fisher-container">
   <PageIntro eyebrow="Bookings and account assistance" title="Request help from Fisher Clinical Care"
    description="Our team can review questions about scheduling, payment or account access when the service is operational."/>
   <Notice title="Contact and privacy">Online support intake is currently limited to controlled testing. Selecting WhatsApp records a preferred contact method; it does not send a message. Do not submit real health information.</Notice>
   {!session?<Link className="fisher-button fisher-button--primary" href="/sign-in?next=%2Fsupport">Sign in to request help</Link>:
    <SupportRequestForm/>}
  </div></section>
 </SiteShell>;
}
