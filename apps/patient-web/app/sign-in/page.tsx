import type { Metadata } from 'next';
import { AccountEntry } from '../../components/account-entry';
import { patientLoginAvailable, patientRegistrationAvailable, readSession, safeLocalRedirect } from '../../lib/patient-auth';
import { scalarQuery } from '../../lib/public-api';

export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Sign in | Fisher Clinical Care',robots:{index:false,follow:false}};
export default async function SignIn({searchParams}:{searchParams:Promise<{next?:string|string[];auth?:string|string[]}>}){
 const query=await searchParams;
 const next=safeLocalRedirect(scalarQuery(query.next,300));
 const session=await readSession();
 return <AccountEntry mode="login" next={next} signedIn={Boolean(session)} loginEnabled={patientLoginAvailable()} registrationEnabled={patientRegistrationAvailable()} enabled={patientLoginAvailable()} failed={query.auth==='failed'}/>;
}
