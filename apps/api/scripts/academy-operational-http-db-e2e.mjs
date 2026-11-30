// Actual Nest/HTTP/PostgreSQL acceptance for the original supervised training
// journey. Only identities, credentials and managed source documents are fixture
// inputs. Enrollment activation, standard adoption, sessions, signed skills,
// completion and the internal certificate are produced by ordinary HTTP commands.
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {readFile,readdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createAcademyAcceptanceFixture,runtimeFingerprint} from './academy-complete-test-support.mjs';

const academy='/training/academy',catalog=academy+'/admin/catalog';
const reason='SYNTHETIC_ONLINE_ACCEPTANCE_ONLY_NO_ACTUAL_TRAINING_CONTENT_RIGHTS_OR_AGENCY_AUTHORITY';
const unwrap=value=>value.node??value;
const sha=value=>createHash('sha256').update(value).digest('hex');
async function operationalRuntimeFingerprint(){
  const academyRuntime=await runtimeFingerprint(),directory=new URL('../dist/governance/',import.meta.url),native=[];
  for(const name of (await readdir(directory)).filter(name=>/^training.*\.js$/.test(name)).sort())native.push({name,hash:sha(await readFile(new URL(name,directory)))});
  assert.ok(native.length>=10,'Build original training modules before operational acceptance.');
  return {hash:sha(JSON.stringify({academyRuntime:academyRuntime.hash,native})),nativeModuleCount:native.length};
}

