import { SiteShell as SharedSiteShell, type SiteShellProps } from '@fisher/ui';

export function SiteShell(props: SiteShellProps) {
  return <SharedSiteShell {...props} navigationVariant="glass"/>;
}
