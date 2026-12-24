'use client';

import { useEffect } from 'react';
import { MOTION_MAX_AGE, navigationTarget, sourceInset, validOrigin, type MotionOrigin } from './motion';

const key = 'fisher-motion-origin-v1';
const curve = 'cubic-bezier(.22,.8,.24,1)';
const revealSelector = '[data-fisher-reveal]';

/**
 * Enhances ordinary links without replacing navigation, preventing default, wrapping clinical
 * content in snapshots, or waiting for an animation. Unsupported/reduced-motion browsers
 * retain fully visible, native navigation. No patient data is retained.
 */
export function MotionEnhancer() {
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let pending: { origin: MotionOrigin; path: string; event: MouseEvent } | undefined;
    let currentPath = window.location.pathname;
    let arrived: MotionOrigin | undefined;
    let frame = 0;
    let mainAnimation: Animation | undefined;
    const revealing = new Set<Animation>();
    let observed = new WeakSet<Element>();
    const waitingForReveal = new Set<Element>();
    let observer: IntersectionObserver | undefined;
    const main = () => document.getElementById('main-content');

    function clearStored() {
      try { sessionStorage.removeItem(key); } catch { /* storage may be unavailable */ }
    }
    try {
      const raw = sessionStorage.getItem(key);
      clearStored();
      const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
      if (!reduced.matches && raw && navigation?.type === 'navigate' &&
          !/^\/(?:auth|api|signed-out|logout)(?:\/|$)/.test(currentPath)) {
        const value: unknown = JSON.parse(raw);
        if (validOrigin(value, Date.now())) arrived = value;
      }
    } catch { /* animation is optional */ }

    function cancelMotion() {
      mainAnimation?.cancel();
      mainAnimation = undefined;
      for (const animation of revealing) animation.cancel();
      revealing.clear();
    }
    function stopForInput() {
      // Keep interaction instant even if the next page is still entering.
      cancelMotion();
    }
    function markNavigation() {
      const path = window.location.pathname;
      for (const anchor of Array.from(document.querySelectorAll<HTMLAnchorElement>('.fisher-nav a, .fisher-header-actions a'))) {
        const url = new URL(anchor.href, window.location.href);
        if (url.origin === location.origin && !url.hash && url.pathname === path) {
          if (anchor.getAttribute('aria-current') !== 'page') anchor.setAttribute('aria-current', 'page');
        } else if (anchor.getAttribute('aria-current') === 'page') anchor.removeAttribute('aria-current');
      }
      document.documentElement.toggleAttribute('data-fisher-scrolled', window.scrollY > 8);
    }
    function animateArrival(origin: MotionOrigin, content: HTMLElement) {
      if (reduced.matches || !validOrigin(origin, Date.now()) || typeof content.animate !== 'function') return;
      const rect = content.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2 || document.visibilityState === 'hidden') return;
      mainAnimation?.cancel();
      const animation = content.animate([
        { clipPath: sourceInset(origin, rect, innerWidth, innerHeight), opacity: .72 },
        { clipPath: 'inset(0px 0px 0px 0px round 0px)', opacity: 1 },
      ], { duration: 380, easing: curve });
      mainAnimation = animation;
      animation.onfinish = () => { if (mainAnimation === animation) mainAnimation = undefined; };
    }
    function observeReveals() {
      if (reduced.matches || typeof IntersectionObserver === 'undefined') return;
      observer ??= new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting || reduced.matches) continue;
          observer?.unobserve(entry.target);
          waitingForReveal.delete(entry.target);
          if (!entry.target.isConnected || typeof entry.target.animate !== 'function') continue;
          // Explicit editorial elements reveal on their first intersection, including
          // initially visible ones. No initial hidden state and no clinical records.
          const animation = entry.target.animate(
            [{ opacity: .76, translate: '0 15px' }, { opacity: 1, translate: '0 0' }],
            { duration: 530, easing: curve }
          );
          revealing.add(animation);
          animation.onfinish = animation.oncancel = () => revealing.delete(animation);
        }
      }, { threshold: .12 });
      for (const element of waitingForReveal) {
        if (!element.isConnected) { observer.unobserve(element); waitingForReveal.delete(element); }
      }
      for (const element of Array.from(document.querySelectorAll(revealSelector))) {
        if (observed.has(element)) continue;
        observed.add(element);
        observer.observe(element); waitingForReveal.add(element);
      }
    }
    function synchronize() {
      frame = 0;
      const path = window.location.pathname;
      if (path !== currentPath) {
        cancelMotion();
        arrived = pending?.path === path ? pending.origin : undefined;
        pending = undefined;
        currentPath = path;
      }
      // Next may temporarily render its branded loader instead of a main.
      // The transition starts only once the real destination content is present.
      const content = main();
      if (arrived && content) {
        const origin = arrived;
        arrived = undefined;
        animateArrival(origin, content);
      }
      markNavigation();
      observeReveals();
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(synchronize);
    }
    function click(event: MouseEvent) {
      cancelMotion();
      pending = undefined;
      arrived = undefined;
      clearStored();
      if (reduced.matches || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
      if (!anchor || anchor.hasAttribute('data-fisher-in-place') || anchor.hasAttribute('download') || (anchor.target && anchor.target !== '_self') ||
          anchor.getAttribute('aria-disabled') === 'true') return;
      const target = navigationTarget(anchor.href, location.href);
      if (!target) return;
      const rect = anchor.getBoundingClientRect();
      const unit = (n: number, size: number) => Math.max(0, Math.min(1, n / Math.max(1, size)));
      const origin = { left: unit(rect.left, innerWidth), top: unit(rect.top, innerHeight),
        right: unit(rect.right, innerWidth), bottom: unit(rect.bottom, innerHeight), at: Date.now() };
      pending = { origin, path: target.pathname, event };
    }
    function pageHide() {
      // Only a native link activation can transfer its geometry across a document.
      // Next's intercepted links are handled entirely in memory.
      clearStored();
      if (!reduced.matches && pending && !pending.event.defaultPrevented &&
          Date.now() - pending.origin.at < MOTION_MAX_AGE) {
        try { sessionStorage.setItem(key, JSON.stringify(pending.origin)); } catch { /* optional */ }
      }
      cancelMotion();
    }
    function pageShow(event: PageTransitionEvent) {
      if (!event.persisted) return;
      pending = undefined; arrived = undefined; clearStored(); cancelMotion(); schedule();
    }
    function preferenceChanged() {
      if (reduced.matches) {
        pending = undefined; arrived = undefined; clearStored(); cancelMotion(); observer?.disconnect(); observer = undefined;
        waitingForReveal.clear(); observed = new WeakSet<Element>();
      }
      schedule();
    }
    function scroll() {
      document.documentElement.toggleAttribute('data-fisher-scrolled', scrollY > 8);
      // The geometry is tied to the activated viewport, not to subsequent scrolling.
      mainAnimation?.cancel(); mainAnimation = undefined;
    }
    function historyChanged() {
      pending = undefined; arrived = undefined; clearStored(); cancelMotion(); schedule();
    }
    const mutations = new MutationObserver(schedule);
    mutations.observe(document.body, { childList: true, subtree: true });
    document.addEventListener('click', click, true);
    document.addEventListener('pointerdown', stopForInput, true);
    document.addEventListener('keydown', stopForInput, true);
    window.addEventListener('scroll', scroll, { passive: true });
    window.addEventListener('pagehide', pageHide);
    window.addEventListener('pageshow', pageShow);
    window.addEventListener('popstate', historyChanged);
    reduced.addEventListener('change', preferenceChanged);
    synchronize();
    return () => {
      mutations.disconnect(); observer?.disconnect(); waitingForReveal.clear(); cancelAnimationFrame(frame); cancelMotion();
      document.removeEventListener('click', click, true);
      document.removeEventListener('pointerdown', stopForInput, true);
      document.removeEventListener('keydown', stopForInput, true);
      window.removeEventListener('scroll', scroll);
      window.removeEventListener('pagehide', pageHide);
      window.removeEventListener('pageshow', pageShow);
      window.removeEventListener('popstate', historyChanged);
      reduced.removeEventListener('change', preferenceChanged);
    };
  }, []);
  return null;
}
