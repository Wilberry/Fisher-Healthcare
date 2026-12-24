import { verifiedOrigin } from '@fisher/auth';

export const PATIENT_AUTH_AUDIENCE='fisher-patient-api';
export const PATIENT_AUTH_CLIENT='fisher-patient-web';
export const PATIENT_AUTH_PURPOSE='fisher-patient-bff';
export function betterAuthSelected(){return process.env.FISHER_PATIENT_AUTH_PROVIDER==='better-auth';}
// Reserved test domain only; these addresses are never real verified contacts.
export function isFisherQaEmail(value:string){return /^[a-z0-9][a-z0-9._+-]{0,63}@example\.test$/i.test(value);}

export type FisherAuthConfig={
 origin:string;issuer:string;databaseUrl:string;secret:string;
 registration:boolean;termsVersion:string;termsUrl:string;privacyUrl:string;
 smtpUrl:string;mailFrom:string;local:boolean;trustProxy?:boolean;qaDirect?:boolean;
 google?:{clientId:string;clientSecret:string};apple?:{clientId:string;clientSecret:string};
};
const policyPath=(value:string|undefined,origin:string)=>{
 if(!value)return null;
 try{const url=new URL(value,origin);return url.origin===origin&&url.pathname!=='/'&&!url.username&&!url.password&&!url.hash?url.pathname+url.search:null;}catch{return null;}
};
export function getFisherAuthConfig():FisherAuthConfig|null{
 if(!betterAuthSelected()||process.env.FISHER_ACCOUNT_ACCESS_MODE!=='enabled')return null;
 const local=process.env.NODE_ENV!=='production'&&process.env.FISHER_AUTH_ALLOW_LOOPBACK_HTTP==='synthetic-only';
 const origin=verifiedOrigin(process.env.FISHER_WEB_ORIGIN,local);
 const api=verifiedOrigin(process.env.FISHER_API_SERVER_URL,local);
 const databaseUrl=process.env.FISHER_BETTER_AUTH_DATABASE_URL,secret=process.env.FISHER_BETTER_AUTH_SECRET;
 const smtpUrl=process.env.FISHER_AUTH_SMTP_URL,mailFrom=process.env.FISHER_AUTH_MAIL_FROM;
 if(!origin||!api||!databaseUrl||!secret||!smtpUrl||!mailFrom||!(/^[A-Za-z0-9_-]{43}$/.test(secret)))return null;
 try{
  const db=new URL(databaseUrl),smtp=new URL(smtpUrl);
  if(!['postgresql:','postgres:'].includes(db.protocol)||!db.hostname||!db.username||db.searchParams.has('options')||!['smtp:','smtps:'].includes(smtp.protocol)||!smtp.hostname)return null;
  if(!local&&(!smtp.username||!smtp.password))return null;
  if(local&&!['127.0.0.1','localhost'].includes(smtp.hostname))return null;
  if(!/^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$/.test(mailFrom))return null;
 }catch{return null;}
 const registration=process.env.FISHER_AUTH_PUBLIC_REGISTRATION==='enabled';
 const qaDirect=process.env.FISHER_AUTH_QA_DIRECT_SIGNUP==='synthetic-only';
 if(qaDirect){
  // This flag is deliberately bound to the single isolated QA origin and database.
  const db=new URL(databaseUrl),smtp=new URL(smtpUrl);
  if(local||origin.origin!=='https://qa.fisherclinicalcare.com'||api.origin!=='https://api-tls'||
   db.hostname!=='postgres'||db.pathname!=='/fisher_auth_qa'||db.username!=='fisher_qa_identity'||
   smtp.hostname!=='mailpit'||!registration||process.env.FISHER_PHASE2_BOOKING_MODE||
   process.env.FISHER_AUTH_GOOGLE_CLIENT_ID||process.env.FISHER_AUTH_APPLE_CLIENT_ID)return null;
 }
 const termsVersion=process.env.FISHER_AUTH_TERMS_VERSION??'';
 const termsUrl=policyPath(process.env.FISHER_AUTH_TERMS_URL,origin.origin);
 const privacyUrl=policyPath(process.env.FISHER_AUTH_PRIVACY_URL,origin.origin);
 if(registration&&!qaDirect&&(!/^[A-Za-z0-9._-]{1,64}$/.test(termsVersion)||!termsUrl||!privacyUrl))return null;
 const googleId=process.env.FISHER_AUTH_GOOGLE_CLIENT_ID,googleSecret=process.env.FISHER_AUTH_GOOGLE_CLIENT_SECRET;
 const appleId=process.env.FISHER_AUTH_APPLE_CLIENT_ID,appleSecret=process.env.FISHER_AUTH_APPLE_CLIENT_SECRET;
 return {origin:origin.origin,issuer:origin.origin+'/api/auth',databaseUrl,secret,registration,termsVersion,termsUrl:termsUrl??'',privacyUrl:privacyUrl??'',smtpUrl,mailFrom,local,qaDirect,trustProxy:!local&&process.env.FISHER_AUTH_TRUST_PROXY==='fisher-private-ingress',
  ...(googleId&&googleSecret?{google:{clientId:googleId,clientSecret:googleSecret}}:{}),...(appleId&&appleSecret?{apple:{clientId:appleId,clientSecret:appleSecret}}:{})};
}

export function betterAuthFormOptions(){
 const config=getFisherAuthConfig();
 return config?{registration:config.registration,google:Boolean(config.google),apple:Boolean(config.apple),termsUrl:config.termsUrl,privacyUrl:config.privacyUrl,qaDirect:Boolean(config.qaDirect)}:undefined;
}
