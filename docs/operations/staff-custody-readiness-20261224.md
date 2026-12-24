# Staff custody and laboratory workflow acceptance — 24 December 2026

This verification used only isolated synthetic records, signed local OIDC
identities, actual application routes, Nest API, and newly created disposable
PostgreSQL. No clinical release, live provider, physical handoff or financial
transfer was authorized.

## Corrected issues
- Canonical UUID validation in the manifest queue and preparation form omitted
  the final UUID separator and three variant characters. Valid manifests were
  rejected or hidden. The form now reads actual submitted values and is disabled
  until hydration and while a request is pending.
- The API provides current role/scope-derived `canPrepare` and `canReceive`
  indicators to the UI. The underlying MFA, staff and lab-specific permission
  checks still enforce every mutation.
- Lab receipt requires explicit acceptance or rejection of every manifest
  specimen with a controlled rejection reason. Invalid, duplicate or partial
  sets cannot silently disappear. Courier receipt requires acknowledgement
  of the full frozen set. A lost response retains an identical idempotency
  key and submitted payload until resolved.

## Observed synthetic browser continuity
1. Collector offered a packaged set without advancing custody; foreign courier
   denied and assigned courier required every member. A committed response
   deliberately replaced with 503 recovered with the identical request key.
2. Dispatcher successfully prepared a manifest using valid UUIDs. Dispatcher
   and administrator could not receive; the scoped coordinator could not prepare.
3. Scoped coordinator explicitly reviewed every member and a controlled rejection;
   committed-then-503 replay used the same key and payload without duplicate
   custody.
4. Scoped laboratory intake and a distinct reviewer released the exact synthetic
   PDF. Finance created an eligible payable and settlement; same-actor approval
   returned 403, independent finance reviewer approved. No transfer occurred.

All 38 migration checksums, 28 focused real PostgreSQL integration cases,
30 Operations Web and 20 Field PWA unit cases, API build/lint and both web
lint/typechecks passed. The Chromium journey in
`scripts/staff-custody-browser.cjs` completed with
`STAFF_CUSTODY_BROWSER_OK`, including overflow checks at 390px and workflow
views at 768px/1024px. These are synthetic engineering results; actual collection
SOPs, laboratory partners, staff identity, result governance and finance provider
acceptance remain independent prerequisites.
