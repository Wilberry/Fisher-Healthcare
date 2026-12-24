import type { Metadata } from 'next';
import { AccountEntry } from '../../components/account-entry';
import { patientLoginAvailable, readSession, safeLocalRedirect } from '../../lib/patient-auth';
import { betterAuthFormOptions } from '../../lib/better-auth-config';
import { scalarQuery } from '../../lib/public-api';

export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Reset password | Fisher Clinical Care',robots:{index:false,follow:false}};
export default async function ForgotPassword({searchParams}:{searchParams:Promise<{next?:string|string[]}>}){
 const query=await searchParams;
 const next=safeLocalRedirect(scalarQuery(query.next,300));
 const session=await readSession();
 const better=betterAuthFormOptions();
 return <AccountEntry mode="recover" next={next} signedIn={Boolean(session)} enabled={Boolean(better)||patientLoginAvailable()} better={better}/>;
}
