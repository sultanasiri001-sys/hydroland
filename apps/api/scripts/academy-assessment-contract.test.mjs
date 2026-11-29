import assert from 'node:assert/strict';
import {test} from 'node:test';
import {AcademyAssessmentError,assessmentHash,examContentHash,gradeAssessment,parseAssessmentQuestion,parseExamConfig,parseExamDraft,parseExamSubmission,parseQuestionDraft,parseQuestionSnapshots,safeAssessmentQuestions,verifyPassingAssessmentAttempt} from '../src/governance/academy-assessment.domain.ts';

const first='f0b25cdc-776c-4e6c-a086-60d951ed67ac',second='04519751-6fed-43bd-a92b-46d65e604f04',requestId='95c587c9-4de3-4b23-b15b-43469d1555e1';
const question=()=>({type:'SINGLE_CHOICE',prompt:'Synthetic safety question; no professional qualification.',options:[{id:'A',text:'First'},{id:'B',text:'Second'}],correctOptionId:'B',explanation:'Only reviewers may read this explanation.'});
const config=()=>({passPercent:70,maxAttempts:2,timeLimitMinutes:15,requireLessonAcknowledgements:true,requiredPracticalCodes:['SYNTHETIC_SKILL']});
const snapshots=()=>[{id:first,contentHash:'a'.repeat(64),points:2,question:parseAssessmentQuestion(question())},{id:second,contentHash:'b'.repeat(64),points:1,question:parseAssessmentQuestion({...question(),type:'TRUE_FALSE',correctOptionId:'A'})}];
const exam=()=>({requestId,examKey:'SAFE_TEST',title:'Synthetic exam',...config(),questions:[{questionVersionId:first,points:2},{questionVersionId:second,points:1}]});

