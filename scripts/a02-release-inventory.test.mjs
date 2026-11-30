import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync, readdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import {expandedJobNames, validateReleaseInventory} from './a02-release-inventory.mjs';
import {evaluateReleaseEvidence} from './a02-release-evidence.mjs';
// js-yaml is supplied by the existing locked API build tooling; no new dependency.
const yaml = createRequire(import.meta.url)('js-yaml');
const root = new URL('../', import.meta.url);
const inventory = JSON.parse(readFileSync(new URL('scripts/a02-release-inventory.json', root)));
const sources = Object.fromEntries(readdirSync(new URL('.github/workflows/', root)).filter(f => /\.ya?ml$/.test(f)).map(f => {
  const path = `.github/workflows/${f}`;
  return [path, yaml.load(readFileSync(new URL(path, root), 'utf8'))];
}));
const first = inventory.policy.required[0].path;
const copy = x => structuredClone(x);

test('every source workflow classified; proposed gates have unconditional main coverage and exact jobs', () => {
  assert.deepEqual(validateReleaseInventory(inventory, sources), {status:'PASS', productionAuthorized:false, scope:'PROPOSED_SOURCE_CONTRACT', errors:[]});
});
const mutations = [
  ['absent push', w => {delete w.on.push;}],
  ['paths filter', w => {w.on.push.paths = ['apps/web/**'];}],
  ['paths-ignore filter', w => {w.on.push['paths-ignore'] = ['docs/**'];}],
  ['wrong branch', w => {w.on.push.branches = ['feature'];}],
  ['negated main', w => {w.on.push.branches.push('!main');}],
  ['tag-only push', w => {w.on.push = {tags:['v*']};}],
  ['conditional job', w => {Object.values(w.jobs)[0].if = 'false';}],
  ['optional job', w => {Object.values(w.jobs)[0]['continue-on-error'] = true;}],
  ['renamed job', w => {Object.values(w.jobs)[0].name = 'other';}],
  ['extra unchecked job', w => {w.jobs.unreviewed = {'runs-on':'ubuntu-latest',steps:[]};}],
];
for (const [name, mutate] of mutations) test(`source contract blocks ${name}`, () => {
  const workflows=copy(sources); mutate(workflows[first]);
  assert.equal(validateReleaseInventory(inventory, workflows).status, 'BLOCKED');
});
for (const [name, mutate] of [
  ['new unclassified workflow', w => {w['.github/workflows/new.yml'] = {};}],
  ['deleted workflow', w => {delete w[first];}],
]) test(name, () => {const w=copy(sources); mutate(w); assert.equal(validateReleaseInventory(inventory,w).status,'BLOCKED');});
test('omitting a required rule or duplicate workflow ID blocks', () => {
  let i=copy(inventory); i.policy.required.pop(); assert.equal(validateReleaseInventory(i,sources).status,'BLOCKED');
  i=copy(inventory); i.policy.required[1].workflowId=i.policy.required[0].workflowId; assert.equal(validateReleaseInventory(i,sources).status,'BLOCKED');
});
test('calendar and offline session matrices expand to all five distinct names', () => {
  assert.deepEqual(expandedJobNames(sources['.github/workflows/calendar-training-availability-validation.yml']), ['availability (UTC)','availability (Asia/Riyadh)','availability (America/New_York)']);
  assert.deepEqual(expandedJobNames(sources['.github/workflows/offline-trip-authorization.yml']), ['Private offline reads (timestamp)','Private offline reads (timestamptz)']);
});
for (const job of [
  {strategy:{matrix:'${{ fromJSON(needs.plan.outputs.matrix) }}'}},
  {strategy:{matrix:{os:['linux'],include:[{os:'mac'}]}}},
  {strategy:{matrix:{os:['linux'],exclude:[{os:'linux'}]}}},
  {strategy:{matrix:{os:['linux','linux']}}},
  {name:'${{ needs.plan.outputs.name }}'},
  {name:'${{ matrix.unknown }}',strategy:{matrix:{os:['linux']}}},
]) test(`unsupported matrix/name fails closed: ${JSON.stringify(job)}`, () => assert.throws(() => expandedJobNames({jobs:{check:job}})));
test('independent mobile and mutation workflows cannot silently enter the proposed required set', () => {
  for (const entry of inventory.workflows.filter(w => ['mutating','independent-mobile'].includes(w.disposition))) {
    assert(!inventory.policy.required.some(r => r.path === entry.path));
    const i=copy(inventory); i.policy.required.push({path:entry.path,workflowId:999,jobs:['fake']});
    assert.equal(validateReleaseInventory(i,sources).status,'BLOCKED');
  }
});

