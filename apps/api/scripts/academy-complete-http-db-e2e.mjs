// Actual Nest/HTTP/PostgreSQL acceptance. All identities, sources and rights
// below are synthetic and do not create a real course, license or certificate.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createAcademyAcceptanceFixture,createPublishedNode,runtimeFingerprint} from './academy-complete-test-support.mjs';
import {runAdditionalAssessmentChecks} from './academy-assessment-native-qa.mjs';
import {runCatalogCredentialChecks} from './academy-catalog-native-qa.mjs';

const root='/training/academy',assessments=root+'/assessments';
const api=(f,actor,path,method='GET',body)=>f.call(actor,root+path,method,body);
const reference='SYNTHETIC_QA_ONLY_NO_REAL_AUTHORITY_OR_CONTENT_LICENSE';
const unwrap=value=>value.node??value;

export async function runAcademyCompleteAcceptance(){
  const f=await createAcademyAcceptanceFixture(),{db,call,ok,denied,check}=f;
  const beforeRuntime=await runtimeFingerprint();
  const code='SYNTHETIC_NAVIGATION_'+randomUUID().slice(0,8).toUpperCase();
  let domain,agency,course,offer,curriculum,enrollment,lesson,pdfLesson,mediaLesson,media,clip,exam,questions;
  const catalog='/admin/catalog';
  const publishedNode=async input=>unwrap(await createPublishedNode(f,input));
  const decision=(version,extra={})=>({outcome:'PUBLISH',expectedContentHash:version.contentHash,reviewed:true,reviewReference:reference,fileSafetyReference:reference,...extra});
  const studentPath=()=>root+'/mine/enrollments/'+enrollment.id;
  const snapshotOriginal=async()=>JSON.stringify(await Promise.all([
    db.trainingEnrollment.findUnique({where:{id:enrollment.id}}),db.trainingRecord.findMany(),db.trainingSkill.findMany(),db.trainingSession.findMany(),
    db.trainingCertificate.findMany(),db.financeEntry.findMany(),db.commerceCollectionEvidence.findMany(),
  ]));
  try{
    await check('new non-diving domain, agency and course are created and independently published through data APIs without code or restart',async()=>{
      const input={requestId:randomUUID(),kind:'DOMAIN',code:'QA_DOMAIN_'+code,title:'Synthetic navigation science, not diving'};
      for(const actor of [null,f.student,f.viewer,f.centerOwner])denied(await api(f,actor,catalog,'POST',input),actor?403:401);
      denied(await api(f,f.author,catalog,'POST',{...input,kind:'UNRECOGNIZED_STRUCTURE'}),400);
      domain=publishedNode({kind:'DOMAIN',code:'QA_DOMAIN_'+code,title:'Synthetic navigation science, not diving'});domain=await domain;
      agency=await publishedNode({kind:'AGENCY',code:'QA_AGENCY_'+code,title:'Synthetic new organization, no actual accreditation',parentId:domain.id});
      course=await publishedNode({kind:'COURSE',code,title:'Synthetic navigation course',parentId:agency.id,centerOrganizationId:f.center.id,
        definition:{minimumAge:18,passingPercent:70,maximumAttempts:2,timeLimitMinutes:10,practicalRequirements:[]}});
      assert.equal(course.kind,'COURSE');assert.ok(course.id&&course.revision);
      const rows=ok(await api(f,f.author,catalog)).nodes;
      assert.ok(rows.some(row=>row.id===domain.id)&&rows.some(row=>row.id===agency.id)&&rows.some(row=>row.id===course.id));
      assert.ok(!['DIVING','PADI','SSI'].includes(domain.code),'The new domain is not a hardcoded diving program.');
    });
    await check('catalog publication requires a different person and current verified admin authority',async()=>{
      let draft=unwrap(ok(await api(f,f.author,catalog,'POST',{requestId:randomUUID(),kind:'DOMAIN',code:'QA_REVIEW_'+code,title:'Synthetic independent person review'})));
      draft=unwrap(ok(await api(f,f.author,catalog+'/'+draft.id+'/decision','POST',{expectedRevision:draft.revision,outcome:'SUBMIT',reason:reference,reviewed:true})));
      const body={expectedRevision:draft.revision,outcome:'PUBLISH',reason:reference,reviewed:true};
      denied(await api(f,f.author,catalog+'/'+draft.id+'/decision','POST',body),403);
      const alias=await f.loginActor('same-person-reviewer','ADMIN');
      // The canonical DB forbids a second Account for the same Person. Verify
      // that boundary as well as the original person's self-review denial.
      await assert.rejects(db.account.update({where:{id:alias.id},data:{personId:f.author.personId}}),error=>error.code==='P2002');
      await f.changed('roleAssignment',{id:f.reviewer.assignment.id},{status:'SUSPENDED'},async()=>denied(await api(f,f.reviewer,catalog+'/'+draft.id+'/decision','POST',body),[401,403]));
      draft=unwrap(ok(await api(f,f.reviewer,catalog+'/'+draft.id+'/decision','POST',body)));assert.equal(draft.state,'PUBLISHED');
    });
    await check('admin provisions the original native offering and publishes original private curriculum with independent review',async()=>{
      const provision=ok(await api(f,f.author,catalog+'/'+course.id+'/offer','POST',{requestId:randomUUID(),expectedRevision:course.revision,description:reference,locationName:'Disposable loopback laboratory',startsAt:f.dates.startsAt,endsAt:f.dates.endsAt,capacity:10,priceMinor:0}));
      const id=provision.offerId??provision.offer?.id;assert.ok(id);
      offer=await db.storeCourseOffer.findUniqueOrThrow({where:{id}});
      assert.equal(offer.organizationId,f.center.id);assert.equal(offer.courseCode,course.courseCode??course.code);
      ok(await api(f,f.author,catalog+'/'+course.id+'/offer-status','POST',{expectedUpdatedAt:offer.updatedAt.toISOString(),status:'ACTIVE',reason:reference}));
      offer=await db.storeCourseOffer.findUniqueOrThrow({where:{id}});assert.equal(offer.status,'ACTIVE');
      clip=JSON.parse(await readFile(new URL('../../web/e2e/fixtures/academy-synthetic-clip.json',import.meta.url),'utf8'));
      media=ok(await api(f,f.author,'/media','POST',{requestId:randomUUID(),centerOrganizationId:f.center.id,catalogAgencyId:agency.id,title:'Synthetic navigation clip',originalName:clip.name,mimeType:clip.mimeType,base64:clip.base64,rightsReference:reference,rightsValidUntil:f.dates.validUntil}));
      const mediaDecision={...decision(media),expectedRevision:media.revision};
      denied(await api(f,f.author,'/media/'+media.id+'/decision','POST',mediaDecision),403);
      media=ok(await api(f,f.reviewer,'/media/'+media.id+'/decision','POST',mediaDecision));
      denied(await api(f,f.author,'/center/offers/'+offer.id+'/curricula','POST',{requestId:randomUUID(),title:'Synthetic malformed PDF rejection',rightsReference:reference,rightsValidUntil:f.dates.validUntil,lessons:[{title:'Unreadable PDF container',pdfBase64:Buffer.from('%PDF-1.7\nSYNTHETIC_UNREADABLE_PDF\n%%EOF\n').toString('base64')}]}),400);
      assert.equal(await db.academyCurriculumVersion.count({where:{offerId:offer.id}}),0);
      const input={requestId:randomUUID(),title:'Synthetic navigation curriculum one',rightsReference:reference,rightsValidUntil:f.dates.validUntil,
        lessons:[{title:'Synthetic private lesson',text:'SYNTHETIC_NAVIGATION_LESSON <img src=x onerror=alert(1)>'},{title:'Synthetic private PDF',pdfBase64:f.pdfBytes.toString('base64')},{title:'Synthetic private clip',mediaAssetId:media.id,mediaHash:media.contentHash}]};
      curriculum=ok(await api(f,f.author,'/center/offers/'+offer.id+'/curricula','POST',input));
      assert.equal(curriculum.state,'DRAFT');assert.equal(curriculum.catalogCourseId,course.id);
      const preview=ok(await api(f,f.reviewer,'/review/curricula/'+curriculum.id));[lesson,pdfLesson,mediaLesson]=preview.lessons;
      denied(await api(f,f.author,'/review/curricula/'+curriculum.id+'/decision','POST',decision(curriculum)),403);
      curriculum=ok(await api(f,f.reviewer,'/review/curricula/'+curriculum.id+'/decision','POST',decision(curriculum)));assert.equal(curriculum.state,'PUBLISHED');
    });
    await check('original enrollment, synthetic active admission and real source-consent gates precede immutable curriculum binding',async()=>{
      enrollment=ok(await call(f.student,'/store/courses/'+offer.id+'/enroll','POST'));
      const bindingPath='/center/enrollments/'+enrollment.id+'/binding',input={curriculumVersionId:curriculum.id,expectedContentHash:curriculum.contentHash};
      denied(await api(f,f.author,bindingPath,'POST',input),409);
      await f.clearEnrollment(enrollment,f.student);
      denied(await api(f,f.secondStudent,bindingPath,'POST',input),403);
      ok(await api(f,f.author,bindingPath,'POST',input));
      assert.equal(ok(await api(f,f.author,bindingPath,'POST',input)).replayed,true);
      const value=ok(await call(f.student,studentPath()));assert.equal(value.curriculumVersionId,curriculum.id);
      assert.deepEqual(value.lessons.map(row=>row.sequence),[1,2,3]);
    });
    await check('private lesson and PDF enforce enrollment, current scope and exact pinned bytes',async()=>{
      const path=studentPath()+'/lessons/'+pdfLesson.id+'/pdf';
      for(const actor of [f.secondStudent,f.author,f.reviewer,f.centerOwner,f.outsider])denied(await call(actor,path),403);
      denied(await call(null,path),401);
      const response=await fetch(f.base+path,{headers:{authorization:'Bearer '+f.student.token}});
      assert.equal(response.status,200);assert.match(response.headers.get('cache-control'),/private, no-store/);assert.match(response.headers.get('content-disposition'),/^attachment/);
      assert.deepEqual(Buffer.from(await response.arrayBuffer()),f.pdfBytes);
      const value=ok(await call(f.student,studentPath()+'/lessons/'+lesson.id));assert.match(value.text,/SYNTHETIC_NAVIGATION_LESSON/);
      denied(await call(f.student,studentPath()+'/lessons/'+randomUUID()),[403,404]);
      assert.ok(!JSON.stringify(ok(await call(null,'/store/courses'))).includes('SYNTHETIC_NAVIGATION_LESSON'));
    });
    await check('private video rights are bound to the published training agency and pinned bytes with immediate expiry and revocation',async()=>{
      const path=studentPath()+'/lessons/'+mediaLesson.id+'/media';
      for(const actor of [null,f.secondStudent,f.author,f.centerOwner])denied(await call(actor,path),actor?403:401);
      assert.equal((await api(f,f.centerOwner,'/media/'+media.id+'/preview')).status,200);
      for(const [model,where,data]of [['organizationMember',{id:f.ownerMember.id},{status:'SUSPENDED'}],['roleAssignment',{id:f.centerOwner.assignment.id},{status:'SUSPENDED'}]]){
        await f.changed(model,where,data,async()=>denied(await api(f,f.centerOwner,'/media/'+media.id+'/preview'),403));
      }
      const response=await fetch(f.base+path,{headers:{authorization:'Bearer '+f.student.token}});
      assert.equal(response.status,200);assert.match(response.headers.get('cache-control'),/private, no-store/);
      assert.equal(response.headers.get('content-type'),clip.mimeType);
      assert.deepEqual(Buffer.from(await response.arrayBuffer()),Buffer.from(clip.base64,'base64'));
      denied(await call(f.student,studentPath()+'/lessons/'+randomUUID()+'/media'),[403,404]);
      for(const data of [{rightsValidUntil:new Date(Date.now()-1000)},{bytes:Buffer.alloc(media.byteSize,0)}]){
        await f.changed('academyMediaAsset',{id:media.id},data,async()=>denied(await call(f.student,path),[403,409]));
      }
      const otherAgency=await publishedNode({kind:'AGENCY',code:'QA_OTHER_AGENCY_'+code,title:'Synthetic unrelated content rights',parentId:domain.id});
      await f.changed('academyMediaAsset',{id:media.id},{catalogAgencyId:otherAgency.id},async()=>denied(await call(f.student,path),403));
      const original=await db.academyMediaAsset.findUniqueOrThrow({where:{id:media.id}});
      try{
        ok(await api(f,f.reviewer,'/media/'+media.id+'/decision','POST',{outcome:'REVOKE',expectedRevision:media.revision,expectedContentHash:media.contentHash,reviewed:true,reviewReference:reference}));
        denied(await call(f.student,path),[403,409]);
      }finally{
        // Restore this synthetic fault-injection fixture so subsequent groups
        // isolate exam/catalog behavior; the actual revocation audit is retained.
        await db.academyMediaAsset.update({where:{id:media.id},data:{state:original.state,revision:original.revision,revokedAt:original.revokedAt,revokeReason:original.revokeReason,updatedAt:original.updatedAt}});
      }
    });
    await check('No-Code question bank and exam publish immutable server-side scoring contracts',async()=>{
      questions=[];
      for(const [index,type]of ['SINGLE_CHOICE','TRUE_FALSE'].entries()){
        const question=ok(await call(f.author,assessments+'/centers/'+f.center.id+'/questions','POST',{requestId:randomUUID(),bankKey:'QA_BANK_'+code,courseCode:offer.courseCode,question:{type,prompt:'Synthetic navigation question '+index,options:[{id:'a',text:'Synthetic correct choice'},{id:'b',text:'Synthetic incorrect choice'}],correctOptionId:'a',explanation:'SYNTHETIC_ANSWER_EXPLANATION'}}));
        denied(await call(f.author,assessments+'/questions/'+question.id+'/decision','POST',{outcome:'PUBLISH',expectedContentHash:question.contentHash,reviewed:true,reviewReference:reference}),403);
        questions.push(ok(await call(f.reviewer,assessments+'/questions/'+question.id+'/decision','POST',{outcome:'PUBLISH',expectedContentHash:question.contentHash,reviewed:true,reviewReference:reference})));
      }
      exam=ok(await call(f.author,assessments+'/curricula/'+curriculum.id+'/exams','POST',{requestId:randomUUID(),examKey:'QA_EXAM_'+code,title:'Synthetic navigation exam',passPercent:100,maxAttempts:2,timeLimitMinutes:10,requireLessonAcknowledgements:true,requiredPracticalCodes:[],questions:questions.map(q=>({questionVersionId:q.id,points:1}))}));
      exam=ok(await call(f.reviewer,assessments+'/exams/'+exam.id+'/decision','POST',{outcome:'PUBLISH',expectedContentHash:exam.contentHash,reviewed:true,reviewReference:reference}));
      const listed=ok(await call(f.student,assessments+'/mine/enrollments/'+enrollment.id+'/exams'));
      assert.ok(!JSON.stringify(listed).includes('correctOptionId')&&!JSON.stringify(listed).includes('SYNTHETIC_ANSWER_EXPLANATION'));
      denied(await call(f.student,assessments+'/mine/enrollments/'+enrollment.id+'/exams/'+exam.id+'/attempts','POST',{requestId:randomUUID(),expectedContentHash:exam.contentHash}),[403,409]);
    });
    await check('reading acknowledgement is idempotent and does not grant a skill, session, certificate or financial state',async()=>{
      const before=await snapshotOriginal();
      for(const item of [lesson,pdfLesson,mediaLesson]){
        const path=studentPath()+'/lessons/'+item.id+'/acknowledgement',input={expectedContentHash:item.contentHash,acknowledged:true};
        const receipts=await Promise.all([call(f.student,path,'POST',input),call(f.student,path,'POST',input)]);
        assert.deepEqual(receipts.map(ok).map(row=>row.replayed).sort(),[false,true]);
      }
      assert.equal(await snapshotOriginal(),before);
      assert.equal(await db.academyLessonAcknowledgement.count({where:{enrollmentId:enrollment.id}}),3);
    });
    await check('attempt start and grading are durable, bounded, answer-safe and idempotent under concurrency',async()=>{
      const before=await snapshotOriginal(),base=assessments+'/mine/enrollments/'+enrollment.id;
      for(let index=0;index<2;index++){
        const start={requestId:randomUUID(),expectedContentHash:exam.contentHash};
        const starts=(await Promise.all([call(f.student,base+'/exams/'+exam.id+'/attempts','POST',start),call(f.student,base+'/exams/'+exam.id+'/attempts','POST',start)])).map(ok);
        assert.equal(starts[0].id,starts[1].id);const attempt=starts[0];
        assert.ok(!JSON.stringify(attempt).includes('correctOptionId')&&!JSON.stringify(attempt).includes('SYNTHETIC_ANSWER_EXPLANATION'));
        const input={requestId:randomUUID(),expectedExamHash:attempt.examHash??exam.contentHash,answers:attempt.questions.map(q=>({questionId:q.id,optionId:index===0?'b':'a'}))};
        denied(await call(f.student,base+'/attempts/'+attempt.id+'/submit','POST',{...input,passed:true,percent:100}),400);
        const responses=(await Promise.all([call(f.student,base+'/attempts/'+attempt.id+'/submit','POST',input),call(f.student,base+'/attempts/'+attempt.id+'/submit','POST',input)])).map(ok);
        assert.equal(responses[0].passed,index===1);assert.equal(responses[0].percent,index===1?100:0);assert.equal(responses[1].percent,responses[0].percent);
      }
      denied(await call(f.student,base+'/exams/'+exam.id+'/attempts','POST',{requestId:randomUUID(),expectedContentHash:exam.contentHash}),409);
      assert.equal(await snapshotOriginal(),before);
    });
    await check('same-session account, verification, age, enrollment and center revocation immediately deny private learning and assessment',async()=>{
      const paths=[studentPath(),studentPath()+'/lessons/'+lesson.id,studentPath()+'/lessons/'+pdfLesson.id+'/pdf',studentPath()+'/lessons/'+mediaLesson.id+'/media',assessments+'/mine/enrollments/'+enrollment.id+'/exams'];
      for(const [model,where,data]of [['account',{id:f.student.id},{status:'SUSPENDED'}],['account',{id:f.student.id},{emailVerifiedAt:null}],['diverProfile',{accountId:f.student.id},{dateOfBirth:new Date(new Date().getUTCFullYear()-10,0,1)}],['trainingEnrollment',{id:enrollment.id},{status:'SUSPENDED'}],['organization',{id:f.center.id},{status:'SUSPENDED'}]]){
        await f.changed(model,where,data,async()=>{for(const path of paths)denied(await call(f.student,path),[401,403,409]);});
      }
      await f.changed('academyCurriculumVersion',{id:curriculum.id},{rightsValidUntil:new Date(Date.now()-1000)},async()=>{for(const path of paths)denied(await call(f.student,path),[403,409]);});
      let record=await db.trainingRecord.findUnique({where:{enrollmentId:enrollment.id}}),createdRecord=false;
      if(!record){record=await db.trainingRecord.create({data:{enrollmentId:enrollment.id}});createdRecord=true;}
      try{
        for(const status of ['SUSPENDED','COMPLETED'])await f.changed('trainingRecord',{id:record.id},{status},async()=>{for(const path of paths)denied(await call(f.student,path),[403,409]);});
        // A synthetic recommendation flag exercises the existing native
        // certificate lock. It is never issued, signed, numbered or retained.
        const certificate=await db.trainingCertificate.create({data:{trainingRecordId:record.id,studentAccountId:f.student.id,courseCode:enrollment.courseCode,recommendedByInstructorId:f.author.id,status:'RECOMMENDED'}});
        try{for(const path of paths)denied(await call(f.student,path),[403,409]);}
        finally{await db.trainingCertificate.delete({where:{id:certificate.id}});}
        ok(await call(f.student,studentPath()));
      }finally{if(createdRecord)await db.trainingRecord.delete({where:{id:record.id}});}
    });
    const beforeAdditional=await snapshotOriginal();
    await runAdditionalAssessmentChecks(f,{curriculum,enrollment,exam,questions,reference});
    assert.equal(await snapshotOriginal(),beforeAdditional,'Adversarial assessments changed original training or finance state.');
    await check('audit failure rolls a catalog authoring transaction back in native PostgreSQL',async()=>{
      const requestId=randomUUID(),before=await db.academyCatalogEntry.count();
      await db.$executeRawUnsafe(`CREATE FUNCTION academy_qa_fail_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW."resourceId"='${requestId}' THEN RAISE EXCEPTION 'SYNTHETIC_QA_AUDIT_FAILURE'; END IF; RETURN NEW; END $$`);
      await db.$executeRawUnsafe('CREATE TRIGGER academy_qa_fail_audit BEFORE INSERT ON "AuditEvent" FOR EACH ROW EXECUTE FUNCTION academy_qa_fail_audit()');
      try{denied(await api(f,f.author,catalog,'POST',{requestId,kind:'DOMAIN',code:'QA_ROLLBACK_'+code,title:'Synthetic rollback domain'}),500);assert.equal(await db.academyCatalogEntry.count(),before);}
      finally{await db.$executeRawUnsafe('DROP TRIGGER academy_qa_fail_audit ON "AuditEvent"');await db.$executeRawUnsafe('DROP FUNCTION academy_qa_fail_audit()');}
    });
    await check('new curriculum version does not rewrite bound learner history and catalog archive blocks access without deleting evidence',async()=>{
      const next=ok(await api(f,f.author,'/center/offers/'+offer.id+'/curricula','POST',{requestId:randomUUID(),title:'Synthetic revised curriculum two',rightsReference:reference,rightsValidUntil:f.dates.validUntil,lessons:[{title:'Synthetic revision lesson',text:'SYNTHETIC_REVISED_TEXT'}]}));
      const approved=ok(await api(f,f.reviewer,'/review/curricula/'+next.id+'/decision','POST',{outcome:'PUBLISH',expectedContentHash:next.contentHash,reviewed:true,reviewReference:reference}));
      denied(await api(f,f.author,'/center/enrollments/'+enrollment.id+'/binding','POST',{curriculumVersionId:approved.id,expectedContentHash:approved.contentHash}),409);
      assert.equal((await db.academyEnrollmentBinding.findUniqueOrThrow({where:{enrollmentId:enrollment.id}})).curriculumVersionId,curriculum.id);
      assert.equal(ok(await call(f.student,studentPath())).curriculumVersionId,curriculum.id);
      const revisionsBefore=await db.academyCurriculumVersion.count({where:{offerId:offer.id}});assert.equal(revisionsBefore,2);
      const nodes=ok(await api(f,f.author,catalog)).nodes;agency=nodes.find(node=>node.id===agency.id);
      ok(await api(f,f.author,catalog+'/'+agency.id+'/decision','POST',{expectedRevision:agency.revision,outcome:'ARCHIVE',reviewed:true,reason:reference}));
      denied(await call(f.student,studentPath()),[403,409]);
      denied(await call(f.student,assessments+'/mine/enrollments/'+enrollment.id+'/exams'),[403,409]);
      const history=ok(await call(f.student,assessments+'/mine/enrollments/'+enrollment.id+'/results'));
      assert.ok(JSON.stringify(history).includes('100'));assert.ok(!JSON.stringify(history).includes('correctOptionId'));
      denied(await call(f.secondStudent,assessments+'/mine/enrollments/'+enrollment.id+'/results'),403);
      assert.equal(await db.academyLessonAcknowledgement.count({where:{enrollmentId:enrollment.id}}),3);
      assert.equal(await db.academyCurriculumVersion.count({where:{offerId:offer.id}}),revisionsBefore);
    });
    await runCatalogCredentialChecks(f,{reference});
    const afterRuntime=await runtimeFingerprint();assert.equal(afterRuntime.hash,beforeRuntime.hash,'Runtime code changed during No-Code data acceptance.');
    assert.deepEqual(f.externalAttempts,[]);
    const evidence={suite:'ACADEMY_COMPLETE_NO_CODE_HTTP_POSTGRESQL',synthetic:true,realOperationalAcceptance:false,officialAgencyConnection:false,realZoom:false,passed:f.checks.length,failed:0,checks:f.checks,runtimeCodeUnchanged:true,runtimeBefore:beforeRuntime.hash,runtimeAfter:afterRuntime.hash,schema:f.schema,notes:['Synthetic ACTIVE enrollment is a precondition; no genuine admission, content rights or certificate is created.','Existing original enrollment, skill, session, certificate and financial rows remain unchanged by lesson acknowledgement and exam grading.']};
    if(process.env.ACADEMY_COMPLETE_EVIDENCE_FILE)await writeFile(process.env.ACADEMY_COMPLETE_EVIDENCE_FILE,JSON.stringify(evidence,null,2));
    console.log(JSON.stringify(evidence));return evidence;
  }finally{await f.close();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)runAcademyCompleteAcceptance().catch(error=>{console.error(error);process.exitCode=1;});
