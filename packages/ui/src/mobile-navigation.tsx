'use client';

import { useEffect, useRef, type MouseEvent } from 'react';

type NavItem = { href: string; label: string };
type MobileNavigationProps = {
  navigation: ReadonlyArray<NavItem>;
  primaryAction?: NavItem;
  secondaryAction?: NavItem;
};

/** Native disclosure remains operable without hydration. Enhanced dismissal
 * preserves ordinary links and never traps focus. */
export function MobileNavigation({ navigation, primaryAction, secondaryAction }: MobileNavigationProps) {
  const menu = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);

  useEffect(() => {
    const wide = window.matchMedia('(min-width: 1101px)');
    const close = (restoreFocus = false) => {
      if (!menu.current?.open) return;
      menu.current.open = false;
      if (restoreFocus) trigger.current?.focus();
    };
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !menu.current?.contains(event.target)) close();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !menu.current?.open) return;
      event.preventDefault();
      close(true);
    };
    const onWide = () => { if (wide.matches) close(); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    wide.addEventListener('change', onWide);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
      wide.removeEventListener('change', onWide);
    };
  }, []);

  function selectLink(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.currentTarget;
    // Allow the shared transition enhancer to measure the clicked link first.
    requestAnimationFrame(() => {
      if (!menu.current?.open) return;
      menu.current.open = false;
      // For in-page links, move focus to the selected section without moving
      // the viewport a second time; normal page navigation retains browser focus.
      if (link instanceof HTMLAnchorElement && link.pathname === location.pathname && link.hash) {
        const section = document.getElementById(link.hash.slice(1));
        if (section) {
          if (!section.hasAttribute('tabindex')) section.tabIndex = -1;
          section.focus({ preventScroll: true });
          return;
        }
      }
      if (document.contains(link) && document.activeElement === link) trigger.current?.focus({ preventScroll: true });
    });
  }

  return <details className="fisher-mobile-navigation" ref={menu}>
    <summary ref={trigger} className="fisher-menu-trigger">
      <span className="fisher-menu-label">Menu</span>
      <span className="fisher-menu-close-label">Close</span>
      <span className="fisher-menu-icon" aria-hidden="true"><i/><i/><i/></span>
    </summary>
    <div className="fisher-menu-panel">
      {navigation.length > 0 && <nav aria-label="Main navigation" className="fisher-nav">
        {navigation.map(item => <a href={item.href} key={item.href} onClick={selectLink}><span>{item.label}</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></a>)}
      </nav>}
      {(primaryAction || secondaryAction) && <div className="fisher-header-actions">
        {secondaryAction && <a className="fisher-button fisher-button--secondary" href={secondaryAction.href} onClick={selectLink}>{secondaryAction.label}</a>}
        {primaryAction && <a className="fisher-button fisher-button--primary" href={primaryAction.href} onClick={selectLink}>{primaryAction.label}</a>}
      </div>}
    </div>
  </details>;
}
