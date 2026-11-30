// Actual HTTP checks using the disposable PostgreSQL acceptance fixture. The
// credential rows are synthetic source preconditions, never real approvals.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createPublishedNode} from './academy-complete-test-support.mjs';

export async function runCatalogCredentialChecks(f,{reference='SYNTHETIC_ONLY_NO_REAL_TRAINING_AUTHORITY'}={}){
 const {db,call,ok,denied,check}=f,root='/training/academy',code='SYNTHETIC_CREDENTIAL_'+randomUUID().slice(0,8).toUpperCase();
 await check('issuer-bound credential prerequisites reject absent, wrong-issuer, future, expired and unverified sources before binding and on every private read',async()=>{
  const domain=await createPublishedNode(f,{kind:'DOMAIN',code:'DOMAIN_'+code,title:'Synthetic navigation credential domain'});
  const agency=await createPublishedNode(f,{kind:'AGENCY',code:'AGENCY_'+code,title:'Synthetic independent navigation authority',parentId:domain.id});
  const title='Synthetic coastal navigation prerequisite '+randomUUID().slice(0,8);
  const course=await createPublishedNode(f,{kind:'COURSE',code,title:'Synthetic credential-gated navigation course',parentId:agency.id,centerOrganizationId:f.center.id,definition:{requiredCredentials:[{issuer:agency.code,title}]}});
  const provision=ok(await call(f.author,root+'/admin/catalog/'+course.id+'/offer','POST',{requestId:randomUUID(),expectedRevision:course.revision,description:reference,locationName:'Disposable native credential laboratory',startsAt:f.dates.startsAt,endsAt:f.dates.endsAt,capacity:5,priceMinor:0}));
  const offer=await db.storeCourseOffer.findUniqueOrThrow({where:{id:provision.offerId}});
  ok(await call(f.author,root+'/admin/catalog/'+course.id+'/offer-status','POST',{expectedUpdatedAt:offer.updatedAt.toISOString(),status:'ACTIVE',reason:reference}));
  let curriculum=ok(await call(f.author,root+'/center/offers/'+offer.id+'/curricula','POST',{requestId:randomUUID(),title:'Synthetic credential-gated curriculum',rightsReference:reference,rightsValidUntil:f.dates.validUntil,lessons:[{title:'Private navigation text',text:'SYNTHETIC_CREDENTIAL_GATED_TEXT'}]}));
  curriculum=ok(await call(f.reviewer,root+'/review/curricula/'+curriculum.id+'/decision','POST',{outcome:'PUBLISH',expectedContentHash:curriculum.contentHash,reviewed:true,reviewReference:reference}));
  const preview=ok(await call(f.author,root+'/center/curricula/'+curriculum.id)),lesson=preview.lessons[0];
  const enrollment=ok(await call(f.student,'/store/courses/'+offer.id+'/enroll','POST'));
  await f.clearEnrollment(enrollment,f.student);
  const bindPath=root+'/center/enrollments/'+enrollment.id+'/binding',binding={curriculumVersionId:curriculum.id,expectedContentHash:curriculum.contentHash};
  const eligible=async()=>{const result=ok(await call(f.student,root+'/mine/catalog')).courses.find(row=>row.id===course.id);assert.ok(result);return result.eligible;};
  assert.equal(await eligible(),false);denied(await call(f.author,bindPath,'POST',binding),403);
  const credential=await db.credential.create({data:{personId:f.student.personId,issuer:'OTHER_SYNTHETIC_ISSUER',title,verificationStatus:'VERIFIED',issuedAt:new Date(Date.now()-86400000),expiresAt:new Date(f.dates.validUntil)}});
  assert.equal(await eligible(),false);denied(await call(f.author,bindPath,'POST',binding),403);
  await db.credential.update({where:{id:credential.id},data:{issuer:agency.code.toLowerCase()}});
  const invalid=[{issuer:'OTHER_SYNTHETIC_ISSUER'},{issuedAt:new Date(Date.now()+86400000)},{expiresAt:new Date(Date.now()-3600000)},{verificationStatus:'UNVERIFIED'}];
  for(const change of invalid)await f.changed('credential',{id:credential.id},change,async()=>{assert.equal(await eligible(),false);denied(await call(f.author,bindPath,'POST',binding),403);assert.equal(await db.academyEnrollmentBinding.count({where:{enrollmentId:enrollment.id}}),0);});
  assert.equal(await eligible(),true);ok(await call(f.author,bindPath,'POST',binding));
  const paths=[root+'/mine/enrollments/'+enrollment.id,root+'/mine/enrollments/'+enrollment.id+'/lessons/'+lesson.id,root+'/assessments/mine/enrollments/'+enrollment.id+'/exams'];
  for(const path of paths)ok(await call(f.student,path));
  const snapshot=async()=>JSON.stringify(await Promise.all([db.trainingEnrollment.findUnique({where:{id:enrollment.id}}),db.trainingRecord.findMany({where:{enrollmentId:enrollment.id}}),db.trainingCertificate.findMany(),db.financeEntry.findMany(),db.commerceCollectionEvidence.findMany(),db.academyEnrollmentBinding.findUnique({where:{enrollmentId:enrollment.id}})]));
  const before=await snapshot();
  for(const change of invalid)await f.changed('credential',{id:credential.id},change,async()=>{for(const path of paths)denied(await call(f.student,path),403);denied(await call(f.student,root+'/mine/enrollments/'+enrollment.id+'/lessons/'+lesson.id+'/acknowledgement','POST',{expectedContentHash:lesson.contentHash,acknowledged:true}),403);assert.equal(await db.academyLessonAcknowledgement.count({where:{enrollmentId:enrollment.id}}),0);});
  assert.equal(await snapshot(),before);assert.equal(await eligible(),true);for(const path of paths)ok(await call(f.student,path));
  assert.equal(await db.trainingCertificate.count({where:{trainingRecord:{enrollmentId:enrollment.id}}}),0);
 });
}
