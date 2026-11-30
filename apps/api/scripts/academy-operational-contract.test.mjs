import assert from 'node:assert/strict';
import {test} from 'node:test';
import {registerHooks} from 'node:module';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
registerHooks({resolve(specifier,context,next){if(specifier.startsWith('.')&&context.parentURL&&!/\.[cm]?[jt]s$/.test(specifier)){const candidate=new URL(specifier+'.ts',context.parentURL);if(existsSync(fileURLToPath(candidate)))return next(candidate.href,context);}return next(specifier,context);}});
const core=await import('../src/governance/training-standard-profile.ts');
const catalog=await import('../src/governance/academy-catalog-contract.ts');
const integrity=await import('../src/governance/academy-catalog-integrity.ts');
const profile=(edition='SYNTHETIC_1')=>({agencyCode:'SYNTHETIC_NAV_AGENCY',programCode:'SYNTHETIC_NAV_101',level:'SYNTHETIC_NAV',edition,sources:[{authority:'AGENCY',reference:'SYNTHETIC_NOT_REAL_AUTHORITY',edition,locator:'synthetic clause'}],requirements:{minimumAge:18,minimumCompletedSessions:1,minimumOpenWaterDives:0,minimumOpenWaterMinutes:0,instructorCredentialTitles:['SYNTHETIC_NAV_INSTRUCTOR'],prerequisites:[],requiredSkillCodes:['SYNTHETIC_NAV_SKILL'],requiredFormCodes:[],supervision:[{environment:'ONLINE',minimumAge:18,maximumAge:120,studentsPerInstructor:1}]}});
const profileIdA='32c01ed3-efcc-4e8e-9f35-4cadbf3c1055',profileIdB='9391734b-cbe2-4441-b584-dce77d05cf72';

test('reviewed non-water environments omit depth input and remain canonically hashable',()=>{
  for(const environment of ['ONLINE','CLASSROOM','SURFACE']){const value=profile();value.requirements.supervision[0].environment=environment;const parsed=core.parseTrainingStandard(value);assert.equal(parsed.requirements.supervision[0].maximumDepthMetres,0);assert.equal(core.trainingStandardHash(value),core.trainingStandardHash(parsed));assert.equal(core.trainingSupervisionLimits(parsed,20,environment).studentsPerInstructor,1);}
  const value=profile();value.agencyCode='DYNAMIC.MARITIME-AGENCY';assert.equal(core.parseTrainingStandard(value).agencyCode,value.agencyCode);
  for(const depth of [1,-1,null,'0',Infinity]){const value=profile();value.requirements.supervision[0].maximumDepthMetres=depth;assert.throws(()=>core.parseTrainingStandard(value));}
});
test('non-water contexts reject depth and dive fields while water still requires its documented real depth',()=>{
  for(const environment of ['ONLINE','CLASSROOM','SURFACE']){assert.doesNotThrow(()=>core.assertTrainingContextDepth({environment},0));for(const change of [{plannedMaximumDepthMetres:0},{plannedMaximumDepthMetres:1},{diveKind:'QUALIFYING'},{qualifyingNumber:1}])assert.throws(()=>core.assertTrainingContextDepth({environment,...change},0));}
  assert.doesNotThrow(()=>core.assertTrainingContextDepth({environment:'POOL',plannedMaximumDepthMetres:2},3));
  for(const value of [{environment:'POOL'},{environment:'OPEN_WATER',plannedMaximumDepthMetres:4}])assert.throws(()=>core.assertTrainingContextDepth(value,3));
});
test('canonical non-water stage is explicit and cannot inherit an unrelated practical or water stage',()=>{
  for(const [environment,mode]of [['ONLINE','ONLINE'],['CLASSROOM','THEORY'],['SURFACE','PRACTICAL']]){assert.equal(core.trainingContextDeliveryMode(environment),mode);assert.doesNotThrow(()=>core.assertTrainingStageContext({environment},mode));assert.doesNotThrow(()=>core.assertTrainingStageContext({environment},'BLENDED'));assert.throws(()=>core.assertTrainingStageContext({environment},undefined));for(const other of ['ONLINE','THEORY','PRACTICAL'].filter(v=>v!==mode))assert.throws(()=>core.assertTrainingStageContext({environment},other));}
  assert.doesNotThrow(()=>core.assertTrainingStageContext({environment:'POOL'},undefined));
});
test('catalog operational source references are paired and hash-bound without changing content-only policy shape',()=>{
  assert.deepEqual(catalog.catalogDefinition({minimumAge:18}),{minimumAge:18});
  const definition={operationalProfileId:profileIdA,operationalProfileHash:'a'.repeat(64)};
  assert.deepEqual(catalog.catalogDefinition(definition),definition);
  for(const value of [{operationalProfileId:profileIdA},{operationalProfileHash:'a'.repeat(64)},{...definition,operationalProfileHash:'old'},{...definition,operationalApproved:true}])assert.throws(()=>catalog.catalogDefinition(value));
});

