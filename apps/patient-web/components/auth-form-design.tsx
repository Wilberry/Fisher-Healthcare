'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useId, useState } from 'react';

type Mode='login'|'register'|'recover';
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
 * credentials are entered at the provider's secure hosted form, never this page. */
export function AuthFormDesign({mode,next,preview=false,connected=false,providers={google:false,apple:false}}:{mode:Mode;next:string;preview?:boolean;connected?:boolean;providers?:{google:boolean;apple:boolean}}){
 const id=useId();
 const registering=mode==='register',recovery=mode==='recover';
 const query=next==='/account'?'':'?next='+encodeURIComponent(next);
 const href=(provider?:'google'|'apple')=>'/auth/login?'+new URLSearchParams({... (registering?{intent:'register'}:{}),next,...(provider?{provider}:{})}).toString();
 if(connected)return <div className="fisher-auth-design" role="group" aria-label="Secure account access">
  {!recovery&&(providers.google||providers.apple)&&<>
   <div className="fisher-auth-socials">
    {providers.google&&<a className="fisher-auth-social fisher-auth-social--google" href={href('google')}><Image src="/auth/google-g.png" width={20} height={20} alt="" unoptimized/><span>Continue with Google</span></a>}
    {providers.apple&&<a className="fisher-auth-social fisher-auth-social--apple" href={href('apple')}><Image src="/auth/apple-mark.png" width={29} height={29} alt="" unoptimized/><span>Continue with Apple</span></a>}
   </div>
   {(providers.google||providers.apple)&&<div className="fisher-auth-divider"><span/><p>or continue with email</p><span/></div>}
  </>}
  <p className="fisher-auth-hint">{recovery?'Open the secure identity service, then choose its password recovery option.':"You'll enter your credentials on Fisher’s secure identity service."}</p>
  <a className="fisher-button fisher-button--primary fisher-entry-action fisher-auth-primary" href={href()}>{recovery?'Continue to password recovery':registering?'Create account securely':'Continue to secure sign-in'}<Icon name="arrow"/></a>
  {!registering&&!recovery&&<div className="fisher-auth-options"><Link href={'/forgot-password'+query}>Forgot password?</Link></div>}
 </div>;
 return <div className="fisher-auth-design" role="group" aria-label={recovery?'Password recovery':registering?'Create an account':'Sign in with email'}>
  {!recovery&&<>
   <div className="fisher-auth-socials">
    <button type="button" className="fisher-auth-social fisher-auth-social--google" disabled aria-label="Continue with Google">
     <Image src="/auth/google-g.png" width={20} height={20} alt="" unoptimized/><span>Continue with Google</span>
    </button>
    <button type="button" className="fisher-auth-social fisher-auth-social--apple" disabled aria-label="Continue with Apple">
     <Image src="/auth/apple-mark.png" width={29} height={29} alt="" unoptimized/><span>Continue with Apple</span>
    </button>
   </div>
   <div className="fisher-auth-divider"><span/> <p>or continue with email</p> <span/></div>
  </>}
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
 </div>;
}
