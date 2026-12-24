import 'server-only';
import { verifiedOrigin } from '@fisher/auth';
import { readSession } from './patient-auth';
type Item=Record<string,unknown>;
export type PatientRecord={id:string;display_name:string;relationship:string;can_book:boolean;verified:boolean};
export type PatientBooking={id:string;status:string;tier:string;currency:string;total_kobo:number;created_at:string;quote_id?:string|null};
export type SupportCaseRecord={id:string;category:string;status:string;preferred_contact:string;booking_id:string|null;created_at:string};
export type NotificationRecord={id:string;channel:string;template:string;status:string;booking_id:string;created_at:string};
export async function patientApi(path:string,method:'GET'|'POST'='GET',body?:unknown,key?:string){
 const session=await readSession();
 if(!session)return {ok:false as const,status:401 as number,data:null as unknown};
 const root=process.env.FISHER_API_SERVER_URL;
 if(!root)return {ok:false as const,status:503 as number,data:null as unknown};
 try {
  const origin=verifiedOrigin(root,process.env.NODE_ENV!=='production');
  if(!origin)throw new Error('API URL invalid');
  const url=new URL('/api/v1/'+path,origin);
  if(url.origin!==origin.origin)throw new Error('Unexpected API origin');
  const headers:Record<string,string>={authorization:'Bearer '+session.accessToken};
  if(body!==undefined)headers['content-type']='application/json';
  if(key)headers['idempotency-key']=key;
  const result=await fetch(url,{method,headers,...(body!==undefined?{body:JSON.stringify(body)}:{}),
   redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)});
  const data:unknown=await result.json().catch(()=>null);
  return {ok:result.ok,status:result.status,data};
 }catch{return {ok:false as const,status:503,data:null as unknown};}
}
type ApiResponse=Awaited<ReturnType<typeof patientApi>>;
function parseRecords<T>(reply:ApiResponse,isItem:(item:Item)=>item is Item&T){
 // A malformed or unsuccessful upstream response is not an empty record list.
 // Never display an unverified partial list as authoritative.
 if(!reply.ok||!reply.data||typeof reply.data!=='object'||!('data' in reply.data)||!Array.isArray(reply.data.data))
  return {available:false,items:[] as T[]};
 const items:Item[]=reply.data.data;
 if(!items.every(v=>!!v&&typeof v==='object'&&!Array.isArray(v)&&isItem(v)))
  return {available:false,items:[] as T[]};
 return {available:true,items:items.filter(isItem) as T[]};
}
const isPatient=(v:Item):v is Item&PatientRecord=>
 typeof v.id==='string'&&typeof v.display_name==='string'&&typeof v.relationship==='string'&&
 typeof v.can_book==='boolean'&&typeof v.verified==='boolean';
const isBooking=(v:Item):v is Item&PatientBooking=>
 typeof v.id==='string'&&typeof v.status==='string'&&typeof v.tier==='string'&&
 typeof v.currency==='string'&&typeof v.total_kobo==='number'&&Number.isSafeInteger(v.total_kobo)&&v.total_kobo>=0&&
 typeof v.created_at==='string'&&(v.quote_id===undefined||v.quote_id===null||typeof v.quote_id==='string');
const isNotification=(v:Item):v is Item&NotificationRecord=>
 typeof v.id==='string'&&typeof v.channel==='string'&&typeof v.template==='string'&&
 typeof v.status==='string'&&typeof v.booking_id==='string'&&typeof v.created_at==='string';
const isSupportCase=(v:Item):v is Item&SupportCaseRecord=>
 typeof v.id==='string'&&typeof v.category==='string'&&typeof v.status==='string'&&
 typeof v.preferred_contact==='string'&&(v.booking_id===null||typeof v.booking_id==='string')&&typeof v.created_at==='string';
export async function patientAccountData(){
 const session=await readSession();
 const unavailable={ok:false,status:401,data:null};
 const [p,b,n,s]=session
  ?await Promise.all([patientApi('patients'),patientApi('me/bookings'),patientApi('me/notifications'),patientApi('me/support-cases')])
  :[unavailable,unavailable,unavailable,unavailable];
 const patients=parseRecords(p,isPatient),bookings=parseRecords(b,isBooking),
  notifications=parseRecords(n,isNotification),supportCases=parseRecords(s,isSupportCase);
 const sections={patients:patients.available,bookings:bookings.available,notifications:notifications.available,supportCases:supportCases.available};
 return {signedIn:!!session,available:Object.values(sections).every(Boolean),sections,
  patients:patients.items,bookings:bookings.items,notifications:notifications.items,supportCases:supportCases.items};
}