test('student presentation contains prompts and choices but never source answers or explanations',()=>{
 const privateQuestions=snapshots(),publicQuestions=safeAssessmentQuestions(privateQuestions),body=JSON.stringify(publicQuestions);
 assert.equal(publicQuestions.length,2);assert.equal(publicQuestions[0].points,2);
 for(const secret of ['correctOptionId','explanation','Only reviewers','contentHash'])assert.equal(body.includes(secret),false);
 publicQuestions[0].options[0].text='client changed view';assert.equal(privateQuestions[0].question.options[0].text,'First');
});
test('weighted grading uses exact earned points for the threshold, including empty and partial answers',()=>{
 assert.deepEqual(gradeAssessment(snapshots(),[{questionId:first,optionId:'B'}],67),{scorePoints:2,maxPoints:3,percent:66.67,passed:false});
 assert.equal(gradeAssessment(snapshots(),[{questionId:first,optionId:'B'}],66).passed,true);
 assert.deepEqual(gradeAssessment(snapshots(),[],1),{scorePoints:0,maxPoints:3,percent:0,passed:false});
 assert.equal(gradeAssessment(snapshots(),[{questionId:first,optionId:'B'},{questionId:second,optionId:'A'}],100).passed,true);
 assert.throws(()=>gradeAssessment(snapshots(),[{questionId:first,optionId:'INJECTED'}],70),AcademyAssessmentError);
 assert.throws(()=>gradeAssessment(snapshots(),[{questionId:requestId,optionId:'A'}],70),AcademyAssessmentError);
});
test('submission canonicalization accepts reordered answers but rejects duplicate, unknown and caller-supplied grades',()=>{
 const answers=[{questionId:first,optionId:'B'},{questionId:second,optionId:'A'}],base={requestId,expectedExamHash:'e'.repeat(64),answers};
 assert.equal(assessmentHash(parseExamSubmission(base)),assessmentHash(parseExamSubmission({...base,answers:[...answers].reverse()})));
 for(const change of [{scorePoints:100},{passed:true},{status:'SUBMITTED'},{answers:[answers[0],answers[0]]},{answers:[{...answers[0],correct:true}]},{expectedExamHash:'old'},{requestId:'reuse-me'},{answers:[{questionId:first,optionId:{value:'B'}}]}])assert.throws(()=>parseExamSubmission({...base,...change}),AcademyAssessmentError);
});
test('reviewed exam digest binds original curriculum, question versions, answer keys, weights and all policy fields',()=>{
 const source={examKey:'FORMATIVE',curriculumVersionId:requestId,curriculumHash:'c'.repeat(64),title:'Original',config:parseExamConfig(config()),questions:snapshots()},hash=examContentHash(source);
 for(const change of [{examKey:'MANDATORY_FINAL'},{curriculumHash:'d'.repeat(64)},{curriculumVersionId:first},{title:'Changed'},{config:{...source.config,passPercent:71}},{config:{...source.config,maxAttempts:3}},{config:{...source.config,timeLimitMinutes:20}},{config:{...source.config,requireLessonAcknowledgements:false}},{config:{...source.config,requiredPracticalCodes:[]}},{questions:[...source.questions].reverse()},{questions:[{...source.questions[0],points:3},source.questions[1]]},{questions:[{...source.questions[0],question:{...source.questions[0].question,correctOptionId:'A'}},source.questions[1]]}])assert.notEqual(examContentHash({...source,...change}),hash);
});
test('question-bank payload validation refuses ambiguous or inconsistent answer keys and unsupported objects',()=>{
 for(const change of [{type:'ESSAY'},{options:[]},{options:[{id:'A',text:'One'},{id:'A',text:'Two'}]},{correctOptionId:'C'},{prompt:'\u0000'},{options:[{id:'A',text:'One',points:100},{id:'B',text:'Two'}]},{approved:true},{explanation:5}])assert.throws(()=>parseAssessmentQuestion({...question(),...change}),AcademyAssessmentError);
 assert.throws(()=>parseAssessmentQuestion({...question(),type:'TRUE_FALSE',options:[...question().options,{id:'C',text:'Third'}]}),AcademyAssessmentError);
 const parsed=parseQuestionDraft({requestId,bankKey:'AR_TEST',courseCode:'INTERNAL-NAVIGATION',question:question()});assert.equal(parsed.question.prompt,question().prompt);
});
test('attempt/time/practical policies reject coercion, unbounded work and missing explicit choices',()=>{
 for(const change of [{passPercent:0},{passPercent:101},{passPercent:'70'},{maxAttempts:21},{maxAttempts:0},{timeLimitMinutes:0},{timeLimitMinutes:241},{timeLimitMinutes:1.5},{requireLessonAcknowledgements:undefined},{requiredPracticalCodes:['SYNTHETIC_SKILL','SYNTHETIC_SKILL']},{requiredPracticalCodes:Array(41).fill('X')},{minimumAge:0}])assert.throws(()=>parseExamConfig({...config(),...change}),AcademyAssessmentError);
 assert.equal(parseExamConfig({...config(),requiredPracticalCodes:[]}).requiredPracticalCodes.length,0);
});
test('exam versions refuse duplicate question rows, invalid points and answer injection into the selection',()=>{
 assert.equal(parseExamDraft(exam()).questions.length,2);
 for(const change of [{questions:[]},{questions:[{questionVersionId:first,points:0}]},{questions:[{questionVersionId:first,points:101}]},{questions:[{questionVersionId:first,points:1},{questionVersionId:first,points:2}]},{questions:[{questionVersionId:first,points:1,correctOptionId:'B'}]},{state:'PUBLISHED'}])assert.throws(()=>parseExamDraft({...exam(),...change}),AcademyAssessmentError);
});
test('stored snapshot decoding rejects duplicate and malformed source evidence before presentation or grading',()=>{
 assert.equal(parseQuestionSnapshots(snapshots()).length,2);
 for(const value of [[],[snapshots()[0],snapshots()[0]],[{...snapshots()[0],contentHash:'untrusted'}],[{...snapshots()[0],points:-1}],[{...snapshots()[0],question:{...question(),correctOptionId:'UNKNOWN'}}],[{...snapshots()[0],overridden:true}]])assert.throws(()=>parseQuestionSnapshots(value),AcademyAssessmentError);
});

