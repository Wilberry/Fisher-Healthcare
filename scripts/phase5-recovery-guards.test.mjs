import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {describe,it} from 'node:test';
import {fileURLToPath} from 'node:url';
const source=readFileSync(fileURLToPath(new URL('./phase5-disposable-restore-drill.sh',import.meta.url)),'utf8');
describe('Disposable recovery source-level safeguards',()=>{
 it('uses a per-execution identifier to scope Docker resource cleanup',()=>{
  assert.match(source,/CONTAINER="fisher-phase5-restore-\$\{UID\}-\$\{BASHPID\}"/);
  assert.match(source,/RUN_LABEL="fisher\.phase5\.disposable=\$\{UID\}-\$\{BASHPID\}"/);
  assert.match(source,/docker ps -a --filter "label=\$RUN_LABEL"/);
  assert.match(source,/docker rm -f "\$CONTAINER"/);
 });
 it('uses a fresh disposable database credential without printing it',()=>{
  assert.match(source,/DB_PASSWORD=.*randomBytes\(24\)/);
  assert.doesNotMatch(source,/fisher_phase5_disposable/);
  assert.match(source,/unset FISHER_PHASE5_BACKUP_KEY_B64 DB_PASSWORD DATABASE_URL/);
 });
 it('checks the exact disposable source over TCP before migration',()=>{
  assert.match(source,/connectionTimeoutMillis:3000/);
  assert.match(source,/process.env.DATABASE_URL/);
  assert.match(source,/select current_database\(\) as db/);
  assert.match(source,/DB_READY=yes/);
  assert.match(source,/Disposable source DB TCP unavailable/);
 });
 it('reconstructs and tests scoped identity roles after the no-ACL restore',()=>{
  assert.match(source,/pg_restore --exit-on-error --no-owner --no-acl/);
  assert.match(source,/FISHER_QA_RESTORE_TEST_DATABASE_URL="\$RESTORE_URL"/);
  assert.match(source,/qa-identity-restore-roles\.test\.mjs/);
  assert.match(source,/better-auth-restored-role\.integration\.test\.ts/);
  assert.match(source,/Restored least-privilege roles and fresh identity lifecycle: YES/);
 });
 it('requires a tampered backup to fail without output before restoring',()=>{
  assert.match(source,/source\[source\.length-1\]\^=1/);
  assert.match(source,/Tampered archive was accepted/);
  assert.match(source,/Tamper exposed plaintext/);
  assert.match(source,/Tampered encrypted archive rejected: YES/);
  assert.match(source,/set -Eeuo pipefail/);
 });
});
