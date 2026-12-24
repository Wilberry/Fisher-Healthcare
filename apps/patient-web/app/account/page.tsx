import Link from 'next/link';
import { Card, Notice, PageIntro } from '@fisher/ui';
import { SiteShell } from '../../components/patient-site-shell';
import { patientAccountData } from '../../lib/patient-api';
import { naira } from '../../lib/public-api';
import { RevokePatient } from './revoke-patient';
import { syntheticBookingAvailable } from '../../lib/patient-workflow-mode';
import { PatientSignOutSignal } from '../../components/patient-session-boundary';
export const dynamic='force-dynamic';
export default async function AccountPage({searchParams}:{searchParams:Promise<{auth?:string|string[]}>}){
 const account=await patientAccountData();
 const canManage=syntheticBookingAvailable();
 const auth=(await searchParams).auth;
 const signedOut=!account.signedIn&&auth==='signed_out';
 const failed=!account.signedIn&&auth==='failed';
 return <SiteShell scope="account" subtitle="Patient and family account" navigation={[
  {href:'/',label:'Home'},{href:'/tests',label:'Diagnostic tests'},{href:'/book',label:'Plan a booking'},{href:'/support',label:'Support'}
 ]}>
  <section className="fisher-section"><div className="fisher-container">
   {signedOut&&<PatientSignOutSignal/>}
   <PageIntro eyebrow="Private patient portal" title="Your account"
    actions={account.signedIn?<form method="post" action="/auth/logout"><button type="submit" className="fisher-button fisher-button--secondary">Sign out</button></form>:undefined}/>
   {!account.signedIn?<div>
    <p className="fisher-lead">Sign in to manage your bookings, family profiles and authorized laboratory results.</p>
    {failed&&<Notice title="Account access could not be completed">Please try signing in again. No account access was granted.</Notice>}
    <div className="fisher-workspace-actions"><Link href="/sign-in?next=%2Faccount" className="fisher-button fisher-button--primary">Sign in securely</Link>
    <Link href="/register?next=%2Faccount" className="fisher-button fisher-button--secondary">Create account</Link></div>
    <Notice title="Private by design">Family booking permission never grants access to another patient&apos;s diagnostic results.</Notice>
   </div>:<>
    {!account.available&&<Notice title="Account information unavailable">Some account information could not be loaded. Only current server-authorized records are shown.</Notice>}
    {!canManage&&<Notice title="Booking and profile services unavailable">You can sign in and manage account access. Patient profile requests, bookings and support intake are not open yet.</Notice>}
    <div className="fisher-grid fisher-collection-grid fisher-account-grid">
     <Card><h2>Booking history</h2>
      {!account.sections.bookings?<p>Booking history could not be loaded. Try again later.</p>:account.bookings.length?<ul className="fisher-record-list">{account.bookings.map(b=><li key={b.id}>
       <Link href={'/account/bookings/'+b.id}>Booking {b.id.slice(0,8).toUpperCase()}</Link>
       <span>{b.status.replaceAll('_',' ')} · {naira(b.total_kobo)}</span>
      </li>)}</ul>:<p>No authorized bookings are available.</p>}
     </Card>
     <Card><h2>Patient and family profiles</h2>
      {!account.sections.patients?<p>Patient profiles could not be loaded. Try again later.</p>:account.patients.length?<ul className="fisher-record-list">{account.patients.map(p=><li key={p.id}>
       <strong>{p.display_name}</strong>
       <span>{p.relationship} · {p.can_book&&p.verified?'Booking authorized':'Verification required'}</span>
       {canManage&&<RevokePatient patientId={p.id}/>}
      </li>)}</ul>:<p>No profiles are currently linked to your verified account.</p>}
      {canManage&&account.sections.patients&&<Link href="/account/patients/new">Add a family profile</Link>}
      {canManage&&account.patients.filter(p=>p.can_book&&p.verified).map(p=>
       <p key={p.id}><Link href={'/account/patients/'+p.id+'/addresses/new'}>Request collection address for {p.display_name}</Link></p>)}
     </Card>
     <Card><h2>Booking notifications</h2>
      {!account.sections.notifications?<p>Booking notifications could not be loaded. Try again later.</p>:account.notifications.length?<ul className="fisher-record-list">{account.notifications.map(n=><li key={n.id}>
       <strong>{n.template.replaceAll('_',' ')}</strong><span>{n.channel} · {n.status}</span>
      </li>)}</ul>:<p>No verified delivery information is available.</p>}
     </Card>
    </div>
    <p><Link href="/support" className="fisher-button fisher-button--secondary">Get booking or payment assistance</Link></p>
    <Card><h2>Support history</h2>{!account.sections.supportCases?<p>Support history could not be loaded. Try again later.</p>:account.supportCases.length?
     <ul className="fisher-record-list">{account.supportCases.map(s=><li key={s.id}>
      <strong>{s.category.replaceAll('_',' ')}</strong><span>{s.status} · {s.preferred_contact} preferred</span>
     </li>)}</ul>:<p>No support cases are recorded for this account.</p>}</Card>
    <Notice title="Diagnostic results">Result visibility requires separate patient-specific authorization. <Link href="/account/results">View your authorized result history</Link>.</Notice>
   </>}
  </div></section>
 </SiteShell>;
}
