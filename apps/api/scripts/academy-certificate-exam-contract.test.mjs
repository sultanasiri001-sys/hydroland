import assert from 'node:assert/strict';
import {test} from 'node:test';
import {registerHooks} from 'node:module';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
registerHooks({resolve(specifier,context,next){if(specifier.startsWith('.')&&context.parentURL&&!/\.[cm]?[jt]s$/.test(specifier)){const candidate=new URL(specifier+'.ts',context.parentURL);if(existsSync(fileURLToPath(candidate)))return next(candidate.href,context);}return next(specifier,context);}});
const {certificateEvidenceDigest,certificateRequiredExamEvidence}=await import('../src/governance/training-certificate-presentation.ts');
const native={schemaVersion:1,certificate:{id:'SYNTHETIC_INTERNAL_CERTIFICATE'},source:{id:'SYNTHETIC_NATIVE_SOURCE'},sessions:[{id:'SYNTHETIC_SESSION',status:'COMPLETED'}],documents:[]};
const receipt=(examKey='SYNTHETIC_FINAL')=>({examKey,examVersionId:'SYNTHETIC_EXAM_VERSION',examHash:'a'.repeat(64),attemptId:'SYNTHETIC_SERVER_ATTEMPT',submissionHash:'b'.repeat(64),scorePoints:8,maxPoints:10,percent:80,passed:true});
const digest=receipts=>certificateEvidenceDigest({...native,...certificateRequiredExamEvidence(receipts)});

test('legacy certificate evidence bytes remain unchanged when no mandatory exam receipts apply',()=>{
  const old=certificateEvidenceDigest(native);
  assert.deepEqual(certificateRequiredExamEvidence(),{});assert.deepEqual(certificateRequiredExamEvidence([]),{});
  assert.equal(digest(undefined),old);assert.equal(digest([]),old);
});
test('an internal approval digest binds required exam version, source, accepted attempt, submission and authoritative grade',()=>{
  const accepted=receipt(),approved=digest([accepted]);assert.notEqual(approved,certificateEvidenceDigest(native));
  for(const change of [{examKey:'SYNTHETIC_OTHER_FINAL'},{examVersionId:'SYNTHETIC_OTHER_VERSION'},{examHash:'c'.repeat(64)},{attemptId:'SYNTHETIC_OTHER_ATTEMPT'},{submissionHash:'d'.repeat(64)},{scorePoints:9},{maxPoints:11},{percent:90},{passed:false}])assert.notEqual(digest([{...accepted,...change}]),approved);
});
test('required receipt projection is stable by exam key and excludes private question or answer material',()=>{
  const first=receipt('SYNTHETIC_A'),second={...receipt('SYNTHETIC_B'),attemptId:'SYNTHETIC_SECOND_ATTEMPT'},before=structuredClone([second,first]);
  assert.equal(digest([first,second]),digest([second,first]));
  assert.deepEqual(certificateRequiredExamEvidence([receipt('a'),receipt('Z')]).requiredAcademyExams.map(row=>row.examKey),['Z','a']);
  const projected=certificateRequiredExamEvidence([{...first,answers:[{questionId:'PRIVATE',optionId:'PRIVATE'}],correctOptionId:'PRIVATE',question:'PRIVATE'}]);
  assert.deepEqual(projected,{requiredAcademyExams:[first]});assert.equal(JSON.stringify(projected).includes('PRIVATE'),false);
  certificateRequiredExamEvidence([second,first]);assert.deepEqual([second,first],before);
});