const SHA='a'.repeat(40), NOW=Date.parse('2026-10-29T10:00:00Z');
const iso=n=>new Date(n).toISOString();
function evidence() {
  const p=inventory.policy;
  const e={schemaVersion:1,complete:true,repository:p.repository,repositoryId:p.repositoryId,branch:'main',headBefore:SHA,headAfter:SHA,capturedAt:iso(NOW),total_count:p.required.length,workflow_runs:[],jobs:{}};
  for (const [index,r] of p.required.entries()) {
    const id=index+100, repository={id:p.repositoryId,full_name:p.repository};
    e.workflow_runs.push({id,workflow_id:r.workflowId,path:r.path,head_sha:SHA,head_branch:'main',event:'push',run_number:1,run_attempt:1,repository,head_repository:repository,status:'completed',conclusion:'success',created_at:iso(NOW-120000),updated_at:iso(NOW-60000)});
    e.jobs[id]={complete:true,runId:id,runAttempt:1,total_count:r.jobs.length,jobs:r.jobs.map((name,j)=>({id:id*100+j,run_id:id,head_sha:SHA,name,steps:(r.criticalSteps?.[name] ?? []).map((step,n)=>({name:step,number:n+1,status:'completed',conclusion:'success'})),status:'completed',conclusion:'success',started_at:iso(NOW-110000),completed_at:iso(NOW-61000)}))};
  }
  return e;
}
const evaluate=e=>evaluateReleaseEvidence(inventory.policy,e,SHA,NOW);
test('complete synthetic inventory evidence passes without production authorization',()=>{
  const result=evaluate(evidence()); assert.equal(result.status,'PASS'); assert.equal(result.productionAuthorized,false); assert.equal(result.gates.length,inventory.policy.required.length);
});
for (const [index,rule] of inventory.policy.required.entries()) {
  test(`missing workflow blocks: ${rule.path}`,()=>{const e=evidence();e.workflow_runs.splice(index,1);e.total_count--;assert.equal(evaluate(e).status,'BLOCKED');});
  for (const name of rule.jobs) test(`wrong required job blocks: ${rule.path} / ${name}`,()=>{
    const e=evidence();e.jobs[index+100].jobs.find(j=>j.name===name).name='unrelated';assert.equal(evaluate(e).status,'BLOCKED');
  });
}
test('successful PR or path-filtered missing main run cannot substitute for main evidence',()=>{
  const e=evidence();e.workflow_runs[0].event='pull_request';assert.equal(evaluate(e).status,'BLOCKED');
});
test('skipped matrix leg blocks despite successful workflow',()=>{
  const e=evidence(), index=inventory.policy.required.findIndex(r=>r.path.includes('calendar-training'));
  e.jobs[index+100].jobs[1].conclusion='skipped';assert.equal(evaluate(e).status,'BLOCKED');
});

for (const outcome of ['missing','cancelled','skipped']) test(`full browser success cannot replace ${outcome} focused regressions`,()=>{
  const path='.github/workflows/web-validation.yml';
  const index=inventory.policy.required.findIndex(rule=>rule.path===path);
  const rule=inventory.policy.required[index];
  assert(rule.jobs.includes('focused-regressions'));
  const e=evidence(), page=e.jobs[index+100];
  const full=page.jobs.find(job=>job.name==='validate');
  assert.equal(full.conclusion,'success');
  assert(full.steps.some(step=>step.name==='Verify full browser execution evidence'&&step.conclusion==='success'));
  const focused=page.jobs.find(job=>job.name==='focused-regressions');
  assert(focused);
  if(outcome==='missing'){
    page.jobs=page.jobs.filter(job=>job!==focused);
    page.total_count=page.jobs.length;
  }else focused.conclusion=outcome;
  const result=evaluate(e), gate=result.gates.find(value=>value.path===path);
  assert.equal(result.status,'BLOCKED');
  assert.equal(gate.status,'BLOCKED');
  assert(gate.reasons.includes(outcome==='missing'?'MISSING_OR_DUPLICATE_REQUIRED_JOB':'JOB_NOT_SUCCESS'));
  assert(!gate.reasons.includes('INCOMPLETE_OR_WRONG_ATTEMPT_JOBS'));
});

