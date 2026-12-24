import Link from 'next/link';
import { SiteShell } from './patient-site-shell';
import { AuthFormDesign, type BetterAuthFormOptions } from './auth-form-design';

type Mode='login'|'register'|'recover';
type Props={mode:Mode;next:string;signedIn:boolean;enabled:boolean;failed?:boolean;providers?:{google:boolean;apple:boolean};better?:BetterAuthFormOptions|undefined;verified?:boolean;resetDone?:boolean};

function AccountIcon({name}:{name:'shield'|'lock'|'arrow'}){
 const paths={
  shield:<><path d="M12 3 4.5 6v6c0 5 3.5 7.4 7.5 9 4-1.6 7.5-4 7.5-9V6z"/><path d="m8.5 12 2.4 2.4 4.7-4.8"/></>,
  lock:<><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/></>,
  arrow:<path d="M4 12h16m-6-6 6 6-6 6"/>,
 };
 return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
export function AccountEntry({mode,next,signedIn,enabled,failed=false,providers={google:false,apple:false},better,verified=false,resetDone=false}:Props){
 const registering=mode==='register';
 const recovery=mode==='recover';
 const nextParam=next==='/account'?'':'?next='+encodeURIComponent(next);

 return <SiteShell navigation={[{href:'/',label:'Home'},{href:'/tests',label:'Tests & pricing'},{href:'/support',label:'Customer care'}]}>
  <section className={'fisher-account-entry'+(!recovery?' fisher-account-entry--minimal':'')} aria-labelledby="fisher-account-heading">
   <div className="fisher-account-entry-grid">
    <div className="fisher-account-entry-card">
     <div className="fisher-account-entry-lock"><AccountIcon name="lock"/></div>
     {!recovery&&<nav className="fisher-account-entry-tabs" aria-label="Account access">
      <Link href={'/sign-in'+nextParam} aria-current={!registering?'page':undefined}>Sign in</Link>
      <Link href={'/register'+nextParam} aria-current={registering?'page':undefined}>Create account</Link>
     </nav>}
     <p className="fisher-eyebrow">{recovery?'Account recovery':registering?'Get started':'Welcome back'}</p>
     <h1 id="fisher-account-heading">{recovery?'Reset your password':registering?'Create your Fisher account':'Sign in to your Fisher account'}</h1>
     {recovery&&<p className="fisher-account-entry-description">Enter the email address associated with your account to request a secure reset link.</p>}
     {verified&&<div className="fisher-account-entry-alert" role="status">Your email is verified. Sign in to continue.</div>}
     {resetDone&&<div className="fisher-account-entry-alert" role="status">Your password has been reset. Sign in again.</div>}
     {failed&&<div className="fisher-account-entry-alert fisher-account-entry-alert--error" role="status"><strong>We couldn’t complete account access.</strong><p>Please try again. No account access was granted from the unsuccessful attempt.</p></div>}
     {signedIn?<><div className="fisher-account-entry-alert" role="status"><strong>You’re already signed in</strong><p>Continue to your verified Fisher account.</p></div><Link className="fisher-button fisher-button--primary fisher-entry-action" href={next}>Continue to your account <AccountIcon name="arrow"/></Link></>:
      <>
       {recovery&&!enabled&&!better&&<div className="fisher-auth-availability" role="status"><span className="fisher-auth-availability-dot"/><div><strong>Password recovery is not available yet</strong><small>Account access opens when authentication is connected. Do not enter real credentials.</small></div></div>}
       <AuthFormDesign mode={mode} next={next} connected={enabled} providers={providers} better={better}/>
      </>}
     <div className="fisher-account-entry-switch">{recovery?<>Remembered your password? <Link href={'/sign-in'+nextParam}>Back to sign in</Link></>:registering?<>Already have an account? <Link href={'/sign-in'+nextParam}>Sign in</Link></>:<>New to Fisher? <Link href={'/register'+nextParam}>Create an account</Link></>}</div>
     <div className="fisher-account-entry-help"><AccountIcon name="shield"/><span>Account privacy comes first.</span><Link href="/support">Account help</Link></div>
    </div>
   </div>
  </section>
 </SiteShell>;
}
