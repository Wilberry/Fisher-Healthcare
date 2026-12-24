import type { ReactNode } from 'react';
import { BrandMark } from './brand-mark';
import { MobileNavigation } from './mobile-navigation';

type NavItem = { href: string; label: string };
export type SiteShellProps = {
  children: ReactNode;
  subtitle?: string;
  navigation?: ReadonlyArray<NavItem>;
  primaryAction?: NavItem;
  secondaryAction?: NavItem;
  footerNavigation?: ReadonlyArray<NavItem>;
  footer?: ReactNode;
  navigationVariant?: 'standard' | 'glass';
};

function Brand({ subtitle }: { subtitle?: string | undefined }) {
  return <a className="fisher-brand" href="/" aria-label="Fisher Clinical Care home">
    <span className="fisher-brand-symbol" aria-hidden="true"><BrandMark/></span>
    <span className="fisher-brand-wordmark"><strong>Fisher</strong><small>Clinical Care</small>
      {subtitle && <span className="fisher-brand-context">{subtitle}</span>}</span>
  </a>;
}

export function SiteShell({ children, navigation = [], subtitle, primaryAction, secondaryAction, footerNavigation = [], footer, navigationVariant = 'standard' }: SiteShellProps) {
  return <div className="fisher-shell">
    <a href="#main-content" className="fisher-skip">Skip to main content</a>
    <header className={navigationVariant === 'glass' ? "fisher-header fisher-header--glass" : "fisher-header"}>
      <div className="fisher-header-inner">
        <Brand subtitle={subtitle}/>
        {navigation.length > 0 && <nav aria-label="Main navigation" className="fisher-nav">
          {navigation.map(item => <a href={item.href} key={item.href}>{item.label}</a>)}
        </nav>}
        {(primaryAction || secondaryAction) && <div className="fisher-header-actions">
          {secondaryAction && <a className="fisher-button fisher-button--secondary" href={secondaryAction.href}>{secondaryAction.label}</a>}
          {primaryAction && <a className="fisher-button fisher-button--primary" href={primaryAction.href}>{primaryAction.label}</a>}
        </div>}
        {navigationVariant === 'glass' && (navigation.length > 0 || primaryAction || secondaryAction) && <MobileNavigation navigation={navigation} {...(primaryAction ? {primaryAction} : {})} {...(secondaryAction ? {secondaryAction} : {})}/>}
      </div>
    </header>
    <main id="main-content" tabIndex={-1}>{children}</main>
    {footer ?? <footer className="fisher-footer">
      <div className="fisher-container fisher-footer-inner">
        <div><Brand/><p>Sample collection, without the hospital wait.</p></div>
        {footerNavigation.length > 0 && <nav aria-label="Footer navigation" className="fisher-footer-links">
          {footerNavigation.map(item => <a href={item.href} key={item.href}>{item.label}</a>)}
        </nav>}
        <small>© {new Date().getFullYear()} Fisher Clinical Care · Lagos, Nigeria</small>
      </div>
    </footer>}
  </div>;
}
