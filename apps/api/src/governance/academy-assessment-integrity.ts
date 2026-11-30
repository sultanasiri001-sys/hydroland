import { ConflictException, ForbiddenException } from '@nestjs/common';
import type { AcademyCurriculumVersion, Prisma } from '@prisma/client';
import { lockAccountIdentities, requireVerifiedAdmin } from '../admin/admin-authorization';
import { catalogDefinition, type AcademyDefinition } from './academy-catalog-contract';
import { assertAcademyCourseRevision } from './academy-catalog-integrity';
import { academyCurriculumHash, academyHash, academyLessonHash } from './academy-content-contract';
import { assertAcademyMedia } from './academy-media-integrity';
import { AcademyAssessmentError, assessmentHash, examContentHash, parseAssessmentQuestion, parseExamConfig, parseQuestionSnapshots, questionContentHash, verifyPassingAssessmentAttempt, type AssessmentExamConfig } from './academy-assessment.domain';

type Tx=Prisma.TransactionClient;
const stored=<T>(work:()=>T):T=>{try{return work();}catch(error){if(error instanceof AcademyAssessmentError)throw new ConflictException('Stored academy assessment integrity check failed.');throw error;}};

export async function readAcademyQuestion(tx:Tx,id:string,exclusive=false){
  if(exclusive)await tx.$queryRaw`SELECT id FROM "AcademyQuestionVersion" WHERE id=${id} FOR UPDATE`;
  else await tx.$queryRaw`SELECT id FROM "AcademyQuestionVersion" WHERE id=${id} FOR SHARE`;
  const row=await tx.academyQuestionVersion.findUnique({where:{id}});if(!row)throw new ForbiddenException('Academy assessment access denied.');
  const payload=stored(()=>parseAssessmentQuestion(row.payload));
  if(questionContentHash(row.courseCode,row.bankKey,payload)!==row.contentHash)throw new ConflictException('Question source integrity check failed.');
  return {row,payload};
}
export async function readAcademyExam(tx:Tx,id:string,exclusive=false){
  if(exclusive)await tx.$queryRaw`SELECT id FROM "AcademyExamVersion" WHERE id=${id} FOR UPDATE`;
  else await tx.$queryRaw`SELECT id FROM "AcademyExamVersion" WHERE id=${id} FOR SHARE`;
  const row=await tx.academyExamVersion.findUnique({where:{id}});if(!row)throw new ForbiddenException('Academy assessment access denied.');
  const config=stored(()=>parseExamConfig(row.config)),questions=stored(()=>parseQuestionSnapshots(row.questions));
  if(examContentHash({examKey:row.examKey,curriculumVersionId:row.curriculumVersionId,curriculumHash:row.curriculumHash,title:row.title,config,questions})!==row.contentHash)throw new ConflictException('Exam source integrity check failed.');
  return {row,config,questions};
}
export function enforceAcademyExamPolicy(config:AssessmentExamConfig,policy:AcademyDefinition){
  if((policy.passingPercent!==undefined&&config.passPercent<policy.passingPercent)
    ||(policy.maximumAttempts!==undefined&&config.maxAttempts>policy.maximumAttempts)
    ||(policy.timeLimitMinutes!==undefined&&config.timeLimitMinutes>policy.timeLimitMinutes)
    ||(policy.practicalRequirements??[]).some(code=>!config.requiredPracticalCodes.includes(code)))throw new ConflictException('The exam policy cannot weaken its reviewed course requirements.');
}
type ReviewedSource={createdByAccountId:string;reviewedByAccountId:string|null;reviewReference:string|null;reviewedAt:Date|null;centerOrganizationId:string};
export async function assertAcademyAssessmentReview(tx:Tx,source:ReviewedSource,now=new Date()){
  if(!source.reviewedByAccountId||!source.reviewReference?.trim()||!source.reviewedAt||source.reviewedAt>now||source.reviewedByAccountId===source.createdByAccountId)throw new ConflictException('An independently reviewed assessment source is required.');
  await lockAccountIdentities(tx,[source.createdByAccountId,source.reviewedByAccountId]);
  const reviewer=await requireVerifiedAdmin(tx,source.reviewedByAccountId);
  const author=await tx.account.findFirst({where:{id:source.createdByAccountId,status:'ACTIVE',emailVerifiedAt:{not:null}},select:{personId:true}});
  if(!author||author.personId===reviewer.personId)throw new ForbiddenException('An independent current assessment reviewer is required.');
  await tx.$queryRaw`SELECT id FROM "OrganizationMember" WHERE "accountId"::text=${source.reviewedByAccountId} AND "organizationId"::text=${source.centerOrganizationId} FOR SHARE`;
  if(await tx.organizationMember.findFirst({where:{accountId:source.reviewedByAccountId,organizationId:source.centerOrganizationId,status:'ACTIVE',role:{in:['OWNER','ADMIN','OPERATOR']}},select:{id:true}}))throw new ForbiddenException('A center cannot approve its own assessment.');
}
export async function currentAcademyExam(tx:Tx,id:string,version:AcademyCurriculumVersion,policy:AcademyDefinition,now=new Date()){
  const exam=await readAcademyExam(tx,id);
  if(exam.row.state!=='PUBLISHED'||!exam.row.reviewedByAccountId||exam.row.reviewedByAccountId===exam.row.createdByAccountId||exam.row.curriculumVersionId!==version.id||exam.row.centerOrganizationId!==version.centerOrganizationId||exam.row.courseCode!==version.courseCode||exam.row.curriculumHash!==version.contentHash)throw new ConflictException('The assessment is not currently available for this curriculum.');
  const requiredForCompletion=(policy.requiredExamKeys??[]).includes(exam.row.examKey);
  if(requiredForCompletion)await assertAcademyAssessmentReview(tx,exam.row,now);enforceAcademyExamPolicy(exam.config,policy);
  for(const snapshot of exam.questions){const current=await readAcademyQuestion(tx,snapshot.id);
    if(current.row.state!=='PUBLISHED'||!current.row.reviewedByAccountId||current.row.reviewedByAccountId===current.row.createdByAccountId||current.row.contentHash!==snapshot.contentHash||current.row.centerOrganizationId!==version.centerOrganizationId||current.row.courseCode!==version.courseCode||assessmentHash(current.payload)!==assessmentHash(snapshot.question))throw new ConflictException('An assessment question source was withdrawn or changed.');
    if(requiredForCompletion)await assertAcademyAssessmentReview(tx,current.row,now);
  }
  return {...exam,requiredForCompletion};
}