const passingAttempt=()=>{
 const exam={id:second,contentHash:'e'.repeat(64)},owner={enrollmentId:first,studentAccountId:requestId},answers=parseExamSubmission({requestId,expectedExamHash:exam.contentHash,answers:[{questionId:first,optionId:'B'},{questionId:second,optionId:'A'}]}).answers;
 const row={id:requestId,...owner,examVersionId:exam.id,examHash:exam.contentHash,attemptNumber:1,status:'SUBMITTED',startedAt:new Date('2025-01-01T00:00:00Z'),expiresAt:new Date('2025-01-01T00:15:00Z'),submittedAt:new Date('2025-01-01T00:01:00Z'),submitRequestId:requestId,submissionHash:assessmentHash({examHash:exam.contentHash,answers}),answers,scorePoints:3,maxPoints:3,percent:100,passed:true};
 return {exam,owner,row,now:new Date('2025-01-01T00:02:00Z')};
};
test('formal passing evidence is recomputed by the original grader and returns no answer key or raw answers',()=>{
 const {exam,owner,row,now}=passingAttempt(),result=verifyPassingAssessmentAttempt(snapshots(),parseExamConfig(config()),exam,row,owner,now);
 assert.deepEqual(result,{attemptId:requestId,submissionHash:row.submissionHash,scorePoints:3,maxPoints:3,percent:100,passed:true});
 for(const field of ['answers','correctOptionId','explanation','options'])assert.equal(JSON.stringify(result).includes(field),false);
 const reordered={...row,answers:[...row.answers].reverse()};assert.deepEqual(verifyPassingAssessmentAttempt(snapshots(),parseExamConfig(config()),exam,reordered,owner,now),result);
});
test('formal passing evidence refuses forged flags, altered answers, wrong ownership/source, unresolved and expired results',()=>{
 const {exam,owner,row,now}=passingAttempt();
 for(const change of [{status:'IN_PROGRESS'},{status:'EXPIRED'},{passed:false},{enrollmentId:second},{studentAccountId:second},{examVersionId:first},{examHash:'0'.repeat(64)},{submissionHash:'0'.repeat(64)},{submitRequestId:null},{attemptNumber:3},{scorePoints:100},{maxPoints:100},{percent:99},{answers:[{questionId:first,optionId:'A'}]},{answers:[row.answers[0],row.answers[0]]},{answers:[{questionId:requestId,optionId:'B'}]}])assert.throws(()=>verifyPassingAssessmentAttempt(snapshots(),parseExamConfig(config()),exam,{...row,...change},owner,now),AcademyAssessmentError);
 const failedAnswers=parseExamSubmission({requestId,expectedExamHash:exam.contentHash,answers:[{questionId:first,optionId:'A'}]}).answers;
 assert.throws(()=>verifyPassingAssessmentAttempt(snapshots(),parseExamConfig(config()),exam,{...row,answers:failedAnswers,submissionHash:assessmentHash({examHash:exam.contentHash,answers:failedAnswers})},owner,now),AcademyAssessmentError);
});
test('formal passing evidence requires a real server submission before its original bounded deadline',()=>{
 const {exam,owner,row,now}=passingAttempt();
 for(const change of [{submittedAt:null},{submittedAt:new Date('invalid')},{submittedAt:new Date('2024-12-31T23:59:00Z')},{submittedAt:row.expiresAt},{submittedAt:new Date('2025-01-01T00:16:00Z')},{submittedAt:new Date('2025-01-01T00:03:00Z')},{expiresAt:row.startedAt},{expiresAt:new Date('2025-01-01T00:16:00Z')}])assert.throws(()=>verifyPassingAssessmentAttempt(snapshots(),parseExamConfig(config()),exam,{...row,...change},owner,now),AcademyAssessmentError);
});
