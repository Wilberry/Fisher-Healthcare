import type { Metadata } from 'next';
import Link from 'next/link';
import { BetterAuthForm } from '../../components/auth-form-design';
import { SiteShell } from '../../components/patient-site-shell';
import { betterAuthFormOptions } from '../../lib/better-auth-config';
import { scalarQuery } from '../../lib/public-api';

export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Set a new password | Fisher Clinical Care',robots:{index:false,follow:false},referrer:'no-referrer'};
export default async function ResetPassword({searchParams}:{searchParams:Promise<{token?:string|string[];error?:string|string[]}>}){
 const query=await searchParams,token=scalarQuery(query.token,4096),options=betterAuthFormOptions();
 return <SiteShell navigation={[{href:'/',label:'Home'},{href:'/support',label:'Account help'}]}>
  <section className="fisher-account-entry fisher-account-entry--minimal" aria-labelledby="fisher-reset-heading">
   <div className="fisher-account-entry-grid"><div className="fisher-account-entry-card">
    <p className="fisher-eyebrow">Account recovery</p><h1 id="fisher-reset-heading">Set a new password</h1>
    {token&&options&&!query.error?<BetterAuthForm mode="reset" next="/account" options={options} token={token}/>:
     <div className="fisher-account-entry-alert" role="status">This password reset link is unavailable. <Link href="/forgot-password">Request a new link</Link>.</div>}
    <div className="fisher-account-entry-switch"><Link href="/sign-in">Back to sign in</Link></div>
   </div></div>
  </section>
 </SiteShell>;
}
