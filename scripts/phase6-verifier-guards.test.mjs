import {strict as assert} from 'node:assert';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {describe,it} from 'node:test';
const source=readFileSync(new URL('./verify-phase6-offline.sh',import.meta.url),'utf8');
describe('Phase 6 acceptance script invariants',()=>{
 it('requires pinned detached clean source',()=>{
  assert.match(source,/FISHER_PHASE6_EXPECTED_SHA/);
  assert.match(source,/git symbolic-ref/);
  assert.match(source,/git status --porcelain/);
  assert.match(source,/refs\/remotes\/origin\/main/);
  assert.match(source,/git rev-parse --verify/);
  assert.match(source,/sha256sum pnpm-lock.yaml/);
 });
 it('runs all phase6 suites and denies an all-clear readiness result',()=>{
  for(const name of ['readiness-inventory','staging-preflight',
    'rollback-preflight','operations-preflight'])
   assert.ok(source.includes('phase6-'+name+'.test.mjs'));
  assert.match(source,/Readiness inventory unexpectedly clear/);
 });
 it('binds static evidence to a reviewed ref and lockfile without granting release',()=>{
  const folder=mkdtempSync(join(tmpdir(),'fisher-phase6-static-'));
  try{
   const plan={sourceCommit:'a'.repeat(40),deploymentAuthorized:false,pilotActivationAuthorized:false,externalDeliveryEnabled:false};
   for(const f of ['02-staging.json','03-rollback.json','04-operations.json'])writeFileSync(join(folder,f),JSON.stringify(plan));
   writeFileSync(join(folder,'05-readiness.json'),JSON.stringify({allEvidenceReferenced:false,missingEvidence:Array(10).fill('open'),deploymentAuthorized:false,pilotActivationAuthorized:false}));
   const script=fileURLToPath(new URL('./phase6-offline-evidence.mjs',import.meta.url));
   const invoke=(ref,lock)=>spawnSync(process.execPath,[script,'b'.repeat(40),folder,ref,lock],{encoding:'utf8'});
   const result=invoke('refs/remotes/origin/main','c'.repeat(64));
   assert.equal(result.status,0,result.stderr);
   const record=JSON.parse(result.stdout);
   assert.equal(record.sourceCommit,'b'.repeat(40));assert.equal(record.sourceRef,'refs/remotes/origin/main');
   assert.equal(record.lockfileSha256,'c'.repeat(64));assert.equal(record.staticTestSuites,5);
   assert.equal(record.deploymentAuthorized,false);assert.equal(record.pilotActivationAuthorized,false);
   assert.notEqual(invoke('refs/heads/main','c'.repeat(64)).status,0);
   assert.notEqual(invoke('refs/remotes/origin/main','invalid').status,0);
  }finally{rmSync(folder,{recursive:true,force:true});}
 });
 it('never invokes deployment or cloud CLIs',()=>{
  assert.doesNotMatch(source,/\b(?:terraform|kubectl|docker|aws|gcloud|az)\s/);
 });
});
