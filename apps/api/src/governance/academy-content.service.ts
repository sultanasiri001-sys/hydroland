import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { AcademyCatalogService } from './academy-catalog.service';
import { catalogDefinition, type AcademyDefinition } from './academy-catalog-contract';
import { assertAcademyMedia } from './academy-media-integrity';
import { validateAcademyPdfSafety } from './academy-media-contract';
import { courseSchedulable } from './training-session-policy';
import { Prisma, type AcademyCurriculumVersion, type AcademyLesson, type TrainingEnrollment } from '@prisma/client';
import { DatabaseService } from '../database/database.service';
import { AuditService } from '../audit/audit.service';
import { lockAccountIdentities, requireVerifiedAdmin } from '../admin/admin-authorization';
import { requireCourseCollection } from '../commerce/course-collection';
import { participationTrainingGate } from '../participation/participation-evaluator';
import { AcademyContentError, academyCurriculumHash, academyHash, academyLessonHash, parseAcademyAcknowledgement, parseAcademyCurriculumDraft } from './academy-content-contract';

type Tx = Prisma.TransactionClient;
const lessonSummary = {id:true,sequence:true,title:true,pdfHash:true,mediaAssetId:true,mediaHash:true,contentHash:true} as const;
const versionSummary = {id:true,offerId:true,catalogCourseId:true,catalogHash:true,centerOrganizationId:true,courseCode:true,version:true,title:true,rightsReference:true,rightsValidUntil:true,contentHash:true,state:true,createdByAccountId:true,reviewedByAccountId:true,reviewReference:true,fileSafetyReference:true,reviewedAt:true,revokedAt:true,revokeReason:true,createdAt:true} as const;
const idFormat = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const hashFormat = /^[a-f0-9]{64}$/;

function request(value:unknown, allowed:string[]) {
  if(!value || typeof value!=='object' || Array.isArray(value) || Object.keys(value).some(key=>!allowed.includes(key))) throw new BadRequestException('Invalid academy request.');
  return value as Record<string,unknown>;
}
function digest(value:unknown) {
  if(typeof value!=='string'||!hashFormat.test(value)) throw new BadRequestException('Review the current academy content revision.');
  return value;
}
function reference(value:unknown) {
  if(typeof value!=='string'||value.trim().length<5||value.length>1000||value.includes('\u0000')) throw new BadRequestException('A documented evidence reference is required.');
  return value.trim();
}
function contentRequest<T>(fn:()=>T):T {
  try{return fn();}catch(error){if(error instanceof AcademyContentError)throw new BadRequestException(error.message);throw error;}
}

@Injectable()
export class AcademyContentService {
  constructor(private readonly db:DatabaseService,private readonly audit:AuditService,private readonly catalog:AcademyCatalogService){}

  private deny():never {throw new ForbiddenException('Academy content access denied.');}