function sourceFixture(prerequisites=[]){
  const profiles=new Map([profileIdA,profileIdB].map((id,index)=>{const input=profile('SYNTHETIC_'+index);input.requirements.prerequisites=prerequisites;const value=core.parseTrainingStandard(input),hash=core.trainingStandardHash(value);return[id,{id,state:'APPROVED',metadata:{profile:value,contentHash:hash,createdByAccountId:'author',approval:{profileHash:hash,reviewedByAccountId:'reviewer',approvalReference:'SYNTHETIC_ONLY',reviewedAt:'2020-01-01',validUntil:'2099-01-01'}}}];}));
  const entries=new Map([['domain',{id:'domain',kind:'DOMAIN',code:'SYNTHETIC_NAV_DOMAIN',parentId:null,centerOrganizationId:null,courseCode:null,publishedRevisionId:'domain-v1',state:'PUBLISHED'}],['agency',{id:'agency',kind:'AGENCY',code:'SYNTHETIC_NAV_AGENCY',parentId:'domain',centerOrganizationId:null,courseCode:null,publishedRevisionId:'agency-v1',state:'PUBLISHED'}],['course',{id:'course',kind:'COURSE',code:'SYNTHETIC_NAV_101',parentId:'agency',centerOrganizationId:'center',courseCode:'SYNTHETIC_NAV_101',publishedRevisionId:'course-v2',state:'PUBLISHED'}]]);
  const revision=(id,entryId,definition={},state='PUBLISHED')=>{const entry=entries.get(entryId),v={id,entryId,title:'Synthetic title',description:'Synthetic only',definition,state,createdByAccountId:'author',reviewedByAccountId:'reviewer'};return{...v,contentHash:catalog.catalogHash({...entry,...v})};};
  const revisions=new Map([['domain-v1',revision('domain-v1','domain')],['agency-v1',revision('agency-v1','agency')],['course-v1',revision('course-v1','course',{operationalProfileId:profileIdA,operationalProfileHash:profiles.get(profileIdA).metadata.contentHash},'SUPERSEDED')],['course-v2',revision('course-v2','course',{operationalProfileId:profileIdB,operationalProfileHash:profiles.get(profileIdB).metadata.contentHash})]]);
  const tx={$queryRaw:async()=>[],academyCatalogEntry:{findUnique:async({where})=>entries.get(where.id)},academyCatalogRevision:{findUnique:async({where})=>revisions.get(where.id),findFirst:async({where})=>[...revisions.values()].find(v=>v.entryId===where.entryId&&v.contentHash===where.contentHash)},policyControl:{findFirst:async({where})=>profiles.get(where.id)},account:{findMany:async()=>[{personId:'author-person'},{personId:'reviewer-person'}],findFirst:async()=>({id:'student',personId:'student-person'})},organization:{findFirst:async()=>({id:'center'})},diverProfile:{findUnique:async()=>({dateOfBirth:new Date('2010-01-01')})},credential:{findMany:async()=>[]},trainingEnrollment:{findFirst:async()=>null}};
  return{tx,entries,revisions,profiles};
}
test('withdrawing a new profile does not invalidate an approved historical profile pinned to an enrolled learner',async()=>{
  const f=sourceFixture(),old=f.revisions.get('course-v1');f.profiles.get(profileIdB).state='REVOKED';
  await assert.rejects(integrity.assertAcademyPublished(f.tx,'course'));
  assert.equal((await integrity.assertAcademyCourseRevision(f.tx,'course',old.contentHash)).revision.id,old.id);
  f.profiles.get(profileIdA).state='REVOKED';await assert.rejects(integrity.assertAcademyCourseRevision(f.tx,'course',old.contentHash));
});
test('catalog eligibility cannot weaken a pinned native profile age or exact-issuer prerequisite',async()=>{
  const f=sourceFixture(),old=f.revisions.get('course-v1');
  await assert.rejects(integrity.assertAcademyLearner(f.tx,'course','student',old.contentHash),/age requirement/);
  f.tx.diverProfile.findUnique=async()=>({dateOfBirth:new Date('1990-01-01')});
  assert.equal((await integrity.assertAcademyLearner(f.tx,'course','student',old.contentHash)).revision.id,old.id);
  const required=sourceFixture([{issuer:'SYNTHETIC_PREREQUISITE_ISSUER',title:'Synthetic prerequisite'}]),pinned=required.revisions.get('course-v1');
  required.tx.diverProfile.findUnique=async()=>({dateOfBirth:new Date('1990-01-01')});
  required.tx.credential.findMany=async()=>[{issuer:'WRONG_ISSUER',title:'Synthetic prerequisite',verificationStatus:'VERIFIED',issuedAt:new Date('2020-01-01'),expiresAt:null}];
  await assert.rejects(integrity.assertAcademyLearner(required.tx,'course','student',pinned.contentHash),/required issuer/);
  required.tx.credential.findMany=async()=>[{issuer:'SYNTHETIC_PREREQUISITE_ISSUER',title:'Synthetic prerequisite',verificationStatus:'VERIFIED',issuedAt:new Date('2020-01-01'),expiresAt:null}];
  assert.equal((await integrity.assertAcademyLearner(required.tx,'course','student',pinned.contentHash)).revision.id,pinned.id);
});
