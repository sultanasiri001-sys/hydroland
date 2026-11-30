import { createHash } from 'node:crypto';

export class AcademyAssessmentError extends Error {}
const fail=(message:string):never=>{throw new AcademyAssessmentError(message);};
export const assessmentHash=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export const assessmentObject=(value:unknown,allowed:string[]):Record<string,unknown>=>{
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(key=>!allowed.includes(key)))return fail('Unexpected assessment fields.');
  return value as Record<string,unknown>;
};
export function assessmentText(value:unknown,label:string,max=200){
  if(typeof value!=='string'||!value.trim()||value.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value))return fail('Invalid '+label+'.');
  return value.trim();
}
export function assessmentId(value:unknown){
  if(typeof value!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value))return fail('A UUID assessment request identifier is required.');
  return value;
}
export function assessmentDigest(value:unknown){
  if(typeof value!=='string'||!/^[a-f0-9]{64}$/.test(value))return fail('An exact assessment revision is required.');
  return value;
}
export function assessmentInteger(value:unknown,label:string,min:number,max:number){
  if(typeof value!=='number'||!Number.isSafeInteger(value)||value<min||value>max)return fail('Invalid '+label+'.');return value;
}
export const assessmentKey=(value:unknown,label:string)=>{
  const result=assessmentText(value,label,80);if(!/^[A-Za-z0-9][A-Za-z0-9_.:-]*$/.test(result))return fail('Invalid '+label+'.');return result;
};
const key=assessmentKey;

export type AssessmentQuestion={type:'SINGLE_CHOICE'|'TRUE_FALSE';prompt:string;options:{id:string;text:string}[];correctOptionId:string;explanation:string|null};
export function parseAssessmentQuestion(value:unknown):AssessmentQuestion{
  const row=assessmentObject(value,['type','prompt','options','correctOptionId','explanation']);
  if(!['SINGLE_CHOICE','TRUE_FALSE'].includes(String(row.type)))return fail('Select a supported objective question type.');
  const prompt=assessmentText(row.prompt,'question prompt',8000);
  if(!Array.isArray(row.options)||row.options.length<2||row.options.length>8||(row.type==='TRUE_FALSE'&&row.options.length!==2))return fail('A question requires a bounded option list.');
  const options=row.options.map(input=>{const option=assessmentObject(input,['id','text']);return{id:key(option.id,'option identifier'),text:assessmentText(option.text,'option text',2000)};});
  if(new Set(options.map(o=>o.id)).size!==options.length)return fail('Question option identifiers must be unique.');
  const correctOptionId=key(row.correctOptionId,'correct option identifier');
  if(!options.some(option=>option.id===correctOptionId))return fail('The answer key must identify an existing option.');
  const explanation=row.explanation===undefined||row.explanation===null?null:assessmentText(row.explanation,'explanation',8000);
  return {type:row.type as AssessmentQuestion['type'],prompt,options,correctOptionId,explanation};
}
export const questionContentHash=(courseCode:string,bankKey:string,question:AssessmentQuestion)=>assessmentHash({schemaVersion:1,courseCode,bankKey,question});
export function parseQuestionDraft(value:unknown){
  const row=assessmentObject(value,['requestId','bankKey','courseCode','question']);
  const requestId=assessmentId(row.requestId),bankKey=key(row.bankKey,'question bank key'),courseCode=assessmentText(row.courseCode,'course code',100),question=parseAssessmentQuestion(row.question);
  return {requestId,bankKey,courseCode,question,contentHash:questionContentHash(courseCode,bankKey,question)};
}
export type AssessmentExamConfig={passPercent:number;maxAttempts:number;timeLimitMinutes:number;requireLessonAcknowledgements:boolean;requiredPracticalCodes:string[]};
export function parseExamConfig(value:unknown):AssessmentExamConfig{
  const row=assessmentObject(value,['passPercent','maxAttempts','timeLimitMinutes','requireLessonAcknowledgements','requiredPracticalCodes']);
  if(typeof row.requireLessonAcknowledgements!=='boolean')return fail('Choose the lesson acknowledgement policy.');
  const codes=row.requiredPracticalCodes===undefined?[]:row.requiredPracticalCodes;
  if(!Array.isArray(codes)||codes.length>40)return fail('Invalid practical prerequisites.');
  const requiredPracticalCodes=codes.map(code=>assessmentText(code,'practical skill code',80));
  if(new Set(requiredPracticalCodes).size!==requiredPracticalCodes.length)return fail('Practical prerequisites must be unique.');
  return {passPercent:assessmentInteger(row.passPercent,'pass percentage',1,100),maxAttempts:assessmentInteger(row.maxAttempts,'maximum attempts',1,20),
    timeLimitMinutes:assessmentInteger(row.timeLimitMinutes,'time limit',1,240),requireLessonAcknowledgements:row.requireLessonAcknowledgements,requiredPracticalCodes};
}
export function parseExamDraft(value:unknown){
  const row=assessmentObject(value,['requestId','examKey','title','passPercent','maxAttempts','timeLimitMinutes','requireLessonAcknowledgements','requiredPracticalCodes','questions']);
  if(!Array.isArray(row.questions)||row.questions.length<1||row.questions.length>100)return fail('An exam requires one to 100 questions.');
  const questions=row.questions.map(input=>{const q=assessmentObject(input,['questionVersionId','points']);return{questionVersionId:assessmentId(q.questionVersionId),points:assessmentInteger(q.points,'question points',1,100)};});
  if(new Set(questions.map(q=>q.questionVersionId)).size!==questions.length)return fail('Exam questions must be unique.');
  return {requestId:assessmentId(row.requestId),examKey:key(row.examKey,'exam key'),title:assessmentText(row.title,'exam title',200),questions,
    config:parseExamConfig({passPercent:row.passPercent,maxAttempts:row.maxAttempts,timeLimitMinutes:row.timeLimitMinutes,requireLessonAcknowledgements:row.requireLessonAcknowledgements,requiredPracticalCodes:row.requiredPracticalCodes})};
}
export type AssessmentQuestionSnapshot={id:string;contentHash:string;points:number;question:AssessmentQuestion};
export function parseQuestionSnapshots(value:unknown):AssessmentQuestionSnapshot[]{
  if(!Array.isArray(value)||value.length<1||value.length>100)return fail('Stored exam questions are invalid.');
  const result=value.map(input=>{const row=assessmentObject(input,['id','contentHash','points','question']);return{id:assessmentId(row.id),contentHash:assessmentDigest(row.contentHash),points:assessmentInteger(row.points,'question points',1,100),question:parseAssessmentQuestion(row.question)};});
  if(new Set(result.map(q=>q.id)).size!==result.length)return fail('Stored exam questions are duplicated.');return result;
}
export const examContentHash=(value:{examKey:string;curriculumVersionId:string;curriculumHash:string;title:string;config:AssessmentExamConfig;questions:AssessmentQuestionSnapshot[]})=>assessmentHash({schemaVersion:2,...value});
export function safeAssessmentQuestions(questions:AssessmentQuestionSnapshot[]){return questions.map(q=>({id:q.id,type:q.question.type,prompt:q.question.prompt,options:q.question.options.map(option=>({...option})),points:q.points}));}
export type AssessmentAnswer={questionId:string;optionId:string};
export function parseExamSubmission(value:unknown){
  const row=assessmentObject(value,['requestId','expectedExamHash','answers']);
  if(!Array.isArray(row.answers)||row.answers.length>100)return fail('Invalid exam answer list.');
  const answers=row.answers.map(input=>{const a=assessmentObject(input,['questionId','optionId']);return{questionId:assessmentId(a.questionId),optionId:key(a.optionId,'selected option')};}).sort((a,b)=>a.questionId.localeCompare(b.questionId));
  if(new Set(answers.map(a=>a.questionId)).size!==answers.length)return fail('Submit each question at most once.');
  return {requestId:assessmentId(row.requestId),expectedExamHash:assessmentDigest(row.expectedExamHash),answers};
}
export function gradeAssessment(questions:AssessmentQuestionSnapshot[],answers:AssessmentAnswer[],passPercent:number){
  let scorePoints=0;const maxPoints=questions.reduce((sum,q)=>sum+q.points,0);
  for(const answer of answers){const question=questions.find(q=>q.id===answer.questionId);if(!question||!question.question.options.some(o=>o.id===answer.optionId))return fail('An answer does not belong to this exam.');if(question.question.correctOptionId===answer.optionId)scorePoints+=question.points;}
  return {scorePoints,maxPoints,percent:Math.round(scorePoints*10000/maxPoints)/100,passed:scorePoints*100>=maxPoints*passPercent};
}

