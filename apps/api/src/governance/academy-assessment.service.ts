import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, type AcademyExamAttempt, type AcademyExamVersion, type AcademyQuestionVersion, type AcademyCurriculumVersion } from '@prisma/client';
import { DatabaseService } from '../database/database.service';
import { AuditService } from '../audit/audit.service';
import { lockAccountIdentities, requireVerifiedAdmin } from '../admin/admin-authorization';
import { AcademyContentService } from './academy-content.service';
import { TrainingAuthorizationService } from './training-authorization.service';
import { assertTrainingStandardReady } from './training-standard-store';
import { AcademyAssessmentError, assessmentDigest, assessmentHash, assessmentId, assessmentObject, assessmentText, examContentHash, gradeAssessment, parseAssessmentQuestion, parseExamConfig, parseExamDraft, parseExamSubmission, parseQuestionDraft, parseQuestionSnapshots, questionContentHash, safeAssessmentQuestions, type AssessmentExamConfig, type AssessmentQuestionSnapshot } from './academy-assessment.domain';

type Tx=Prisma.TransactionClient;
const input=<T>(work:()=>T):T=>{try{return work();}catch(error){if(error instanceof AcademyAssessmentError)throw new BadRequestException(error.message);throw error;}};
const stored=<T>(work:()=>T):T=>{try{return work();}catch(error){if(error instanceof AcademyAssessmentError)throw new ConflictException('Stored academy assessment integrity check failed.');throw error;}};
const json=(value:unknown)=>value as Prisma.InputJsonValue;