export type AcceptedAcademyExamEvidence={examKey:string;examVersionId:string;examHash:string;attemptId:string;submissionHash:string;scorePoints:number;maxPoints:number;percent:number;passed:true};
export type RequiredAcademyExamScope={enrollmentId:string;studentAccountId:string;centerOrganizationId:string|null;courseCode:string;curriculumVersionId?:string|null;policy:AcademyDefinition};
const missing=(keys:string[]):never=>{throw new ConflictException({code:'ACADEMY_REQUIRED_EXAMS_NOT_PASSED',message:'Pass every required academy examination before original course completion or internal certification.',requiredExamKeys:keys});};

async function requiredCurriculum(tx:Tx,scope:RequiredAcademyExamScope,now:Date){
  await tx.$queryRaw`SELECT id FROM "TrainingEnrollment" WHERE id::text=${scope.enrollmentId} FOR SHARE`;
  const enrollment=await tx.trainingEnrollment.findUnique({where:{id:scope.enrollmentId}});
  if(!enrollment||enrollment.studentAccountId!==scope.studentAccountId||enrollment.centerOrganizationId!==scope.centerOrganizationId||enrollment.courseCode!==scope.courseCode||!['ACTIVE','COMPLETED'].includes(enrollment.status)||!enrollment.storeCourseOfferId)throw new ConflictException('Required examination evidence does not match the original enrollment.');
  await tx.$queryRaw`SELECT "enrollmentId" FROM "AcademyEnrollmentBinding" WHERE "enrollmentId"::text=${scope.enrollmentId} FOR SHARE`;
  const binding=await tx.academyEnrollmentBinding.findUnique({where:{enrollmentId:scope.enrollmentId}});
  if(!binding||scope.curriculumVersionId&&binding.curriculumVersionId!==scope.curriculumVersionId)throw new ConflictException('Required examinations need the exact original curriculum binding.');
  await tx.$queryRaw`SELECT id FROM "AcademyCurriculumVersion" WHERE id=${binding.curriculumVersionId} FOR SHARE`;
  const version=await tx.academyCurriculumVersion.findUnique({where:{id:binding.curriculumVersionId}});
  if(!version||version.state!=='PUBLISHED'||version.rightsValidUntil<=now||!version.catalogCourseId||!version.catalogHash||version.offerId!==enrollment.storeCourseOfferId||version.centerOrganizationId!==enrollment.centerOrganizationId||version.courseCode!==enrollment.courseCode)throw new ConflictException('Required examination curriculum is not currently available.');
  await assertAcademyAssessmentReview(tx,version,now);
  const source=await assertAcademyCourseRevision(tx,version.catalogCourseId,version.catalogHash);
  if(source.entry.offerId!==version.offerId||source.entry.centerOrganizationId!==version.centerOrganizationId||source.entry.courseCode!==version.courseCode||assessmentHash(catalogDefinition(source.revision.definition))!==assessmentHash(catalogDefinition(scope.policy)))throw new ConflictException('Required examinations do not match the pinned reviewed course policy.');
  const lessons=await tx.academyLesson.findMany({where:{curriculumVersionId:version.id},orderBy:{sequence:'asc'}});
  if(!lessons.length||lessons.some((lesson,i)=>lesson.sequence!==i+1)||academyCurriculumHash({...version,lessons})!==version.contentHash)throw new ConflictException('Required examination curriculum integrity check failed.');
  for(const lesson of lessons){
    if((lesson.pdfBytes?academyHash(lesson.pdfBytes):null)!==lesson.pdfHash||academyLessonHash(lesson)!==lesson.contentHash)throw new ConflictException('Required examination lesson integrity check failed.');
    if(lesson.mediaAssetId){if(!lesson.mediaHash)throw new ConflictException('Required examination media source is missing.');await assertAcademyMedia(tx,lesson.mediaAssetId,version.centerOrganizationId,lesson.mediaHash,version.catalogCourseId);}
  }
  return version;
}

