# Fisher Clinical Care security review — 23 December 2026

Reviewed baseline: merged main `8eee8639eec19886a801c33900b11f6f3e7ab219` (UI PR #12). Work is repository-side and local synthetic only. No live patient data, production credentials, external payment or clinical operations were used. This is not a penetration test of a deployed system or a clinical/privacy compliance certification.

## Dependency audit

Both the locked full graph and the production-only graph were queried using pnpm 9.15.9 against the npm advisory service without exclusions.

| Scope | Baseline critical | Baseline high | Baseline moderate | Baseline low | Remediated total |
|---|---:|---:|---:|---:|---:|
| Full | 2 | 2 | 17 | 0 | 0 |
| Production only | 0 | 0 | 13 | 0 | 0 |

Remediation: Next.js 15.5.29 across all three frontends; NestJS 11.1.18 family with compatible Swagger 11.2.6/Express typings; Vite 6.4.6; patched scoped transitive resolutions for file-type, qs, PostCSS, esbuild, cross-spawn, minimatch, both semver majors and path-to-regexp. The first upgrade exposed three further transitive findings, also resolved in the final graph. No advisory ignores or severity waivers were added. The deprecated drizzle development loader remains pinned through its patched esbuild dependency; no current registry advisory remained in its resolved graph. Keep future dependency audits automated and reevaluate as new advisories are published.

Selected upstream advisories: [Vite development server](https://github.com/vitejs/vite/security/advisories/GHSA-p4f5-76q4-ffq7), [cross-spawn](https://github.com/advisories/GHSA-ghv9-86vm-4v8m), [Next response isolation](https://github.com/vercel/next.js/security/advisories/GHSA-pc58-hwjq-p385), [Next cookie protection](https://github.com/advisories/GHSA-f3mh-rxg3-f5g2), [NestJS SSE](https://github.com/nestjs/nest/security/advisories/GHSA-36xv-jgw5-4q75), [path-to-regexp](https://github.com/advisories/GHSA-j3q9-mxjg-w52f), [minimatch](https://github.com/advisories/GHSA-3924-r96c-gp9w). The Vite/cross-spawn critical findings were in the full tooling graph, not evidence of an exploited production patient service.

## Application findings corrected

- **Upstream transport and redirect trust:** the public booking POST proxy previously allowed an insecure production upstream. Use a verified HTTPS origin, restrict loopback HTTP to non-production, reject redirects on identity, API and provider fetches, require JSON and reserialize the upstream response. A redirected credential-bearing request is no longer followed.
- **Unbounded body reads:** some BFF handlers checked declared lengths or string lengths after fully reading requests. Shared streaming byte limits now reject oversized/chunked data before completing allocation, enforce JSON and validate encoding. Protected PDF downloads also have a hard streaming byte bound.
- **Patient origin and cookie handling:** mutations and identity callback now match the configured trusted origin; local return paths are bounded. Cookie expiration retains the Secure/HttpOnly/Path requirements for production Host-prefixed cookies. Logout clears same-origin cache/storage and signals other patient tabs; restored history entries revalidate the current session. API access-token and patient login validation enforce signed token freshness and lifetime.
- **Browser/API headers:** per-document nonce CSP with dynamic rendering, no unsafe-inline scripts and no unsafe-eval in production; framing and executable-object restrictions, nosniff, an off-site-referrer-denying same-origin web policy (API no-referrer), appropriate permissions, HSTS in production, no-store for documents/auth/API responses, and disabled framework identification. Field camera/location remain same-origin permissions for legitimate workflows. The CSP allows inline style attributes needed by the UI; it does not authorize inline scripts.
- **Action allowlisting:** inherited object property names cannot select a patient BFF action. Existing operation/field endpoint allowlists, server-side role/resource/assignment checks and simulated-payments-only controls are preserved.
- **Current tracked snapshot secret-pattern review (510 readable text files):** no candidate live payment keys, AWS keys, GitHub or OpenAI tokens, Google API keys or PEM private keys matched the checked signatures. This is a targeted tracked-tree scan, not a full secret-history or deployment-secret audit.
- **Preflight:** both full and production dependency audits now fail on reported low or higher findings instead of silently focusing on high findings. Frozen lockfile and lint checks remain.

## Verified local release evidence

- Full and production npm advisory queries both returned zero in every severity category on the final lockfile. Frozen dependency installation completed. Workspace lint 11/11, typecheck 15/15, builds 11/11, standalone Next lint guards, and Drizzle tool startup passed.
- 264 unique tests passed (152 API, 20 worker with an isolated disposable PostgreSQL database, 92 other cases); migration runner verified all 37 checksums. Updated OpenAPI generator retained all 103 paths, 113 methods and existing security declarations/schemes.
- Local HTTP negatives: seven private API route groups denied missing credentials, originless/cross-site BFF actions and inherited action names denied, and a chunked oversized public booking request rejected before upstream forwarding. Actual API responses carried private no-store, framing and MIME headers.
- The authenticated Chromium journey passed with the security controls and normal motion, including validated payment simulation, reviewed dispatch, rejection of an incorrect specimen label, collection/packaging, cross-account/collector and staff MFA/role denial, and cross-tab patient logout clearing the existing receipt view. Protected receipt access failed closed after logout.
- Optimized local builds of all three web frontends verified fresh document nonces, no production unsafe-eval or unsafe-inline script directives, expected HSTS/no-store/referrer/frame headers, working button-origin transitions, and actual blocking of an unnonced script inserted into the received HTML in an isolated browser test. No external deployment was used.

## Boundary and remaining organizational gates

The source review and local tests cannot establish the security posture of an unknown deployed reverse proxy, production identity provider, network/host, database grants, storage encryption, backup/restore, monitoring, incident response, vendor systems, or undisclosed Git history. Provider-backed session revocation/introspection and production identity lifecycle need a separately configured and verified provider; local browser logout is not a promise of external bearer-token revocation. Existing Phase 6 production activation, clinical SOP, real provider and patient-data-governance gates remain closed. Before launch, an independent deployment-specific penetration/clinical security and privacy review is still required.