export async function runAcademyOperationalAcceptance(){
  const f=await createAcademyAcceptanceFixture(),{db,call,ok,denied}=f;
  const beforeRuntime=await operationalRuntimeFingerprint(),checks=[];
  const check=async(name,work)=>{await work();checks.push(name);console.log('PASS ACADEMY OPERATIONAL',name);};
  const suffix=randomUUID().slice(0,8).toUpperCase(),agencyCode='SYNTHETIC_ONLINE_'+suffix,courseCode='SYNTHETIC_ONLINE_PROGRAM_'+suffix;
  const requiredSkill='SYNTHETIC_ONLINE_SOURCE_SKILL',extraSkill='SYNTHETIC_ONLINE_PARTICIPATION_SKILL',formalExamKey='SYNTHETIC_FORMAL_'+suffix;
  const assessments=academy+'/assessments';
  let domain,agency,course,program,programB,offer,curriculum,enrollment,instructor,membership,credential,participation,policy,identity,record,onlineStageId,session,certificate;
  let formalExam,formalRevision,formativeExam,otherCurriculum,formalQuestions,failedAttempt,expiredAttempt,acceptedAttempt,backupAttempt,approvedSourceDigest;
  const profile=(code=courseCode,issuer=agencyCode)=>({
    agencyCode:issuer,programCode:code,level:'SYNTHETIC_SUPERVISED_ONLINE',edition:'SYNTHETIC_ONLY_V1',
    sources:[{authority:'AGENCY',reference:reason,edition:'SYNTHETIC_ONLY_V1',locator:'isolated-loopback-native-http-fixture'}],
    requirements:{minimumAge:18,minimumCompletedSessions:1,minimumOpenWaterDives:0,minimumOpenWaterMinutes:0,
      instructorCredentialTitles:['SYNTHETIC_ONLINE_INSTRUCTOR'],prerequisites:[],requiredSkillCodes:[requiredSkill],requiredFormCodes:[],
      supervision:[{environment:'ONLINE',minimumAge:18,maximumAge:120,studentsPerInstructor:1}]},
  });
  const catalogDecision=(node,outcome)=>({expectedRevision:node.revision,outcome,reviewed:true,reason});
  const createNode=async input=>unwrap(ok(await call(f.author,catalog,'POST',{requestId:randomUUID(),...input})));
  const publishNode=async node=>{
    node=unwrap(ok(await call(f.author,catalog+'/'+node.id+'/decision','POST',catalogDecision(node,'SUBMIT'))));
    node=unwrap(ok(await call(f.reviewer,catalog+'/'+node.id+'/decision','POST',catalogDecision(node,'PUBLISH'))));return node;
  };
  const createProfile=async input=>{
    const draft=ok(await call(f.author,'/training/standards','POST',{profile:input,reason}));
    const stored=await db.policyControl.findUniqueOrThrow({where:{id:draft.id}});
    const body={outcome:'APPROVE',reviewed:true,expectedUpdatedAt:stored.updatedAt.toISOString(),approvalReference:reason,validUntil:f.dates.validUntil};
    denied(await call(f.author,'/training/standards/'+draft.id+'/decision','POST',body),403);
    const approved=ok(await call(f.reviewer,'/training/standards/'+draft.id+'/decision','POST',body));
    assert.equal(approved.state,'APPROVED');assert.equal(approved.contentHash,draft.contentHash);
    return {id:draft.id,hash:draft.contentHash,profile:input};
  };
  const currentEnrollment=()=>db.trainingEnrollment.findUniqueOrThrow({where:{id:enrollment.id}});
  const enrollPath=()=>'/training/professional/me/enrollments/'+enrollment.id;
  const standardBody=async(extra={})=>({profileId:program.id,environment:'ONLINE',expectedUpdatedAt:(await currentEnrollment()).updatedAt.toISOString(),reason,...extra});
  const activate=()=>call(f.centerOwner,'/training/enrollments/'+enrollment.id+'/status','PATCH',{status:'ACTIVE'});
  const originalSnapshot=async()=>JSON.stringify(await Promise.all([
    db.trainingEnrollment.findMany({orderBy:{id:'asc'}}),db.trainingRecord.findMany({orderBy:{id:'asc'}}),
    db.trainingStage.findMany({orderBy:{id:'asc'}}),db.trainingSkill.findMany({orderBy:{id:'asc'}}),db.trainingSession.findMany({orderBy:{id:'asc'}}),
    db.trainingCertificate.findMany({orderBy:{id:'asc'}}),db.participationCase.findMany({orderBy:{id:'asc'}}),db.participationEvent.findMany({orderBy:{id:'asc'}}),
    db.policyControl.findMany({orderBy:{id:'asc'}}),db.academyCatalogEntry.findMany({orderBy:{id:'asc'}}),db.academyCatalogRevision.findMany({orderBy:{id:'asc'}}),
    db.financeEntry.findMany({orderBy:{id:'asc'}}),db.commerceCollectionEvidence.findMany({orderBy:{id:'asc'}}),
    db.auditEvent.findMany({where:{action:{startsWith:'training.'}},orderBy:{id:'asc'}}),
  ]));
  const noEffects=async(work,statuses)=>{const before=await originalSnapshot();const response=await work();denied(response,statuses);assert.equal(await originalSnapshot(),before);return response;};
  const renewConsent=async()=>{
    participation=await f.readCase(participation,f.student);
    participation=await f.caseAction(participation,'REPLACE_SOURCES',f.reviewer,{policyDocumentId:policy.id,identityDocumentId:identity.id,reason});
    participation=await f.readCase(participation,f.student);
    participation=await f.caseAction(participation,'SIGN_CONSENT',f.student,{consent:true,signedName:participation.signatureName,consentHash:participation.consentHash});
    participation=await f.caseAction(participation,'REVIEW',f.reviewer,{decision:'ELIGIBLE',reviewed:true,reason});
    assert.equal(participation.status,'CLEARED');
  };
  const sessionBody=async(extra={})=>{
    const startsAt=new Date(Math.max(Date.now()+3000,new Date(offer.startsAt).getTime()+25)),endsAt=new Date(startsAt.getTime()+120000);
    return {requestId:randomUUID(),instructorAccountId:instructor.id,expectedUpdatedAt:(await currentEnrollment()).updatedAt.toISOString(),
      startsAt:startsAt.toISOString(),endsAt:endsAt.toISOString(),environment:'ONLINE',...(onlineStageId?{trainingStageId:onlineStageId}:{}),reason,...extra};
  };
  const schedule=body=>call(f.centerOwner,'/center/me/training/enrollments/'+enrollment.id+'/sessions','POST',body);
  const sessionAction=async(action,actor=f.centerOwner,professional=false)=>{
    const row=await db.trainingSession.findUniqueOrThrow({where:{id:session.id}});
    return call(actor,professional?'/training/professional/me/sessions/'+session.id+'/attendance':'/center/me/training/sessions/'+session.id+'/actions','PATCH',{
      action,expectedUpdatedAt:row.updatedAt.toISOString(),...(!professional?{reason}:{}),
    });
  };
  const completeBody=async()=>{const plan=ok(await call(instructor,enrollPath()+'/plan'));return {expectedUpdatedAt:plan.record.updatedAt,reviewed:true,reason};};
  const recommendation=()=>call(instructor,'/training/professional/me/records/'+record.id+'/certificate-recommendation','POST');
  const assessmentBase=()=>assessments+'/mine/enrollments/'+enrollment.id;
  const assessmentDecision=(row,outcome='PUBLISH')=>({outcome,expectedContentHash:row.contentHash,reviewed:true,reviewReference:reason});
  const draftExam=async(key,title,passPercent=70)=>{
    const draft=ok(await call(f.author,assessments+'/curricula/'+curriculum.id+'/exams','POST',{requestId:randomUUID(),examKey:key,title,passPercent,maxAttempts:6,timeLimitMinutes:10,requireLessonAcknowledgements:true,requiredPracticalCodes:[],questions:formalQuestions.map((question,index)=>({questionVersionId:question.id,points:index===0?3:1}))}));
    return ok(await call(f.reviewer,assessments+'/exams/'+draft.id+'/decision','POST',assessmentDecision(draft)));
  };
  const startAttempt=async exam=>ok(await call(f.student,assessmentBase()+'/exams/'+exam.id+'/attempts','POST',{requestId:randomUUID(),expectedContentHash:exam.contentHash}));
  const submitAttempt=async(attempt,correctCount)=>{
    const response=ok(await call(f.student,assessmentBase()+'/attempts/'+attempt.id+'/submit','POST',{requestId:randomUUID(),expectedExamHash:attempt.examHash,answers:attempt.questions.map((question,index)=>({questionId:question.id,optionId:index<correctCount?'a':'b'}))}));
    assert.ok(!JSON.stringify(response).includes('correctOptionId'));return response;
  };
  const formalBlocked=async()=>{
    const plan=ok(await call(instructor,enrollPath()+'/plan'));assert.equal(plan.canComplete,false);assert.ok(plan.completionReasonCodes.includes('ACADEMY_REQUIRED_EXAMS_NOT_PASSED'));
    const response=await noEffects(async()=>call(instructor,enrollPath()+'/complete','POST',await completeBody()),409);
    assert.equal(response.data.code,'ACADEMY_REQUIRED_EXAMS_NOT_PASSED');
    await noEffects(recommendation,409);
    const readiness=ok(await call(instructor,'/training/professional/me/certificates')).find(row=>row.trainingRecordId===record.id);
    assert.ok(readiness);assert.equal(readiness.readyForRecommendation,false);assert.equal(readiness.completionReadiness.ready,false);
  };
  const certificateSource=()=>f.app.get(f.load('governance/training-certificate.service.js').TrainingCertificateService).readCertificationSource(f.reviewer.id,certificate.id);

  try{
    await check('a new non-diving domain and agency are authored and independently published without deployment',async()=>{
      domain=await publishNode(await createNode({kind:'DOMAIN',code:'SYNTHETIC_LEARNING_'+suffix,title:'Synthetic navigation theory, no water activity'}));
      agency=await publishNode(await createNode({kind:'AGENCY',code:agencyCode,title:'Synthetic issuer, no real accreditation',parentId:domain.id}));
      course=await createNode({kind:'COURSE',code:courseCode,title:'Synthetic supervised online course',parentId:agency.id,centerOrganizationId:f.center.id,definition:{minimumAge:18,requiredExamKeys:[formalExamKey]}});
      assert.equal(course.state,'DRAFT');
    });
    await check('the same JWT immediately loses native source authoring, source approval and catalog publication when email verification is removed',async()=>{
      await f.changed('account',{id:f.author.id},{emailVerifiedAt:null},async()=>{
        await noEffects(()=>call(f.author,'/training/standards','POST',{profile:profile('SYNTHETIC_UNVERIFIED_'+suffix),reason}),[401,403]);
        await noEffects(()=>createNodeResponse({kind:'DOMAIN',code:'SYNTHETIC_UNVERIFIED_'+suffix,title:'Synthetic denied unverified author'}),[401,403]);
      });
      const draft=ok(await call(f.author,'/training/standards','POST',{profile:profile('SYNTHETIC_AUTHORITY_'+suffix),reason}));
      const source=await db.policyControl.findUniqueOrThrow({where:{id:draft.id}}),body={outcome:'APPROVE',reviewed:true,expectedUpdatedAt:source.updatedAt.toISOString(),approvalReference:reason,validUntil:f.dates.validUntil};
      let node=await createNode({kind:'DOMAIN',code:'SYNTHETIC_AUTHORITY_'+suffix,title:'Synthetic source reviewer authority'});
      node=unwrap(ok(await call(f.author,catalog+'/'+node.id+'/decision','POST',catalogDecision(node,'SUBMIT'))));
      await f.changed('account',{id:f.reviewer.id},{emailVerifiedAt:null},async()=>{
        await noEffects(()=>call(f.reviewer,'/training/standards/'+draft.id+'/decision','POST',body),[401,403]);
        await noEffects(()=>call(f.reviewer,catalog+'/'+node.id+'/decision','POST',catalogDecision(node,'PUBLISH')),[401,403]);
      });
      assert.equal((await db.policyControl.findUniqueOrThrow({where:{id:draft.id}})).state,'REVIEW');assert.equal((await db.academyCatalogEntry.findUniqueOrThrow({where:{id:node.id}})).state,'DRAFT');
    });
    await check('an original reviewed native ONLINE profile is required and permits omitted depth without inventing water evidence',async()=>{
      for(const environment of ['ONLINE','CLASSROOM','SURFACE']){
        const invalid=profile();invalid.requirements.supervision=[{environment,minimumAge:18,maximumAge:120,studentsPerInstructor:1,maximumDepthMetres:2}];
        denied(await call(f.author,'/training/standards','POST',{profile:invalid,reason}),[400,409]);
      }
      const invalid=profile();invalid.requirements.minimumOpenWaterDives=1;
      denied(await call(f.author,'/training/standards','POST',{profile:invalid,reason}),[400,409]);
      program=await createProfile(profile());
      const stored=await db.policyControl.findUniqueOrThrow({where:{id:program.id}});
      assert.equal(stored.metadata.profile.requirements.supervision[0].environment,'ONLINE');
      assert.equal(stored.metadata.profile.requirements.minimumOpenWaterDives,0);assert.equal(stored.metadata.profile.requirements.minimumOpenWaterMinutes,0);
      course=unwrap(ok(await call(f.author,catalog+'/'+course.id,'PATCH',{expectedRevision:course.revision,title:course.title,description:course.description??'',
        definition:{minimumAge:18,operationalProfileId:program.id,operationalProfileHash:program.hash,requiredExamKeys:[formalExamKey]}})));
      course=await publishNode(course);
      assert.equal(course.definition.operationalProfileId,program.id);assert.equal(course.definition.operationalProfileHash,program.hash);
    });
    await check('catalog publication rejects mismatched native program, agency and exact profile hash',async()=>{
      for(const mode of ['program','agency','hash']){
        const code='SYNTHETIC_NEGATIVE_'+mode.toUpperCase()+'_'+suffix;
        const selected=await createProfile(profile(mode==='program'?'OTHER_PROGRAM_'+suffix:code,mode==='agency'?'OTHER_AGENCY_'+suffix:agencyCode));
        let node=await createNode({kind:'COURSE',code,title:'Synthetic invalid '+mode,parentId:agency.id,centerOrganizationId:f.center.id,
          definition:{operationalProfileId:selected.id,operationalProfileHash:mode==='hash'?'0'.repeat(64):selected.hash}});
        node=unwrap(ok(await call(f.author,catalog+'/'+node.id+'/decision','POST',catalogDecision(node,'SUBMIT'))));
        denied(await call(f.reviewer,catalog+'/'+node.id+'/decision','POST',catalogDecision(node,'PUBLISH')),409);
        assert.equal((await db.academyCatalogEntry.findUniqueOrThrow({where:{id:node.id}})).state,'DRAFT');
      }
      denied(await createNodeResponse({kind:'COURSE',code:'SYNTHETIC_UNPAIRED_'+suffix,title:'Synthetic missing profile hash',parentId:agency.id,centerOrganizationId:f.center.id,definition:{operationalProfileId:program.id}}),400);
    });
    await check('the original offering and enrollment remain PENDING until current assignment, source adoption and personal consent authorize activation',async()=>{
      const advertisedStart=new Date(Date.now()+60000),advertisedEnd=new Date(advertisedStart.getTime()+3600000);
      const provision=ok(await call(f.author,catalog+'/'+course.id+'/offer','POST',{requestId:randomUUID(),expectedRevision:course.revision,description:reason,
        locationName:'Synthetic online laboratory',startsAt:advertisedStart.toISOString(),endsAt:advertisedEnd.toISOString(),capacity:5,priceMinor:0}));
      offer=await db.storeCourseOffer.findUniqueOrThrow({where:{id:provision.offerId??provision.offer?.id}});
      ok(await call(f.author,catalog+'/'+course.id+'/offer-status','POST',{expectedUpdatedAt:offer.updatedAt.toISOString(),status:'ACTIVE',reason}));
      enrollment=ok(await call(f.student,'/store/courses/'+offer.id+'/enroll','POST'));assert.equal(enrollment.status,'PENDING');
      denied(await call(f.student,'/training/enrollments/'+enrollment.id+'/status','PATCH',{status:'ACTIVE'}),403);
      denied(await activate(),409);assert.equal((await currentEnrollment()).status,'PENDING');
      instructor=await f.loginActor('operational-online-instructor','INSTRUCTOR');
      membership=await db.organizationMember.create({data:{organizationId:f.center.id,accountId:instructor.id,role:'INSTRUCTOR',status:'ACTIVE'}});
      // Credentials and organization membership are source preconditions only;
      // no enrollment, session, plan or competent skill is inserted directly.
      await db.credential.create({data:{personId:instructor.personId,issuer:'UNRELATED_ISSUER',title:'SYNTHETIC_ONLINE_INSTRUCTOR',verificationStatus:'VERIFIED',issuedAt:new Date('2000-01-01'),expiresAt:new Date('2099-01-01')}});
      ok(await call(f.centerOwner,'/center/me/training/enrollments/'+enrollment.id+'/instructor','PATCH',{
        instructorAccountId:instructor.id,expectedUpdatedAt:(await currentEnrollment()).updatedAt.toISOString(),transferUpcomingSessions:true,reason,
      }));
      const subject={subject:enrollment,subjectType:'TRAINING_ENROLLMENT',subjectId:enrollment.id,serviceType:'TRAINING_ENROLLMENT',serviceId:enrollment.id,activityCode:courseCode,account:f.student,organizationId:f.center.id};
      policy=await f.signedSource('POLICY',f.policyTerms(subject));identity=await f.signedSource('IDENTITY',f.identityTerms(subject));
      participation=await f.createCase(subject,policy,identity);
      participation=await f.readCase(participation,f.student);
      participation=await f.caseAction(participation,'SIGN_CONSENT',f.student,{consent:true,signedName:participation.signatureName,consentHash:participation.consentHash});
      participation=await f.caseAction(participation,'REVIEW',f.reviewer,{decision:'ELIGIBLE',reviewed:true,reason});
      assert.equal(participation.status,'CLEARED');
      await noEffects(activate,409);assert.equal((await currentEnrollment()).status,'PENDING');
      await noEffects(async()=>call(instructor,enrollPath()+'/standard','POST',await standardBody()),409);
      credential=await db.credential.create({data:{personId:instructor.personId,issuer:agencyCode,title:'SYNTHETIC_ONLINE_INSTRUCTOR',verificationStatus:'VERIFIED',issuedAt:new Date('2000-01-01'),expiresAt:new Date('2099-01-01')}});
    });
    await check('a learning-only catalog cannot be substituted for a reviewed operational source policy',async()=>{
      const code='SYNTHETIC_CONTENT_ONLY_'+suffix,selected=await createProfile(profile(code));
      const node=await publishNode(await createNode({kind:'COURSE',code,title:'Synthetic content-only catalog',parentId:agency.id,centerOrganizationId:f.center.id,definition:{minimumAge:18}}));
      const provision=ok(await call(f.author,catalog+'/'+node.id+'/offer','POST',{requestId:randomUUID(),expectedRevision:node.revision,description:reason,locationName:'Synthetic isolated content-only offering',startsAt:f.dates.startsAt,endsAt:f.dates.endsAt,capacity:2,priceMinor:0}));
      const sourceOffer=await db.storeCourseOffer.findUniqueOrThrow({where:{id:provision.offerId??provision.offer?.id}});
      ok(await call(f.author,catalog+'/'+node.id+'/offer-status','POST',{expectedUpdatedAt:sourceOffer.updatedAt.toISOString(),status:'ACTIVE',reason}));
      const pending=ok(await call(f.student,'/store/courses/'+sourceOffer.id+'/enroll','POST'));assert.equal(pending.status,'PENDING');
      ok(await call(f.centerOwner,'/center/me/training/enrollments/'+pending.id+'/instructor','PATCH',{instructorAccountId:instructor.id,expectedUpdatedAt:pending.updatedAt,transferUpcomingSessions:true,reason}));
      const subject={subject:pending,subjectType:'TRAINING_ENROLLMENT',subjectId:pending.id,serviceType:'TRAINING_ENROLLMENT',serviceId:pending.id,activityCode:code,account:f.student,organizationId:f.center.id};
      const sourcePolicy=await f.signedSource('POLICY',f.policyTerms(subject)),sourceIdentity=await f.signedSource('IDENTITY',f.identityTerms(subject));
      let value=await f.createCase(subject,sourcePolicy,sourceIdentity);value=await f.readCase(value,f.student);
      value=await f.caseAction(value,'SIGN_CONSENT',f.student,{consent:true,signedName:value.signatureName,consentHash:value.consentHash});
      value=await f.caseAction(value,'REVIEW',f.reviewer,{decision:'ELIGIBLE',reviewed:true,reason});assert.equal(value.status,'CLEARED');
      await noEffects(async()=>call(instructor,'/training/professional/me/enrollments/'+pending.id+'/standard','POST',{
        profileId:selected.id,environment:'ONLINE',expectedUpdatedAt:(await db.trainingEnrollment.findUniqueOrThrow({where:{id:pending.id}})).updatedAt.toISOString(),reason,
      }),409);
      assert.equal((await db.trainingEnrollment.findUniqueOrThrow({where:{id:pending.id}})).status,'PENDING');assert.equal(await db.trainingRecord.count({where:{enrollmentId:pending.id}}),0);
    });
    await check('native standard adoption rejects water fields and requires new personal consent for the exact adopted source',async()=>{
      for(const extra of [{plannedMaximumDepthMetres:0},{plannedMaximumDepthMetres:1},{diveKind:'TRAINING'},{qualifyingNumber:1}])
        await noEffects(async()=>call(instructor,enrollPath()+'/standard','POST',await standardBody(extra)),[400,409]);
      programB=await createProfile({...profile(),edition:'SYNTHETIC_UNPINNED_EDITION'});
      await noEffects(async()=>call(instructor,enrollPath()+'/standard','POST',await standardBody({profileId:programB.id})),409);
      const oldConsent=await db.participationEvent.findUniqueOrThrow({where:{id:participation.consent.eventId}});
      const bound=ok(await call(instructor,enrollPath()+'/standard','POST',await standardBody()));
      assert.equal(bound.binding.profileId,program.id);assert.equal(bound.binding.profileHash,program.hash);
      const native=await currentEnrollment();assert.equal(native.status,'PENDING');assert.equal(native.metadata.trainingStandardContext.environment,'ONLINE');
      assert.equal(Object.hasOwn(native.metadata.trainingStandardContext,'plannedMaximumDepthMetres'),false);
      await noEffects(activate,409);
      participation=await f.readCase(participation,f.student);assert.equal(participation.status,'ACTION_REQUIRED');assert.ok(participation.readiness.reasons.includes('PARTICIPATION_SUBJECT_CHANGED'));
      await renewConsent();assert.notEqual(participation.consent.eventId,oldConsent.id);
      assert.deepEqual(await db.participationEvent.findUniqueOrThrow({where:{id:oldConsent.id}}),oldConsent);
      const active=ok(await activate());assert.equal(active.status,'ACTIVE');assert.equal((await currentEnrollment()).status,'ACTIVE');
      await noEffects(async()=>call(instructor,enrollPath()+'/standard','POST',await standardBody()),409);
    });
    await check('published lessons bind to the activated native enrollment and reading never signs a skill or issues a certificate',async()=>{
      curriculum=ok(await call(f.author,academy+'/center/offers/'+offer.id+'/curricula','POST',{requestId:randomUUID(),title:'Synthetic online curriculum',rightsReference:reason,rightsValidUntil:f.dates.validUntil,
        lessons:[{title:'Synthetic navigation theory',text:'Synthetic online content only, no real professional instruction.'}]}));
      curriculum=ok(await call(f.reviewer,academy+'/review/curricula/'+curriculum.id+'/decision','POST',{outcome:'PUBLISH',expectedContentHash:curriculum.contentHash,reviewed:true,reviewReference:reason}));
      ok(await call(f.author,academy+'/center/enrollments/'+enrollment.id+'/binding','POST',{curriculumVersionId:curriculum.id,expectedContentHash:curriculum.contentHash}));
      const manifest=ok(await call(f.student,academy+'/mine/enrollments/'+enrollment.id)),lesson=manifest.lessons[0],before=await originalSnapshot();
      ok(await call(f.student,academy+'/mine/enrollments/'+enrollment.id+'/lessons/'+lesson.id));
      ok(await call(f.student,academy+'/mine/enrollments/'+enrollment.id+'/lessons/'+lesson.id+'/acknowledgement','POST',{expectedContentHash:lesson.contentHash,acknowledged:true}));
      assert.equal(await originalSnapshot(),before);assert.equal(await db.trainingCertificate.count(),0);
    });
    await check('mandatory formal exams are authored and independently published against the exact pinned curriculum',async()=>{
      ok(await call(instructor,enrollPath()+'/plan'));
      record=await db.trainingRecord.findUniqueOrThrow({where:{enrollmentId:enrollment.id}});
      await noEffects(async()=>call(instructor,enrollPath()+'/complete','POST',await completeBody()),409);
      formalQuestions=[];
      for(let index=0;index<3;index++){
        const draft=ok(await call(f.author,assessments+'/centers/'+f.center.id+'/questions','POST',{requestId:randomUUID(),bankKey:'SYNTHETIC_FORMAL_Q'+index+'_'+suffix,courseCode,
          question:{type:index===2?'TRUE_FALSE':'SINGLE_CHOICE',prompt:'Synthetic reviewed navigation objective '+index,options:[{id:'a',text:'Synthetic reviewed choice'},{id:'b',text:'Synthetic alternative choice'}],correctOptionId:'a',explanation:'SYNTHETIC_PRIVATE_FORMAL_KEY'}}));
        formalQuestions.push(ok(await call(f.reviewer,assessments+'/questions/'+draft.id+'/decision','POST',assessmentDecision(draft))));
      }
      formalExam=await draftExam(formalExamKey,'Synthetic required formal examination');
      formativeExam=await draftExam('SYNTHETIC_FORMATIVE_'+suffix,'Synthetic optional formative examination');
      otherCurriculum=ok(await call(f.author,academy+'/center/offers/'+offer.id+'/curricula','POST',{requestId:randomUUID(),title:'Synthetic alternative curriculum, never assigned to this learner',rightsReference:reason,rightsValidUntil:f.dates.validUntil,lessons:[{title:'Alternative synthetic lesson',text:'Synthetic wrong-source isolation only.'}]}));
      otherCurriculum=ok(await call(f.reviewer,academy+'/review/curricula/'+otherCurriculum.id+'/decision','POST',{outcome:'PUBLISH',expectedContentHash:otherCurriculum.contentHash,reviewed:true,reviewReference:reason}));
      const listed=ok(await call(f.student,assessmentBase()+'/exams'));
      assert.equal(listed.exams.find(row=>row.id===formalExam.id).requiredForCompletion,true);
      assert.equal(listed.exams.find(row=>row.id===formativeExam.id).requiredForCompletion,false);
      assert.ok(!JSON.stringify(listed).includes('correctOptionId')&&!JSON.stringify(listed).includes('SYNTHETIC_PRIVATE_FORMAL_KEY'));
      assert.equal((await db.academyEnrollmentBinding.findUniqueOrThrow({where:{enrollmentId:enrollment.id}})).curriculumVersionId,curriculum.id);
    });
    await check('real failed and expired attempts do not satisfy a mandatory exam while an optional pass does not sign or complete native training',async()=>{
      const before=await originalSnapshot();
      const formative=await submitAttempt(await startAttempt(formativeExam),3);assert.equal(formative.passed,true);assert.equal(formative.percent,100);
      failedAttempt=await submitAttempt(await startAttempt(formalExam),0);assert.equal(failedAttempt.passed,false);assert.equal(failedAttempt.percent,0);
      const expiring=await startAttempt(formalExam);
      // A negative clock precondition in this disposable fixture lets the real
      // server expire the attempt; no submitted passing result is seeded.
      await db.academyExamAttempt.update({where:{id:expiring.id},data:{startedAt:new Date(Date.now()-120000),expiresAt:new Date(Date.now()-60000)}});
      expiredAttempt=ok(await call(f.student,assessmentBase()+'/attempts/'+expiring.id));
      assert.equal(expiredAttempt.status,'EXPIRED');assert.equal(expiredAttempt.passed,false);assert.equal(expiredAttempt.percent,0);
      assert.equal(await originalSnapshot(),before);
      await noEffects(async()=>call(instructor,enrollPath()+'/complete','POST',await completeBody()),409);
      assert.equal(await db.trainingCertificate.count(),0);
    });
    await check('a genuine weighted formal pass alone never signs skills, completes the enrollment or creates a certificate',async()=>{
      const before=await originalSnapshot();
      acceptedAttempt=await submitAttempt(await startAttempt(formalExam),2);
      assert.equal(acceptedAttempt.passed,true);assert.equal(acceptedAttempt.scorePoints,4);assert.equal(acceptedAttempt.maxPoints,5);assert.equal(acceptedAttempt.percent,80);
      assert.equal(await originalSnapshot(),before);
      assert.equal(await db.trainingSkill.count({where:{trainingStage:{trainingRecordId:record.id},signedOffAt:{not:null}}}),0);
      assert.equal((await currentEnrollment()).status,'ACTIVE');assert.notEqual((await db.trainingRecord.findUniqueOrThrow({where:{id:record.id}})).status,'COMPLETED');
      await noEffects(async()=>call(instructor,enrollPath()+'/complete','POST',await completeBody()),409);await noEffects(recommendation,409);
      assert.equal(await db.trainingCertificate.count(),0);
    });
    await check('publishing and withdrawing replacement policy B cannot replace or invalidate an enrollment pinned to still-approved source A',async()=>{
      const pinned=await db.academyCurriculumVersion.findUniqueOrThrow({where:{id:curriculum.id}}),binding=await db.academyEnrollmentBinding.findUniqueOrThrow({where:{enrollmentId:enrollment.id}});
      assert.ok(pinned.catalogHash);assert.equal(binding.curriculumVersionId,curriculum.id);
      course=unwrap(ok(await call(f.author,catalog+'/'+course.id,'PATCH',{expectedRevision:course.revision,title:course.title,description:course.description??'',
        definition:{minimumAge:18,operationalProfileId:programB.id,operationalProfileHash:programB.hash}})));
      course=await publishNode(course);
      const replacement=await db.policyControl.findUniqueOrThrow({where:{id:programB.id}});
      ok(await call(f.reviewer,'/training/standards/'+programB.id+'/decision','POST',{outcome:'REVOKE',reviewed:true,expectedUpdatedAt:replacement.updatedAt.toISOString(),approvalReference:reason}));
      const readiness=ok(await call(f.centerOwner,'/training/enrollments/'+enrollment.id+'/standard-readiness'));
      assert.equal(readiness.standardPrerequisitesSatisfied,true);assert.equal(readiness.hasStandardBinding,true);
      assert.equal(ok(await call(f.student,academy+'/mine/enrollments/'+enrollment.id)).curriculumVersionId,curriculum.id);
      assert.equal((await currentEnrollment()).metadata.trainingStandard.profileId,program.id);
      assert.equal((await db.academyCurriculumVersion.findUniqueOrThrow({where:{id:curriculum.id}})).catalogHash,pinned.catalogHash);
      assert.deepEqual(await db.academyEnrollmentBinding.findUniqueOrThrow({where:{enrollmentId:enrollment.id}}),binding);
    });
    await check('a canonical ONLINE stage and supervised session cannot bypass current qualification, source binding or non-water field rules',async()=>{
      const plan=ok(await call(instructor,enrollPath()+'/plan'));
      ok(await call(instructor,enrollPath()+'/plan','POST',{requestId:randomUUID(),expectedUpdatedAt:plan.record?.updatedAt??plan.updatedAt,stageType:'SYNTHETIC_ONLINE_THEORY',deliveryMode:'ONLINE',skillCode:extraSkill,name:'Synthetic online participation',reason}));
      const updated=ok(await call(instructor,enrollPath()+'/plan')),online=updated.stages.find(stage=>stage.deliveryMode==='ONLINE'&&stage.skills.some(skill=>skill.skillCode===extraSkill));assert.ok(online);
      onlineStageId=online.id;
      record=await db.trainingRecord.findUniqueOrThrow({where:{enrollmentId:enrollment.id},include:{stages:{include:{skills:true}}}});
      const skill=record.stages.flatMap(stage=>stage.skills).find(skill=>skill.skillCode===requiredSkill);assert.ok(skill);
      await noEffects(async()=>schedule(await sessionBody({trainingStageId:undefined})),409);
      await f.changed('trainingStage',{id:onlineStageId},{deliveryMode:'PRACTICAL'},async()=>{await noEffects(async()=>schedule(await sessionBody()),409);});
      for(const extra of [{plannedMaximumDepthMetres:0},{plannedMaximumDepthMetres:1},{diveKind:'TRAINING'},{qualifyingNumber:1}])await noEffects(async()=>schedule(await sessionBody(extra)),[400,409]);
      for(const condition of [{verificationStatus:'PENDING'},{expiresAt:new Date(Date.now()-1000)}])await f.changed('credential',{id:credential.id},condition,async()=>{
        await noEffects(async()=>schedule(await sessionBody()),409);
        await noEffects(()=>call(instructor,'/training/skills/'+skill.id+'/assessment','PATCH',{status:'COMPETENT'}),409);
      });
      await f.changed('organizationMember',{id:membership.id},{status:'SUSPENDED'},async()=>{
        await noEffects(async()=>schedule(await sessionBody()),[403,409]);
        await noEffects(()=>call(instructor,'/training/skills/'+skill.id+'/assessment','PATCH',{status:'COMPETENT'}),403);
      });
      const native=await currentEnrollment();await f.changed('trainingEnrollment',{id:enrollment.id},{metadata:{...native.metadata,trainingStandard:null}},async()=>{
        await noEffects(async()=>schedule(await sessionBody()),409);
        await noEffects(()=>call(instructor,'/training/skills/'+skill.id+'/assessment','PATCH',{status:'COMPETENT'}),409);
      });
      session=ok(await schedule(await sessionBody({trainingStageId:online.id})));
      const stored=await db.trainingSession.findUniqueOrThrow({where:{id:session.id}});assert.equal(stored.status,'SCHEDULED');assert.equal(stored.trainingStageId,online.id);
      assert.equal(stored.evidence.trainingStandardContext.environment,'ONLINE');assert.equal(Object.hasOwn(stored.evidence.trainingStandardContext,'plannedMaximumDepthMetres'),false);
    });
    await check('human instructor and student attendance precede the canonical session start and close',async()=>{
      await noEffects(()=>sessionAction('START'),409);
      ok(await sessionAction('OPEN'));
      await noEffects(()=>sessionAction('START'),409);
      ok(await sessionAction('INSTRUCTOR_CHECK_IN',instructor,true));
      await noEffects(()=>sessionAction('START'),409);
      ok(await sessionAction('STUDENT_CHECK_IN'));
      const before=await db.trainingSession.findUniqueOrThrow({where:{id:session.id}}),remaining=before.startsAt.getTime()-Date.now()+10;
      if(remaining>0)await new Promise(resolve=>setTimeout(resolve,remaining));
      ok(await sessionAction('START'));ok(await sessionAction('COMPLETE'));
      const completed=await db.trainingSession.findUniqueOrThrow({where:{id:session.id}});assert.equal(completed.status,'COMPLETED');
      assert.equal(completed.evidence.instructorCheckInByAccountId,instructor.id);assert.equal(completed.evidence.instructorCheckInSource,'SELF');
      assert.equal(completed.evidence.studentCheckInByAccountId,f.centerOwner.id);assert.equal(completed.evidence.studentCheckInSource,'CENTER');
      assert.ok(completed.evidence.startedAt&&completed.evidence.endedAt);assert.equal(await db.trainingCertificate.count(),0);
    });
    await check('completion and internal certification remain blocked until all declared original skill and session evidence exists',async()=>{
      await noEffects(async()=>call(instructor,enrollPath()+'/complete','POST',await completeBody()),409);
      await noEffects(recommendation,409);
      const skills=await db.trainingSkill.findMany({where:{trainingStage:{trainingRecordId:record.id}}});assert.ok(skills.some(skill=>skill.skillCode===requiredSkill)&&skills.some(skill=>skill.skillCode===extraSkill));
      for(const skill of skills){
        await noEffects(()=>call(f.student,'/training/skills/'+skill.id+'/assessment','PATCH',{status:'COMPETENT'}),403);
        const signed=ok(await call(instructor,'/training/skills/'+skill.id+'/assessment','PATCH',{status:'COMPETENT'}));assert.equal(signed.signedOffByInstructorId,instructor.id);assert.ok(signed.signedOffAt);
      }
      await noEffects(recommendation,409);
    });
    await check('missing, failed, expired, foreign, wrong-curriculum and corrupted formal receipts block native completion after human requirements are satisfied',async()=>{
      // Every positive skill and session above came from its original HTTP
      // command. The following are temporary negative integrity faults only.
      for(const data of [
        {studentAccountId:f.secondStudent.id},
        {examHash:'0'.repeat(64)},
        {submissionHash:'0'.repeat(64)},
        {percent:79},
        {answers:formalQuestions.map(question=>({questionId:question.id,optionId:'b'}))},
        {status:'EXPIRED',scorePoints:0,percent:0,passed:false},
      ])await f.changed('academyExamAttempt',{id:acceptedAttempt.id},data,formalBlocked);
      await f.changed('academyExamVersion',{id:formalExam.id},{curriculumVersionId:otherCurriculum.id},formalBlocked);
      await f.changed('academyExamAttempt',{id:acceptedAttempt.id},{studentAccountId:f.secondStudent.id},async()=>{
        assert.equal((await db.academyExamAttempt.findUniqueOrThrow({where:{id:failedAttempt.id}})).passed,false);
        assert.equal((await db.academyExamAttempt.findUniqueOrThrow({where:{id:expiredAttempt.id}})).status,'EXPIRED');
        await formalBlocked();
        // A genuine passing formative receipt cannot become a formal receipt
        // by retagging its logical key; that key is part of reviewed exam hash.
        // Use an otherwise unused version slot so the database uniqueness
        // constraint does not hide the reviewed-key integrity check itself.
        await f.changed('academyExamVersion',{id:formativeExam.id},{examKey:formalExamKey,version:99},formalBlocked);
      });
      assert.equal((await currentEnrollment()).status,'ACTIVE');assert.equal(await db.trainingCertificate.count(),0);
    });
    await check('a new still-published same-key revision does not erase a valid old pass and passing never completes native training automatically',async()=>{
      const before=await originalSnapshot();
      backupAttempt=await submitAttempt(await startAttempt(formalExam),3);assert.equal(backupAttempt.passed,true);assert.equal(backupAttempt.percent,100);
      assert.equal(await originalSnapshot(),before);assert.equal((await currentEnrollment()).status,'ACTIVE');assert.equal(await db.trainingCertificate.count(),0);
      formalRevision=await draftExam(formalExamKey,'Synthetic stricter formal examination revision',100);
      assert.equal(formalRevision.version,2);assert.equal((await db.academyExamVersion.findUniqueOrThrow({where:{id:formalExam.id}})).state,'PUBLISHED');
      assert.equal((await db.academyExamAttempt.findUniqueOrThrow({where:{id:acceptedAttempt.id}})).percent,80);
      assert.equal(await db.academyExamAttempt.count({where:{examVersionId:formalRevision.id}}),0);
      const result=ok(await call(instructor,enrollPath()+'/complete','POST',await completeBody()));assert.equal(result.status,'COMPLETED');
      const completed=await currentEnrollment();assert.equal(completed.status,'COMPLETED');
      assert.equal((await db.trainingRecord.findUniqueOrThrow({where:{id:record.id}})).status,'COMPLETED');assert.equal(await db.trainingCertificate.count(),0);
    });
    await check('an independent review issues one original internal certificate and no external agency certificate',async()=>{
      const first=ok(await recommendation()),repeat=ok(await recommendation());assert.equal(first.id,repeat.id);assert.equal(repeat.replayed,true);
      const decision={outcome:'APPROVED',expectedUpdatedAt:first.updatedAt,reviewed:true,reason};
      // Even if the instructor obtains a reviewer role, independence remains
      // relative to the actual enrollment and recommending instructor.
      await db.roleAssignment.create({data:{accountId:instructor.id,role:'REVIEWER',status:'ACTIVE'}});
      await noEffects(()=>call(instructor,'/training/certificates/'+first.id+'/decision','POST',decision),403);
      // This isolated source-withdrawal fault is restored in finally. It tests
      // approval denial, not a production recovery or an HTTP un-revoke path.
      await f.changed('academyExamVersion',{id:formalExam.id},{state:'REVOKED',closedByAccountId:f.reviewer.id,closedAt:new Date(),closeReason:reason},async()=>{
        for(const reviewer of [f.reviewer,f.creator])await noEffects(()=>call(reviewer,'/training/certificates/'+first.id+'/decision','POST',decision),409);
        const row=ok(await call(f.reviewer,'/training/certificates/'+first.id));
        assert.equal(row.canApprove,false);assert.ok(row.completionReadiness.reasonCodes.includes('ACADEMY_REQUIRED_EXAMS_NOT_PASSED'));
        assert.equal((await db.trainingCertificate.findUniqueOrThrow({where:{id:first.id}})).status,'RECOMMENDED');
      });
      certificate=ok(await call(f.reviewer,'/training/certificates/'+first.id+'/decision','POST',decision));assert.equal(certificate.status,'APPROVED');
      assert.equal(certificate.internalResult.scope,'HYDROLAND_INTERNAL');assert.match(certificate.internalResult.certificateNumber,/^HYD-TRN-/);
      assert.equal(certificate.externalCertification.status,'NOT_CONNECTED');assert.equal(certificate.externalCertification.officialIssuance,false);assert.equal(certificate.externalCertification.certificateNumber,null);
      const own=ok(await call(f.student,'/training/mine/certificates'));assert.ok(own.items.some(item=>item.id===certificate.id));
      assert.equal(await db.trainingCertificate.count({where:{trainingRecordId:record.id}}),1);
      const retained=await db.auditEvent.findFirstOrThrow({where:{resourceId:certificate.id,action:'training.certificate_decided'}});assert.match(retained.metadata.approvalSourceDigest,/^[a-f0-9]{64}$/);
      approvedSourceDigest=retained.metadata.approvalSourceDigest;
    });
    await check('the approval digest pins the accepted formal receipt even when another genuine same-exam pass remains current',async()=>{
      const source=await certificateSource();assert.ok(source);
      assert.ok(JSON.stringify(source).includes(approvedSourceDigest));
      await f.changed('academyExamAttempt',{id:acceptedAttempt.id},{studentAccountId:f.secondStudent.id},async()=>{
        const readiness=ok(await call(instructor,'/training/professional/me/certificates')).find(row=>row.trainingRecordId===record.id);
        assert.equal(readiness.completionReadiness.ready,true,'The genuine backup pass still satisfies the current mandatory gate.');
        assert.equal(await certificateSource(),null,'A different accepted attempt must not silently inherit the original approval digest.');
      });
      assert.deepEqual(await certificateSource(),source);
    });
    await check('actual formal exam withdrawal blocks current certification evidence while preserving the completed course and original internal decision',async()=>{
      ok(await call(f.reviewer,assessments+'/exams/'+formalExam.id+'/decision','POST',assessmentDecision(formalExam,'REVOKE')));
      const readiness=ok(await call(instructor,'/training/professional/me/certificates')).find(row=>row.trainingRecordId===record.id);
      assert.equal(readiness.completionReadiness.ready,false);assert.ok(readiness.completionReadiness.reasonCodes.includes('ACADEMY_REQUIRED_EXAMS_NOT_PASSED'));
      await noEffects(recommendation,409);assert.equal(await certificateSource(),null);
      const history=ok(await call(f.student,'/training/certificates/'+certificate.id));assert.equal(history.status,'APPROVED');assert.equal(history.externalCertification.officialIssuance,false);
      assert.equal((await currentEnrollment()).status,'COMPLETED');assert.equal((await db.trainingCertificate.findUniqueOrThrow({where:{id:certificate.id}})).status,'APPROVED');
    });
    await check('native program withdrawal removes current authorization without deleting the original completion or internal decision',async()=>{
      const source=await db.policyControl.findUniqueOrThrow({where:{id:program.id}});
      ok(await call(f.reviewer,'/training/standards/'+program.id+'/decision','POST',{outcome:'REVOKE',reviewed:true,expectedUpdatedAt:source.updatedAt.toISOString(),approvalReference:reason}));
      await noEffects(recommendation,409);
      await noEffects(async()=>call(instructor,enrollPath()+'/complete','POST',await completeBody()),409);
      const readiness=ok(await call(instructor,'/training/professional/me/certificates')).find(row=>row.trainingRecordId===record.id);assert.ok(readiness);assert.equal(readiness.completionReadiness.ready,false);
      const standard=ok(await call(f.centerOwner,'/training/enrollments/'+enrollment.id+'/standard-readiness'));assert.equal(standard.standardPrerequisitesSatisfied,false);
      const history=ok(await call(f.student,'/training/certificates/'+certificate.id));assert.equal(history.status,'APPROVED');assert.equal(history.externalCertification.officialIssuance,false);
      assert.equal((await currentEnrollment()).status,'COMPLETED');assert.equal((await db.trainingSession.findUniqueOrThrow({where:{id:session.id}})).status,'COMPLETED');
      assert.equal((await db.trainingCertificate.findUniqueOrThrow({where:{id:certificate.id}})).status,'APPROVED');
    });
    const afterRuntime=await operationalRuntimeFingerprint();assert.equal(afterRuntime.hash,beforeRuntime.hash,'Compiled runtime changed during operational acceptance.');assert.deepEqual(f.externalAttempts,[]);
    const evidence={suite:'ACADEMY_ORIGINAL_ONLINE_OPERATIONAL_HTTP_POSTGRESQL',synthetic:true,realOperationalAcceptance:false,seededActiveEnrollment:false,seededCanonicalSession:false,officialAgencyIssuance:false,
      passed:checks.length,failed:0,checks,runtimeCodeUnchanged:true,runtimeBefore:beforeRuntime.hash,runtimeAfter:afterRuntime.hash,
      sourceScope:'Synthetic separately approved original native profile; no actual content rights, issuer authority or real person activity is asserted.',
      journey:{domainId:domain.id,agencyId:agency.id,catalogCourseId:course.id,nativeProfileId:program.id,nativeProfileHash:program.hash,enrollmentId:enrollment.id,recordId:record.id,sessionId:session.id,certificateId:certificate.id,requiredExamKey:formalExamKey,acceptedExamVersionId:formalExam.id,acceptedAttemptId:acceptedAttempt.id,acceptedPercent:80,backupAttemptId:backupAttempt.id,publishedSameKeyRevisionId:formalRevision.id,approvalSourceDigest:approvedSourceDigest},
      formalExamGate:{requiredByPinnedCatalogPolicy:true,positiveAttemptsSubmittedThroughHttp:true,failedAndExpiredRejected:true,wrongOwnerCurriculumHashAndRetagRejected:true,passAloneDoesNotSignCompleteOrCertify:true,currentSourceRequiredAtIndependentApproval:true,approvalDigestPinsAcceptedReceipt:true,actualExamWithdrawalRetainsHistory:true},
      notes:['Identities, issuer-bound credential records, organization membership and managed evidence sources are synthetic fixture inputs.','Temporary negative fault injections are restored; they never activate an enrollment or create a session, signed skill or certificate.','The pre-approval source withdrawal is a bounded synthetic fault only; restoring it is not a production recovery path. Actual HTTP exam withdrawal is exercised after approval with no recovery claimed.','Original HTTP commands create the PENDING enrollment, assign its instructor, adopt its reviewed source, refresh actual test consent, activate it, submit graded formal attempts, record attendance, sign skills, complete it and independently approve an internal certificate.','No external provider or agency certification is connected, called or claimed.']};
    if(process.env.ACADEMY_OPERATIONAL_EVIDENCE_FILE)await writeFile(process.env.ACADEMY_OPERATIONAL_EVIDENCE_FILE,JSON.stringify(evidence,null,2));
    console.log(JSON.stringify(evidence));return evidence;
  }finally{await f.close();}
  function createNodeResponse(input){return call(f.author,catalog,'POST',{requestId:randomUUID(),...input});}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)runAcademyOperationalAcceptance().catch(error=>{console.error(error);process.exitCode=1;});
