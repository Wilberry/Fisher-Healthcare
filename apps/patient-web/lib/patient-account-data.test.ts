import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
const m=vi.hoisted(()=>({readSession:vi.fn()}));
vi.mock('./patient-auth',()=>({readSession:m.readSession}));
import { patientAccountData } from './patient-api';
import { syntheticBookingAvailable, syntheticCheckoutAvailable, syntheticGuestAvailable } from './patient-workflow-mode';

describe('patient account and workflow readiness',()=>{
 const validPatient={id:'patient-a',display_name:'Synthetic Person',relationship:'self',can_book:false,verified:false};
 const validSupport={id:'support-a',category:'account_access',status:'open',preferred_contact:'email',booking_id:null,created_at:'2026-01-01'};
 beforeEach(()=>{
  vi.stubEnv('NODE_ENV','production');vi.stubEnv('FISHER_API_SERVER_URL','https://api.example.test');
  m.readSession.mockResolvedValue({accessToken:'synthetic-server-only-token'});
 });
 afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();vi.clearAllMocks();});
 function fixture(overrides:Record<string,{status?:number;body:unknown}>={}){
  vi.stubGlobal('fetch',vi.fn(async(input:URL)=>{
   const route=input.pathname.replace('/api/v1/','');
   const rows=route==='patients'?[validPatient]:route==='me/support-cases'?[validSupport]:[];
   const result=overrides[route]??{body:{data:rows}};
   return Response.json(result.body,{status:result.status??200});
  }));
 }
 it('keeps authenticated access and bookings separate from production activation',()=>{
  vi.stubEnv('FISHER_PHASE2_BOOKING_MODE','synthetic');
  vi.stubEnv('FISHER_PHASE2_PAYMENT_MODE','staging');
  vi.stubEnv('FISHER_PHASE2_EMAIL_MODE','staging');
  expect([syntheticBookingAvailable(),syntheticCheckoutAvailable(),syntheticGuestAvailable()]).toEqual([false,false,false]);
  vi.stubEnv('NODE_ENV','test');
  expect([syntheticBookingAvailable(),syntheticCheckoutAvailable(),syntheticGuestAvailable()]).toEqual([true,true,true]);
  vi.stubEnv('FISHER_PHASE2_EMAIL_MODE','');
  expect(syntheticCheckoutAvailable()).toBe(true);
  expect(syntheticGuestAvailable()).toBe(false);
  vi.stubEnv('FISHER_PHASE2_BOOKING_MODE','');
  expect([syntheticBookingAvailable(),syntheticCheckoutAvailable(),syntheticGuestAvailable()]).toEqual([false,false,false]);
 });
 it('distinguishes empty authorized lists from unavailable histories and supports standalone support cases',async()=>{
  fixture();
  const good=await patientAccountData();
  expect(good.available).toBe(true);
  expect(good.sections).toEqual({patients:true,bookings:true,notifications:true,supportCases:true});
  expect(good.bookings).toEqual([]);
  expect(good.supportCases).toEqual([validSupport]);
  fixture({'me/bookings':{status:503,body:{data:[{id:'forged-booking'}]}},'me/notifications':{body:{data:[]}}});
  const partial=await patientAccountData();
  expect(partial.available).toBe(false);
  expect(partial.sections).toEqual({patients:true,bookings:false,notifications:true,supportCases:true});
  expect(partial.bookings).toEqual([]);
  expect(partial.patients).toEqual([validPatient]);
 });
 it('rejects malformed success envelopes or incomplete record lists instead of claiming no records exist',async()=>{
  fixture({'patients':{body:{data:[validPatient,{}]}},'me/bookings':{body:{data:null}}});
  const account=await patientAccountData();
  expect(account.sections.patients).toBe(false);
  expect(account.sections.bookings).toBe(false);
  expect(account.patients).toEqual([]);
  expect(account.bookings).toEqual([]);
 });
 it('does not fetch any private records for a signed-out visitor',async()=>{
  m.readSession.mockResolvedValue(null);
  fixture();
  const account=await patientAccountData();
  expect(account.signedIn).toBe(false);
  expect(account.available).toBe(false);
  expect(fetch).not.toHaveBeenCalled();
 });
});
