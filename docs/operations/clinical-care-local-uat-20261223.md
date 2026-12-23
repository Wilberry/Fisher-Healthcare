# Fisher Clinical Care · local acceptance, 23 December 2026

## Scope

The supplied brand emblem and corrected public name are used in the patient, operations and field experiences, browser icons, field install icon and receipt. Internal package, repository, cookie and service identifiers are unchanged. The route loading boundary animates the logo heartbeat and progress orbit during pending navigation, with static presentation when reduced motion is requested.

This is **isolated synthetic software acceptance**, not authorization for clinical operations, live payments, identity-provider production configuration, hosting or public rollout. Existing service and clinical readiness gates remain unchanged.

## Findings and changes

- The baseline allowed a paid patient booking to be assigned to a collector with **zero specimens**. In an isolated database, an actual created and paid booking returned an assigned status and the specimen count was zero. When there is no existing plan, dispatch now requires unique, explicitly reviewed synthetic kit labels. Planning and assignment use one transaction; an invalid, duplicated or competing plan leaves no specimen or assignment residue. No specimen count or clinical collection instructions are inferred from tests.
- An already initialized test checkout had no safe way to reopen its existing payment link after a page refresh. The new authorized read returns only a stored, unexpired, allowlisted, pending checkout URL to the original booking actor with current permission. It does not initialize a second payment or authorize a real charge.
- Returning to a completed quotation now presents the existing authorized booking instead of a fresh commit form. Receipt and booking details use the real verified payment state, clear Lagos timestamps and a printable branded receipt.
- The field workbench now presents server-verified label status and only enables collection when that current assigned identity and specimen version have a matching label check. Raw expected labels are never returned to the field browser.

## Browser acceptance

All runs used a dedicated disposable PostgreSQL 16 database and a locally generated RSA key at a loopback identity fixture. Actual application authorization-code exchange, PKCE, signed token validation, encrypted cookies, NestJS API calls and PostgreSQL persistence were exercised. A narrowly intercepted Paystack test response supplied verification evidence; no outbound provider call or real charge occurred.

| Journey | Observed result |
| --- | --- |
| Patient sign-in and quote return | Verified user and authorized profile, preserved quote return URL |
| Booking creation and quote revisit | Existing booking displayed; no duplicate attempt |
| Unpaid cancellation | Keep and explicit cancellation paths both worked |
| Test checkout recovery | Reload reopened stored checkout; separate verification produced receipt |
| Patient result history | No invented or unreleased test result displayed |
| Foreign-account booking/receipt | Denied through direct URLs |
| Dispatch | Signed MFA staff saw actual paid order, entered reviewed synthetic label and assigned |
| Field assignment | Assigned collector saw one planned specimen; different collector denied |
| Label and custody | Wrong label rejected; verified label enabled collection; packaging succeeded |
| MFA and staff-role separation | No-MFA dispatcher denied; finance and dispatch roles scoped |
| Sign-out | Private receipt hidden after session cleared |
| Brand animation | Shared loading component rendered; computed orbit and heartbeat animation disabled under reduced motion |
| Response recovery | A delayed 503 left a visible actionable error and a retry recovered actual collection windows |
| Responsive brand | Patient, operations and field entry screens passed at 320, 390, 768 and 1440 px; no horizontal document overflow |

Full verification also passed: lint (11 tasks), typecheck (15 tasks), production builds (11 tasks), 249 unique workspace test cases including 150 API and 20 worker tests with disposable PostgreSQL integration, and all 37 migration checksums.

## Remaining release boundary

Production identity configuration, real provider verification, legal/clinical SOP and kit planning approval, witnessed operational staging acceptance, and Phase 6 approval remain separate. The test-only labels and mocked settlement are not real clinical labels or payment authorization. The locally verified field journey stops at packaging; the existing handoff, laboratory manifest, result release and finance protections remain covered by API integration suites, not by this particular browser journey.
