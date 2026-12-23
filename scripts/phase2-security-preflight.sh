#!/usr/bin/env bash
# Phase 2 dependency audit preflight: synthetic worktree only, no Docker or deployment.
set -Eeuo pipefail
umask 077

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
[[ "${FISHER_PHASE2_LOCAL_ACK:-}" == "synthetic-only" ]] || { echo "ERROR: Synthetic-only acknowledgment required" >&2; exit 2; }
[[ -f pnpm-workspace.yaml && -f package.json ]] || { echo "ERROR: Not the Fisher monorepo" >&2; exit 2; }
command -v pnpm >/dev/null || { echo "ERROR: pnpm is unavailable" >&2; exit 2; }
[[ "$(pnpm --version)" == "9.15.9" ]] || { echo "ERROR: Expected pnpm 9.15.9" >&2; exit 2; }
[[ -z "${FISHER_EXPECTED_COMMIT:-}" || "$(git rev-parse HEAD)" == "$FISHER_EXPECTED_COMMIT" ]] || { echo "ERROR: Pinned commit mismatch" >&2; exit 2; }

node - <<'NODE'
const fs = require('node:fs');
const root = require('./package.json');
const required = ['multer','lodash','js-yaml','postcss','vite','qs','file-type','path-to-regexp@8','cross-spawn@7','semver@6','semver@7'];
for(const name of required){
 if(!root.pnpm?.overrides?.[name]){
  console.error('ERROR: Missing pnpm 9 root security override for '+name);
  process.exitCode=2;
 }
}
if(root.pnpm?.auditConfig?.ignoreCves?.length||root.pnpm?.auditConfig?.ignoreGhsas?.length){
 console.error('ERROR: Audit exclusions require separately reviewed disposition');process.exitCode=2;
}
if(/^overrides:/m.test(fs.readFileSync('pnpm-workspace.yaml','utf8'))){
 console.error('ERROR: Duplicate workspace override configuration requires review');
 process.exitCode=2;
}
NODE

STAMP="$(date +%Y%m%d-%H%M%S)"
LOG_DIR="${FISHER_SECURITY_LOG_DIR:-$ROOT/.verification/phase2-security-$STAMP}"
mkdir -p "$LOG_DIR"
echo "Evidence directory: $LOG_DIR"
printf "Commit: %s\n" "$(git rev-parse HEAD)" > "$LOG_DIR/commit.txt"

# Preserve a prior generated lockfile before refreshing dependency resolution.
if git ls-files --error-unmatch pnpm-lock.yaml >/dev/null 2>&1; then
 pnpm install --lockfile-only --frozen-lockfile --ignore-scripts 2>&1 | tee "$LOG_DIR/01-lockfile.log"
else
 if [[ -f pnpm-lock.yaml ]]; then cp -p -- pnpm-lock.yaml "$LOG_DIR/pnpm-lock.previous.yaml"; fi
 pnpm install --lockfile-only --ignore-scripts 2>&1 | tee "$LOG_DIR/01-lockfile.log"
fi

# Install the refreshed lockfile and exercise the replacement lint stack.
# Keep independent results and run both audits even if lint needs correction.
pnpm install --frozen-lockfile 2>&1 | tee "$LOG_DIR/02-install.log"
GUARDS=PASS
LINT=PASS
if node scripts/eslint-next-guards.test.cjs > "$LOG_DIR/03-next-guards.log" 2>&1; then
 echo "PASS: Next.js lint guard regression tests"
else
 GUARDS=FAIL
 echo "FAIL: Next.js lint guard regression tests — inspect 03-next-guards.log"
fi
if pnpm exec turbo run lint --concurrency=1 > "$LOG_DIR/04-lint.log" 2>&1; then
 echo "PASS: workspace lint"
else
 LINT=FAIL
 echo "FAIL: workspace lint — inspect 04-lint.log"
fi

PRODUCTION=PASS
COMPLETE=PASS
if pnpm audit --prod --audit-level low > "$LOG_DIR/02-production-audit.log" 2>&1; then
 echo "PASS: production dependency audit (all reported severities)"
else
 PRODUCTION=FAIL
 echo "FAIL: production dependency audit — inspect 02-production-audit.log"
fi
if pnpm audit --audit-level low > "$LOG_DIR/03-full-audit.log" 2>&1; then
 echo "PASS: full dependency audit (all reported severities)"
else
 COMPLETE=FAIL
 echo "FAIL: full dependency audit — inspect 03-full-audit.log"
fi
{
 printf "Commit: %s\n" "$(git rev-parse HEAD)"
 printf "Next lint guards: %s\n" "$GUARDS"
 printf "Workspace lint: %s\n" "$LINT"
 printf "Production audit: %s\n" "$PRODUCTION"
 printf "Full audit: %s\n" "$COMPLETE"
 printf "Lockfile tracked: %s\n" "$(git ls-files --error-unmatch pnpm-lock.yaml >/dev/null 2>&1 && echo yes || echo no)"
 printf "Pending working-tree changes:\n"
 git status --short
} | tee "$LOG_DIR/summary.txt"
echo "Audit details: $LOG_DIR"
[[ "$GUARDS" == PASS && "$LINT" == PASS && "$PRODUCTION" == PASS && "$COMPLETE" == PASS ]] || exit 1
echo "Lint and audits passed; full verification and committed-lockfile acceptance are still required."
