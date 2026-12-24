import type { Metadata } from 'next';
import { AccountEntry } from '../../components/account-entry';
import { patientRegistrationAvailable, patientLoginAvailable, readSession, safeLocalRedirect } from '../../lib/patient-auth';
import { scalarQuery } from '../../lib/public-api';

export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Create account | Fisher Clinical Care',robots:{index:false,follow:false}};
export default async function Register({searchParams}:{searchParams:Promise<{next?:string|string[];auth?:string|string[]}>}){
 const query=await searchParams;
 const next=safeLocalRedirect(scalarQuery(query.next,300));
 const session=await readSession();
 return <AccountEntry mode="register" next={next} signedIn={Boolean(session)} loginEnabled={patientLoginAvailable()} registrationEnabled={patientRegistrationAvailable()} enabled={patientRegistrationAvailable()} failed={query.auth==='failed'}/>;
}
