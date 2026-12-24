'use client';

import Link from 'next/link';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { SiteShell } from './patient-site-shell';
import { AuthFormDesign, type BetterAuthFormOptions } from './auth-form-design';

type Mode='login'|'register'|'recover';
type Props={mode:Mode;next:string;signedIn:boolean;enabled:boolean;loginEnabled?:boolean;registrationEnabled?:boolean;failed?:boolean;providers?:{google:boolean;apple:boolean};better?:BetterAuthFormOptions|undefined;verified?:boolean;resetDone?:boolean};

function AccountIcon({name}:{name:'lock'|'arrow'}){
 const paths={
  lock:<><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/></>,
  arrow:<path d="M4 12h16m-6-6 6 6-6 6"/>,
 };
 return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
export function AccountEntry({mode:initialMode,next,signedIn,enabled:initialEnabled,loginEnabled,registrationEnabled,failed:initialFailed=false,providers={google:false,apple:false},better,verified:initialVerified=false,resetDone:initialResetDone=false}:Props){
 const [mode,setMode]=useState(initialMode);
 const [changed,setChanged]=useState(false);
 const [showInitialNotice,setShowInitialNotice]=useState(true);
 const tabs=useRef<HTMLElement>(null);
 const panel=useRef<HTMLDivElement>(null);
 const previousHeight=useRef(0);
 const resizeAnimation=useRef<Animation|null>(null);
 const recovery=mode==='recover';
 const registering=mode==='register';
 const enabled=recovery?initialEnabled:registering?(registrationEnabled??(initialMode==='register'&&initialEnabled)):(loginEnabled??(initialMode==='login'&&initialEnabled));
 const failed=showInitialNotice&&initialFailed;
 const verified=showInitialNotice&&initialVerified;
 const resetDone=showInitialNotice&&initialResetDone;

 const nextParam=next==='/account'?'':'?next='+encodeURIComponent(next);
 const urlFor=(target:'login'|'register')=>(target==='register'?'/register':'/sign-in')+nextParam;
 const cancelResize=useCallback(()=>{
  const active=resizeAnimation.current;
  resizeAnimation.current=null;
  active?.cancel();
  panel.current?.style.removeProperty('overflow');
 },[]);
 const rememberHeight=useCallback(()=>{
  // Snapshot the current interpolated height before retargeting a rapid switch.
  previousHeight.current=panel.current?.getBoundingClientRect().height??0;
  cancelResize();
 },[cancelResize]);
 function changeMode(event:MouseEvent<HTMLAnchorElement>,target:'login'|'register',fromFooter=false){
  if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return;
  event.preventDefault();
  if(mode===target||panel.current?.querySelector('[aria-busy=true]'))return;
  rememberHeight();
  window.history.pushState(null,'',urlFor(target));
  setShowInitialNotice(false);setChanged(true);setMode(target);
  if(fromFooter){
   const tab=tabs.current?.querySelector<HTMLAnchorElement>(target==='register'?'a:last-child':'a:first-of-type');
   tab?.focus({preventScroll:true});
   const rect=tab?.getBoundingClientRect();
   if(rect&&(rect.top<0||rect.bottom>window.innerHeight)){
    tab?.scrollIntoView({block:'nearest',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
   }
  }
 }
 useEffect(()=>{
  if(initialMode==='recover')return;
  const restore=()=>{
   const target=window.location.pathname==='/register'?'register':window.location.pathname==='/sign-in'?'login':null;
   if(!target)return;
   rememberHeight();setChanged(true);setMode(target);
   setShowInitialNotice(target===initialMode&&new URLSearchParams(window.location.search).has('auth'));
  };
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const preferenceChanged=()=>{if(motion.matches){previousHeight.current=0;cancelResize();}};
  motion.addEventListener('change',preferenceChanged);
  window.addEventListener('popstate',restore);
  return ()=>{window.removeEventListener('popstate',restore);motion.removeEventListener('change',preferenceChanged);cancelResize();};
 },[initialMode,rememberHeight,cancelResize]);
 useLayoutEffect(()=>{
  if(mode==='recover')return;
  document.title=(mode==='register'?'Create account':'Sign in')+' | Fisher Clinical Care';
  const element=panel.current,from=previousHeight.current;
  previousHeight.current=0;
  if(!element||!from||typeof element.animate!=='function'||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const to=element.getBoundingClientRect().height;
  if(Math.abs(from-to)<1)return;
  // Clip only while resizing; animate one continuous height from the live
  // measurement, then return to natural height for validation and accessibility.
  element.style.overflow='hidden';
  const animation=element.animate([{height:from+'px'},{height:to+'px'}],{duration:430,easing:'cubic-bezier(.30,0,.22,1)'});
  resizeAnimation.current=animation;
  const release=()=>{if(resizeAnimation.current===animation){resizeAnimation.current=null;element.style.removeProperty('overflow');}};
  animation.onfinish=release;animation.oncancel=release;
 },[mode]);


 return <SiteShell>
  <section className={'fisher-account-entry'+(!recovery?' fisher-account-entry--minimal':'')} aria-labelledby="fisher-account-heading">
   <div className="fisher-account-entry-grid">
    <div className="fisher-account-entry-card">
     <div className="fisher-account-entry-lock"><AccountIcon name="lock"/></div>
     {!recovery&&<nav ref={tabs} className="fisher-account-entry-tabs" aria-label="Account access" data-mode={mode} data-changed={changed}>
      <a data-fisher-in-place href={urlFor('login')} onClick={e=>changeMode(e,'login')} aria-current={!registering?'page':undefined}>Sign in</a>
      <a data-fisher-in-place href={urlFor('register')} onClick={e=>changeMode(e,'register')} aria-current={registering?'page':undefined}>Create account</a>
     </nav>}
     <div ref={panel} className="fisher-auth-switch-panel"><div key={mode} className={changed?'fisher-auth-switch-content fisher-auth-switch-content--changed':'fisher-auth-switch-content'} data-mode={mode}>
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
     <div className="fisher-account-entry-switch">{recovery?<>Remembered your password? <Link href={'/sign-in'+nextParam}>Back to sign in</Link></>:registering?<>Already have an account? <a data-fisher-in-place href={urlFor('login')} onClick={e=>changeMode(e,'login',true)}>Sign in</a></>:<>New to Fisher? <a data-fisher-in-place href={urlFor('register')} onClick={e=>changeMode(e,'register',true)}>Create an account</a></>}</div>
     </div></div>
    </div>
   </div>
  </section>
 </SiteShell>;
}
