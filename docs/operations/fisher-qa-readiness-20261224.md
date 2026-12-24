# Fisher Clinical Care — QA readiness and remaining release gates

The public main domain is a branded coming-soon page. The single existing Fisher
Patient Web/API/database stack serves QA at https://qa.fisherclinicalcare.com/.
Operations Web and Field PWA stay private. This is not a clinical launch.

## What may be exercised
- The hosted QA identity service accepts fictional `@example.test` accounts
  with real Better Auth password/session handling. It does not claim actual email
  ownership, production consent or clinical authority.
- Clinical booking, patient-profile requests, support intake and staging/real
  payment activity remain disabled on this hosted environment. The patient UI
  reflects those boundaries instead of inviting requests the API must reject.
- The wider end-to-end workflow uses isolated disposable PostgreSQL, local
  application processes and synthetic identity/collection/payment evidence. See
  [patient workflow verification](patient-synthetic-journey-20261224.md).
  The [staff custody and laboratory continuation](staff-custody-readiness-20261224.md) verifies the independent receipt, result release and settlement review.
  These tests are not substitutes for approved clinical procedures.

## Read-only hosted regression

From an approved machine, run:

```sh
node --test scripts/fisher-qa-public-smoke.test.mjs
FISHER_QA_SMOKE_ACK=signed-out-read-only node scripts/fisher-qa-public-smoke.mjs
```

This checks twelve fixed, signed-out HTTPS URLs (no credentials, writes, private
bodies, arbitrary hosts or provider calls). It verifies the main teaser,
canonical HTTPS redirects, public sign-in/register, catalogue and intentionally
unavailable booking/support states, signed-out account, and access denial to
staff and the QA inbox. No clinical authorization is inferred. On 24 December
the new regression exposed two Nginx relative redirects expanding into HTTP at
the Fisher gateway because TLS terminates upstream. Only Fisher's own two
redirects were corrected, checked and gracefully reloaded; all Fisher and
Fajify container IDs were unchanged. Maintain these Fisher-only redirects:

```nginx
# Main teaser server:
location / { return 302 https://fisherclinicalcare.com/; }
# QA server (bare inbox only; /qa-inbox/ remains protected):
location = /qa-inbox { return 302 https://qa.fisherclinicalcare.com/qa-inbox/; }
```

## Recovery readiness

The existing disposable restore procedure uses an authenticated encrypted
archive, rejects tampering and restores with `--no-owner --no-acl`. Runtime
permissions must then be reconstructed rather than assumed. The enhanced
procedure uses `scripts/qa-identity-restore-grants.sql` on the isolated restored
QA database, after explicit acknowledgment, with separately provisioned
unprivileged non-owning roles and no credentials embedded in SQL. The new
tests verify permitted/denied reads and writes, session visibility and revocation,
then exercise real Better Auth registration/login/logout under the restricted
identity writer and session-verifier roles.

A fresh disposable migrated PostgreSQL 16 schema passed all 38 migration
checksums, grant replay (including rejection of inherited privileges and removal
of a stale column grant), and actual Better Auth lifecycle under those roles.
The encrypted dump/restore drill is separate; do not claim complete disaster
recovery from a schema/grant test. Restoring a snapshot can resurrect old session
records; on an approved actual recovery, keep the service closed until the
security owner decides and verifies session revocation/key-rotation procedure.
Do not copy real passwords, PHI or signing secrets into synthetic fixtures.

## Remaining decisions and independent launch evidence

| Area | Remaining |
| --- | --- |
| Patient identity | Production email delivery and sender verification, approved privacy notice/terms; Google and Apple configuration are explicitly deferred. |
| Catalogue and service delivery | Contracted laboratories, reviewed diagnostic catalogue, real coverage, prices, collection windows, clinical SOPs and lab result-release policy. |
| Clinical operations | Approved field staff and roles, verified specimen/custody SOPs, supervised operational acceptance and incident escalation. |
| Payments and notifications | Approved real payment provider, reconciliation/refunds, authorized notifications and delivery. |
| Production infrastructure | Approved network/hosting, monitoring owners, encrypted offsite retention and witnessed recovery with accepted recovery objectives. |
| Public activation | Independent clinical, privacy, security and business owner sign-off; supervised pilot evidence. |

The readiness inventory remains fail-closed. No script or test result can grant
public-clinical, payment or production release authorization.
