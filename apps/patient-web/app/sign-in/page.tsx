import Link from 'next/link';
import { Card, Notice } from '@fisher/ui';
import { SiteShell } from '../../components/patient-site-shell';
import { patientLoginAvailable, readSession, safeLocalRedirect } from '../../lib/patient-auth';
import { scalarQuery } from '../../lib/public-api';
export const dynamic='force-dynamic';
export default async function SignIn({searchParams}:{searchParams:Promise<{next?:string|string[]}>}){
 const next=safeLocalRedirect(scalarQuery((await searchParams).next,300));
 const session=await readSession();
 const enabled=patientLoginAvailable();
 return <SiteShell navigation={[{href:'/',label:'Back to website'},{href:'/support',label:'Customer care'}]}>
  <section className="fisher-signin-section"><Card className="fisher-signin-card">
   <span className="fisher-icon-tile" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3 4.5 6v6c0 5 3.5 7.4 7.5 9 4-1.6 7.5-4 7.5-9V6z"/><path d="m8.5 12 2.4 2.4 4.7-4.8"/></svg></span>
   <p className="fisher-eyebrow">Welcome back</p>
   <h1 className="fisher-section-title">Sign in to your Fisher account</h1>
   <p>View your bookings, track your collection, and access released laboratory results privately.</p>
   {session?<Link href={next} className="fisher-button fisher-button--primary fisher-full-width">Continue to your account</Link>:
    enabled?<><Notice title="Secure sign-in">Continue to our secure identity service to sign in or create an account using the available verification methods.</Notice>
      <Link href={'/auth/login?next='+encodeURIComponent(next)} className="fisher-button fisher-button--primary fisher-full-width">Continue to secure sign-in</Link></>:
      <><Notice title="Sign-in is not available yet">Patient account access will be available when the secure sign-in service is configured.</Notice><Link href="/tests" className="fisher-button fisher-button--secondary fisher-full-width">Continue browsing tests</Link></>}
   <p className="fisher-account-link"><Link href="/support">Need help signing in?</Link></p>
  </Card></section>
 </SiteShell>;
}