/** A passing quiz is an additional reviewed prerequisite. This function writes
 * nothing and never grants a skill, session, completion, certificate or money. */
export async function assertRequiredAcademyExamEvidence(tx:Tx,scope:RequiredAcademyExamScope,now=new Date()):Promise<AcceptedAcademyExamEvidence[]>{
  const keys=scope.policy.requiredExamKeys??[];
  // Do not touch legacy records or alter their certificate evidence digest.
  if(!keys.length)return [];
  const version=await requiredCurriculum(tx,scope,now);
  await lockAccountIdentities(tx,[scope.studentAccountId]);
  const student=await tx.account.findFirst({where:{id:scope.studentAccountId,status:'ACTIVE',emailVerifiedAt:{not:null}},select:{personId:true}});
  if(!student)throw new ForbiddenException('An active verified learner is required.');
  const rows=await tx.academyExamVersion.findMany({where:{curriculumVersionId:version.id,examKey:{in:keys},state:'PUBLISHED'},orderBy:[{examKey:'asc'},{version:'asc'},{id:'asc'}],take:1001});
  if(rows.length>1000)throw new ConflictException('Required examinations need a complete version inventory.');
  const accepted:AcceptedAcademyExamEvidence[]=[];
  for(const key of [...keys].sort()){
    let evidence:AcceptedAcademyExamEvidence|undefined;
    for(const row of rows.filter(row=>row.examKey===key)){
      let exam:Awaited<ReturnType<typeof currentAcademyExam>>;
      try{exam=await currentAcademyExam(tx,row.id,version,scope.policy,now);}catch(error){if(error instanceof ConflictException||error instanceof ForbiddenException)continue;throw error;}
      await tx.$queryRaw`SELECT id FROM "AcademyExamAttempt" WHERE "enrollmentId"::text=${scope.enrollmentId} AND "examVersionId"=${row.id} AND "studentAccountId"=${scope.studentAccountId} FOR SHARE`;
      const attempts=await tx.academyExamAttempt.findMany({where:{enrollmentId:scope.enrollmentId,studentAccountId:scope.studentAccountId,examVersionId:row.id,status:'SUBMITTED'},orderBy:[{submittedAt:'asc'},{id:'asc'}],take:21});
      if(attempts.length>20)throw new ConflictException('Required examinations need a complete attempt inventory.');
      for(const attempt of attempts){
        let grade:ReturnType<typeof verifyPassingAssessmentAttempt>;
        try{grade=verifyPassingAssessmentAttempt(exam.questions,exam.config,exam.row,attempt,scope,now);}catch(error){if(error instanceof AcademyAssessmentError)continue;throw error;}
        const audit=await tx.auditEvent.findFirst({where:{resource:'AcademyExamAttempt',resourceId:attempt.id,action:'academy.exam_attempt_submitted',actorId:student.personId},orderBy:[{occurredAt:'asc'},{id:'asc'}],select:{metadata:true}});
        const proof=audit?.metadata;if(!proof||typeof proof!=='object'||Array.isArray(proof))continue;
        if(proof.enrollmentId!==scope.enrollmentId||proof.examId!==row.id||proof.examKey!==row.examKey||proof.examHash!==row.contentHash||proof.submissionHash!==grade.submissionHash||proof.status!=='SUBMITTED'||proof.scorePoints!==grade.scorePoints||proof.maxPoints!==grade.maxPoints||proof.passed!==true)continue;
        evidence={examKey:key,examVersionId:row.id,examHash:row.contentHash,...grade};break;
      }
      if(evidence)break;
    }
    accepted.push(evidence??missing([key]));
  }
  return accepted;
}