for (const rule of inventory.policy.required.filter(r => r.criticalSteps)) {
  for (const [jobName, names] of Object.entries(rule.criticalSteps)) {
    for (const name of names) test(`skipped critical step blocks green job: ${rule.path} / ${name}`, () => {
      const e=evidence(), index=inventory.policy.required.indexOf(rule);
      e.jobs[index+100].jobs.find(j=>j.name===jobName).steps.find(s=>s.name===name).conclusion='skipped';
      assert.equal(evaluate(e).status,'BLOCKED');
    });
    for (const key of ['if','continue-on-error']) test(`source rejects optional critical step: ${rule.path} / ${key}`, () => {
      const w=copy(sources); const job=Object.entries(w[rule.path].jobs).find(([id,value])=>expandedJobNames({jobs:{[id]:value}}).includes(jobName))?.[1]; job.steps.find(s=>s.name===names[0])[key]=true;
      assert.equal(validateReleaseInventory(inventory,w).status,'BLOCKED');
    });
  }
}

test('A03 focused guards are covered by the mandatory API critical step',()=>{
  const focus=inventory.workflows.find(w=>w.path==='.github/workflows/a03-recovery-evidence.yml');
  assert.equal(focus?.disposition,'aggregate-covered');
  const path='.github/workflows/api-validation.yml';
  const rule=inventory.policy.required.find(r=>r.path===path);
  assert(rule.criticalSteps.build.includes('A03 bounded recovery evidence contracts'));
  const step=sources[path].jobs.build.steps.find(s=>s.name==='A03 bounded recovery evidence contracts');
  assert.equal(step.run,'node --test apps/api/scripts/a03-recovery-evidence.test.mjs apps/api/scripts/a03-object-readback.transport.test.mjs');
  const changed=copy(sources);
  changed[path].jobs.build.steps=changed[path].jobs.build.steps.filter(s=>s.name!==step.name);
  assert(validateReleaseInventory(inventory,changed).errors.some(e=>e.path===path&&e.code==='MISSING_OR_DUPLICATE_CRITICAL_SOURCE_STEP'));
});

const academyPath='.github/workflows/academy-validation.yml';
const academyCriticalSteps=[
  'Forward migrations, original admission, private learning and provider lifecycle',
  'Actual No-Code author, independent reviewer and learner browser journeys',
];
test('academy acceptance is a required registered gate with both unconditional critical steps and no production authorization',()=>{
  assert.equal(inventory.status,'PROPOSED_NOT_ADOPTED');
  assert.equal(inventory.policy.required.length,29);
  const classification=inventory.workflows.find(entry=>entry.path===academyPath);
  assert.equal(classification.disposition,'required');
  const rule=inventory.policy.required.find(entry=>entry.path===academyPath);
  assert.equal(rule.workflowId,434992301);
  assert.deepEqual(rule.jobs,['academy']);
  assert.deepEqual(rule.criticalSteps,{academy:academyCriticalSteps});
  assert.deepEqual(sources[academyPath].on.push,{branches:['main']});
  assert.equal(Object.hasOwn(sources[academyPath].on,'pull_request'),true);
  const result=evaluate(evidence());assert.equal(result.status,'PASS');assert.equal(result.productionAuthorized,false);
});
for(const name of academyCriticalSteps){
  for(const change of ['missing','conditional','optional'])test(`academy source blocks ${change} critical step: ${name}`,()=>{
    const changed=copy(sources),job=changed[academyPath].jobs.academy;
    if(change==='missing')job.steps=job.steps.filter(step=>step.name!==name);
    else job.steps.find(step=>step.name===name)[change==='conditional'?'if':'continue-on-error']=true;
    const result=validateReleaseInventory(inventory,changed);
    assert.equal(result.status,'BLOCKED');assert.equal(result.productionAuthorized,false);
    assert(result.errors.some(error=>error.path===academyPath));
  });
  for(const outcome of ['missing','cancelled'])test(`academy evidence blocks ${outcome} critical step despite successful job: ${name}`,()=>{
    const index=inventory.policy.required.findIndex(rule=>rule.path===academyPath),e=evidence(),job=e.jobs[index+100].jobs.find(value=>value.name==='academy');
    assert.equal(job.conclusion,'success');
    if(outcome==='missing')job.steps=job.steps.filter(step=>step.name!==name);
    else job.steps.find(step=>step.name===name).conclusion=outcome;
    const result=evaluate(e),gate=result.gates.find(value=>value.path===academyPath);
    assert.equal(result.status,'BLOCKED');assert.equal(result.productionAuthorized,false);assert.equal(gate.status,'BLOCKED');
  });
}
