'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useId, useState, useRef, useEffect, type FormEvent } from 'react';

type Mode='login'|'register'|'recover';
export type BetterAuthFormOptions={registration:boolean;google:boolean;apple:boolean;termsUrl:string;privacyUrl:string;qaDirect?:boolean};
type IconName='email'|'person'|'lock'|'eye'|'eyeOff'|'arrow';
function Icon({name}:{name:IconName}){
 const paths={
  email:<><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/></>,
  person:<><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></>,
  lock:<><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/></>,
  eye:<><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.7"/></>,
  eyeOff:<><path d="m3 3 18 18M10.7 6.1 12 6c6.5 0 10 6 10 6s-1.2 2-3.7 3.8M6.5 7.8C3.5 9.5 2 12 2 12s3.5 6 10 6c1.1 0 2.1-.2 3-.5"/></>,
  arrow:<path d="M4 12h16m-6-6 6 6-6 6"/>
 };
 return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function TextInput({id,label,placeholder,type,icon,preview}:{id:string;label:string;placeholder:string;type:'email'|'text';icon:'email'|'person';preview:boolean}){
 return <div className="fisher-auth-field">
  <label htmlFor={id}>{label}</label>
  <div className="fisher-auth-input"><span aria-hidden="true"><Icon name={icon}/></span>
   <input id={id} type={type} placeholder={placeholder} disabled={!preview} autoComplete="off" spellCheck={false}/>
  </div>
 </div>;
}

function PasswordInput({id,label,placeholder,preview,hint}:{id:string;label:string;placeholder:string;preview:boolean;hint?:string|undefined}){
 const [show,setShow]=useState(false);
 return <div className="fisher-auth-field">
  <label htmlFor={id}>{label}</label>
  <div className="fisher-auth-input"><span aria-hidden="true"><Icon name="lock"/></span>
   <input id={id} type={show?'text':'password'} placeholder={placeholder} disabled={!preview} autoComplete="off" aria-describedby={hint?id+'-hint':undefined}/>
   <button type="button" className="fisher-auth-eye" disabled={!preview} aria-label={show?'Hide '+label.toLowerCase():'Show '+label.toLowerCase()} onClick={()=>setShow(v=>!v)}><Icon name={show?'eyeOff':'eye'}/></button>
  </div>
  {hint&&<small id={id+'-hint'} className="fisher-auth-hint">{hint}</small>}
 </div>;
}

/** Missing-provider presentation stays disabled and unnamed. When configured,
 * credentials are entered only with Better Auth's configured same-origin POST flow, or at the legacy provider's hosted form. */
export function AuthFormDesign({mode,next,preview=false,connected=false,providers={google:false,apple:false},better}:{mode:Mode;next:string;preview?:boolean;connected?:boolean;providers?:{google:boolean;apple:boolean};better?:BetterAuthFormOptions|undefined}){
 const id=useId();
 const registering=mode==='register',recovery=mode==='recover';
 const query=next==='/account'?'':'?next='+encodeURIComponent(next);
 const href=(provider?:'google'|'apple')=>'/auth/login?'+new URLSearchParams({... (registering?{intent:'register'}:{}),next,...(provider?{provider}:{})}).toString();
 if(better&&(mode!=='register'||better.registration))return <BetterAuthForm mode={mode} next={next} options={better}/>;
 if(connected&&!better)return <div className="fisher-auth-design" role="group" aria-label="Secure account access">
  <p className="fisher-auth-hint">{recovery?'Open the secure identity service, then choose its password recovery option.':"You'll enter your credentials on Fisher’s secure identity service."}</p>
  <a className="fisher-button fisher-button--primary fisher-entry-action fisher-auth-primary" href={href()}>{recovery?'Continue to password recovery':registering?'Create account securely':'Continue to secure sign-in'}<Icon name="arrow"/></a>
  {!registering&&!recovery&&<div className="fisher-auth-options"><Link href={'/forgot-password'+query}>Forgot password?</Link></div>}
  {!recovery&&(providers.google||providers.apple)&&<>
   <div className="fisher-auth-divider"><span/><p>or continue with</p><span/></div>
   <div className="fisher-auth-socials">
    {providers.google&&<a className="fisher-auth-social fisher-auth-social--google" href={href('google')}><Image src="/auth/google-g.png" width={20} height={20} alt="" unoptimized/><span>Continue with Google</span></a>}
    {providers.apple&&<a className="fisher-auth-social fisher-auth-social--apple" href={href('apple')}><Image src="/auth/apple-mark.png" width={29} height={29} alt="" unoptimized/><span>Continue with Apple</span></a>}
   </div>
  </>}
 </div>;
 return <div className="fisher-auth-design" role="group" aria-label={recovery?'Password recovery':registering?'Create an account':'Sign in with email'}>
  <div className="fisher-auth-fields">
   {registering&&<div className="fisher-auth-name-grid">
    <TextInput id={id+'-first'} label="First name" placeholder="First name" type="text" icon="person" preview={preview}/>
    <TextInput id={id+'-last'} label="Last name" placeholder="Last name" type="text" icon="person" preview={preview}/>
   </div>}
   <TextInput id={id+'-email'} label="Email address" placeholder="you@example.com" type="email" icon="email" preview={preview}/>
   {!recovery&&<PasswordInput id={id+'-password'} label="Password" placeholder={registering?'Create a strong password':'Enter your password'} preview={preview} hint={registering?'Use a long, unique password.':undefined}/>}
   {registering&&<PasswordInput id={id+'-confirm'} label="Confirm password" placeholder="Re-enter your password" preview={preview}/>}
  </div>
  {!registering&&!recovery&&<div className="fisher-auth-options">
   <label><input type="checkbox" disabled={!preview}/>Remember me</label>
   <Link href={'/forgot-password'+query}>Forgot password?</Link>
  </div>}
  {registering&&<div className="fisher-auth-options fisher-auth-consent"><label><input type="checkbox" disabled={!preview}/>I agree to the Terms of Service and Privacy Notice.</label></div>}
  <button type="button" className="fisher-button fisher-button--primary fisher-entry-action fisher-auth-primary" disabled>{recovery?'Send reset link':registering?'Create account':'Sign in'}<Icon name="arrow"/></button>
  {!recovery&&<>
   <div className="fisher-auth-divider"><span/> <p>or continue with</p> <span/></div>
   <div className="fisher-auth-socials">
    <button type="button" className="fisher-auth-social fisher-auth-social--google" disabled aria-label="Continue with Google">
     <Image src="/auth/google-g.png" width={20} height={20} alt="" unoptimized/><span>Continue with Google</span>
    </button>
    <button type="button" className="fisher-auth-social fisher-auth-social--apple" disabled aria-label="Continue with Apple">
     <Image src="/auth/apple-mark.png" width={29} height={29} alt="" unoptimized/><span>Continue with Apple</span>
    </button>
   </div>
  </>}
 </div>;
}

function LiveField({id,name,label,type='text',autoComplete,placeholder}:{id:string;name:string;label:string;type?:'text'|'email';autoComplete:string;placeholder?:string}){
 return <div className="fisher-auth-field"><label htmlFor={id}>{label}</label><div className="fisher-auth-input"><span aria-hidden="true"><Icon name={type==='email'?'email':'person'}/></span><input id={id} name={name} type={type} autoComplete={autoComplete} placeholder={placeholder} maxLength={type==='email'?320:80} required spellCheck={false}/></div></div>;
}
function LivePassword({id,name,label,creating}:{id:string;name:string;label:string;creating:boolean}){
 const [show,setShow]=useState(false);
 return <div className="fisher-auth-field"><label htmlFor={id}>{label}</label><div className="fisher-auth-input"><span aria-hidden="true"><Icon name="lock"/></span>
  <input id={id} name={name} type={show?'text':'password'} autoComplete={creating?'new-password':'current-password'} minLength={12} maxLength={128} required placeholder={creating?'At least 12 characters':'Enter your password'}/>
  <button type="button" className="fisher-auth-eye" aria-label={show?'Hide '+label.toLowerCase():'Show '+label.toLowerCase()} onClick={()=>setShow(v=>!v)}><Icon name={show?'eyeOff':'eye'}/></button></div>
 </div>;
}
async function authPost(path:string,body:Record<string,unknown>,signal:AbortSignal):Promise<{ok:boolean;error?:string;url?:string}>{
 const response=await fetch('/api/auth/'+path,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify(body),signal,redirect:'error'});
 const data:unknown=await response.json().catch(()=>null);
 const value=data&&typeof data==='object'?data as Record<string,unknown>:{};
 return {ok:response.ok&&value.ok===true,...(typeof value.error==='string'?{error:value.error}:{}),...(typeof value.url==='string'?{url:value.url}:{})};
}
export function BetterAuthForm({mode,next,options,token}:{mode:Mode|'reset';next:string;options:BetterAuthFormOptions;token?:string|undefined}){
 const id=useId(),form=useRef<HTMLFormElement>(null);
 const activeRequest=useRef<AbortController|null>(null);
 useEffect(()=>()=>{activeRequest.current?.abort();},[]);
 const [pending,setPending]=useState(false),[notice,setNotice]=useState(''),[error,setError]=useState(''),[accepted,setAccepted]=useState(false);
 const register=mode==='register',login=mode==='login',recover=mode==='recover',reset=mode==='reset';
 const query=next==='/account'?'':'?next='+encodeURIComponent(next);
 const fieldData=()=>new FormData(form.current??undefined);
 async function perform(path:string,body:Record<string,unknown>,success?:string){
  if(activeRequest.current)return;
  const controller=new AbortController();activeRequest.current=controller;
  setPending(true);setError('');setNotice('');
  try{
   const result=await authPost(path,body,controller.signal);
   if(controller.signal.aborted)return;
   if(!result.ok){setError(result.error??'Something went wrong. Please try again.');return;}
   if(result.url){window.location.assign(result.url);return;}
   if(success)setNotice(success);
   if(reset){form.current?.reset();window.location.assign('/sign-in?auth=reset');}
   if(register)form.current?.reset();
  }catch{if(!controller.signal.aborted)setError('Unable to connect. Please try again.');}
  finally{if(activeRequest.current===controller)activeRequest.current=null;if(!controller.signal.aborted)setPending(false);}
 }
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(pending)return;
  const data=fieldData(),password=data.get('password'),confirmPassword=data.get('confirmPassword');
  if((register||reset)&&password!==confirmPassword){setError('Passwords do not match.');return;}
  if(register&&!options.qaDirect&&!accepted){setError('Please accept the Terms of Service and Privacy Notice.');return;}
  if(register)await perform('sign-up/email',{firstName:data.get('firstName'),lastName:data.get('lastName'),email:data.get('email'),password,confirmPassword,acceptTerms:accepted,next},options.qaDirect?'You can now sign in with your test account.':'Check your email for a verification link before signing in.');
  else if(login)await perform('sign-in/email',{email:data.get('email'),password,rememberMe:data.get('rememberMe')==='on',next});
  else if(recover)await perform('request-password-reset',{email:data.get('email')},'If an account exists, a reset link will be sent to that email address.');
  else await perform('reset-password',{token,password,confirmPassword});
 }
 async function social(provider:'google'|'apple'){
  if(pending)return;
  if(register&&!options.qaDirect&&!accepted){setError('Please accept the Terms of Service and Privacy Notice.');return;}
  await perform('sign-in/social',{provider,register,acceptTerms:accepted,next});
 }
 async function resend(){
  const email=fieldData().get('email');
  if(typeof email!=='string'||!email.trim()){setError('Enter your email address first.');return;}
  await perform('send-verification-email',{email},'If verification is needed, a link will be sent to that email address.');
 }
 return <div className="fisher-auth-design" role="group" aria-busy={pending} aria-label={register?'Create an account':login?'Sign in with email':recover?'Password recovery':'Set new password'}>
  {error&&<div className="fisher-account-entry-alert fisher-account-entry-alert--error" role="alert">{error}</div>}
  {notice&&<div className="fisher-account-entry-alert" role="status">{notice}</div>}
  <form ref={form} method="post" action={'/api/auth/'+(register?'sign-up/email':login?'sign-in/email':recover?'request-password-reset':'reset-password')} onSubmit={submit} className="fisher-auth-live-form" aria-busy={pending}>
   <fieldset disabled={pending} className="fisher-auth-live-fields">
    <div className="fisher-auth-fields">
     {register&&<div className="fisher-auth-name-grid"><LiveField id={id+'-first'} name="firstName" label="First name" autoComplete="given-name" placeholder="First name"/><LiveField id={id+'-last'} name="lastName" label="Last name" autoComplete="family-name" placeholder="Last name"/></div>}
     {!reset&&<LiveField id={id+'-email'} name="email" type="email" label="Email address" autoComplete="email" placeholder={options.qaDirect?"you@example.test":"you@example.com"}/>}
     {!recover&&<LivePassword id={id+'-password'} name="password" label={reset?'New password':'Password'} creating={register||reset}/>}
     {(register||reset)&&<LivePassword id={id+'-confirm'} name="confirmPassword" label="Confirm password" creating/>}
    </div>
    {login&&<div className="fisher-auth-options"><label><input name="rememberMe" type="checkbox" defaultChecked/>Remember me</label><Link href={'/forgot-password'+query}>Forgot password?</Link></div>}
    {register&&!options.qaDirect&&<div className="fisher-auth-options fisher-auth-consent"><label><input name="acceptTerms" type="checkbox" checked={accepted} onChange={e=>setAccepted(e.target.checked)} required/>I agree to the <Link href={options.termsUrl}>Terms of Service</Link> and <Link href={options.privacyUrl}>Privacy Notice</Link>.</label></div>}
    <button type="submit" className="fisher-button fisher-button--primary fisher-entry-action fisher-auth-primary" disabled={pending}>{pending?'Please wait…':register?'Create account':login?'Sign in':recover?'Send reset link':'Set new password'}<Icon name="arrow"/></button>
   </fieldset>
  </form>
  {(login||register)&&!options.qaDirect&&<><div className="fisher-auth-divider"><span/><p>or continue with</p><span/></div><div className="fisher-auth-socials">
   <button type="button" className="fisher-auth-social fisher-auth-social--google" disabled={!options.google||pending} onClick={()=>void social('google')}><Image src="/auth/google-g.png" width={20} height={20} alt="" unoptimized/><span>Continue with Google</span></button>
   <button type="button" className="fisher-auth-social fisher-auth-social--apple" disabled={!options.apple||pending} onClick={()=>void social('apple')}><Image src="/auth/apple-mark.png" width={29} height={29} alt="" unoptimized/><span>Continue with Apple</span></button>
  </div></>}
  {(login||register)&&!options.qaDirect&&<button type="button" className="fisher-auth-resend" disabled={pending} onClick={()=>void resend()}>Resend verification email</button>}
 </div>;
}