export type AssessmentPassingAttempt = {
 id:string;enrollmentId:string;studentAccountId:string;examVersionId:string;examHash:string;attemptNumber:number;status:string;
 startedAt:Date;expiresAt:Date;submittedAt:Date|null;submitRequestId:string|null;submissionHash:string|null;answers:unknown;
 scorePoints:number|null;maxPoints:number|null;percent:number|null;passed:boolean|null;
};
/** Reuse the original submission parser and grader; a stored passed flag alone
 * is never evidence for a formal completion prerequisite. No answers leave it. */
export function verifyPassingAssessmentAttempt(questions:AssessmentQuestionSnapshot[],config:AssessmentExamConfig,exam:{id:string;contentHash:string},attempt:AssessmentPassingAttempt,owner:{enrollmentId:string;studentAccountId:string},now=new Date()){
 if(attempt.status!=='SUBMITTED'||attempt.enrollmentId!==owner.enrollmentId||attempt.studentAccountId!==owner.studentAccountId||attempt.examVersionId!==exam.id||attempt.examHash!==exam.contentHash||attempt.passed!==true)
  return fail('A submitted passing examination from this enrollment is required.');
 assessmentId(attempt.id);assessmentInteger(attempt.attemptNumber,'attempt number',1,config.maxAttempts);
 const dates=[attempt.startedAt,attempt.expiresAt,attempt.submittedAt];
 if(dates.some(date=>!(date instanceof Date)||!Number.isFinite(date.getTime()))||attempt.expiresAt<=attempt.startedAt||!attempt.submittedAt||attempt.submittedAt<attempt.startedAt||attempt.submittedAt>=attempt.expiresAt||attempt.submittedAt>now||attempt.expiresAt.getTime()-attempt.startedAt.getTime()>config.timeLimitMinutes*60000)
  return fail('The passing attempt does not have a valid server submission time.');
 const submission=parseExamSubmission({requestId:attempt.submitRequestId,expectedExamHash:attempt.examHash,answers:attempt.answers});
 const submissionHash=assessmentHash({examHash:submission.expectedExamHash,answers:submission.answers});
 if(attempt.submissionHash!==submissionHash)return fail('The passing attempt does not match its immutable submission.');
 const grade=gradeAssessment(questions,submission.answers,config.passPercent);
 if(!grade.passed||attempt.scorePoints!==grade.scorePoints||attempt.maxPoints!==grade.maxPoints||attempt.percent!==grade.percent)return fail('The examination result does not match server grading.');
 return {attemptId:attempt.id,submissionHash,...grade,passed:true as const};
}