@Injectable()
export class AcademyAssessmentService {
  constructor(private readonly db:DatabaseService,private readonly audit:AuditService,private readonly content:AcademyContentService,private readonly authorization:TrainingAuthorizationService){}
  private deny():never{throw new ForbiddenException('Academy assessment access denied.');}
  private serial<T>(work:(tx:Tx)=>Promise<T>):Promise<T>{
    return this.db.serializable(work).catch(error=>{
      if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==='P2002')return this.db.serializable(work);
      throw error;
    });
  }
  private async admin(tx:Tx,actor:string){await lockAccountIdentities(tx,[actor]);return requireVerifiedAdmin(tx,actor);}
  private async curriculum(tx:Tx,id:string){
    await tx.$queryRaw`SELECT id FROM "AcademyCurriculumVersion" WHERE id=${id} FOR SHARE`;
    const row=await tx.academyCurriculumVersion.findUnique({where:{id}});if(!row)this.deny();return row;
  }
  private async question(tx:Tx,id:string,exclusive=false){
    if(exclusive)await tx.$queryRaw`SELECT id FROM "AcademyQuestionVersion" WHERE id=${id} FOR UPDATE`;
    else await tx.$queryRaw`SELECT id FROM "AcademyQuestionVersion" WHERE id=${id} FOR SHARE`;
    const row=await tx.academyQuestionVersion.findUnique({where:{id}});if(!row)this.deny();
    const payload=stored(()=>parseAssessmentQuestion(row.payload));
    if(questionContentHash(row.courseCode,row.bankKey,payload)!==row.contentHash)throw new ConflictException('Question source integrity check failed.');
    return {row,payload};
  }
  private async exam(tx:Tx,id:string,exclusive=false){
    if(exclusive)await tx.$queryRaw`SELECT id FROM "AcademyExamVersion" WHERE id=${id} FOR UPDATE`;
    else await tx.$queryRaw`SELECT id FROM "AcademyExamVersion" WHERE id=${id} FOR SHARE`;
    const row=await tx.academyExamVersion.findUnique({where:{id}});if(!row)this.deny();
    const config=stored(()=>parseExamConfig(row.config)),questions=stored(()=>parseQuestionSnapshots(row.questions));
    if(examContentHash({curriculumVersionId:row.curriculumVersionId,curriculumHash:row.curriculumHash,title:row.title,config,questions})!==row.contentHash)throw new ConflictException('Exam source integrity check failed.');
    return {row,config,questions};
  }
  private questionView(row:AcademyQuestionVersion,payload=stored(()=>parseAssessmentQuestion(row.payload))){
    const {payload:_payload,...metadata}=row;return {...metadata,question:payload};
  }
  private examView(row:AcademyExamVersion){
    const {config,questions,...metadata}=row;return {...metadata,config:stored(()=>parseExamConfig(config)),questions:stored(()=>parseQuestionSnapshots(questions))};
  }
  private async independent(tx:Tx,actor:string,createdBy:string,centerId:string){
    const reviewer=await this.admin(tx,actor);
    const author=await tx.account.findUnique({where:{id:createdBy},select:{personId:true}});
    if(actor===createdBy||!author||reviewer.personId===author.personId)throw new ForbiddenException('An independent assessment reviewer is required.');
    await tx.$queryRaw`SELECT id FROM "OrganizationMember" WHERE "accountId"::text=${actor} AND "organizationId"::text=${centerId} FOR SHARE`;
    if(await tx.organizationMember.findFirst({where:{accountId:actor,organizationId:centerId,status:'ACTIVE',role:{in:['OWNER','ADMIN','OPERATOR']}},select:{id:true}}))throw new ForbiddenException('A center cannot approve its own assessment.');
  }
  async questions(actor:string,centerId:string,courseCode?:unknown){
    if(courseCode!==undefined)courseCode=input(()=>assessmentText(courseCode,'course code',100));
    return this.serial(async tx=>{await this.content.authorScope(tx,actor,centerId);
      const rows=await tx.academyQuestionVersion.findMany({where:{centerOrganizationId:centerId,...(courseCode!==undefined?{courseCode:courseCode as string}:{})},orderBy:[{bankKey:'asc'},{version:'desc'}],take:200});
      return {questions:rows.map(row=>this.questionView(row))};});
  }
  async draftQuestion(actor:string,centerId:string,value:unknown){
    const draft=input(()=>parseQuestionDraft(value));
    return this.serial(async tx=>{
      await this.content.authorScope(tx,actor,centerId);
      await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${`academy-question:${centerId}:${draft.bankKey}`},0))`;
      const old=await tx.academyQuestionVersion.findUnique({where:{id:draft.requestId}});
      if(old){if(old.createdByAccountId!==actor||old.centerOrganizationId!==centerId||old.bankKey!==draft.bankKey||old.contentHash!==draft.contentHash)throw new ConflictException('Assessment request identifier was already used.');return this.questionView(old);}
      const previous=await tx.academyQuestionVersion.findFirst({where:{centerOrganizationId:centerId,bankKey:draft.bankKey},orderBy:{version:'desc'},select:{version:true}});
      const row=await tx.academyQuestionVersion.create({data:{id:draft.requestId,centerOrganizationId:centerId,courseCode:draft.courseCode,bankKey:draft.bankKey,version:(previous?.version??0)+1,payload:json(draft.question),contentHash:draft.contentHash,createdByAccountId:actor}});
      await this.audit.record({actorId:actor,action:'academy.question_drafted',resource:'AcademyQuestionVersion',resourceId:row.id,metadata:{centerOrganizationId:centerId,courseCode:row.courseCode,contentHash:row.contentHash,version:row.version}},tx);
      return this.questionView(row);
    });
  }
  async questionPreview(actor:string,id:string){return this.serial(async tx=>{const {row,payload}=await this.question(tx,id);await this.content.authorScope(tx,actor,row.centerOrganizationId);return this.questionView(row,payload);});}
  private decision(value:unknown){return input(()=>{
    const row=assessmentObject(value,['outcome','expectedContentHash','reviewed','reviewReference']);
    if(!['PUBLISH','REVOKE','ARCHIVE'].includes(String(row.outcome))||row.reviewed!==true)throw new AcademyAssessmentError('Explicit assessment review is required.');
    return {outcome:String(row.outcome),expectedContentHash:assessmentDigest(row.expectedContentHash),reviewReference:assessmentText(row.reviewReference,'review reference',1000)};
  });}
  async decideQuestion(actor:string,id:string,value:unknown){
    const decision=this.decision(value);
    return this.serial(async tx=>{
      await this.admin(tx,actor);const {row}=await this.question(tx,id,true);
      if(row.contentHash!==decision.expectedContentHash)throw new ConflictException('Question revision changed.');
      const now=new Date();
      if(decision.outcome==='PUBLISH'){
        await this.independent(tx,actor,row.createdByAccountId,row.centerOrganizationId);
        if(row.state==='PUBLISHED'&&row.reviewedByAccountId===actor&&row.reviewReference===decision.reviewReference)return this.questionView(row);
        if(row.state!=='DRAFT')throw new ConflictException('Only a draft question can be published.');
        await this.content.authorScope(tx,actor,row.centerOrganizationId);
        const result=await tx.academyQuestionVersion.update({where:{id},data:{state:'PUBLISHED',reviewedByAccountId:actor,reviewReference:decision.reviewReference,reviewedAt:now}});
        await this.audit.record({actorId:actor,action:'academy.question_published',resource:'AcademyQuestionVersion',resourceId:id,metadata:{contentHash:row.contentHash}},tx);return this.questionView(result);
      }
      if(decision.outcome==='REVOKE'&&row.state!=='PUBLISHED')throw new ConflictException('Only a published question can be revoked.');
      if(row.state==='ARCHIVED')throw new ConflictException('This question is already archived.');
      const result=await tx.academyQuestionVersion.update({where:{id},data:{state:decision.outcome==='REVOKE'?'REVOKED':'ARCHIVED',closedByAccountId:actor,closedAt:now,closeReason:decision.reviewReference}});
      await this.audit.record({actorId:actor,action:decision.outcome==='REVOKE'?'academy.question_revoked':'academy.question_archived',resource:'AcademyQuestionVersion',resourceId:id,metadata:{contentHash:row.contentHash}},tx);return this.questionView(result);
    });
  }
  async exams(actor:string,curriculumId:string){return this.serial(async tx=>{const curriculum=await this.curriculum(tx,curriculumId);await this.content.authorScope(tx,actor,curriculum.centerOrganizationId);
    const rows=await tx.academyExamVersion.findMany({where:{curriculumVersionId:curriculumId},orderBy:[{examKey:'asc'},{version:'desc'}],take:100});return {exams:rows.map(row=>this.examView(row))};});}
  async draftExam(actor:string,curriculumId:string,value:unknown){
    const draft=input(()=>parseExamDraft(value));
    return this.serial(async tx=>{
      const curriculum=await this.curriculum(tx,curriculumId);await this.content.authorScope(tx,actor,curriculum.centerOrganizationId);
      if(!['DRAFT','PUBLISHED'].includes(curriculum.state)||curriculum.rightsValidUntil<=new Date())throw new ConflictException('A current curriculum draft or publication is required.');
      await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${`academy-exam:${curriculumId}:${draft.examKey}`},0))`;
      const snapshots:AssessmentQuestionSnapshot[]=[];
      for(const selected of draft.questions){const {row,payload}=await this.question(tx,selected.questionVersionId);
        if(row.state!=='PUBLISHED'||!row.reviewedByAccountId||row.reviewedByAccountId===row.createdByAccountId||row.centerOrganizationId!==curriculum.centerOrganizationId||row.courseCode!==curriculum.courseCode)throw new ConflictException('Use independently published questions from this course and center.');
        snapshots.push({id:row.id,contentHash:row.contentHash,points:selected.points,question:payload});}
      const hash=examContentHash({curriculumVersionId:curriculumId,curriculumHash:curriculum.contentHash,title:draft.title,config:draft.config,questions:snapshots});
      const old=await tx.academyExamVersion.findUnique({where:{id:draft.requestId}});
      if(old){if(old.createdByAccountId!==actor||old.curriculumVersionId!==curriculumId||old.examKey!==draft.examKey||old.contentHash!==hash)throw new ConflictException('Assessment request identifier was already used.');return this.examView(old);}
      const previous=await tx.academyExamVersion.findFirst({where:{curriculumVersionId:curriculumId,examKey:draft.examKey},orderBy:{version:'desc'},select:{version:true}});
      const row=await tx.academyExamVersion.create({data:{id:draft.requestId,curriculumVersionId:curriculumId,centerOrganizationId:curriculum.centerOrganizationId,courseCode:curriculum.courseCode,examKey:draft.examKey,version:(previous?.version??0)+1,title:draft.title,curriculumHash:curriculum.contentHash,config:json(draft.config),questions:json(snapshots),contentHash:hash,createdByAccountId:actor}});
      await this.audit.record({actorId:actor,action:'academy.exam_drafted',resource:'AcademyExamVersion',resourceId:row.id,metadata:{curriculumVersionId:curriculumId,contentHash:hash,version:row.version}},tx);return this.examView(row);
    });
  }
  async examPreview(actor:string,id:string){return this.serial(async tx=>{const {row}=await this.exam(tx,id);await this.content.authorScope(tx,actor,row.centerOrganizationId);return this.examView(row);});}
  private async enforceCoursePolicy(tx:Tx,version:AcademyCurriculumVersion,config:AssessmentExamConfig){
    const policy=await this.content.currentPolicy(tx,version);
    if((policy.passingPercent!==undefined&&config.passPercent<policy.passingPercent)
      ||(policy.maximumAttempts!==undefined&&config.maxAttempts>policy.maximumAttempts)
      ||(policy.timeLimitMinutes!==undefined&&config.timeLimitMinutes>policy.timeLimitMinutes)
      ||(policy.practicalRequirements??[]).some(code=>!config.requiredPracticalCodes.includes(code)))throw new ConflictException('The exam policy cannot weaken its reviewed course requirements.');
  }
  private async currentExam(tx:Tx,id:string,version:AcademyCurriculumVersion){
    const exam=await this.exam(tx,id);
    if(exam.row.state!=='PUBLISHED'||!exam.row.reviewedByAccountId||exam.row.reviewedByAccountId===exam.row.createdByAccountId||exam.row.curriculumVersionId!==version.id||exam.row.centerOrganizationId!==version.centerOrganizationId||exam.row.courseCode!==version.courseCode||exam.row.curriculumHash!==version.contentHash)throw new ConflictException('The assessment is not currently available for this curriculum.');
    await this.enforceCoursePolicy(tx,version,exam.config);
    for(const snapshot of exam.questions){const current=await this.question(tx,snapshot.id);
      if(current.row.state!=='PUBLISHED'||!current.row.reviewedByAccountId||current.row.reviewedByAccountId===current.row.createdByAccountId||current.row.contentHash!==snapshot.contentHash||current.row.centerOrganizationId!==version.centerOrganizationId||current.row.courseCode!==version.courseCode||assessmentHash(current.payload)!==assessmentHash(snapshot.question))throw new ConflictException('An assessment question source was withdrawn or changed.');}
    return exam;
  }
  async decideExam(actor:string,id:string,value:unknown){
    const decision=this.decision(value);
    return this.serial(async tx=>{
      await this.admin(tx,actor);const {row}=await this.exam(tx,id,true);
      if(row.contentHash!==decision.expectedContentHash)throw new ConflictException('Exam revision changed.');
      const now=new Date();
      if(decision.outcome==='PUBLISH'){
        await this.independent(tx,actor,row.createdByAccountId,row.centerOrganizationId);
        if(row.state==='PUBLISHED'&&row.reviewedByAccountId===actor&&row.reviewReference===decision.reviewReference)return this.examView(row);
        if(row.state!=='DRAFT')throw new ConflictException('Only a draft exam can be published.');
        const curriculum=await this.content.currentCurriculum(tx,row.curriculumVersionId);
        if(curriculum.contentHash!==row.curriculumHash)throw new ConflictException('Curriculum source revision changed.');
        await this.enforceCoursePolicy(tx,curriculum,stored(()=>parseExamConfig(row.config)));
        const other=await tx.academyExamVersion.findFirst({where:{curriculumVersionId:row.curriculumVersionId,examKey:row.examKey,state:'PUBLISHED',id:{not:id}},select:{id:true}});
        if(other)throw new ConflictException('Explicitly stop the previous published exam before replacing it.');
        // Validate all pinned source questions even before this draft is published.
        const snapshots=stored(()=>parseQuestionSnapshots(row.questions));
        for(const snapshot of snapshots){const q=await this.question(tx,snapshot.id);if(q.row.state!=='PUBLISHED'||!q.row.reviewedByAccountId||q.row.reviewedByAccountId===q.row.createdByAccountId||q.row.contentHash!==snapshot.contentHash||q.row.centerOrganizationId!==row.centerOrganizationId||q.row.courseCode!==row.courseCode||assessmentHash(q.payload)!==assessmentHash(snapshot.question))throw new ConflictException('A question source changed before publication.');}
        const result=await tx.academyExamVersion.update({where:{id},data:{state:'PUBLISHED',reviewedByAccountId:actor,reviewReference:decision.reviewReference,reviewedAt:now}});
        await this.audit.record({actorId:actor,action:'academy.exam_published',resource:'AcademyExamVersion',resourceId:id,metadata:{contentHash:row.contentHash,curriculumHash:row.curriculumHash}},tx);return this.examView(result);
      }
      if(decision.outcome==='REVOKE'&&row.state!=='PUBLISHED')throw new ConflictException('Only a published exam can be revoked.');
      if(row.state==='ARCHIVED')throw new ConflictException('This exam is already archived.');
      const result=await tx.academyExamVersion.update({where:{id},data:{state:decision.outcome==='REVOKE'?'REVOKED':'ARCHIVED',closedByAccountId:actor,closedAt:now,closeReason:decision.reviewReference}});
      await this.audit.record({actorId:actor,action:decision.outcome==='REVOKE'?'academy.exam_revoked':'academy.exam_archived',resource:'AcademyExamVersion',resourceId:id,metadata:{contentHash:row.contentHash}},tx);return this.examView(result);
    });
  }
  async reviewQueue(actor:string){return this.serial(async tx=>{await this.admin(tx,actor);const [questions,exams]=await Promise.all([
    tx.academyQuestionVersion.findMany({where:{state:'DRAFT'},orderBy:{createdAt:'asc'},take:100}),tx.academyExamVersion.findMany({where:{state:'DRAFT'},orderBy:{createdAt:'asc'},take:100})]);
    return {questions:questions.map(row=>this.questionView(row)),exams:exams.map(row=>this.examView(row))};});}
  private async practicals(tx:Tx,enrollmentId:string){
    const record=await tx.trainingRecord.findUnique({where:{enrollmentId},include:{stages:{include:{skills:true}}}});
    if(!record)return [];
    const enrollment=await tx.trainingEnrollment.findUniqueOrThrow({where:{id:enrollmentId}});
    const result=[];
    for(const stage of record.stages)for(const skill of stage.skills){
      let current=false;
      if(skill.status==='COMPETENT'&&skill.signedOffAt&&skill.signedOffAt<=new Date()&&skill.signedOffByInstructorId===enrollment.instructorAccountId&&skill.signedOffByInstructorId){try{
        await lockAccountIdentities(tx,[skill.signedOffByInstructorId]);
        if(!await tx.account.findFirst({where:{id:skill.signedOffByInstructorId,status:'ACTIVE',emailVerifiedAt:{not:null}},select:{id:true}}))this.deny();
        await this.authorization.assertProfessionalEnrollmentAccess(skill.signedOffByInstructorId,enrollmentId,tx);await assertTrainingStandardReady(tx,enrollment,skill.signedOffByInstructorId);current=true;
      }catch{current=false;}}
      result.push({id:skill.id,code:skill.skillCode,title:skill.name,status:skill.status,signedOffAt:skill.signedOffAt,current});
    }
    return result;
  }
  private async prerequisites(tx:Tx,enrollmentId:string,version:AcademyCurriculumVersion,config:AssessmentExamConfig){
    const reasons:string[]=[];
    if(config.requireLessonAcknowledgements){
      const lessons=await this.content.learningManifest(tx,version);
      const receipts=await tx.academyLessonAcknowledgement.findMany({where:{enrollmentId},select:{lessonId:true,contentHash:true}});
      if(!lessons.length||lessons.some(lesson=>!receipts.some(receipt=>receipt.lessonId===lesson.id&&receipt.contentHash===lesson.contentHash)))reasons.push('Complete the current lesson acknowledgements.');
    }
    if(config.requiredPracticalCodes.length){const skills=await this.practicals(tx,enrollmentId);if(config.requiredPracticalCodes.some(code=>!skills.some(skill=>skill.code===code&&skill.current)))reasons.push('Current instructor-reviewed practical prerequisites are required.');}
    return reasons;
  }
  private async lessonProgress(tx:Tx,enrollmentId:string,version:AcademyCurriculumVersion){
    const lessons=await this.content.learningManifest(tx,version);
    const receipts=await tx.academyLessonAcknowledgement.findMany({where:{enrollmentId},select:{lessonId:true,contentHash:true}});
    return {acknowledged:lessons.filter(lesson=>receipts.some(receipt=>receipt.lessonId===lesson.id&&receipt.contentHash===lesson.contentHash)).length,total:lessons.length};
  }
  private result(row:AcademyExamAttempt){return {id:row.id,enrollmentId:row.enrollmentId,examId:row.examVersionId,attemptNumber:row.attemptNumber,examHash:row.examHash,status:row.status,startedAt:row.startedAt,expiresAt:row.expiresAt,submittedAt:row.submittedAt,scorePoints:row.scorePoints,maxPoints:row.maxPoints,percent:row.percent,passed:row.passed,learningOnly:true};}
  private async expire(tx:Tx,actor:string,row:AcademyExamAttempt,maxPoints:number){
    if(row.status!=='IN_PROGRESS'||row.expiresAt>new Date())return row;
    const result=await tx.academyExamAttempt.update({where:{id:row.id},data:{status:'EXPIRED',submittedAt:new Date(),scorePoints:0,maxPoints,percent:0,passed:false}});
    await this.audit.record({actorId:actor,action:'academy.exam_attempt_expired',resource:'AcademyExamAttempt',resourceId:row.id,metadata:{enrollmentId:row.enrollmentId,examHash:row.examHash}},tx);return result;
  }
  async mine(actor:string,enrollmentId:string){return this.serial(async tx=>{
    const version=await this.content.learningScope(tx,actor,enrollmentId);
    const rows=await tx.academyExamVersion.findMany({where:{curriculumVersionId:version.id,state:'PUBLISHED'},orderBy:[{examKey:'asc'},{version:'desc'}],take:100});
    const exams=[];
    for(const row of rows){const exam=await this.currentExam(tx,row.id,version),attempts=await tx.academyExamAttempt.findMany({where:{enrollmentId,examVersionId:row.id,studentAccountId:actor},orderBy:{attemptNumber:'desc'}});
      const reasons=await this.prerequisites(tx,enrollmentId,version,exam.config),active=attempts.find(attempt=>attempt.status==='IN_PROGRESS'&&attempt.expiresAt>new Date());
      if(active)reasons.push('Resume the existing attempt.');if(attempts.length>=exam.config.maxAttempts)reasons.push('The maximum number of attempts was reached.');
      exams.push({id:row.id,title:row.title,version:row.version,contentHash:row.contentHash,...exam.config,attemptsUsed:attempts.length,attemptsRemaining:Math.max(0,exam.config.maxAttempts-attempts.length),canStart:reasons.length===0,blockedReasons:reasons,lastResult:attempts.find(attempt=>attempt.status!=='IN_PROGRESS')?this.result(attempts.find(attempt=>attempt.status!=='IN_PROGRESS')!):null,activeAttempt:active?{id:active.id,expiresAt:active.expiresAt}:null});}
    return {enrollmentId,curriculumVersionId:version.id,lessonProgress:await this.lessonProgress(tx,enrollmentId,version),exams,practicals:await this.practicals(tx,enrollmentId),learningOnly:true};
  });}
  async start(actor:string,enrollmentId:string,examId:string,value:unknown){
    const body=input(()=>assessmentObject(value,['requestId','expectedContentHash'])),requestId=input(()=>assessmentId(body.requestId)),expected=input(()=>assessmentDigest(body.expectedContentHash));
    return this.serial(async tx=>{
      const version=await this.content.learningScope(tx,actor,enrollmentId,true),exam=await this.currentExam(tx,examId,version);
      if(exam.row.contentHash!==expected)throw new ConflictException('Exam revision changed.');
      const old=await tx.academyExamAttempt.findUnique({where:{id:requestId}});
      if(old){
        if(old.studentAccountId!==actor||old.enrollmentId!==enrollmentId||old.examVersionId!==examId||old.examHash!==expected)this.deny();
        const current=await this.expire(tx,actor,old,exam.questions.reduce((sum,q)=>sum+q.points,0));
        if(current.status!=='IN_PROGRESS')return this.result(current);
        const reasons=await this.prerequisites(tx,enrollmentId,version,exam.config);if(reasons.length)throw new ConflictException(reasons.join(' '));
        return {...this.result(current),questions:safeAssessmentQuestions(exam.questions)};
      }
      const reasons=await this.prerequisites(tx,enrollmentId,version,exam.config);if(reasons.length)throw new ConflictException(reasons.join(' '));
      const attempts=await tx.academyExamAttempt.findMany({where:{enrollmentId,examVersionId:examId},orderBy:{attemptNumber:'desc'}});
      const maxPoints=exam.questions.reduce((sum,q)=>sum+q.points,0);
      for(const attempt of attempts){const current=await this.expire(tx,actor,attempt,maxPoints);if(current.status==='IN_PROGRESS')throw new ConflictException('Resume the existing attempt before starting another.');}
      if(attempts.length>=exam.config.maxAttempts)throw new ConflictException('The maximum number of attempts was reached.');
      const startedAt=new Date(),row=await tx.academyExamAttempt.create({data:{id:requestId,enrollmentId,examVersionId:examId,studentAccountId:actor,attemptNumber:attempts.length+1,examHash:expected,startedAt,expiresAt:new Date(startedAt.getTime()+exam.config.timeLimitMinutes*60000)}});
      await this.audit.record({actorId:actor,action:'academy.exam_attempt_started',resource:'AcademyExamAttempt',resourceId:row.id,metadata:{enrollmentId,examId,examHash:expected,attemptNumber:row.attemptNumber}},tx);
      return {...this.result(row),questions:safeAssessmentQuestions(exam.questions)};
    });
  }
  private async ownedAttempt(tx:Tx,actor:string,enrollmentId:string,id:string){
    await tx.$queryRaw`SELECT id FROM "AcademyExamAttempt" WHERE id=${id} FOR UPDATE`;
    const row=await tx.academyExamAttempt.findUnique({where:{id}});if(!row||row.studentAccountId!==actor||row.enrollmentId!==enrollmentId)this.deny();return row;
  }
  async attempt(actor:string,enrollmentId:string,id:string){return this.serial(async tx=>{
    const version=await this.content.learningScope(tx,actor,enrollmentId,true),row=await this.ownedAttempt(tx,actor,enrollmentId,id),exam=await this.currentExam(tx,row.examVersionId,version);
    if(row.examHash!==exam.row.contentHash)throw new ConflictException('The attempt source does not match its exam.');
    const current=await this.expire(tx,actor,row,exam.questions.reduce((sum,q)=>sum+q.points,0));
    if(current.status!=='IN_PROGRESS')return this.result(current);
    const reasons=await this.prerequisites(tx,enrollmentId,version,exam.config);if(reasons.length)throw new ConflictException(reasons.join(' '));
    return {...this.result(current),questions:safeAssessmentQuestions(exam.questions)};
  });}
  async submit(actor:string,enrollmentId:string,id:string,value:unknown){
    const submission=input(()=>parseExamSubmission(value)),submissionHash=assessmentHash({examHash:submission.expectedExamHash,answers:submission.answers});
    return this.serial(async tx=>{
      const version=await this.content.learningScope(tx,actor,enrollmentId,true),row=await this.ownedAttempt(tx,actor,enrollmentId,id),exam=await this.currentExam(tx,row.examVersionId,version);
      if(row.examHash!==exam.row.contentHash||submission.expectedExamHash!==row.examHash)throw new ConflictException('Exam revision changed.');
      if(row.status!=='IN_PROGRESS'){
        if(row.submitRequestId===submission.requestId&&row.submissionHash===submissionHash)return {...this.result(row),replayed:true};
        if(row.status==='EXPIRED'&&!row.submitRequestId)return this.result(row);
        throw new ConflictException('This exam attempt is already resolved.');
      }
      const reused=await tx.academyExamAttempt.findUnique({where:{submitRequestId:submission.requestId}});if(reused&&reused.id!==id)throw new ConflictException('Assessment submission identifier was already used.');
      const reasons=await this.prerequisites(tx,enrollmentId,version,exam.config);if(reasons.length)throw new ConflictException(reasons.join(' '));
      const expired=row.expiresAt<=new Date(),grade=input(()=>gradeAssessment(exam.questions,submission.answers,exam.config.passPercent));
      const result=await tx.academyExamAttempt.update({where:{id},data:{status:expired?'EXPIRED':'SUBMITTED',submittedAt:new Date(),submitRequestId:submission.requestId,submissionHash,answers:json(expired?[]:submission.answers),scorePoints:expired?0:grade.scorePoints,maxPoints:grade.maxPoints,percent:expired?0:grade.percent,passed:expired?false:grade.passed}});
      await this.audit.record({actorId:actor,action:expired?'academy.exam_attempt_expired':'academy.exam_attempt_submitted',resource:'AcademyExamAttempt',resourceId:id,metadata:{enrollmentId,examId:row.examVersionId,examHash:row.examHash,submissionHash,status:result.status,scorePoints:result.scorePoints,maxPoints:result.maxPoints,passed:result.passed}},tx);
      return {...this.result(result),replayed:false};
    });
  }
  async centerResults(actor:string,centerId:string,curriculumId?:unknown){
    if(curriculumId!==undefined)curriculumId=input(()=>assessmentId(curriculumId));
    return this.serial(async tx=>{await this.content.authorScope(tx,actor,centerId);
      const exams=await tx.academyExamVersion.findMany({where:{centerOrganizationId:centerId,...(curriculumId!==undefined?{curriculumVersionId:curriculumId as string}:{})},select:{id:true,title:true},take:500});
      const rows=await tx.academyExamAttempt.findMany({where:{examVersionId:{in:exams.map(exam=>exam.id)}},orderBy:{startedAt:'desc'},take:200});
      return {results:rows.map(row=>({...this.result(row),studentAccountId:row.studentAccountId,title:exams.find(exam=>exam.id===row.examVersionId)?.title})),learningOnly:true};});
  }
  async history(actor:string,enrollmentId:string){return this.serial(async tx=>{
    await lockAccountIdentities(tx,[actor]);
    if(!await tx.account.findFirst({where:{id:actor,status:'ACTIVE',emailVerifiedAt:{not:null}},select:{id:true}}))this.deny();
    const [existing]=await tx.$queryRaw<Array<{id:string}>>`SELECT id::text AS id FROM "TrainingEnrollment" WHERE id::text=${enrollmentId} AND "studentAccountId"::text=${actor} FOR SHARE`;
    if(!existing)this.deny();
    // Original grades remain the student's historical record after a curriculum,
    // enrollment or rights grant closes. No question text, answer key or private
    // content is returned, and this does not re-open learning access.
    const rows=await tx.academyExamAttempt.findMany({where:{enrollmentId:existing.id,studentAccountId:actor,status:{in:['SUBMITTED','EXPIRED']}},orderBy:{startedAt:'desc'},take:200});
    return {enrollmentId:existing.id,results:rows.map(row=>this.result(row)),historyOnly:true,learningOnly:true};
  });}
  async professionalProgress(actor:string,enrollmentId:string){return this.serial(async tx=>{
    await lockAccountIdentities(tx,[actor]);
    if(!await tx.account.findFirst({where:{id:actor,status:'ACTIVE',emailVerifiedAt:{not:null}},select:{id:true}}))this.deny();
    await this.authorization.assertProfessionalEnrollmentAccess(actor,enrollmentId,tx);
    const enrollment=await tx.trainingEnrollment.findUnique({where:{id:enrollmentId},select:{status:true}});if(enrollment?.status!=='ACTIVE')this.deny();
    const binding=await tx.academyEnrollmentBinding.findUnique({where:{enrollmentId}});if(!binding)throw new NotFoundException('No curriculum is assigned to this enrollment.');
    const version=await this.content.currentCurriculum(tx,binding.curriculumVersionId);
    const exams=await tx.academyExamVersion.findMany({where:{curriculumVersionId:version.id},select:{id:true}}),results=await tx.academyExamAttempt.findMany({where:{enrollmentId,examVersionId:{in:exams.map(exam=>exam.id)},status:{in:['SUBMITTED','EXPIRED']}},orderBy:{startedAt:'desc'},take:100});
    return {enrollmentId,curriculumVersionId:version.id,lessonProgress:await this.lessonProgress(tx,enrollmentId,version),exams:results.map(row=>this.result(row)),practicals:await this.practicals(tx,enrollmentId),learningOnly:true};
  });}
}