  private async centerAccess(tx:Tx,actorId:string,centerId:string) {
    await tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id"::text=${actorId} FOR SHARE`;
    await tx.$queryRaw`SELECT "id" FROM "RoleAssignment" WHERE "accountId"::text=${actorId} AND "role"='DIVE_CENTER' FOR SHARE`;
    await tx.$queryRaw`SELECT "id" FROM "Organization" WHERE "id"::text=${centerId} FOR SHARE`;
    await tx.$queryRaw`SELECT "id" FROM "OrganizationMember" WHERE "accountId"::text=${actorId} AND "organizationId"::text=${centerId} FOR SHARE`;
    const member=await tx.organizationMember.findFirst({where:{accountId:actorId,organizationId:centerId,status:'ACTIVE',role:{in:['OWNER','ADMIN','OPERATOR']},
      organization:{kind:'DIVE_CENTER',status:'ACTIVE'},account:{status:'ACTIVE',emailVerifiedAt:{not:null},roleAssignments:{some:{role:'DIVE_CENTER',status:'ACTIVE'}}}},select:{id:true}});
    if(!member)this.deny();
  }
  public async authorScope(tx:Tx,actorId:string,centerId:string) {
    await lockAccountIdentities(tx,[actorId]);
    const admin=await tx.account.findFirst({where:{id:actorId,status:'ACTIVE',emailVerifiedAt:{not:null},roleAssignments:{some:{role:'ADMIN',status:'ACTIVE'}}},select:{id:true}});
    if(admin){await tx.$queryRaw`SELECT "id" FROM "Organization" WHERE "id"::text=${centerId} FOR SHARE`;if(!await tx.organization.findFirst({where:{id:centerId,kind:'DIVE_CENTER',status:'ACTIVE'},select:{id:true}}))this.deny();return;}
    await this.centerAccess(tx,actorId,centerId);
  }
  public async currentCurriculum(tx:Tx,id:string) {const version=await this.version(tx,id);await this.assertCurrentVersion(tx,version);await this.manifest(tx,version);return version;}
  public async currentPolicy(tx:Tx,version:AcademyCurriculumVersion):Promise<AcademyDefinition> {if(!version.catalogCourseId)return {};if(!version.catalogHash)throw new ConflictException('A reviewed catalog policy is required.');const source=await this.catalog.assertCourseRevision(tx,version.catalogCourseId,version.catalogHash);return catalogDefinition(source.revision.definition);}
  public async learningScope(tx:Tx,actorId:string,enrollmentId:string,exclusive=false) {return (await this.learningAccess(tx,actorId,enrollmentId,exclusive)).version;}
  public async learningLesson(tx:Tx,version:AcademyCurriculumVersion,lessonId:string) {return this.getLesson(tx,version,lessonId);}
  public async learningManifest(tx:Tx,version:AcademyCurriculumVersion) {return this.manifest(tx,version);}
  private async reviewer(tx:Tx,actorId:string) {
    await lockAccountIdentities(tx,[actorId]);
    await requireVerifiedAdmin(tx,actorId);
  }
  private async offer(tx:Tx,offerId:string,exclusive=false) {
    if(exclusive)await tx.$queryRaw`SELECT "id" FROM "StoreCourseOffer" WHERE "id"::text=${offerId} FOR UPDATE`;
    else await tx.$queryRaw`SELECT "id" FROM "StoreCourseOffer" WHERE "id"::text=${offerId} FOR SHARE`;
    const offer=await tx.storeCourseOffer.findUnique({where:{id:offerId},select:{id:true,organizationId:true,courseCode:true,organization:{select:{kind:true,status:true}}}});
    if(!offer||offer.organization.kind!=='DIVE_CENTER'||offer.organization.status!=='ACTIVE')this.deny();
    await tx.$queryRaw`SELECT "id" FROM "Organization" WHERE "id"::text=${offer.organizationId} FOR SHARE`;
    return offer;
  }
  private async version(tx:Tx,id:string,exclusive=false) {
    if(exclusive)await tx.$queryRaw`SELECT "id" FROM "AcademyCurriculumVersion" WHERE "id"=${id} FOR UPDATE`;
    else await tx.$queryRaw`SELECT "id" FROM "AcademyCurriculumVersion" WHERE "id"=${id} FOR SHARE`;
    const row=await tx.academyCurriculumVersion.findUnique({where:{id}});
    if(!row)this.deny();
    return row;
  }
  private async enrollment(tx:Tx,id:string,exclusive=false) {
    if(exclusive)await tx.$queryRaw`SELECT "id" FROM "TrainingEnrollment" WHERE "id"::text=${id} FOR UPDATE`;
    else await tx.$queryRaw`SELECT "id" FROM "TrainingEnrollment" WHERE "id"::text=${id} FOR SHARE`;
    const enrollment=await tx.trainingEnrollment.findUnique({where:{id}});
    if(!enrollment||!enrollment.centerOrganizationId||!enrollment.storeCourseOfferId)this.deny();
    return enrollment;
  }
  private async openRecord(tx:Tx,enrollment:TrainingEnrollment) {
    await tx.$queryRaw`SELECT "id" FROM "TrainingRecord" WHERE "enrollmentId"::text=${enrollment.id} FOR SHARE`;
    const record=await tx.trainingRecord.findUnique({where:{enrollmentId:enrollment.id},select:{status:true,certificate:{select:{id:true}}}});
    if(!courseSchedulable({...enrollment,record}))throw new ForbiddenException('The original training record is closed or suspended.');
  }
  private async assertCurrentVersion(tx:Tx,version:AcademyCurriculumVersion,enrollment?:TrainingEnrollment) {
    if(version.state!=='PUBLISHED'||version.rightsValidUntil<=new Date()||!version.reviewedByAccountId||version.reviewedByAccountId===version.createdByAccountId)throw new ConflictException('Academy content is not currently published with valid reviewed rights.');
    await tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id"::text IN (${version.createdByAccountId},${version.reviewedByAccountId}) ORDER BY "id" FOR SHARE`;
    const identities=await tx.account.findMany({where:{id:{in:[version.createdByAccountId,version.reviewedByAccountId]}},select:{personId:true}});
    if(identities.length!==2||identities[0].personId===identities[1].personId)throw new ConflictException('Independent academy review is required.');
    const offer=await this.offer(tx,version.offerId);
    if(offer.organizationId!==version.centerOrganizationId||offer.courseCode!==version.courseCode)this.deny();
    if(version.catalogCourseId){if(!version.catalogHash)throw new ConflictException('Catalog policy binding is missing.');await this.catalog.assertCourseRevision(tx,version.catalogCourseId,version.catalogHash);}
    const media=await tx.academyLesson.findMany({where:{curriculumVersionId:version.id,mediaAssetId:{not:null}},select:{mediaAssetId:true,mediaHash:true}});
    for(const lesson of media){if(!version.catalogCourseId||!lesson.mediaHash)throw new ConflictException('A catalog course and media source are required.');await assertAcademyMedia(tx,lesson.mediaAssetId!,version.centerOrganizationId,lesson.mediaHash,version.catalogCourseId);}
    if(enrollment&&(enrollment.storeCourseOfferId!==version.offerId||enrollment.centerOrganizationId!==version.centerOrganizationId||enrollment.courseCode!==version.courseCode))this.deny();
  }
  private verifyLesson(lesson:AcademyLesson) {
    if((lesson.pdfBytes?academyHash(lesson.pdfBytes):null)!==lesson.pdfHash||academyLessonHash(lesson)!==lesson.contentHash)throw new ConflictException('Academy lesson integrity check failed.');
  }
  private async manifest(tx:Tx,version:AcademyCurriculumVersion) {
    const lessons=await tx.academyLesson.findMany({where:{curriculumVersionId:version.id},select:lessonSummary,orderBy:{sequence:'asc'}});
    if(!lessons.length||lessons.some((lesson,i)=>lesson.sequence!==i+1)||academyCurriculumHash({...version,lessons})!==version.contentHash)throw new ConflictException('Academy curriculum integrity check failed.');
    return lessons;
  }
  async draft(actorId:string,offerId:string,input:unknown) {
    const {requestId,catalogCourseId,...body}=request(input,['requestId','catalogCourseId','title','rightsReference','rightsValidUntil','lessons']);
    if(typeof requestId!=='string'||!idFormat.test(requestId))throw new BadRequestException('A UUID request identifier is required.');
    const draft=contentRequest(()=>parseAcademyCurriculumDraft(body));
    for(const lesson of draft.lessons)if(lesson.pdfBytes)await validateAcademyPdfSafety(lesson.pdfBytes);
    const work=async(tx:Tx)=>{
      const offer=await this.offer(tx,offerId,true);
      await this.authorScope(tx,actorId,offer.organizationId);
      const catalogEntry=await tx.academyCatalogEntry.findUnique({where:{offerId}});
      if(catalogCourseId!==undefined&&catalogCourseId!==catalogEntry?.id)throw new BadRequestException('The original offering does not match the catalog course.');
      const catalogSource=catalogEntry?await this.catalog.assertPublished(tx,catalogEntry.id):null;
      const resolved={...draft,catalogCourseId:catalogEntry?.id??null,catalogHash:catalogSource?.revision.contentHash??null};resolved.contentHash=academyCurriculumHash(resolved);
      for(const lesson of resolved.lessons){if(lesson.mediaAssetId){if(!resolved.catalogCourseId)throw new BadRequestException('Private library media requires a catalog course.');await assertAcademyMedia(tx,lesson.mediaAssetId,offer.organizationId,lesson.mediaHash!,resolved.catalogCourseId);}}
      const previous=await tx.academyCurriculumVersion.findUnique({where:{id:requestId},select:versionSummary});
      if(previous){
        if(previous.offerId!==offerId||previous.createdByAccountId!==actorId||previous.contentHash!==resolved.contentHash)throw new ConflictException('Academy request identifier already used.');
        return previous;
      }
      const latest=await tx.academyCurriculumVersion.findFirst({where:{offerId},orderBy:{version:'desc'},select:{version:true}});
      const {lessons,...fields}=resolved;
      const row=await tx.academyCurriculumVersion.create({data:{id:requestId,offerId,centerOrganizationId:offer.organizationId,courseCode:offer.courseCode,
        version:(latest?.version??0)+1,createdByAccountId:actorId,...fields,
        lessons:{create:lessons.map(lesson=>({...lesson,id:randomUUID(),pdfBytes:lesson.pdfBytes?Uint8Array.from(lesson.pdfBytes):null}))}},select:versionSummary});
      await this.audit.record({actorId,action:'academy.curriculum_drafted',resource:'AcademyCurriculumVersion',resourceId:row.id,metadata:{offerId,centerOrganizationId:offer.organizationId,contentHash:row.contentHash}},tx);
      return row;
    };
    try{return await this.db.serializable(work);}catch(error){if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==='P2002')return this.db.serializable(work);throw error;}
  }
  async centerList(actorId:string,offerId:string) {
    return this.db.serializable(async tx=>{
      const offer=await this.offer(tx,offerId);
      await this.authorScope(tx,actorId,offer.organizationId);
      return tx.academyCurriculumVersion.findMany({where:{offerId,centerOrganizationId:offer.organizationId},select:versionSummary,orderBy:{version:'desc'},take:100});
    });
  }
  async reviewQueue(actorId:string) {
    return this.db.serializable(async tx=>{
      await this.reviewer(tx,actorId);
      return tx.academyCurriculumVersion.findMany({where:{state:'DRAFT'},select:versionSummary,orderBy:[{createdAt:'asc'},{id:'asc'}],take:100});
    });
  }
  private async previewScope(tx:Tx,actorId:string,versionId:string,review:boolean) {
    if(review)await this.reviewer(tx,actorId);
    const version=await this.version(tx,versionId);
    if(!review)await this.authorScope(tx,actorId,version.centerOrganizationId);
    return version;
  }
  async preview(actorId:string,versionId:string,review:boolean) {
    return this.db.serializable(async tx=>{
      const version=await this.previewScope(tx,actorId,versionId,review);
      const lessons=await this.manifest(tx,version);
      return {id:version.id,offerId:version.offerId,centerOrganizationId:version.centerOrganizationId,courseCode:version.courseCode,catalogCourseId:version.catalogCourseId,title:version.title,version:version.version,state:version.state,contentHash:version.contentHash,rightsReference:version.rightsReference,rightsValidUntil:version.rightsValidUntil,lessons};
    });
  }
  private async getLesson(tx:Tx,version:AcademyCurriculumVersion,lessonId:string) {
    const lessons=await this.manifest(tx,version);
    if(!lessons.some(item=>item.id===lessonId))this.deny();
    const lesson=await tx.academyLesson.findFirst({where:{id:lessonId,curriculumVersionId:version.id}});
    if(!lesson)this.deny();
    this.verifyLesson(lesson);
    return lesson;
  }
  private safeLesson(lesson:AcademyLesson,mediaMimeType:string|null=null) {
    return {id:lesson.id,sequence:lesson.sequence,title:lesson.title,text:lesson.text,hasPdf:Boolean(lesson.pdfBytes),mediaAssetId:lesson.mediaAssetId,mediaHash:lesson.mediaHash,hasMedia:Boolean(lesson.mediaAssetId),mediaMimeType,contentHash:lesson.contentHash};
  }
  async previewLesson(actorId:string,versionId:string,lessonId:string,review:boolean,pdf=false) {
    return this.db.serializable(async tx=>{
      const version=await this.previewScope(tx,actorId,versionId,review);
      const lesson=await this.getLesson(tx,version,lessonId);
      if(pdf){if(!lesson.pdfBytes)throw new NotFoundException('PDF not found.');return Buffer.from(lesson.pdfBytes);}
      const media=lesson.mediaAssetId?await assertAcademyMedia(tx,lesson.mediaAssetId,version.centerOrganizationId,lesson.mediaHash!,version.catalogCourseId??undefined):null;
      return this.safeLesson(lesson,media?.mimeType??null);
    });
  }
  async decide(actorId:string,versionId:string,input:unknown) {
    const body=request(input,['outcome','expectedContentHash','reviewed','reviewReference','fileSafetyReference']);
    if(!['PUBLISH','REVOKE','ARCHIVE'].includes(String(body.outcome))||body.reviewed!==true)throw new BadRequestException('Explicit independent content review is required.');
    const expected=digest(body.expectedContentHash),evidence=reference(body.reviewReference);
    return this.db.serializable(async tx=>{
      await this.reviewer(tx,actorId);
      const row=await this.version(tx,versionId,true);
      await tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id"::text=${row.createdByAccountId} FOR SHARE`;
      const identities=await tx.account.findMany({where:{id:{in:[actorId,row.createdByAccountId]}},select:{id:true,personId:true}}),reviewerPerson=identities.find(a=>a.id===actorId)?.personId,authorPerson=identities.find(a=>a.id===row.createdByAccountId)?.personId;
      if(!reviewerPerson||!authorPerson||reviewerPerson===authorPerson)throw new ForbiddenException('Independent academy review is required.');
      await tx.$queryRaw`SELECT "id" FROM "OrganizationMember" WHERE "organizationId"::text=${row.centerOrganizationId} AND "accountId"::text=${actorId} FOR SHARE`;
      const membership=await tx.organizationMember.findFirst({where:{organizationId:row.centerOrganizationId,accountId:actorId,status:'ACTIVE',role:{in:['OWNER','ADMIN','OPERATOR']}},select:{id:true}});
      if(membership)throw new ForbiddenException('The center cannot approve its own content.');
      if(row.contentHash!==expected)throw new ConflictException('Academy content revision changed.');
      if(row.state==='ARCHIVED')throw new ConflictException('The curriculum is already archived.');
      const now=new Date();
      if(body.outcome==='REVOKE'||body.outcome==='ARCHIVE'){
        if(body.outcome==='REVOKE'&&row.state!=='PUBLISHED')throw new ConflictException('Only a published curriculum can be revoked.');
        if(body.fileSafetyReference!==undefined)throw new BadRequestException('Unexpected file safety reference.');
        const result=await tx.academyCurriculumVersion.update({where:{id:versionId},data:{state:body.outcome==='ARCHIVE'?'ARCHIVED':'REVOKED',reviewedByAccountId:row.reviewedByAccountId??actorId,reviewReference:row.reviewReference??evidence,reviewedAt:row.reviewedAt??now,revokedByAccountId:actorId,revokedAt:now,revokeReason:evidence},select:versionSummary});
        await this.audit.record({actorId,action:body.outcome==='ARCHIVE'?'academy.curriculum_archived':'academy.curriculum_revoked',resource:'AcademyCurriculumVersion',resourceId:versionId,metadata:{contentHash:expected}},tx);
        return result;
      }
      if(row.state!=='DRAFT'||row.rightsValidUntil<=now)throw new ConflictException('Only a current draft with unexpired rights can be published.');
      if(row.catalogCourseId){const source=await this.catalog.assertPublished(tx,row.catalogCourseId);if(source.revision.contentHash!==row.catalogHash)throw new ConflictException('The course policy changed after this draft. Create a new reviewed curriculum version.');}
      const offer=await this.offer(tx,row.offerId);
      if(offer.organizationId!==row.centerOrganizationId||offer.courseCode!==row.courseCode)this.deny();
      const summaries=await this.manifest(tx,row);
      const lessons=await tx.academyLesson.findMany({where:{curriculumVersionId:row.id},orderBy:{sequence:'asc'}});
      if(lessons.length!==summaries.length)throw new ConflictException('Academy lesson count changed.');
      for(const lesson of lessons){this.verifyLesson(lesson);if(lesson.mediaAssetId){if(!row.catalogCourseId)throw new ConflictException('A catalog course is required for private library content.');await assertAcademyMedia(tx,lesson.mediaAssetId,row.centerOrganizationId,lesson.mediaHash!,row.catalogCourseId);}}
      const fileSafetyReference=lessons.some(item=>item.pdfBytes)?reference(body.fileSafetyReference):null;
      if(!fileSafetyReference&&body.fileSafetyReference!==undefined)throw new BadRequestException('Unexpected file safety reference.');
      const result=await tx.academyCurriculumVersion.update({where:{id:versionId},data:{state:'PUBLISHED',reviewedByAccountId:actorId,reviewReference:evidence,fileSafetyReference,reviewedAt:now},select:versionSummary});
      await this.audit.record({actorId,action:'academy.curriculum_published',resource:'AcademyCurriculumVersion',resourceId:versionId,metadata:{contentHash:expected,hasPdf:Boolean(fileSafetyReference)}},tx);
      return result;
    });
  }
  async bind(actorId:string,enrollmentId:string,input:unknown) {
    const body=request(input,['curriculumVersionId','expectedContentHash']);
    const expected=digest(body.expectedContentHash),versionId=body.curriculumVersionId;
    if(typeof versionId!=='string'||!idFormat.test(versionId))throw new BadRequestException('A curriculum version is required.');
    return this.db.serializable(async tx=>{
      const enrollment=await this.enrollment(tx,enrollmentId,true);
      await this.authorScope(tx,actorId,enrollment.centerOrganizationId!);
      if(enrollment.status!=='ACTIVE')throw new ConflictException('An active enrollment is required.');
      await this.openRecord(tx,enrollment);
      const version=await this.version(tx,versionId);
      await this.assertCurrentVersion(tx,version,enrollment);
      if(version.catalogCourseId){const current=await this.catalog.assertPublished(tx,version.catalogCourseId);if(current.revision.contentHash!==version.catalogHash)throw new ConflictException('Select a curriculum approved under the current course policy.');await this.catalog.assertLearner(tx,version.catalogCourseId,enrollment.studentAccountId,version.catalogHash!);}
      if(version.contentHash!==expected)throw new ConflictException('Academy content revision changed.');
      await this.manifest(tx,version);
      await requireCourseCollection(tx,enrollment);
      await participationTrainingGate(tx,enrollment.id);
      const existing=await tx.academyEnrollmentBinding.findUnique({where:{enrollmentId}});
      if(existing){
        if(existing.curriculumVersionId!==version.id)throw new ConflictException('Existing curriculum binding is immutable; a reviewed replacement flow is required.');
        return {enrollmentId,curriculumVersionId:version.id,replayed:true};
      }
      await tx.academyEnrollmentBinding.create({data:{enrollmentId,curriculumVersionId:version.id,boundByAccountId:actorId}});
      await this.audit.record({actorId,action:'academy.curriculum_bound',resource:'AcademyEnrollmentBinding',resourceId:enrollmentId,metadata:{curriculumVersionId:version.id,contentHash:expected}},tx);
      return {enrollmentId,curriculumVersionId:version.id,replayed:false};
    });
  }
  public async learningAccess(tx:Tx,actorId:string,enrollmentId:string,exclusive=false) {
    await tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id"::text=${actorId} FOR SHARE`;
    if(!await tx.account.findFirst({where:{id:actorId,status:'ACTIVE',emailVerifiedAt:{not:null}},select:{id:true}}))this.deny();
    const enrollment=await this.enrollment(tx,enrollmentId,exclusive);
    if(enrollment.studentAccountId!==actorId)this.deny();
    if(enrollment.status!=='ACTIVE')throw new ForbiddenException('Academy access requires an active enrollment.');
    await this.openRecord(tx,enrollment);
    const binding=await tx.academyEnrollmentBinding.findUnique({where:{enrollmentId}});
    if(!binding)throw new NotFoundException('No curriculum is assigned to this enrollment.');
    const version=await this.version(tx,binding.curriculumVersionId);
    await this.assertCurrentVersion(tx,version,enrollment);
    await this.manifest(tx,version);
    if(version.catalogCourseId)await this.catalog.assertLearner(tx,version.catalogCourseId,actorId,version.catalogHash!);
    await requireCourseCollection(tx,enrollment);
    await participationTrainingGate(tx,enrollmentId);
    return {version,enrollment,binding};
  }
  private async studentScope(tx:Tx,actorId:string,enrollmentId:string,exclusive=false){return (await this.learningAccess(tx,actorId,enrollmentId,exclusive)).version;}
  async studentList(actorId:string,enrollmentId:string) {
    return this.db.serializable(async tx=>{
      const version=await this.studentScope(tx,actorId,enrollmentId);
      const lessons=await this.manifest(tx,version);
      const receipts=await tx.academyLessonAcknowledgement.findMany({where:{enrollmentId,studentAccountId:actorId},select:{lessonId:true,contentHash:true,acknowledgedAt:true}});
      return {enrollmentId,curriculumVersionId:version.id,title:version.title,version:version.version,lessons:lessons.map(lesson=>({
        id:lesson.id,sequence:lesson.sequence,title:lesson.title,hasPdf:Boolean(lesson.pdfHash),hasMedia:Boolean(lesson.mediaAssetId),mediaAssetId:lesson.mediaAssetId,mediaHash:lesson.mediaHash,contentHash:lesson.contentHash,
        acknowledgedAt:receipts.find(item=>item.lessonId===lesson.id&&item.contentHash===lesson.contentHash)?.acknowledgedAt??null
      }))};
    });
  }
  async studentLesson(actorId:string,enrollmentId:string,lessonId:string,pdf=false) {
    return this.db.serializable(async tx=>{
      const version=await this.studentScope(tx,actorId,enrollmentId);
      const lesson=await this.getLesson(tx,version,lessonId);
      if(pdf){if(!lesson.pdfBytes)throw new NotFoundException('PDF not found.');return Buffer.from(lesson.pdfBytes);}
      const media=lesson.mediaAssetId?await assertAcademyMedia(tx,lesson.mediaAssetId,version.centerOrganizationId,lesson.mediaHash!,version.catalogCourseId??undefined):null;
      return this.safeLesson(lesson,media?.mimeType??null);
    });
  }
  async acknowledge(actorId:string,enrollmentId:string,lessonId:string,input:unknown) {
    const expected=contentRequest(()=>parseAcademyAcknowledgement(input));
    return this.db.serializable(async tx=>{
      const version=await this.studentScope(tx,actorId,enrollmentId,true);
      const lesson=await this.getLesson(tx,version,lessonId);
      if(lesson.contentHash!==expected)throw new ConflictException('Academy lesson revision changed.');
      const inserted=await tx.academyLessonAcknowledgement.createMany({data:[{id:randomUUID(),enrollmentId,lessonId,studentAccountId:actorId,contentHash:expected}],skipDuplicates:true});
      const receipt=await tx.academyLessonAcknowledgement.findUniqueOrThrow({where:{enrollmentId_lessonId:{enrollmentId,lessonId}}});
      if(receipt.studentAccountId!==actorId||receipt.contentHash!==expected)throw new ConflictException('Academy acknowledgement does not match the current lesson.');
      if(inserted.count===1)await this.audit.record({actorId,action:'academy.lesson_acknowledged',resource:'AcademyLessonAcknowledgement',resourceId:receipt.id,metadata:{enrollmentId,lessonId,contentHash:expected}},tx);
      // No changes to TrainingRecord, TrainingSkill, TrainingSession, TrainingEnrollment,
      // certificate or financial state. A reading acknowledgement is not competence.
      return {enrollmentId,lessonId,contentHash:expected,acknowledgedAt:receipt.acknowledgedAt,replayed:inserted.count===0};
    });
  }
}
