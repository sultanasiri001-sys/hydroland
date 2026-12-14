import assert from 'node:assert/strict';
import {test} from 'node:test';
import {REPOSITORY,WATCH_WORKFLOW,OBSERVE_STEP} from './a06-monitor-liveness.mjs';
import {collectScheduleDiagnostics,reportScheduleDiagnostics} from './a06-schedule-diagnostics.mjs';

const now=Date.parse('2026-12-14T09:30:00Z'),source='a'.repeat(40),api='repos/'+REPOSITORY;
function fixture({event='schedule',attempt=1,status='completed',conclusion='success',minutes=10}={}){
  const created=new Date(now-minutes*60_000).toISOString();
  const run={id:1,workflow_id:9,run_attempt:attempt,event,status,conclusion,created_at:created,run_started_at:created,path:WATCH_WORKFLOW,head_branch:'main',head_repository:{full_name:REPOSITORY},head_sha:source};
  const job={id:10,name:'watch',run_id:1,run_attempt:attempt,head_sha:source,status,conclusion,started_at:created,steps:[{name:OBSERVE_STEP,status,conclusion,started_at:created,completed_at:new Date(Date.parse(created)+1000).toISOString()}]};
  return{run,job};
}
function client(f=fixture(),overrides={}){
  const calls=[];
  const gh=args=>{
    calls.push(args);assert.deepEqual(args.slice(0,3),['api','--method','GET']);
    const endpoint=args[3];let result;
    if(endpoint===api+'/actions/workflows/a06-provider-watch.yml')result={id:9,path:WATCH_WORKFLOW,state:'active'};
    else if(endpoint===api+'/branches/main')result={name:'main',commit:{sha:source}};
    else if(endpoint.includes('/runs?'))result={total_count:1,workflow_runs:[f.run]};
    else if(endpoint.endsWith('/attempts/1'))result={...f.run,run_attempt:1,repository:{full_name:REPOSITORY},run_started_at:f.run.created_at};
    else if(endpoint.includes('/jobs?')){const attempt=Number(endpoint.match(/\/attempts\/(\d+)/)[1]);result={total_count:1,jobs:[{...f.job,run_attempt:attempt}]};}
    else throw new Error('Unexpected API path');
    return JSON.stringify(overrides[endpoint]?overrides[endpoint](result):result);
  };return{gh,calls};
}
const collect=(f,overrides)=>{const c=client(f,overrides);return{result:collectScheduleDiagnostics({gh:c.gh,now}),calls:c.calls};};

