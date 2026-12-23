# Fisher Clinical Care — motion and interaction acceptance (23 December 2026)

This follow-up is a UI-only change to patient-web, operations-web and field-pwa. No identity, authorization, clinical, custody, financial, API, payment-mode, provider or migration code was changed. See the earlier [local workflow acceptance](clinical-care-local-uat-20261223.md) for the underlying workflow boundaries.

## Verified motion

- On the patient landing, **Plan a home visit → booking** expanded from the actual activated CTA rectangle, and **Tests & pricing → catalogue** expanded from the native header link. Chromium verified the starting inset and the fully unclipped final content. The native navigation transfer contained only temporary geometry, consumed once.
- Operations **Go to dispatch** and Field **View assigned visits** also used their actual originating controls. Native history and direct navigation remained independent of animation.
- The patient public landing revealed editorial sections as they entered view. Staff workspace lists are also enrolled in first-intersection reveals; registration is independent of pre-font layout geometry. Glass navigation received a soft scrolled shadow; responsive entry layouts for all three applications had no horizontal document overflow at 320, 390, 768 and 1440 CSS pixels.
- Keyboard Enter triggered the page-origin animation and Tab cancelled it immediately, preserving normal keyboard operation. Reduced-motion emulation disabled the route and scroll animation without blocking navigation. With Web Animations unavailable, the link still worked. Next's existing JavaScript-dependent streaming renderer is not a fully JavaScript-free application; this is not a claim of no-JavaScript E2E support.
- Staff and clinical records retain opaque surfaces. All explicit permissions, warnings, form actions, pending states and numerical values remain unchanged.

- Optimized production-mode frontend builds on loopback confirmed all three scroll/reveal and control-origin page transitions actually running, followed by fully unclipped content. A live reduced-motion preference change also passed. This visual smoke used no live backend or external service.

## Regression evidence

- Lint 11/11, typecheck 15/15 and production builds 11/11. **252 unique tests passed**, comprising 150 API and 20 worker tests with the dedicated disposable PostgreSQL database and 82 other tests, including eight shared UI cases. All 37 migration checksums passed.
- The existing synthetic Chromium patient-to-field journey passed with normal motion enabled: OIDC/PKCE, quote return, booking, cancellation, quote replay, checkout resume after reload, mock verification, receipt, foreign-patient denial, authorized dispatcher and shared specimen plan, collector authorization, wrong-label rejection, successful verified collection and packaging, MFA denial, finance/dispatch role isolation, and logout.
- The local identity and payment fixtures are synthetic and loopback only; no real provider was contacted, no real payment was processed, and no clinical launch or deployment was authorized.
