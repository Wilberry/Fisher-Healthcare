# Patient workflow readiness (synthetic only)

Patient authentication and clinical activation remain separate: Better Auth signup/sign-in
does not activate patient enrolment, booking, checkout, cancellation, guest email or
support. The patient UI mirrors the existing API gates and presents unavailable states
instead of inviting an operation that cannot succeed. Authorized history may load
independently; malformed or unsuccessful list responses do not masquerade as empty histories.

## Local browser acceptance

Use a fresh isolated PostgreSQL database named `fisher_test` listening **only** on loopback,
with all reviewed migrations applied; build the API and workspace dependencies. Set
the existing disposable acknowledgement and the additional synthetic journey acknowledgement:

```sh
FISHER_DISPOSABLE_DB_ACK=disposable-test-only \
FISHER_SYNTHETIC_BROWSER_ACK=synthetic-only \
FISHER_SYNTHETIC_PATIENT_JOURNEY_ACK=synthetic-only \
FISHER_SYNTHETIC_BROWSER_PORT_BASE=33070 \
DATABASE_URL=postgresql://postgres@127.0.0.1:55547/fisher_test \
node scripts/patient-better-auth-browser.cjs
```

Playwright and Chromium must be available (set `FISHER_CHROMIUM_EXECUTABLE` to your local
Chromium executable if needed). The script uses a loopback SMTP fixture and separate
least-privilege database roles for identity. The optional journey enables synthetic
booking and staging-payment flags only in temporary local child processes. Its preload
rejects external fetches and responds to Paystack test calls with synthetic, reference-bound
evidence; it does not contact the payment provider. It never activates guest email,
real clinical data, clinical result access, real notifications, or live services.

The journey creates a synthetic pending patient profile via the browser, uses the existing
MFA-and-role-checked verification service to review the profile and synthetic location,
records a generic support request, books through the real catalogue and quotation flow,
checks quotation revisit, cancels/reschedules an unpaid booking, and exercises test checkout
resume, reconciliation, receipt and balanced ledger. It does not substitute for partner,
clinical-policy, provider, real payment or operational launch approval.

To run only the original identity lifecycle browser test, omit
`FISHER_SYNTHETIC_PATIENT_JOURNEY_ACK`.

## Verification on 24 December 2026

- Disposable PostgreSQL 16: all 38 reviewed migrations applied and checksums verified.
- Patient Web: 56 non-database tests passed; six database integration cases were
  intentionally skipped in this unit invocation. TypeScript and ESLint passed.
- The guarded browser journey completed with exit code 0: real Better Auth registration
  and verification through a local SMTP sink, sign-in, separate patient and address
  verification, generic support history, catalogue/availability/quotation, reservation,
  quote revisit, unpaid reschedule/cancellation, simulated provider checkout resume,
  verification, branded receipt and zero-sum ledger. No external Paystack call.