test('read-only collection separates sparse run creation from fast execution and actual observation',()=>{
  const f=fixture();f.job.steps[0].started_at=new Date(Date.parse(f.run.created_at)+20_000).toISOString();f.job.steps[0].completed_at=new Date(Date.parse(f.run.created_at)+23_000).toISOString();
  const {result,calls}=collect(f);assert.equal(result.collection.complete,true);assert.equal(result.collection.scope,'BOUNDED_RUN_CREATION_QUERY');assert.match(result.interpretation,/older-created delayed runs outside that query are unassessed/);assert.equal(result.workflow.state,'active');assert.equal(result.mainSource,source);
  assert.equal(result.creationCoverage.observedSlots,1);assert.equal(result.liveness.coverage.observedSlots,1);
  assert.equal(result.originalScheduledRuns[0].creationToStartSeconds,0);assert.equal(result.originalScheduledRuns[0].creationToObservationSeconds,20);
  assert.equal(result.liveness.coverage.expectedSlots,96);assert.equal(result.liveness.cadenceMinutes,15);assert.equal(result.liveness.escalationAfterMinutes,30);
  assert.equal(calls.every(args=>args[0]==='api'&&args[1]==='--method'&&args[2]==='GET'),true);
});
test('manual dispatch and successful reruns cannot replace original schedule evidence',()=>{
  const manual=collect(fixture({event:'workflow_dispatch'})).result;assert.equal(manual.creationCoverage.observedSlots,0);assert.equal(manual.liveness.coverage.observedSlots,0);assert.equal(manual.originalScheduledRuns.length,0);
  const f=fixture({attempt:2,minutes:40}),c=client(f);
  const gh=args=>{const value=JSON.parse(c.gh(args));if(args[3].includes('/attempts/2/jobs?')){value.jobs[0].steps[0].started_at=new Date(now-1000).toISOString();value.jobs[0].steps[0].completed_at=new Date(now).toISOString();}return JSON.stringify(value);};
  const result=collectScheduleDiagnostics({gh,now});assert.equal(result.liveness.status,'SCHEDULE_LATE');assert.equal(result.liveness.latestScheduledObservation.runAttempt,1);assert.equal(result.liveness.latestRerunObservation.runAttempt,2);assert.equal(result.originalScheduledRuns.length,1);
});
test('queued and failed runs remain visible without being counted as observations',()=>{
  for(const [status,conclusion] of [['queued',null],['completed','failure']]){
    const f=fixture({status,conclusion});if(status==='queued'){f.run.run_started_at=null;f.job.started_at=null;f.job.steps=[];}
    const {result}=collect(f);assert.equal(result.liveness.coverage.observedSlots,0);assert.equal(result.creationCoverage.observedSlots,1);assert.equal(result.originalScheduledRuns[0].status,status);
  }
});
test('a new current-quarter run cannot fill an earlier missing slot',()=>{
  const f=fixture({minutes:0});f.job.steps[0].completed_at=f.run.created_at;
  const {result}=collect(f);assert.equal(result.liveness.status,'CURRENT');assert.equal(result.liveness.coverage.observedSlots,0);assert.equal(result.creationCoverage.observedSlots,0);
});
test('incomplete pagination cannot certify a complete window',()=>{
  const c=client();const gh=args=>args[3].includes('/runs?')?JSON.stringify({total_count:2,workflow_runs:[fixture().run]}):c.gh(args);
  assert.throws(()=>collectScheduleDiagnostics({gh,now}),/RUNS_INCOMPLETE/);
});
test('complete multi-page collection preserves all evidence and fails on changing totals',()=>{
  const c=client(),list=Array.from({length:101},(_,i)=>({...fixture().run,id:i+1}));
  const gh=args=>{
    const endpoint=args[3];if(endpoint.includes('/runs?'))return JSON.stringify({total_count:101,workflow_runs:endpoint.endsWith('page=1')?list.slice(0,100):list.slice(100)});
    if(endpoint.includes('/jobs?')){const id=Number(endpoint.match(/\/runs\/(\d+)/)[1]);return JSON.stringify({total_count:1,jobs:[{...fixture().job,id:1000+id,run_id:id}]});}
    return c.gh(args);
  };const result=collectScheduleDiagnostics({gh,now});assert.equal(result.collection.runPages,2);assert.equal(result.collection.totalRuns,101);assert.equal(result.liveness.coverage.observedSlots,1);
  assert.throws(()=>collectScheduleDiagnostics({now,gh:args=>{const v=JSON.parse(gh(args));if(args[3].endsWith('page=2'))v.total_count=102;return JSON.stringify(v);}}),/RUN_LIST_CHANGED/);
});
test('source, run and job identity mismatches fail closed',()=>{
  const f=fixture(),jobs=api+'/actions/runs/1/attempts/1/jobs?per_page=100';
  assert.throws(()=>collect(f,{[api+'/branches/main']:()=>({commit:{sha:'invalid'}})}),/SOURCE_INVALID/);
  const foreign=fixture();foreign.run.head_repository.full_name='other/repo';assert.throws(()=>collect(foreign),/RUN_IDENTITY_INVALID/);
  const wrongWorkflow=fixture();wrongWorkflow.run.workflow_id=123;assert.throws(()=>collect(wrongWorkflow),/RUN_IDENTITY_INVALID/);
  for(const patch of [{run_id:2},{run_attempt:2},{head_sha:'b'.repeat(40)}])assert.throws(()=>collect(f,{[jobs]:v=>({...v,jobs:[{...v.jobs[0],...patch}]})}),/JOB_IDENTITY_INVALID/);
  assert.throws(()=>collect(f,{[jobs]:v=>({...v,total_count:2})}),/JOBS_INCOMPLETE/);
});
test('original-attempt substitution and invalid execution timestamps fail closed',()=>{
  assert.throws(()=>collect(fixture({attempt:2}),{[api+'/actions/runs/1/attempts/1']:v=>({...v,head_sha:'b'.repeat(40)})}),/ORIGINAL_IDENTITY_INVALID/);
  const f=fixture();f.run.run_started_at=new Date(now+1000).toISOString();assert.throws(()=>collect(f),/EXECUTION_TIME_INVALID/);
});
test('CLI failures are sanitized and cannot emit captured gh errors',()=>{
  const output=[],errors=[];
  assert.equal(reportScheduleDiagnostics({collect:()=>{throw new Error('synthetic-private-transport-detail');},output:value=>output.push(value),error:value=>errors.push(value)}),1);
  assert.deepEqual(output,[]);assert.deepEqual(errors,['A06_SCHEDULE_DIAGNOSTICS_FAILED']);
  assert.equal(reportScheduleDiagnostics({collect:()=>({scope:'fixture'}),output:value=>output.push(value),error:value=>errors.push(value)}),0);
  assert.equal(output[0],'{"scope":"fixture"}');assert.equal(errors.length,1);
});
