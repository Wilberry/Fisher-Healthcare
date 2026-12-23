import type { ReactNode } from 'react';

type NavItem = { href: string; label: string };
export type SiteShellProps = {
  children: ReactNode;
  subtitle?: string;
  navigation?: ReadonlyArray<NavItem>;
  primaryAction?: NavItem;
  secondaryAction?: NavItem;
  footerNavigation?: ReadonlyArray<NavItem>;
};

function Brand({ subtitle }: { subtitle?: string | undefined }) {
  return <a className="fisher-brand" href="/" aria-label="Fisher Healthcare home">
    <span className="fisher-brand-symbol" aria-hidden="true"><svg viewBox="0 0 42 42" width="30" height="30">
      <path d="M14 14l14 14m0-14L14 28" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round"/>
    </svg></span>
    <span className="fisher-brand-wordmark"><strong>Fisher</strong><small>Healthcare</small>
      {subtitle && <span className="fisher-brand-context">{subtitle}</span>}</span>
  </a>;
}

export function SiteShell({ children, navigation = [], subtitle, primaryAction, secondaryAction, footerNavigation = [] }: SiteShellProps) {
  return <div className="fisher-shell">
    <a href="#main-content" className="fisher-skip">Skip to main content</a>
    <header className="fisher-header">
      <div className="fisher-header-inner">
        <Brand subtitle={subtitle}/>
        {navigation.length > 0 && <nav aria-label="Main navigation" className="fisher-nav">
          {navigation.map(item => <a href={item.href} key={item.href}>{item.label}</a>)}
        </nav>}
        {(primaryAction || secondaryAction) && <div className="fisher-header-actions">
          {secondaryAction && <a className="fisher-button fisher-button--secondary" href={secondaryAction.href}>{secondaryAction.label}</a>}
          {primaryAction && <a className="fisher-button fisher-button--primary" href={primaryAction.href}>{primaryAction.label}</a>}
        </div>}
      </div>
    </header>
    <main id="main-content" tabIndex={-1}>{children}</main>
    <footer className="fisher-footer">
      <div className="fisher-container fisher-footer-inner">
        <div><Brand/><p>Sample collection, without the hospital wait.</p></div>
        {footerNavigation.length > 0 && <nav aria-label="Footer navigation" className="fisher-footer-links">
          {footerNavigation.map(item => <a href={item.href} key={item.href}>{item.label}</a>)}
        </nav>}
        <small>© {new Date().getFullYear()} Fisher Healthcare · Lagos, Nigeria</small>
      </div>
    </footer>
  </div>;
}
