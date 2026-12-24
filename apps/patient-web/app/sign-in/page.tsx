import type { Metadata } from 'next';
import { AccountEntry } from '../../components/account-entry';
import { patientLoginAvailable, patientRegistrationAvailable, patientProviderConnection, readSession, safeLocalRedirect } from '../../lib/patient-auth';
import { betterAuthFormOptions } from '../../lib/better-auth-config';
import { scalarQuery } from '../../lib/public-api';

export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Sign in | Fisher Clinical Care',robots:{index:false,follow:false}};
export default async function SignIn({searchParams}:{searchParams:Promise<{next?:string|string[];auth?:string|string[]}>}){
 const query=await searchParams;
 const next=safeLocalRedirect(scalarQuery(query.next,300));
 const session=await readSession();
 const better=betterAuthFormOptions();
 return <AccountEntry mode="login" next={next} signedIn={Boolean(session)} loginEnabled={Boolean(better)||patientLoginAvailable()} registrationEnabled={Boolean(better?.registration)||patientRegistrationAvailable()} enabled={Boolean(better)||patientLoginAvailable()} better={better} providers={{google:Boolean(patientProviderConnection('google')),apple:Boolean(patientProviderConnection('apple'))}} failed={query.auth==='failed'} verified={query.auth==='verified'} resetDone={query.auth==='reset'}/>;
}
