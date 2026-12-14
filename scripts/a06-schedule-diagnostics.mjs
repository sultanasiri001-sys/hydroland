import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {REPOSITORY,WATCH_WORKFLOW,OBSERVE_STEP,CADENCE_MS,assessMonitorLiveness} from './a06-monitor-liveness.mjs';

const api='repos/'+REPOSITORY,workflowApi=api+'/actions/workflows/a06-provider-watch.yml';
const windowMs=24*60*60_000,sha=value=>/^[a-f0-9]{40}$/.test(value||'');
const fail=code=>{throw new Error('A06_SCHEDULE_DIAGNOSTICS_'+code);};
const id=value=>Number.isSafeInteger(value)&&value>0;
const stamp=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}T/.test(value)&&Number.isFinite(Date.parse(value));
const defaultGh=args=>execFileSync('gh',args,{encoding:'utf8',timeout:30_000,maxBuffer:8*1024*1024,stdio:['pipe','pipe','pipe']}).trim();

// This entry point only reads API metadata. It never invokes the alert writer,
// dispatches a workflow, probes a provider, or changes the adopted cadence.
export function collectScheduleDiagnostics({gh=defaultGh,now=Date.now()}={}){
  if(!Number.isFinite(now))fail('CLOCK_INVALID');
  const read=endpoint=>JSON.parse(gh(['api','--method','GET',endpoint]));
  const workflow=read(workflowApi),main=read(api+'/branches/main');
  if(!id(workflow.id)||workflow.path!==WATCH_WORKFLOW||typeof workflow.state!=='string'||main.name!=='main'||!sha(main.commit?.sha))fail('SOURCE_INVALID');
  const end=Math.floor(now/CADENCE_MS)*CADENCE_MS,start=end-windowMs,since=start-3*CADENCE_MS;
  const runs=[],seen=new Set();let runPages=0,total;
  for(let page=1;page<=10;page++){
    const body=read(workflowApi+'/runs?branch=main&created='+encodeURIComponent('>='+new Date(since).toISOString())+'&per_page=100&page='+page);
    runPages++;
    if(!Array.isArray(body.workflow_runs)||!Number.isSafeInteger(body.total_count)||body.total_count<0||body.workflow_runs.length>100)fail('RUNS_INVALID');
    total??=body.total_count;
    if(total!==body.total_count)fail('RUN_LIST_CHANGED');
    for(const run of body.workflow_runs){
      if(!id(run.id)||seen.has(run.id)||!id(run.run_attempt)||!sha(run.head_sha)||run.workflow_id!==workflow.id||run.path!==WATCH_WORKFLOW||run.head_branch!=='main'||run.head_repository?.full_name!==REPOSITORY||!['schedule','workflow_dispatch'].includes(run.event))fail('RUN_IDENTITY_INVALID');
      if(!stamp(run.created_at)||Date.parse(run.created_at)<since||Date.parse(run.created_at)>now)fail('RUN_TIME_INVALID');
      seen.add(run.id);runs.push(run);
    }
    if(runs.length===total)break;
    if(runs.length>total||body.workflow_runs.length<100)fail('RUNS_INCOMPLETE');
  }
  if(runs.length!==total)fail('RUNS_INCOMPLETE');
  const jobsByRun={},originals=[];let jobReads=0;
  const jobs=(run,attempt)=>{
    const body=read(api+'/actions/runs/'+run.id+'/attempts/'+attempt+'/jobs?per_page=100');jobReads++;
    if(!Array.isArray(body.jobs)||!Number.isSafeInteger(body.total_count)||body.total_count!==body.jobs.length||body.jobs.length>100)fail('JOBS_INCOMPLETE');
    const jobIds=new Set();
    for(const job of body.jobs){
      if(!id(job.id)||jobIds.has(job.id)||job.run_id!==run.id||job.run_attempt!==attempt||job.head_sha!==run.head_sha)fail('JOB_IDENTITY_INVALID');
      jobIds.add(job.id);
    }
    jobsByRun[attempt===run.run_attempt?run.id:run.id+':'+attempt]=body.jobs;
    return body.jobs;
  };
  for(const run of runs){
    let first=run;
    if(run.event==='schedule'){
      if(run.run_attempt>1){
        first=read(api+'/actions/runs/'+run.id+'/attempts/1');
        if(first.id!==run.id||first.run_attempt!==1||first.head_sha!==run.head_sha||first.workflow_id!==workflow.id||first.event!=='schedule'||first.path!==WATCH_WORKFLOW||first.head_branch!=='main'||first.repository?.full_name!==REPOSITORY||first.created_at!==run.created_at)fail('ORIGINAL_IDENTITY_INVALID');
      }
      const firstJobs=jobs(run,1),watch=firstJobs.filter(job=>job.name==='watch');
      if(watch.length>1)fail('WATCH_AMBIGUOUS');
      const step=watch[0]?.steps?.filter(item=>item.name===OBSERVE_STEP)||[];
      if(step.length>1)fail('STEP_AMBIGUOUS');
      const times=[first.run_started_at,watch[0]?.started_at,step[0]?.started_at];
      for(const value of times)if(value!=null&&(!stamp(value)||Date.parse(value)<Date.parse(run.created_at)||Date.parse(value)>now))fail('EXECUTION_TIME_INVALID');
      originals.push({runId:run.id,source:run.head_sha,status:first.status,conclusion:first.conclusion,createdAt:run.created_at,
        startedAt:times[0]??null,watchStartedAt:times[1]??null,observationStartedAt:times[2]??null,
        creationToStartSeconds:times[0]==null?null:(Date.parse(times[0])-Date.parse(run.created_at))/1000,
        creationToObservationSeconds:times[2]==null?null:(Date.parse(times[2])-Date.parse(run.created_at))/1000,
        runUrl:'https://github.com/'+REPOSITORY+'/actions/runs/'+run.id});
    }
    if(run.status==='completed'&&run.conclusion==='success'&&(run.event!=='schedule'||run.run_attempt>1))jobs(run,run.run_attempt);
  }
  const liveness=assessMonitorLiveness({runs,jobsByRun,now});
  const createdSlots=new Set(originals.map(row=>Math.floor(Date.parse(row.createdAt)/CADENCE_MS)*CADENCE_MS).filter(slot=>slot>=start&&slot<end));
  const missingCreationSlots=[];for(let slot=start;slot<end;slot+=CADENCE_MS)if(!createdSlots.has(slot))missingCreationSlots.push(new Date(slot).toISOString());
  originals.sort((a,b)=>Date.parse(a.createdAt)-Date.parse(b.createdAt));
  return{scope:'A06_SCHEDULE_DIAGNOSTICS_V1',checkedAt:new Date(now).toISOString(),repository:REPOSITORY,
    workflow:{id:workflow.id,path:workflow.path,state:workflow.state},mainSource:main.commit.sha,
    collection:{scope:'BOUNDED_RUN_CREATION_QUERY',complete:true,since:new Date(since).toISOString(),runPages,totalRuns:runs.length,jobReads},liveness,
    creationCoverage:{start:new Date(start).toISOString(),endExclusive:new Date(end).toISOString(),expectedSlots:96,observedSlots:createdSlots.size,missingSlots:missingCreationSlots},
    originalScheduledRuns:originals,
    interpretation:'Collection completeness certifies only all pages of the bounded run-creation query; older-created delayed runs outside that query are unassessed. Creation coverage describes visible original scheduled run records by UTC quarter, not intended trigger times. Missing records and measured execution delays are separate evidence; neither identifies GitHub internal scheduling cause, provider availability, human acceptance or recovery authorization.'};
}

export function reportScheduleDiagnostics({collect=collectScheduleDiagnostics,output=console.log,error=console.error}={}){
  try{output(JSON.stringify(collect()));return 0;}
  catch{error('A06_SCHEDULE_DIAGNOSTICS_FAILED');return 1;}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)process.exitCode=reportScheduleDiagnostics();
