import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {gateContext, runFullGate, REPOSITORY, INVENTORY_DIGEST} from './a02-full-release-gate.mjs';
const COMMIT='a'.repeat(40);
const env={GITHUB_REPOSITORY:REPOSITORY,GITHUB_SHA:COMMIT,GITHUB_RUN_ID:'123',GITHUB_EVENT_NAME:'push',GITHUB_REF:'refs/heads/main',GITHUB_WORKFLOW_REF:`${REPOSITORY}/.github/workflows/a02-release-collector.yml@refs/heads/main`};
const binding=()=>({status:'PASS',commit:COMMIT,tree:'b'.repeat(40),inventoryDigest:INVENTORY_DIGEST,policy:{required:Array.from({length:29},(_,i)=>({workflowId:i+1}))}});
const evidence=()=>({collection:{status:'COMPLETE'},evaluation:{status:'PASS',commit:COMMIT,gates:Array.from({length:29},()=>({status:'PASS'})),productionAuthorized:false}});
const deps=()=>({bind:async()=>binding(),settle:async()=>({status:'SETTLED'}),collect:async()=>evidence(),finalHead:async()=>COMMIT});
test('gate workflow always exists on main and PR, denies failed prerequisites and cannot skip live CLI',()=>{
  const yaml=createRequire(import.meta.url)('js-yaml');
  const w=yaml.load(readFileSync(new URL('../.github/workflows/a02-release-collector.yml',import.meta.url),'utf8'));
  assert.deepEqual(w.on.push,{branches:['main']});
  assert.equal(w.on.pull_request,null);
  const job=w.jobs['a02-full-release'];
  assert.equal(job.if,'always()');
  assert.equal(job.needs,'collector-contracts');
  assert.equal(job['continue-on-error'],undefined);
  assert.deepEqual(job.permissions,{contents:'read',actions:'read'});
  assert.equal(job.steps[0].if,"needs.collector-contracts.result != 'success'");
  assert.equal(job.steps[0].run,'exit 1');
  const cli=job.steps.filter(s=>s.run==='node scripts/a02-full-release-gate.mjs');
  assert.equal(cli.length,1);
  assert.equal(cli[0].if,undefined);
  assert.equal(cli[0]['continue-on-error'],undefined);
  assert.equal(w.concurrency['cancel-in-progress'],false);
});
test('exact main policy passes only after final head revalidation',async()=>assert.equal((await runFullGate(env,deps())).status,'PASS'));
for(const [key,value] of Object.entries({GITHUB_REPOSITORY:'foreign/repo',GITHUB_SHA:'main',GITHUB_RUN_ID:'0',GITHUB_EVENT_NAME:'workflow_dispatch',GITHUB_REF:'refs/heads/other',GITHUB_WORKFLOW_REF:`${REPOSITORY}/other.yml@refs/heads/main`})) test(`rejects wrong ${key}`,()=>assert.equal(gateContext({...env,[key]:value}).status,'BLOCKED'));
test('pull_request_target is never accepted',()=>assert.equal(gateContext({...env,GITHUB_EVENT_NAME:'pull_request_target'}).status,'BLOCKED'));
test('PR verifies source without collecting or claiming main evidence',async()=>{const d=deps();let calls=0;d.settle=d.collect=d.finalHead=async()=>{calls++;throw Error('must not run')};const pr={...env,GITHUB_EVENT_NAME:'pull_request',GITHUB_BASE_REF:'main',GITHUB_REF:'refs/pull/42/merge',GITHUB_WORKFLOW_REF:`${REPOSITORY}/.github/workflows/a02-release-collector.yml@refs/pull/42/merge`};const r=await runFullGate(pr,d);assert.equal(r.scope,'PR_SOURCE_CONTRACT_ONLY');assert.equal(r.productionAuthorized,false);assert.equal(calls,0)});
for(const change of ['failed','digest','commit','count']) test(`source ${change} blocks before collection`,async()=>{const d=deps();d.bind=async()=>{const b=binding();if(change==='failed')b.status='BLOCKED';if(change==='digest')b.inventoryDigest='c'.repeat(64);if(change==='commit')b.commit='c'.repeat(40);if(change==='count')b.policy.required.pop();return b};d.collect=async()=>{throw Error('must not collect')};assert.equal((await runFullGate(env,d)).status,'BLOCKED')});
test('unsettled runs block without retrying collection',async()=>{const d=deps();let calls=0;d.settle=async()=>({status:'BLOCKED'});d.collect=async()=>{calls++;return evidence()};assert.equal((await runFullGate(env,d)).status,'BLOCKED');assert.equal(calls,0)});
for(const change of ['collection','evaluation','commit','count','gate']) test(`incomplete or failed ${change} never becomes green`,async()=>{const d=deps();d.collect=async()=>{const e=evidence();if(change==='collection')e.collection.status='BLOCKED';if(change==='evaluation')e.evaluation.status='BLOCKED';if(change==='commit')e.evaluation.commit='c'.repeat(40);if(change==='count')e.evaluation.gates.pop();if(change==='gate')e.evaluation.gates[0].status='BLOCKED';return e};assert.equal((await runFullGate(env,d)).status,'BLOCKED')});
test('main moving after collection blocks',async()=>{const d=deps();d.finalHead=async()=>'c'.repeat(40);assert.equal((await runFullGate(env,d)).reasons[0],'HEAD_CHANGED_AFTER_COLLECTION')});
test('collector is invoked once with complete pinned policy and exact push',async()=>{const d=deps();let calls=0;d.collect=async(policy,commit)=>{calls++;assert.equal(policy.required.length,29);assert.equal(commit,COMMIT);return evidence()};const r=await runFullGate(env,d);assert.equal(calls,1);assert.equal(r.productionAuthorized,false)});

for(const count of [28,30]){
  test(`source inventory count ${count} cannot replace the exact 29-workflow policy`,async()=>{
    const d=deps();let calls=0;
    d.bind=async()=>{const value=binding();value.policy.required=Array.from({length:count},(_,index)=>({workflowId:index+1}));return value;};
    d.settle=d.collect=async()=>{calls++;throw Error('must not collect an unpinned policy');};
    const result=await runFullGate(env,d);
    assert.equal(result.status,'BLOCKED');assert.equal(result.productionAuthorized,false);assert.deepEqual(result.reasons,['SOURCE_BINDING_FAILED']);assert.equal(calls,0);
  });
  test(`successful evidence count ${count} cannot replace all 29 required evaluations`,async()=>{
    const d=deps();let finalHeadCalls=0;
    d.collect=async()=>{const value=evidence();value.evaluation.gates=Array.from({length:count},()=>({status:'PASS'}));return value;};
    d.finalHead=async()=>{finalHeadCalls++;return COMMIT;};
    const result=await runFullGate(env,d);
    assert.equal(result.status,'BLOCKED');assert.equal(result.productionAuthorized,false);assert.deepEqual(result.reasons,['FULL_POLICY_NOT_SATISFIED']);assert.equal(finalHeadCalls,0);
  });
}

test('release gate pins the current complete classified inventory bytes',()=>{
 const bytes=readFileSync(new URL('./a02-release-inventory.json',import.meta.url));
 assert.equal(INVENTORY_DIGEST,createHash('sha256').update(bytes).digest('hex'));
 const inventory=JSON.parse(bytes);
 assert.equal(inventory.status,'PROPOSED_NOT_ADOPTED');assert.equal(inventory.policy.required.length,29);
 assert(inventory.policy.required.some(rule=>rule.workflowId===434992301&&rule.path==='.github/workflows/academy-validation.yml'));
});
