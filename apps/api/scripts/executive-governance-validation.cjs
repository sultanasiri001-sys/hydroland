const assert=require('node:assert/strict');
const {ExecutiveGovernanceFoundationService}=require('../.tmp-executive-governance-validation/executive-governance-foundation.service.js');
const {ExecutiveGovernanceWorkflowService}=require('../.tmp-executive-governance-validation/executive-governance-workflow.service.js');
const {ExecutiveGovernanceOperationsService}=require('../.tmp-executive-governance-validation/executive-governance-operations.service.js');
const {ExecutiveGovernanceIntelligenceService}=require('../.tmp-executive-governance-validation/executive-governance-intelligence.service.js');
const {ExecutiveDecisionStatus,GovernanceBodyType}=require('../.tmp-executive-governance-validation/executive-governance.domain.js');
const f=new ExecutiveGovernanceFoundationService(),w=new ExecutiveGovernanceWorkflowService(),o=new ExecutiveGovernanceOperationsService(),i=new ExecutiveGovernanceIntelligenceService();
const body={id:'body-1',organizationId:'org-1',name:'Executive Committee',type:GovernanceBodyType.EXECUTIVE_MANAGEMENT,chairAccountId:'chair-1',memberAccountIds:['chair-1','member-1','approver-1'],active:true};
const validity={sourceReference:'approved-source-1',validFrom:new Date('2000-01-01T00:00:00Z'),expiresAt:new Date('2100-01-01T00:00:00Z')};
const result={summary:'Execution completed',evidenceReference:'completion-evidence-1'};
const mandate={...validity,id:'mandate-1',organizationId:'org-1',title:'Finance authority',ownerAccountId:'delegate-1',authorityScope:['FINANCE'],active:true};
const draft={...validity,sourceType:'HUMAN_DECISION',authorityScope:['FINANCE'],id:'decision-1',organizationId:'org-1',governanceBodyId:'body-1',referenceNumber:'EX-001',title:'Approve finance control',status:ExecutiveDecisionStatus.DRAFT,issuedByAccountId:'chair-1'};
f.validateBody(body); f.validateMandate(mandate); f.validateDecision(draft,body);
assert.throws(()=>f.validateBody({...body,memberAccountIds:[]}));
assert.throws(()=>f.validateDecision({...draft,organizationId:'org-2'},body));
let approval=w.requestApproval(draft,'requester-1'); assert.throws(()=>w.decide(approval,'requester-1','APPROVE')); approval=w.decide(approval,'approver-1','APPROVE');
const issued=w.issue(draft,approval,body,'chair-1'); assert.equal(issued.status,ExecutiveDecisionStatus.ISSUED);
assert.throws(()=>w.issue(draft,approval,body,'member-1')); assert.throws(()=>w.issue({...draft,organizationId:'org-2'},approval,body,'chair-1'));
w.validateMandatedAction(mandate,'delegate-1','FINANCE'); assert.throws(()=>w.validateMandatedAction(mandate,'delegate-1','HR')); assert.throws(()=>w.validateMandatedAction(mandate,'other','FINANCE'));
assert.equal(w.close(issued,'chair-1',result).status,ExecutiveDecisionStatus.CLOSED); assert.throws(()=>w.close(draft,'chair-1',result));
const base={organizationId:'org-1',operationType:'FINANCE',operationId:'op-1',decision:issued,mandate,actorAccountId:'delegate-1',requiredEvidenceComplete:true};
assert.equal(o.readiness(base).allowed,true);
assert.ok(o.readiness({...base,requiredEvidenceComplete:false}).blockers.includes('EXECUTIVE_EVIDENCE_INCOMPLETE'));
assert.ok(o.readiness({...base,mandate:{...mandate,active:false}}).blockers.includes('EXECUTIVE_MANDATE_INACTIVE'));
assert.ok(o.readiness({...base,operationType:'HR'}).blockers.includes('EXECUTIVE_MANDATE_SCOPE_MISSING'));
assert.throws(()=>o.readiness({...base,organizationId:'org-2'})); assert.throws(()=>o.requireReady({...base,requiredEvidenceComplete:false}));
const snap=i.snapshot([body],[mandate],[draft,issued]); assert.equal(snap.activeGovernanceBodies,1); assert.equal(snap.activeMandates,1); assert.equal(snap.draftDecisions,1); assert.equal(snap.issuedDecisions,1);
assert.ok(snap.alerts.includes('EXECUTIVE_DRAFT_DECISION_REVIEW')); assert.ok(snap.alerts.includes('EXECUTIVE_AUTHORITY_COVERAGE_REVIEW'));
const sig=i.automationSignals(snap); assert.ok(sig.includes('REVIEW_PENDING_EXECUTIVE_DECISIONS')); assert.ok(sig.includes('REVIEW_EXECUTIVE_AUTHORITY_COVERAGE')); assert.ok(sig.includes('MONITOR_ISSUED_EXECUTIVE_DECISIONS'));
const continuity=i.snapshot([],[],[]); assert.ok(continuity.alerts.includes('GOVERNANCE_BODY_CONTINUITY_REVIEW')); assert.ok(i.automationSignals(continuity).includes('ESCALATE_EXECUTIVE_MANDATE_CONTINUITY'));
// Security regressions: no authority from future/expired/invalid windows, AI advice, inactive bodies or unrelated closers.
const at=new Date('2026-11-13T12:00:00Z');
for(const period of [{validFrom:new Date('2026-11-14'),expiresAt:new Date('2026-11-15')},{validFrom:new Date('2026-11-12'),expiresAt:at},{validFrom:new Date('invalid'),expiresAt:new Date('2100-01-01')}]){
 assert.throws(()=>w.validateMandatedAction({...mandate,...period},'delegate-1','FINANCE',at));
 assert.throws(()=>w.issue({...draft,...period},approval,body,'chair-1',at));
 assert.equal(o.readiness({...base,decision:{...issued,...period}},at).allowed,false);
 assert.equal(o.readiness({...base,mandate:{...mandate,...period}},at).allowed,false);
}
assert.throws(()=>w.issue(draft,approval,{...body,active:false},'chair-1'));
assert.throws(()=>w.issue(draft,{...approval,approverAccountId:'unrelated'},body,'chair-1'));
assert.throws(()=>w.issue(draft,{...approval,approverAccountId:approval.requestedByAccountId},body,'chair-1'));
assert.throws(()=>w.issue({...draft,sourceType:'AI_RECOMMENDATION'},approval,body,'chair-1'));
assert.throws(()=>w.issue({...draft,sourceReference:''},approval,body,'chair-1'));
assert.throws(()=>w.close(issued,'unrelated',result));
assert.throws(()=>w.close(issued,'chair-1',{summary:'',evidenceReference:'fixture'}));
assert.throws(()=>w.decide(w.requestApproval(draft,'requester-1'),'approver-1','UNKNOWN'));
assert.equal(o.readiness({...base,operationType:'HR',mandate:undefined,actorAccountId:'chair-1'}).allowed,false);
assert.equal(o.readiness({...base,decision:{...issued,sourceType:'AI_RECOMMENDATION'}}).allowed,false);
const closed=w.close(issued,'chair-1',result,at);assert.deepEqual(closed.result,result);assert.equal(closed.closedAt,at);
const ended=i.snapshot([body],[{...mandate,expiresAt:at}],[],at);assert.equal(ended.activeMandates,0);
assert.equal(o.readiness(base,at).allowed,true);
// F06: an advisory coverage count must not hide a missing source or borrow
// authority from another organization, person, scope or validity window.
const evaluationCases=[];
const sourceDecision={...issued,issuedByAccountId:'delegate-1',authorityScope:['FINANCE','HR']};
const coveredMandate={...mandate,authorityScope:['FINANCE','HR']};
function coverageCase(name,decision,mandates,expectedMissing){
 const before=JSON.stringify({decision,mandates});
 const snapshot=i.snapshot([body],mandates,[decision],at);
 assert.equal(snapshot.issuedDecisionsWithoutActiveMandateCoverage,expectedMissing,name);
 assert.equal(snapshot.alerts.includes('EXECUTIVE_AUTHORITY_COVERAGE_REVIEW'),expectedMissing>0,name);
 assert.equal(i.automationSignals(snapshot).includes('REVIEW_EXECUTIVE_AUTHORITY_COVERAGE'),expectedMissing>0,name);
 assert.equal(JSON.stringify({decision,mandates}),before,'advisory projection must not mutate a source');
 evaluationCases.push({caseId:name,result:'PASS',expectedMissing,observedMissing:snapshot.issuedDecisionsWithoutActiveMandateCoverage});
}
coverageCase('current_same_person_organization_and_all_scopes',sourceDecision,[coveredMandate],0);
coverageCase('another_organization_cannot_hide_missing_coverage',sourceDecision,[{...coveredMandate,organizationId:'other-org'}],1);
coverageCase('another_person_cannot_hide_missing_coverage',sourceDecision,[{...coveredMandate,ownerAccountId:'other-person'}],1);
coverageCase('partial_scope_cannot_cover_all_decision_actions',sourceDecision,[mandate],1);
coverageCase('unrelated_scope_cannot_hide_missing_coverage',sourceDecision,[{...coveredMandate,authorityScope:['TRAINING']}],1);
coverageCase('each_action_has_current_evidence_in_the_same_organization',sourceDecision,[mandate,{...mandate,id:'hr-only',authorityScope:['HR']}],0);
coverageCase('missing_mandate_source',sourceDecision,[{...coveredMandate,sourceReference:' '}],1);
coverageCase('empty_mandate_scope',sourceDecision,[{...coveredMandate,authorityScope:[]}],1);
coverageCase('invalid_mandate_scope',sourceDecision,[{...coveredMandate,authorityScope:['FINANCE','HR',' ']}],1);
coverageCase('expired_mandate_at_exact_boundary',sourceDecision,[{...coveredMandate,expiresAt:at}],1);
coverageCase('future_mandate',sourceDecision,[{...coveredMandate,validFrom:new Date('2026-11-14T00:00:00Z')}],1);
coverageCase('inactive_mandate',sourceDecision,[{...coveredMandate,active:false}],1);
coverageCase('missing_human_decision_source',{...sourceDecision,sourceReference:''},[coveredMandate],1);
coverageCase('recommendation_is_not_a_human_decision',{...sourceDecision,sourceType:'AI_RECOMMENDATION'},[coveredMandate],1);
coverageCase('empty_decision_scope',{...sourceDecision,authorityScope:[]},[coveredMandate],1);
coverageCase('expired_decision',{...sourceDecision,expiresAt:at},[coveredMandate],1);
coverageCase('closed_decision_does_not_count_as_current_issued',{...sourceDecision,status:ExecutiveDecisionStatus.CLOSED},[],0);
coverageCase('current_complete_mandate_remains_visible_among_invalid_records',sourceDecision,[{...coveredMandate,organizationId:'other-org'},coveredMandate,{...coveredMandate,active:false}],0);
assert.equal(i.snapshot([body],[{...coveredMandate,sourceReference:''},{...coveredMandate,authorityScope:[]}],[],at).activeMandates,0);
if(process.env.F06_EVIDENCE_FILE){
 const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto'),{execFileSync}=require('node:child_process');
 const repo=path.resolve(__dirname,'../../..');
 const sourceFiles=['apps/api/src/executive-governance/executive-governance-intelligence.service.ts','apps/api/src/executive-governance/executive-authority.policy.ts','apps/api/src/executive-governance/executive-governance-operations.service.ts','apps/api/src/executive-governance/executive-governance-workflow.service.ts','apps/api/scripts/executive-governance-validation.cjs'];
 const evidence={schemaVersion:'F06.synthetic-advisory-evaluation.v1',observedAt:new Date().toISOString(),nodeVersion:process.version,
  sourceCommit:execFileSync('git',['rev-parse','HEAD'],{cwd:repo,encoding:'utf8'}).trim(),
  sourceTree:execFileSync('git',['rev-parse','HEAD^{tree}'],{cwd:repo,encoding:'utf8'}).trim(),
  workingSourcesMatchCommit:sourceFiles.every(file=>fs.readFileSync(path.join(repo,file)).equals(execFileSync('git',['show',`HEAD:${file}`],{cwd:repo}))),
  sourceFiles:sourceFiles.map(file=>({file,sha256:createHash('sha256').update(fs.readFileSync(path.join(repo,file))).digest('hex')})),
  dataset:{kind:'SYNTHETIC',scope:'Deterministic executive coverage signals',asOf:at.toISOString(),cases:evaluationCases.length},
  measurement:{passed:evaluationCases.length,failed:0,cases:evaluationCases},
  modelCalls:0,externalMessages:0,productionWrites:0,predictiveIncidentModelEvaluation:'NOT_RUN',
  realDataRights:'NOT_SUPPLIED',approvedAcceptanceCriteria:'NOT_SUPPLIED',qualifiedIndependentAcceptance:'NOT_RECORDED',productionAccuracy:null,
  limits:['Signals are read-only recommendations and never grant native operational authority.','These synthetic boundary tests are not a measure of incident-model accuracy or a D19 approval.','Real evaluation requires the data owner, permitted-use evidence, dated sample, approved criteria and qualified independent reviewer.']};
 fs.mkdirSync(path.dirname(path.resolve(process.env.F06_EVIDENCE_FILE)),{recursive:true});fs.writeFileSync(process.env.F06_EVIDENCE_FILE,JSON.stringify(evidence,null,2)+'\n');
}
console.log(`F06 synthetic advisory coverage evaluation passed: ${evaluationCases.length}/${evaluationCases.length}; no model calls, messages or production writes.`);
console.log('Executive Governance validation passed.');
