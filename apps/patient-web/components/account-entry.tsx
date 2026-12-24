import Image from 'next/image';
import Link from 'next/link';
import { SiteShell } from './patient-site-shell';

type Mode='login'|'register';
type Props={mode:Mode;next:string;signedIn:boolean;enabled:boolean;failed?:boolean};

function AccountIcon({name}:{name:'shield'|'calendar'|'users'|'lock'|'arrow'|'check'}){
 const paths={
  shield:<><path d="M12 3 4.5 6v6c0 5 3.5 7.4 7.5 9 4-1.6 7.5-4 7.5-9V6z"/><path d="m8.5 12 2.4 2.4 4.7-4.8"/></>,
  calendar:<><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4m8-4v4M4 10h16m-11 5 2 2 4-4"/></>,
  users:<><circle cx="10" cy="8" r="3"/><path d="M3 20v-2a7 7 0 0 1 14 0v2M17 5a3 3 0 0 1 0 6m4 9v-2a6 6 0 0 0-3-5"/></>,
  lock:<><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/></>,
  arrow:<path d="M4 12h16m-6-6 6 6-6 6"/>,
  check:<path d="m5 12 4 4L19 6"/>
 };
 return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
const benefits=[
 {icon:'calendar' as const,title:'Collection history',description:'Keep track of your planned diagnostic collections.'},
 {icon:'users' as const,title:'Family profiles',description:'Manage authorized family booking profiles.'},
 {icon:'shield' as const,title:'Private results',description:'Access only results released and authorized for you.'}
];
export function AccountEntry({mode,next,signedIn,enabled,failed=false}:Props){
 const registering=mode==='register';
 const nextParam=next==='/account'?'':'?next='+encodeURIComponent(next);
 const authHref='/auth/login?'+new URLSearchParams({... (registering?{intent:'register'}:{}),next}).toString();
 return <SiteShell navigation={[{href:'/',label:'Home'},{href:'/tests',label:'Tests & pricing'},{href:'/support',label:'Customer care'}]}>
  <section className="fisher-account-entry" aria-labelledby="fisher-account-heading">
   <div className="fisher-account-entry-grid">
    <aside className="fisher-account-entry-visual" aria-label="Fisher Clinical Care account features">
     <div className="fisher-account-entry-photo"><Image src="/images/home-comfort.webp" alt="Illustration of a woman comfortable at home" width={880} height={1100} priority sizes="(max-width: 850px) 90vw, 38vw"/></div>
     <div className="fisher-account-entry-visual-copy">
      <p className="fisher-account-entry-eyebrow"><span/>Your care, your confidence</p>
      <h2>Care, on your terms.</h2>
      <p>One private place for the details that matter to you and your family.</p>
      <div className="fisher-account-entry-benefits">{benefits.map(item=><div className="fisher-entry-benefit" key={item.title}><span><AccountIcon name={item.icon}/></span><div><strong>{item.title}</strong><small>{item.description}</small></div></div>)}</div>
     </div>
    </aside>
    <div className="fisher-account-entry-card">
     <div className="fisher-account-entry-lock"><AccountIcon name="lock"/></div>
     <nav className="fisher-account-entry-tabs" aria-label="Account access">
      <Link href={'/sign-in'+nextParam} aria-current={!registering?'page':undefined}>Sign in</Link>
      <Link href={'/register'+nextParam} aria-current={registering?'page':undefined}>Create account</Link>
     </nav>
     <p className="fisher-eyebrow">{registering?'Get started':'Welcome back'}</p>
     <h1 id="fisher-account-heading">{registering?'Create your Fisher account':'Sign in to your Fisher account'}</h1>
     <p className="fisher-account-entry-description">{registering?'Set up a private account for yourself. Verify your identity before accessing account features.':'Access your bookings, authorized family profiles and released laboratory results in one secure place.'}</p>
     {failed&&<div className="fisher-account-entry-alert fisher-account-entry-alert--error" role="status"><strong>We couldn’t complete account access.</strong><p>Please try again. No account access was granted from the unsuccessful attempt.</p></div>}
     {registering&&!signedIn&&<ol className="fisher-account-entry-steps">
      <li><span>1</span><div><strong>Create your identity</strong><small>Continue to the secure account service.</small></div></li>
      <li><span>2</span><div><strong>Verify your account</strong><small>Complete the verification steps shown by the service.</small></div></li>
      <li><span>3</span><div><strong>Return to Fisher</strong><small>Manage your profile and available account features.</small></div></li>
     </ol>}
     {signedIn?<><div className="fisher-account-entry-alert" role="status"><strong>You’re already signed in</strong><p>Continue to your verified Fisher account.</p></div><Link className="fisher-button fisher-button--primary fisher-entry-action" href={next}>Continue to your account <AccountIcon name="arrow"/></Link></>:
      enabled?<><div className="fisher-account-entry-provider"><AccountIcon name="shield"/><p>Continue to our secure identity service to {registering?'create an account':'sign in'}. Credentials and verification are handled there.</p></div>
       {/* A deliberate document navigation: never prefetch the OIDC GET that sets pending cookies. */}
       <a className="fisher-button fisher-button--primary fisher-entry-action" href={authHref}>{registering?'Create account securely':'Continue to secure sign-in'}<AccountIcon name="arrow"/></a></>:
      <><div className="fisher-account-entry-alert" role="status"><strong>{registering?'Registration is not available yet':'Sign-in is not available yet'}</strong><p>Patient account access will open when the secure identity service is ready.</p></div>
       <button className="fisher-button fisher-button--primary fisher-entry-action" type="button" disabled>{registering?'Create account':'Sign in securely'}<AccountIcon name="lock"/></button>
       <Link className="fisher-button fisher-button--secondary fisher-entry-action" href="/tests">Continue browsing tests<AccountIcon name="arrow"/></Link></>}
     <div className="fisher-account-entry-switch">{registering?<>Already have an account? <Link href={'/sign-in'+nextParam}>Sign in</Link></>:<>New to Fisher? <Link href={'/register'+nextParam}>Create an account</Link></>}</div>
     <div className="fisher-account-entry-help"><AccountIcon name="shield"/><span>Account privacy comes first.</span><Link href="/support">Account help</Link></div>
    </div>
   </div>
  </section>
 </SiteShell>;
}
