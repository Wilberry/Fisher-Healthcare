import Link from 'next/link';
import { Notice } from '@fisher/ui';
import { SiteShell } from '../../../../../../components/patient-site-shell';
import { patientAccountData } from '../../../../../../lib/patient-api';
import { syntheticBookingAvailable } from '../../../../../../lib/patient-workflow-mode';
import { zones } from '../../../../../../lib/public-api';
import { AddressRequestForm } from './request-form';
export const dynamic='force-dynamic';
export default async function RequestAddress({params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 const account=await patientAccountData();
 const patient=account.patients.find(p=>p.id===id&&p.can_book&&p.verified);
 const canManage=syntheticBookingAvailable();
 const areas=patient&&canManage?await zones():[];
 return <SiteShell scope="account" subtitle="Collection location" navigation={[
  {href:'/account',label:'My account'},{href:'/book',label:'Booking planner'}
 ]}>
  <section className="fisher-section"><div className="fisher-container">
   <h1 className="fisher-section-title">Request collection address verification</h1>
   <Notice title="Synthetic development only">Do not enter your actual home, workplace or medical information while the Phase 2 system is under development. Selecting a service zone does not confirm collection coverage.</Notice>
   {!account.signedIn?<Link href={'/sign-in?next='+encodeURIComponent('/account/patients/'+id+'/addresses/new')} className="fisher-button fisher-button--primary">Sign in</Link>:
    !canManage?<Notice title="Address requests unavailable">Collection address enrolment is not open yet. <Link href="/account">Return to your account</Link>.</Notice>:
    !patient?<Notice title="Patient authorization required">The selected patient is not currently approved for booking under this account.</Notice>:
    !areas.length?<Notice title="Zones not configured">No reviewed synthetic service zone is currently enabled.</Notice>:
     <AddressRequestForm patientId={id} patientName={patient.display_name} zones={areas}/>}
  </div></section>
 </SiteShell>;
}
