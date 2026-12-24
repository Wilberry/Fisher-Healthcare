import { SiteShell as SharedSiteShell, type SiteShellProps } from '@fisher/ui';
import { PatientFooter } from './patient-footer';

// The public menu uses canonical homepage section links on every public route.
// Account and staff tools retain their context-specific navigation.
export const publicNavigation = [
  {href:'/',label:'Home'},
  {href:'/#how-it-works',label:'How it works'},
  {href:'/#services',label:'Our services'},
  {href:'/#safety',label:'Safety'},
  {href:'/tests',label:'Tests & pricing'},
  {href:'/support',label:'Customer care'},
] as const;
export const publicPrimaryAction = {href:'/book',label:'Explore collection'} as const;
export const publicSecondaryAction = {href:'/sign-in',label:'Sign in'} as const;

type PublicProps = Omit<SiteShellProps,'navigation'|'primaryAction'|'secondaryAction'|'subtitle'|'navigationVariant'> & {scope?:'public'};
type PrivateProps = Omit<SiteShellProps,'navigationVariant'> & {scope:'account'|'staff'};

export function SiteShell({scope,...props}:PublicProps|PrivateProps) {
  if(scope==='staff')return <SharedSiteShell {...props} navigationVariant="glass"/>;
  if(scope==='account')return <SharedSiteShell {...props} navigationVariant="glass" footer={<PatientFooter/>}/>;
  return <SharedSiteShell {...props} navigation={publicNavigation} primaryAction={publicPrimaryAction} secondaryAction={publicSecondaryAction} navigationVariant="glass" footer={<PatientFooter/>}/>;
}
