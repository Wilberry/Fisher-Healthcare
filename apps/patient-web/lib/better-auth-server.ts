import 'server-only';
import { betterAuth } from 'better-auth';
import { jwt } from 'better-auth/plugins';
import { Pool } from 'pg';
import nodemailer from 'nodemailer';
import { decodeJwt } from 'jose';
import { after } from 'next/server';
import { getFisherAuthConfig,isFisherQaEmail,PATIENT_AUTH_AUDIENCE,PATIENT_AUTH_CLIENT,PATIENT_AUTH_PURPOSE,type FisherAuthConfig } from './better-auth-config';

export const BETTER_AUTH_COOKIE_PREFIX='fisher-patient';
export type IdentityMail={to:string;kind:'verify'|'reset';url:string};
export type IdentityMailer=(mail:IdentityMail)=>Promise<void>;
export function newIdentityPool(connectionString:string){
 // Fixed separate search_path: never point the Better Auth adapter at public clinical tables.
 return new Pool({connectionString,max:5,options:'-c search_path=fisher_identity'});
}
export function createFisherAuth(config:FisherAuthConfig,database:Pool,send:IdentityMailer){
 return betterAuth({
  appName:'Fisher Clinical Care',baseURL:config.origin,basePath:'/api/auth',secret:config.secret,
  trustedOrigins:[config.origin,...(config.apple?['https://appleid.apple.com']:[])],database,
  telemetry:{enabled:false},logger:{disabled:true},onAPIError:{errorURL:config.origin+'/sign-in?auth=failed'},
  disabledPaths:['/token'],
  advanced:{
   cookiePrefix:BETTER_AUTH_COOKIE_PREFIX,useSecureCookies:!config.local,
   ipAddress:{ipAddressHeaders:['x-fisher-client-ip']}
  },
  session:{expiresIn:60*60*8,disableSessionRefresh:true,freshAge:300,cookieCache:{enabled:false}},
  rateLimit:{enabled:true,storage:'database',window:60,max:100,customRules:{
   '/sign-in/email':{window:60,max:5},'/sign-up/email':{window:60,max:3},
   '/request-password-reset':{window:60,max:3},'/send-verification-email':{window:60,max:3},
   '/reset-password':{window:60,max:5},'/sign-in/social':{window:60,max:5}
  }},
  emailAndPassword:{
   enabled:true,autoSignIn:false,disableSignUp:!config.registration,requireEmailVerification:true,
   minPasswordLength:12,maxPasswordLength:128,revokeSessionsOnPasswordReset:true,
   sendResetPassword:async({user,url})=>send({to:user.email,kind:'reset',url})
  },
  emailVerification:{
   sendOnSignUp:!config.qaDirect,sendOnSignIn:!config.qaDirect,autoSignInAfterVerification:false,expiresIn:3600,
   sendVerificationEmail:async({user,url})=>send({to:user.email,kind:'verify',url})
  },
  user:{additionalFields:{
   termsVersion:{type:'string',required:false,input:false},
   termsAcceptedAt:{type:'date',required:false,input:false}
  }},
  databaseHooks:{user:{create:{before:async(user)=>{
   if(!config.registration)return false;
   if(config.qaDirect){
    // Synthetic reserved addresses are eligible to exercise the QA session only.
    // Do not represent ownership of a real contact or agreement to real policies.
    if(!isFisherQaEmail(user.email))return false;
    return {data:{...user,emailVerified:true}};
   }
   if(!config.termsVersion)return false;
   return {data:{...user,termsVersion:config.termsVersion,termsAcceptedAt:new Date()}};
  }}}},
  account:{accountLinking:{enabled:false,disableImplicitLinking:true},encryptOAuthTokens:true},
  verification:{storeIdentifier:'hashed'},
  socialProviders:{
   ...(config.google?{google:{...config.google,disableImplicitSignUp:true,disableIdTokenSignIn:true,requireEmailVerification:true}}:{}),
   ...(config.apple?{apple:{...config.apple,disableImplicitSignUp:true,disableIdTokenSignIn:true,requireEmailVerification:true}}:{})
  },
  plugins:[jwt({
   disableSettingJwtHeader:true,
   jwks:{keyPairConfig:{alg:'ES256'},rotationInterval:30*24*60*60,gracePeriod:7*24*60*60},
   jwt:{issuer:config.issuer,audience:PATIENT_AUTH_AUDIENCE,expirationTime:'5m',
    getSubject:({user})=>'better-patient:'+user.id,
    definePayload:({user,session})=>({
     sid:session.id,token_use:PATIENT_AUTH_PURPOSE,client_id:PATIENT_AUTH_CLIENT,
     email:user.email,email_verified:user.emailVerified
    })}
  })]
 });
}
type FisherAuth=ReturnType<typeof createFisherAuth>;
let instance:{auth:FisherAuth;config:FisherAuthConfig;pool:Pool}|undefined;
function makeMailer(cfg:FisherAuthConfig):IdentityMailer{
 const url=new URL(cfg.smtpUrl);
 const secure=url.protocol==='smtps:';
 const transport=nodemailer.createTransport({
  host:url.hostname,port:url.port?Number(url.port):secure?465:587,secure,
  requireTLS:!cfg.local&&!secure,
  ...(url.username?{auth:{user:decodeURIComponent(url.username),pass:decodeURIComponent(url.password)}}:{}),
  tls:{rejectUnauthorized:true},connectionTimeout:10000,greetingTimeout:10000,socketTimeout:15000,
  logger:false,debug:false
 });
 return async({to,kind,url:link})=>{
  const subject=kind==='verify'?'Verify your Fisher Clinical Care email':'Reset your Fisher Clinical Care password';
  const text=kind==='verify'?'Confirm your email address to access your Fisher account.':'Use this link to reset your Fisher account password. If you did not request this, you can ignore it.';
  // Node/Next schedules delivery after the response to avoid an email-existence timing signal.
  after(async()=>{try{await transport.sendMail({from:cfg.mailFrom,to,subject,text:text+'\n\n'+link+'\n\nFisher Clinical Care'});}catch{console.error('Fisher identity email delivery failed');}});
 };
}
export function getFisherAuth(){
 const cfg=getFisherAuthConfig();
 if(!cfg)return null;
 if(instance)return instance;
 const pool=newIdentityPool(cfg.databaseUrl);
 instance={auth:createFisherAuth(cfg,pool,makeMailer(cfg)),config:cfg,pool};
 return instance;
}
export async function getVerifiedBetterPatient(headers:Headers){
 const service=getFisherAuth();
 if(!service)return null;
 const current=await service.auth.api.getSession({headers});
 if(!current?.user.emailVerified||!current.user.id||(service.config.qaDirect&&!isFisherQaEmail(current.user.email)))return null;
 // The token is generated ONLY for the BFF, from the verified database session.
 // The public auth route blocks the plugin's token endpoint and response-header exposure.
 const {token}=await service.auth.api.getToken({headers});
 const claims=decodeJwt(token);
 if(claims.sub!=='better-patient:'+current.user.id||claims.sid!==current.session.id||claims.token_use!==PATIENT_AUTH_PURPOSE||
  claims.email_verified!==true||typeof claims.exp!=='number')return null;
 return {accessToken:token,subject:claims.sub,expires:claims.exp};
}
