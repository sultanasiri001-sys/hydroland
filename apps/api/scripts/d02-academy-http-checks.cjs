// Synthetic D02 Academy acceptance: actual Nest HTTP and disposable loopback PG only.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { writeFile } = require('node:fs/promises');
const { participationFixture } = require('./d01-participation-fixture.cjs');

async function main() {
  assert.equal(process.env.D02_ACADEMY_DB_TEST_CONFIRM, 'DISPOSABLE_LOOPBACK_ONLY');
  const f = await participationFixture(), { db, call, ok, denied } = f;
  const checks = [];
  const check = async (name, fn) => { await fn(); checks.push(name); console.log('PASS D02 ACADEMY', name); };
  const root = '/training/academy';
  const offer = await db.storeCourseOffer.create({data:{organizationId:f.center.id,courseCode:'SYNTHETIC-ACADEMY-'+randomUUID(),title:'Synthetic academy only',description:'Synthetic',locationName:'Loopback',startsAt:new Date(f.dates.startsAt),endsAt:new Date(f.dates.endsAt),capacity:10,priceMinor:0,status:'ACTIVE'}});
  const draftInput = {requestId:randomUUID(),title:'Synthetic private curriculum',rightsReference:'SYNTHETIC_ONLY_NO_ACTUAL_CONTENT_RIGHTS',rightsValidUntil:f.dates.validUntil,lessons:[{title:'Text',text:'SYNTHETIC_PRIVATE_LESSON_TEXT'},{title:'PDF',pdfBase64:f.pdfBytes.toString('base64')}]};
  const draftPath = root+'/center/offers/'+offer.id+'/curricula';
  const enrollment = ok(await call(f.participant,'/store/courses/'+offer.id+'/enroll','POST'));
  const studentPath = root+'/mine/enrollments/'+enrollment.id;
  const bindPath = root+'/center/enrollments/'+enrollment.id+'/binding';
  let version, lesson, pdf, binding, other;
  const reviewPath = () => root+'/review/curricula/'+version.id;
  const decision = (extra={}) => ({outcome:'PUBLISH',expectedContentHash:version.contentHash,reviewed:true,reviewReference:'SYNTHETIC independent review only',fileSafetyReference:'SYNTHETIC PDF fixture safety review',...extra});
  try {
    await check('anonymous, student, viewer and foreign center cannot author or inspect private drafts', async()=>{
      other=await f.actor('academy-foreign-manager','DIVE_CENTER');
      await db.organizationMember.create({data:{organizationId:f.foreign.id,accountId:other.id,role:'ADMIN',status:'ACTIVE'}});
      // Verified top administrators may now author No-Code academy content;
      // publication still requires a distinct, independently scoped person.
      for(const actor of [null,f.participant,f.viewer,other])denied(await call(actor,draftPath,'POST',draftInput),actor?[403]:[401]);
      version=ok(await call(f.centerOwner,draftPath,'POST',draftInput));assert.equal(version.state,'DRAFT');
      assert.equal(version.version,1);
      assert.deepEqual(ok(await call(f.centerOwner,draftPath,'POST',draftInput)),version);
      assert.equal(await db.academyCurriculumVersion.count({where:{offerId:offer.id}}),1);
      for(const actor of [f.participant,f.viewer,other])denied(await call(actor,root+'/center/curricula/'+version.id),403);
      denied(await call(f.participant,studentPath),403);
      const publicOffers=ok(await call(null,'/store/courses'));
      assert.ok(!JSON.stringify(publicOffers).includes('SYNTHETIC_PRIVATE_LESSON_TEXT'));
    });
    await check('independent review pins exact content and explicit PDF safety evidence',async()=>{
      const preview=ok(await call(f.reviewer,reviewPath()));
      assert.deepEqual(preview.lessons.map(x=>x.sequence),[1,2]);
      [lesson,pdf]=preview.lessons;
      denied(await call(f.centerOwner,reviewPath()+'/decision','POST',decision()),403);
      denied(await call(f.reviewer,reviewPath()+'/decision','POST',decision({expectedContentHash:'a'.repeat(64)})),409);
      const missing=decision();delete missing.fileSafetyReference;
      denied(await call(f.reviewer,reviewPath()+'/decision','POST',missing),400);
      version=ok(await call(f.reviewer,reviewPath()+'/decision','POST',decision()));
      assert.equal(version.state,'PUBLISHED');
      denied(await call(f.reviewer,reviewPath()+'/decision','POST',decision()),409);
      assert.equal(await db.trainingCertificate.count(),0);
    });
    const bindInput=()=>({curriculumVersionId:version.id,expectedContentHash:version.contentHash});
    await check('current enrollment and participation gates prevent premature binding',async()=>{
      denied(await call(f.centerOwner,bindPath,'POST',bindInput()),409);
      // ACTIVE is a synthetic precondition here. The original D02 suite separately
      // proves activation/standard/instructor/attendance workflows. No production changes.
      await db.trainingEnrollment.update({where:{id:enrollment.id},data:{status:'ACTIVE'}});
      denied(await call(f.centerOwner,bindPath,'POST',bindInput()),409);
      assert.equal(await db.academyEnrollmentBinding.count(),0);
      const subject={subject:enrollment,subjectType:'TRAINING_ENROLLMENT',subjectId:enrollment.id,serviceType:'TRAINING_ENROLLMENT',serviceId:enrollment.id,activityCode:offer.courseCode,account:f.participant,organizationId:f.center.id};
      const policy=await f.signedSource('POLICY',f.policyTerms(subject));
      const identity=await f.signedSource('IDENTITY',f.identityTerms(subject));
      let p=await f.createCase(subject,policy,identity);
      p=await f.readCase(p,f.participant);
      p=await f.caseAction(p,'SIGN_CONSENT',f.participant,{consent:true,signedName:p.signatureName,consentHash:p.consentHash});
      p=await f.caseAction(p,'REVIEW',f.reviewer,{decision:'ELIGIBLE',reviewed:true,reason:'Synthetic academy participation review.'});
      assert.equal(p.status,'CLEARED');
      denied(await call(other,bindPath,'POST',bindInput()),403);
      denied(await call(f.participant,bindPath,'POST',bindInput()),403);
      binding=ok(await call(f.centerOwner,bindPath,'POST',bindInput()));
      assert.equal(binding.replayed,false);
      assert.equal(ok(await call(f.centerOwner,bindPath,'POST',bindInput())).replayed,true);
    });
    await check('only the enrolled student can read the pinned lessons and private PDF bytes',async()=>{
      const list=await call(f.participant,studentPath);
      const value=ok(list);assert.equal(value.curriculumVersionId,version.id);
      assert.deepEqual(value.lessons.map(x=>x.sequence),[1,2]);
      assert.match(list.headers['cache-control'],/private, no-store/);
      assert.ok(!JSON.stringify(value).includes(draftInput.rightsReference));
      assert.ok(!JSON.stringify(value).includes(draftInput.lessons[0].text));
      const text=ok(await call(f.participant,studentPath+'/lessons/'+lesson.id));
      assert.equal(text.text,draftInput.lessons[0].text);
      for(const actor of [f.outsider,other,f.centerOwner,f.reviewer])denied(await call(actor,studentPath+'/lessons/'+pdf.id+'/pdf'),403);
      denied(await call(null,studentPath+'/lessons/'+pdf.id+'/pdf'),401);
      const response=await fetch(f.base+studentPath+'/lessons/'+pdf.id+'/pdf',{headers:{authorization:'Bearer '+f.participant.token}});
      assert.equal(response.status,200);assert.match(response.headers.get('content-type'),/^application\/pdf/);
      assert.match(response.headers.get('content-disposition'),/^attachment/);
      assert.match(response.headers.get('cache-control'),/private, no-store/);
      assert.deepEqual(Buffer.from(await response.arrayBuffer()),f.pdfBytes);
      denied(await call(f.participant,studentPath+'/lessons/'+randomUUID()),403);
    });
    await check('concurrent reading acknowledgement writes one receipt and never modifies course, skill, session, certificate or finance',async()=>{
      const snapshot=async()=>JSON.stringify(await Promise.all([
        db.trainingEnrollment.findUnique({where:{id:enrollment.id}}),db.trainingRecord.findMany(),db.trainingSkill.findMany(),
        db.trainingSession.findMany(),db.trainingCertificate.findMany(),db.financeEntry.findMany(),db.commerceCollectionEvidence.findMany(),
      ]));
      const before=await snapshot(), path=studentPath+'/lessons/'+lesson.id+'/acknowledgement';
      denied(await call(f.participant,path,'POST',{expectedContentHash:lesson.contentHash,acknowledged:true,status:'COMPETENT'}),400);
      denied(await call(f.participant,path,'POST',{expectedContentHash:'a'.repeat(64),acknowledged:true}),409);
      denied(await call(f.outsider,path,'POST',{expectedContentHash:lesson.contentHash,acknowledged:true}),403);
      const receipts=(await Promise.all([call(f.participant,path,'POST',{expectedContentHash:lesson.contentHash,acknowledged:true}),
        call(f.participant,path,'POST',{expectedContentHash:lesson.contentHash,acknowledged:true})])).map(ok);
      assert.deepEqual(receipts.map(x=>x.replayed).sort(),[false,true]);
      assert.equal(await db.academyLessonAcknowledgement.count({where:{enrollmentId:enrollment.id,lessonId:lesson.id}}),1);
      assert.equal(await db.auditEvent.count({where:{action:'academy.lesson_acknowledged'}}),1);
      assert.equal(await snapshot(),before);
      assert.ok(ok(await call(f.participant,studentPath)).lessons[0].acknowledgedAt);
    });
    await check('suspended enrollment and lost center membership immediately remove scoped access',async()=>{
      await f.changed('trainingEnrollment',{id:enrollment.id},{status:'SUSPENDED'},async()=>{
        denied(await call(f.participant,studentPath),403);
        denied(await call(f.participant,studentPath+'/lessons/'+pdf.id+'/pdf'),403);
      });
      await f.changed('organizationMember',{id:f.ownerMember.id},{status:'PENDING'},async()=>{
        denied(await call(f.centerOwner,draftPath),403);
        denied(await call(f.centerOwner,bindPath,'POST',bindInput()),403);
      });
    });
    await check('new versions cannot silently replace existing enrollment; withdrawal blocks all reads but retains receipts',async()=>{
      const second=ok(await call(f.centerOwner,draftPath,'POST',{...draftInput,requestId:randomUUID(),title:'Synthetic revised curriculum'}));
      assert.equal(second.version,2);
      const approved=ok(await call(f.reviewer,root+'/review/curricula/'+second.id+'/decision','POST',{...decision(),expectedContentHash:second.contentHash}));
      denied(await call(f.centerOwner,bindPath,'POST',{curriculumVersionId:approved.id,expectedContentHash:approved.contentHash}),409);
      assert.equal((await db.academyEnrollmentBinding.findUnique({where:{enrollmentId:enrollment.id}})).curriculumVersionId,version.id);
      await f.changed('academyCurriculumVersion',{id:version.id},{rightsValidUntil:new Date(Date.now()-1000)},async()=>{
        denied(await call(f.participant,studentPath),409);
      });
      version=ok(await call(f.reviewer,reviewPath()+'/decision','POST',{outcome:'REVOKE',expectedContentHash:version.contentHash,reviewed:true,reviewReference:'Synthetic rights withdrawal'}));
      assert.equal(version.state,'REVOKED');
      denied(await call(f.participant,studentPath),409);
      denied(await call(f.participant,studentPath+'/lessons/'+pdf.id+'/pdf'),409);
      denied(await call(f.participant,studentPath+'/lessons/'+lesson.id+'/acknowledgement','POST',{expectedContentHash:lesson.contentHash,acknowledged:true}),409);
      assert.equal(await db.academyLessonAcknowledgement.count({where:{enrollmentId:enrollment.id}}),1);
    });
    assert.deepEqual(f.externalAttempts,[]);
    const evidence={suite:'D02_ACADEMY_PRIVATE_CURRICULUM_HTTP_POSTGRESQL',synthetic:true,realOperationalAcceptance:false,passed:checks.length,failed:0,checks};
    console.log(JSON.stringify(evidence));
    if(process.env.D02_ACADEMY_EVIDENCE_FILE)await writeFile(process.env.D02_ACADEMY_EVIDENCE_FILE,JSON.stringify(evidence,null,2));
  }finally{await f.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
