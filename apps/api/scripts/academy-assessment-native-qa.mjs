// Extends the real Nest/HTTP/PostgreSQL academy fixture. All source identities,
// answers, practical codes and time changes are synthetic in its isolated schema.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';

const root='/training/academy/assessments';
const answerSafe=value=>{
  const serialized=JSON.stringify(value);
  for(const field of ['correctOptionId','explanation','SYNTHETIC_ASSESSMENT_KEY'])assert.ok(!serialized.includes(field),'Student assessment leaked '+field);
};

export async function runAdditionalAssessmentChecks(f,{curriculum,enrollment,exam,questions,reference}){
  const {db,call,ok,denied,check}=f,base=root+'/mine/enrollments/'+enrollment.id;
  const decision=row=>({outcome:'PUBLISH',expectedContentHash:row.contentHash,reviewed:true,reviewReference:reference});
  const makeExam=async(extra={},selected=questions,publish=true)=>{
    let row=ok(await call(f.author,root+'/curricula/'+curriculum.id+'/exams','POST',{
      requestId:randomUUID(),examKey:'QA_ADDITIONAL_'+randomUUID(),title:'Synthetic adversarial assessment',
      passPercent:100,maxAttempts:2,timeLimitMinutes:10,requireLessonAcknowledgements:true,requiredPracticalCodes:[],
      questions:selected.map(q=>({questionVersionId:q.id,points:1})),...extra,
    }));
    if(publish)row=ok(await call(f.reviewer,root+'/exams/'+row.id+'/decision','POST',decision(row)));
    return row;
  };
  const start=(row,requestId=randomUUID(),actor=f.student)=>call(actor,base+'/exams/'+row.id+'/attempts','POST',{requestId,expectedContentHash:row.contentHash});
  const submit=(attempt,requestId=randomUUID(),actor=f.student)=>call(actor,base+'/attempts/'+attempt.id+'/submit','POST',{
    requestId,expectedExamHash:attempt.examHash,answers:questions.map(q=>({questionId:q.id,optionId:'a'})),
  });
  const snapshotAttempt=async id=>JSON.stringify([
    await db.academyExamAttempt.findUnique({where:{id}}),
    await db.auditEvent.findMany({where:{resource:'AcademyExamAttempt',resourceId:id},orderBy:{id:'asc'}}),
  ]);
  const noAttemptEffects=async(id,work,statuses)=>{const before=await snapshotAttempt(id);denied(await work(),statuses);assert.equal(await snapshotAttempt(id),before);};

  await check('reviewed course grading, attempt and time policies cannot be weakened by an exam',async()=>{
    for(const weaker of [{passPercent:69},{maxAttempts:3},{timeLimitMinutes:11}]){
      const row=await makeExam(weaker,questions,false);
      denied(await call(f.reviewer,root+'/exams/'+row.id+'/decision','POST',decision(row)),409);
      assert.equal((await db.academyExamVersion.findUniqueOrThrow({where:{id:row.id}})).state,'DRAFT');
    }
    const row=await makeExam({},questions,false);
    denied(await call(f.author,root+'/exams/'+row.id+'/decision','POST',decision(row)),403);
    const alias=await f.loginActor('assessment-same-person-reviewer','ADMIN');
    await assert.rejects(db.account.update({where:{id:alias.id},data:{personId:f.author.personId}}),error=>error.code==='P2002');
    assert.equal((await db.academyExamVersion.findUniqueOrThrow({where:{id:row.id}})).state,'DRAFT');
  });

  await check('unmet canonical practical prerequisites prevent learning-only exam attempts',async()=>{
    const code='SYNTHETIC_MISSING_PRACTICAL_'+randomUUID().slice(0,8),row=await makeExam({requiredPracticalCodes:[code]});
    const listing=ok(await call(f.student,base+'/exams')),item=listing.exams.find(item=>item.id===row.id);
    assert.ok(item);assert.equal(item.canStart,false);assert.ok(item.blockedReasons.some(reason=>reason.includes('practical')));
    assert.deepEqual(listing.lessonProgress,{acknowledged:3,total:3});answerSafe(listing);
    const id=randomUUID();await noAttemptEffects(id,()=>start(row,id),409);
    assert.equal(await db.trainingSkill.count({where:{trainingStage:{trainingRecord:{enrollmentId:enrollment.id}},skillCode:code}}),0);
  });

  await check('current owner and source hash are required on start, active resume and answer submission',async()=>{
    const row=await makeExam(),id=randomUUID();
    await noAttemptEffects(id,()=>start(row,id,f.secondStudent),403);
    await noAttemptEffects(id,()=>call(f.student,base+'/exams/'+row.id+'/attempts','POST',{requestId:id,expectedContentHash:'0'.repeat(64)}),409);
    const attempt=ok(await start(row,id));answerSafe(attempt);
    for(const actor of [f.secondStudent,f.author,f.centerOwner]){
      await noAttemptEffects(id,()=>call(actor,base+'/attempts/'+id),403);
      await noAttemptEffects(id,()=>submit(attempt,randomUUID(),actor),403);
    }
    await noAttemptEffects(id,()=>call(f.student,base+'/attempts/'+id+'/submit','POST',{requestId:randomUUID(),expectedExamHash:'0'.repeat(64),answers:[]}),409);
    const source=await db.academyQuestionVersion.findUniqueOrThrow({where:{id:questions[0].id}});
    await f.changed('academyQuestionVersion',{id:source.id},{payload:{...source.payload,prompt:'Synthetic corrupted question bytes'}},async()=>{
      await noAttemptEffects(id,()=>call(f.student,base+'/attempts/'+id),409);
      await noAttemptEffects(id,()=>submit(attempt),409);
    });
    const result=ok(await submit(attempt));assert.equal(result.passed,true);answerSafe(result);
    await noAttemptEffects(id,()=>submit(attempt),409);
  });

  await check('server expiry is durable on GET and consumes attempts without granting a passing grade',async()=>{
    const row=await makeExam();
    for(const mode of ['GET','SUBMIT']){
      const attempt=ok(await start(row));
      // This is an isolated fixture time precondition. Both timestamps remain
      // ordered; no production clock or provider is changed.
      await db.academyExamAttempt.update({where:{id:attempt.id},data:{startedAt:new Date(Date.now()-120000),expiresAt:new Date(Date.now()-60000)}});
      const requestId=randomUUID(),result=ok(await (mode==='GET'?call(f.student,base+'/attempts/'+attempt.id):submit(attempt,requestId)));
      assert.equal(result.status,'EXPIRED');assert.equal(result.scorePoints,0);assert.equal(result.percent,0);assert.equal(result.passed,false);assert.equal(result.examHash,row.contentHash);answerSafe(result);
      const replay=ok(await submit(attempt,requestId));assert.equal(replay.status,'EXPIRED');assert.equal(replay.passed,false);answerSafe(replay);
      const stored=await db.academyExamAttempt.findUniqueOrThrow({where:{id:attempt.id}});assert.equal(stored.status,'EXPIRED');assert.equal(stored.passed,false);
      assert.equal(await db.auditEvent.count({where:{resource:'AcademyExamAttempt',resourceId:attempt.id,action:'academy.exam_attempt_expired'}}),1);
    }
    denied(await start(row),409);
  });

  await check('question withdrawal blocks an existing attempt while retaining its immutable source snapshot',async()=>{
    let question=ok(await call(f.author,root+'/centers/'+f.center.id+'/questions','POST',{
      requestId:randomUUID(),bankKey:'QA_WITHDRAW_'+randomUUID(),courseCode:exam.courseCode,
      question:{type:'TRUE_FALSE',prompt:'Synthetic withdrawable source',options:[{id:'a',text:'Synthetic true'},{id:'b',text:'Synthetic false'}],correctOptionId:'a',explanation:'SYNTHETIC_ASSESSMENT_KEY'},
    }));
    question=ok(await call(f.reviewer,root+'/questions/'+question.id+'/decision','POST',decision(question)));
    const row=await makeExam({},[question]),attempt=ok(await start(row)),snapshot=JSON.stringify((await db.academyExamVersion.findUniqueOrThrow({where:{id:row.id}})).questions);
    ok(await call(f.reviewer,root+'/questions/'+question.id+'/decision','POST',{...decision(question),outcome:'REVOKE'}));
    await noAttemptEffects(attempt.id,()=>call(f.student,base+'/attempts/'+attempt.id),409);
    await noAttemptEffects(attempt.id,()=>call(f.student,base+'/attempts/'+attempt.id+'/submit','POST',{requestId:randomUUID(),expectedExamHash:attempt.examHash,answers:[{questionId:question.id,optionId:'a'}]}),409);
    assert.equal(JSON.stringify((await db.academyExamVersion.findUniqueOrThrow({where:{id:row.id}})).questions),snapshot);
    assert.equal((await db.academyExamAttempt.findUniqueOrThrow({where:{id:attempt.id}})).status,'IN_PROGRESS');
    // Close this isolated withdrawn-source exam so later listing checks can
    // exercise other available assessments without this intentional conflict.
    ok(await call(f.reviewer,root+'/exams/'+row.id+'/decision','POST',{...decision(row),outcome:'REVOKE'}));
  });

  await check('assessment start and grade roll back with failed audit inserts in native PostgreSQL',async()=>{
    const row=await makeExam(),id=randomUUID(),suffix=randomUUID().replaceAll('-',''),fn='academy_assessment_audit_'+suffix;
    // Identifiers and literal are generated UUIDs, never caller supplied. The
    // fault lives only in this test schema and is always removed afterward.
    await db.$executeRawUnsafe(`CREATE FUNCTION ${fn}() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW."resource"='AcademyExamAttempt' AND NEW."resourceId"='${id}' THEN RAISE EXCEPTION 'SYNTHETIC_ASSESSMENT_AUDIT_FAILURE'; END IF; RETURN NEW; END $$`);
    await db.$executeRawUnsafe(`CREATE TRIGGER ${fn} BEFORE INSERT ON "AuditEvent" FOR EACH ROW EXECUTE FUNCTION ${fn}()`);
    const remove=async()=>{await db.$executeRawUnsafe(`DROP TRIGGER ${fn} ON "AuditEvent"`);await db.$executeRawUnsafe(`DROP FUNCTION ${fn}()`);};
    try{await noAttemptEffects(id,()=>start(row,id),500);}finally{await remove();}
    const attempt=ok(await start(row,id)),before=await snapshotAttempt(id);
    await db.$executeRawUnsafe(`CREATE FUNCTION ${fn}() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW."resource"='AcademyExamAttempt' AND NEW."resourceId"='${id}' AND NEW."action"='academy.exam_attempt_submitted' THEN RAISE EXCEPTION 'SYNTHETIC_ASSESSMENT_AUDIT_FAILURE'; END IF; RETURN NEW; END $$`);
    await db.$executeRawUnsafe(`CREATE TRIGGER ${fn} BEFORE INSERT ON "AuditEvent" FOR EACH ROW EXECUTE FUNCTION ${fn}()`);
    try{denied(await submit(attempt),500);assert.equal(await snapshotAttempt(id),before);}finally{await remove();}
    assert.equal(ok(await submit(attempt)).passed,true);
  });
}
