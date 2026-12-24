import {renderToStaticMarkup} from 'react-dom/server';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
const m=vi.hoisted(()=>({account:vi.fn(),session:vi.fn()}));
vi.mock('../../lib/patient-api',()=>({patientAccountData:m.account,patientApi:vi.fn()}));
vi.mock('../../lib/patient-auth',()=>({readSession:m.session}));
vi.mock('server-only',()=>({}));
vi.mock('next/navigation',()=>({useRouter:()=>({refresh:vi.fn()})}));
import AccountPage from './page';
import NewPatientPage from './patients/new/page';
import SupportPage from '../support/page';

describe('signed-in patient controls honor the clinical activation boundary',()=>{
 beforeEach(()=>{
  vi.stubEnv('NODE_ENV','production');vi.stubEnv('FISHER_PHASE2_BOOKING_MODE','synthetic');
  m.account.mockResolvedValue({signedIn:true,available:false,sections:{patients:true,bookings:false,notifications:true,supportCases:true},
    patients:[{id:'patient-one',display_name:'Synthetic Example',relationship:'self',can_book:true,verified:true}],
    bookings:[],notifications:[],supportCases:[]});
  m.session.mockResolvedValue({accessToken:'synthetic'});
 });
 afterEach(()=>{vi.unstubAllEnvs();vi.clearAllMocks();});
 it('retains real account access but shows honest unavailable states instead of non-working action forms',async()=>{
  const html=renderToStaticMarkup(await AccountPage({searchParams:Promise.resolve({})}));
  expect(html).toContain('Sign out');
  expect(html).toContain('Booking history could not be loaded');
  expect(html).not.toContain('No authorized bookings are available');
  expect(html).toContain('Synthetic Example');
  expect(html).not.toContain('Add a family profile');
  expect(html).not.toContain('Revoke my access to this profile');
  expect(html).not.toContain('Request collection address for');
  expect(renderToStaticMarkup(await NewPatientPage())).not.toContain('Submit for verification');
  expect(renderToStaticMarkup(await SupportPage())).not.toContain('Create support request');
 });
 it('preserves synthetic patient controls for isolated development testing',async()=>{
  vi.stubEnv('NODE_ENV','test');
  const html=renderToStaticMarkup(await AccountPage({searchParams:Promise.resolve({})}));
  expect(html).toContain('Add a family profile');
  expect(html).toContain('Revoke my access to this profile');
  expect(html).toContain('Request collection address for');
  expect(renderToStaticMarkup(await NewPatientPage())).toContain('Submit for verification');
  expect(renderToStaticMarkup(await SupportPage())).toContain('Create support request');
 });
});
