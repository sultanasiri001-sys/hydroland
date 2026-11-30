import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import type { Prisma, AcademyCatalogEntry, AcademyCatalogRevision } from '@prisma/client';
import { assertCatalogParent, catalogDefinition, catalogHash, type AcademyDefinition } from './academy-catalog-contract';
import { ageOn, hasTrainingCredential } from './training-standard-profile';
import { approvedTrainingProfile } from './training-standard-source';

type Tx=Prisma.TransactionClient;
export async function academyCatalogEntry(tx:Tx,id:string,write=false){
  if(write)await tx.$queryRaw`SELECT "id" FROM "AcademyCatalogEntry" WHERE "id"=${id} FOR UPDATE`;
  else await tx.$queryRaw`SELECT "id" FROM "AcademyCatalogEntry" WHERE "id"=${id} FOR SHARE`;
  const row=await tx.academyCatalogEntry.findUnique({where:{id}});if(!row)throw new NotFoundException('Academy catalog item not found.');return row;
}
export function verifyAcademyCatalogRevision(row:AcademyCatalogEntry,v:AcademyCatalogRevision){
  if(catalogHash({kind:row.kind,code:row.code,parentId:row.parentId,centerOrganizationId:row.centerOrganizationId,courseCode:row.courseCode,title:v.title,description:v.description,definition:v.definition})!==v.contentHash)
    throw new ConflictException('Academy catalog integrity check failed.');
}
export async function independentAcademyReviewer(tx:Tx,authorId:string,reviewerId:string){
  await tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id"::text IN (${authorId},${reviewerId}) ORDER BY "id" FOR SHARE`;
  const people=await tx.account.findMany({where:{id:{in:[authorId,reviewerId]}},select:{personId:true}});
  if(people.length!==2||people[0].personId===people[1].personId)throw new ForbiddenException('An independent person must review academy publication.');
}
export async function assertAcademyOperationalProfile(tx:Tx,course:AcademyCatalogEntry,policy:AcademyDefinition,at=new Date()){
  if(!policy.operationalProfileId&&!policy.operationalProfileHash)return null;
  if(course.kind!=='COURSE'||!policy.operationalProfileId||!policy.operationalProfileHash)throw new ConflictException('An operational source belongs to a catalog course.');
  let cursor:AcademyCatalogEntry|null=course,agency:string|null=null;const seen=new Set<string>();
  while(cursor){if(seen.size>8||seen.has(cursor.id))throw new ConflictException('Invalid academy agency source.');seen.add(cursor.id);if(cursor.kind==='AGENCY'){agency=cursor.code;break;}cursor=cursor.parentId?await academyCatalogEntry(tx,cursor.parentId):null;}
  const source=await approvedTrainingProfile(tx,policy.operationalProfileId,at);
  if(!agency||source.contentHash!==policy.operationalProfileHash||source.profile.programCode!==course.courseCode||source.profile.agencyCode!==agency.toUpperCase())
    throw new ConflictException({code:'ACADEMY_OPERATIONAL_PROFILE_MISMATCH',message:'The reviewed operational profile does not match this course, agency or pinned source hash.'});
  return source;
}
async function academyPublishedHierarchy(tx:Tx,id:string){
  let row=await academyCatalogEntry(tx,id);const course=row,seen=new Set<string>();let leaf:AcademyCatalogRevision|undefined;
  for(let depth=0;;depth++){
    if(depth>8||seen.has(row.id)||row.state!=='PUBLISHED'||!row.publishedRevisionId)throw new ConflictException('Academy catalog course or ancestor is not published.');seen.add(row.id);
    const v=await tx.academyCatalogRevision.findUnique({where:{id:row.publishedRevisionId}});
    if(!v||v.entryId!==row.id||v.state!=='PUBLISHED'||!v.reviewedByAccountId||v.createdByAccountId===v.reviewedByAccountId)throw new ConflictException('Academy catalog publication is inconsistent.');
    await independentAcademyReviewer(tx,v.createdByAccountId,v.reviewedByAccountId);verifyAcademyCatalogRevision(row,v);if(!leaf)leaf=v;
    if(!row.parentId){assertCatalogParent(row.kind,null);break;}
    const parent=await academyCatalogEntry(tx,row.parentId);assertCatalogParent(row.kind,parent.kind);row=parent;
  }
  if(course.centerOrganizationId){await tx.$queryRaw`SELECT "id" FROM "Organization" WHERE "id"::text=${course.centerOrganizationId} FOR SHARE`;if(!await tx.organization.findFirst({where:{id:course.centerOrganizationId,kind:'DIVE_CENTER',status:'ACTIVE'},select:{id:true}}))throw new ConflictException('An active training center is required.');}
  return{entry:course,revision:leaf!};
}
export async function assertAcademyPublished(tx:Tx,id:string){
  const source=await academyPublishedHierarchy(tx,id);
  await assertAcademyOperationalProfile(tx,source.entry,catalogDefinition(source.revision.definition));
  return source;
}
export async function assertAcademyCourseRevision(tx:Tx,id:string,expectedHash:string){
  // Current hierarchy/state is authoritative; another newly-published source
  // cannot replace or invalidate the still-approved source pinned to a learner.
  const current=await academyPublishedHierarchy(tx,id);if(current.entry.kind!=='COURSE')throw new ConflictException('Select a catalog course.');
  const revision=await tx.academyCatalogRevision.findFirst({where:{entryId:id,contentHash:expectedHash,state:{in:['PUBLISHED','SUPERSEDED']}},orderBy:{revision:'desc'}});
  if(!revision||!revision.reviewedByAccountId||revision.createdByAccountId===revision.reviewedByAccountId)throw new ConflictException('The reviewed course policy is not available.');
  await independentAcademyReviewer(tx,revision.createdByAccountId,revision.reviewedByAccountId);verifyAcademyCatalogRevision(current.entry,revision);
  await assertAcademyOperationalProfile(tx,current.entry,catalogDefinition(revision.definition));
  return{entry:current.entry,revision};
}
export async function assertAcademyLearner(tx:Tx,id:string,actor:string,expectedHash?:string){
  const value=expectedHash?await assertAcademyCourseRevision(tx,id,expectedHash):await assertAcademyPublished(tx,id),policy=catalogDefinition(value.revision.definition);
  const operational=await assertAcademyOperationalProfile(tx,value.entry,policy);
  const account=await tx.account.findFirst({where:{id:actor,status:'ACTIVE',emailVerifiedAt:{not:null}},select:{id:true,personId:true}});if(!account)throw new ForbiddenException('An active verified learner is required.');
  const minimumAge=Math.max(policy.minimumAge??0,operational?.profile.requirements.minimumAge??0);
  if(minimumAge){const profile=await tx.diverProfile.findUnique({where:{accountId:actor},select:{dateOfBirth:true}}),age=ageOn(profile?.dateOfBirth,new Date());if(age===null||age<minimumAge)throw new ForbiddenException('The documented course age requirement is not met.');}
  for(const code of policy.prerequisiteCourseCodes??[])if(!await tx.trainingEnrollment.findFirst({where:{studentAccountId:actor,courseCode:code,status:'COMPLETED'},select:{id:true}}))throw new ForbiddenException('A prerequisite course is not completed.');
  const required=[...(policy.requiredCredentials??[]),...(operational?.profile.requirements.prerequisites??[])];
  if(policy.requiredCredentialTitles?.length){let cursor:AcademyCatalogEntry|null=value.entry,agency:string|null=null;for(let depth=0;cursor&&depth<9;depth++){if(cursor.kind==='AGENCY'){agency=cursor.code;break;}cursor=cursor.parentId?await academyCatalogEntry(tx,cursor.parentId):null;}if(!agency)throw new ConflictException('The credential prerequisite requires a published training agency.');required.push(...policy.requiredCredentialTitles.map(title=>({issuer:agency!,title})));}
  if(required.length){await tx.$queryRaw`SELECT "id" FROM "Credential" WHERE "personId"::text=${account.personId} ORDER BY "id" FOR SHARE`;const credentials=await tx.credential.findMany({where:{personId:account.personId},select:{issuer:true,title:true,verificationStatus:true,issuedAt:true,expiresAt:true}}),now=new Date();for(const credential of required)if(!hasTrainingCredential(credentials,credential.issuer,[credential.title],now))throw new ForbiddenException('A current verified prerequisite credential from the required issuer is required.');}
  return value;
}
