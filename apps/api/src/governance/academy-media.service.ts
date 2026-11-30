import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash } from 'node:crypto';
import { DatabaseService } from '../database/database.service';
import { AuditService } from '../audit/audit.service';
import { lockAccountIdentities, requireVerifiedAdmin } from '../admin/admin-authorization';
import { AcademyContentService } from './academy-content.service';
import { AcademyCatalogService } from './academy-catalog.service';
import { academyMediaId, academyMediaObject, academyMediaText, parseAcademyMediaUpload } from './academy-media-contract';
import { assertAcademyMedia } from './academy-media-integrity';

type Tx=Prisma.TransactionClient;
const summary={id:true,centerOrganizationId:true,catalogAgencyId:true,title:true,originalName:true,mimeType:true,byteSize:true,contentHash:true,
  rightsReference:true,rightsValidUntil:true,state:true,revision:true,createdByAccountId:true,reviewedByAccountId:true,
  reviewReference:true,fileSafetyReference:true,reviewedAt:true,revokedAt:true,revokeReason:true,createdAt:true,updatedAt:true} as const;

@Injectable()
export class AcademyMediaService {
  constructor(private readonly db:DatabaseService,private readonly audit:AuditService,private readonly content:AcademyContentService,private readonly catalog:AcademyCatalogService){}
  private async manager(tx:Tx,actorId:string,centerId?:string){
    await tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id"::text=${actorId} FOR SHARE`;
    await tx.$queryRaw`SELECT "id" FROM "RoleAssignment" WHERE "accountId"::text=${actorId} ORDER BY "id" FOR SHARE`;
    const actor=await tx.account.findFirst({where:{id:actorId,status:'ACTIVE',emailVerifiedAt:{not:null}},select:{id:true,personId:true}});
    if(!actor)throw new ForbiddenException('Academy media access denied.');
    const admin=await tx.roleAssignment.findFirst({where:{accountId:actorId,role:'ADMIN',status:'ACTIVE'},select:{id:true}});
    if(centerId){
      await tx.$queryRaw`SELECT "id" FROM "Organization" WHERE "id"::text=${centerId} FOR SHARE`;
      const center=await tx.organization.findFirst({where:{id:centerId,kind:'DIVE_CENTER',status:'ACTIVE'},select:{id:true}});
      if(!center)throw new ForbiddenException('Academy media center is unavailable.');
    }
    if(admin)return {actor,admin:true};
    if(!centerId)throw new ForbiddenException('Choose an authorized academy center.');
    await tx.$queryRaw`SELECT "id" FROM "OrganizationMember" WHERE "organizationId"::text=${centerId} AND "accountId"::text=${actorId} FOR SHARE`;
    const membership=await tx.organizationMember.findFirst({where:{organizationId:centerId,accountId:actorId,status:'ACTIVE',role:{in:['OWNER','ADMIN','OPERATOR']},
      account:{roleAssignments:{some:{role:'DIVE_CENTER',status:'ACTIVE'}}}},select:{id:true}});
    if(!membership)throw new ForbiddenException('Academy media access denied.');
    return {actor,admin:false};
  }
  async list(actorId:string,query:Record<string,unknown>){
    const input=academyMediaObject(query,['centerOrganizationId','beforeId']);
    const centerId=input.centerOrganizationId===undefined?undefined:academyMediaId(input.centerOrganizationId);
    const beforeId=input.beforeId===undefined?undefined:academyMediaId(input.beforeId);
    return this.db.serializable(async tx=>{
      await this.manager(tx,actorId,centerId);
      const where={...(centerId?{centerOrganizationId:centerId}:{}),...(beforeId?{id:{lt:beforeId}}:{})};
      if(beforeId&&!await tx.academyMediaAsset.findFirst({where:{id:beforeId,...(centerId?{centerOrganizationId:centerId}:{})},select:{id:true}}))
        throw new BadRequestException('Invalid media page cursor.');
      const rows=await tx.academyMediaAsset.findMany({where,select:summary,orderBy:{id:'desc'},take:101});
      const items=rows.slice(0,100);
      return {items,nextCursor:rows.length>100?items[99].id:null,maxBytes:8*1024*1024};
    });
  }
  async upload(actorId:string,input:unknown){
    const metadata=academyMediaObject(input,['requestId','centerOrganizationId','catalogAgencyId','title','originalName','mimeType','base64','rightsReference','rightsValidUntil']);
    const centerId=academyMediaId(metadata.centerOrganizationId);
    await this.db.serializable(tx=>this.manager(tx,actorId,centerId));
    const file=await parseAcademyMediaUpload(input);
    const work=async(tx:Tx)=>{
      await this.manager(tx,actorId,file.centerOrganizationId);
      const agency=await this.catalog.assertPublished(tx,file.catalogAgencyId);
      if(agency.entry.kind!=='AGENCY')throw new BadRequestException('Select a published training agency for these rights.');
      const existing=await tx.academyMediaAsset.findUnique({where:{id:file.id},select:summary});
      if(existing){
        if(existing.createdByAccountId!==actorId||existing.centerOrganizationId!==file.centerOrganizationId||existing.catalogAgencyId!==file.catalogAgencyId||
          existing.contentHash!==file.contentHash||existing.title!==file.title||existing.originalName!==file.originalName||
          existing.mimeType!==file.mimeType||existing.rightsReference!==file.rightsReference||existing.rightsValidUntil.getTime()!==file.rightsValidUntil.getTime())
          throw new ConflictException('This upload identifier belongs to another media request.');
        return {...existing,replayed:true};
      }
      const row=await tx.academyMediaAsset.create({data:{...file,createdByAccountId:actorId},select:summary});
      await this.audit.record({actorId,action:'academy.media_drafted',resource:'AcademyMediaAsset',resourceId:row.id,
        metadata:{centerOrganizationId:row.centerOrganizationId,contentHash:row.contentHash,mimeType:row.mimeType,byteSize:row.byteSize}},tx);
      return {...row,replayed:false};
    };
    try{return await this.db.serializable(work);}catch(error){
      if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==='P2002')return this.db.serializable(work);
      throw error;
    }
  }
  async decision(actorId:string,idValue:string,input:unknown){
    const id=academyMediaId(idValue),body=academyMediaObject(input,['outcome','expectedRevision','expectedContentHash','reviewed','reviewReference','fileSafetyReference']);
    if(!['PUBLISH','REVOKE','ARCHIVE'].includes(String(body.outcome))||body.reviewed!==true||
      !Number.isSafeInteger(body.expectedRevision)||Number(body.expectedRevision)<1||typeof body.expectedContentHash!=='string'||!/^[a-f0-9]{64}$/.test(body.expectedContentHash))
      throw new BadRequestException('Review the current media revision and confirm the decision.');
    const evidence=academyMediaText(body.reviewReference,'review evidence',5,1000);
    return this.db.serializable(async tx=>{
      const original=await tx.academyMediaAsset.findUnique({where:{id},select:{createdByAccountId:true}});
      if(!original)throw new NotFoundException('Academy media not found.');
      await lockAccountIdentities(tx,[actorId,original.createdByAccountId]);
      const reviewer=await requireVerifiedAdmin(tx,actorId);
      await tx.$queryRaw`SELECT "id" FROM "AcademyMediaAsset" WHERE "id"=${id} FOR UPDATE`;
      const row=await tx.academyMediaAsset.findUniqueOrThrow({where:{id}});
      if(row.revision!==body.expectedRevision||row.contentHash!==body.expectedContentHash||row.byteSize!==row.bytes.length||
        createHash('sha256').update(row.bytes).digest('hex')!==row.contentHash)
        throw new ConflictException('Academy media changed; review its current revision.');
      if(body.outcome==='PUBLISH'){
        const author=await tx.account.findUniqueOrThrow({where:{id:row.createdByAccountId},select:{personId:true}});
        await tx.$queryRaw`SELECT "id" FROM "OrganizationMember" WHERE "organizationId"::text=${row.centerOrganizationId} AND "accountId"::text=${actorId} FOR SHARE`;
        const ownsCenter=await tx.organizationMember.findFirst({where:{organizationId:row.centerOrganizationId,accountId:actorId,status:'ACTIVE',role:{in:['OWNER','ADMIN','OPERATOR']}},select:{id:true}});
        if(reviewer.personId===author.personId||ownsCenter)throw new ForbiddenException('An independent person outside the authoring center must review academy media.');
        await this.manager(tx,actorId,row.centerOrganizationId);
        const agency=await this.catalog.assertPublished(tx,row.catalogAgencyId);
        if(agency.entry.kind!=='AGENCY')throw new ConflictException('Select the published training agency for these rights.');
        if(row.state!=='DRAFT'||row.rightsValidUntil<=new Date())throw new ConflictException('Only a current media draft can be published.');
        const fileSafetyReference=academyMediaText(body.fileSafetyReference,'file safety evidence',5,1000);
        const result=await tx.academyMediaAsset.update({where:{id},data:{state:'PUBLISHED',revision:{increment:1},reviewedByAccountId:actorId,
          reviewedAt:new Date(),reviewReference:evidence,fileSafetyReference},select:summary});
        await this.audit.record({actorId,action:'academy.media_published',resource:'AcademyMediaAsset',resourceId:id,metadata:{contentHash:row.contentHash,revision:result.revision}},tx);
        return result;
      }
      if(body.fileSafetyReference!==undefined)throw new BadRequestException('Unexpected file safety evidence.');
      if(row.state==='ARCHIVED'||(body.outcome==='REVOKE'&&row.state!=='PUBLISHED'))throw new ConflictException('This media cannot make that transition.');
      const result=await tx.academyMediaAsset.update({where:{id},data:{state:body.outcome==='ARCHIVE'?'ARCHIVED':'REVOKED',
        revision:{increment:1},revokedAt:new Date(),revokeReason:evidence},select:summary});
      await this.audit.record({actorId,action:body.outcome==='ARCHIVE'?'academy.media_archived':'academy.media_revoked',
        resource:'AcademyMediaAsset',resourceId:id,metadata:{contentHash:row.contentHash,revision:result.revision}},tx);
      return result;
    });
  }
  async preview(actorId:string,idValue:string){
    const id=academyMediaId(idValue);
    return this.db.serializable(async tx=>{
      const scope=await tx.academyMediaAsset.findUnique({where:{id},select:{centerOrganizationId:true}});
      if(!scope)throw new NotFoundException('Academy media not found.');
      await this.manager(tx,actorId,scope.centerOrganizationId);
      await tx.$queryRaw`SELECT "id" FROM "AcademyMediaAsset" WHERE "id"=${id} FOR SHARE`;
      const row=await tx.academyMediaAsset.findUnique({where:{id}});
      if(!row)throw new NotFoundException('Academy media not found.');
      if(row.centerOrganizationId!==scope.centerOrganizationId)throw new ConflictException('Academy media scope changed.');
      if(row.byteSize!==row.bytes.length||createHash('sha256').update(row.bytes).digest('hex')!==row.contentHash)
        throw new ConflictException('Academy media integrity check failed.');
      await this.audit.record({actorId,action:'academy.media_accessed',resource:'AcademyMediaAsset',resourceId:id,
        metadata:{mode:'MANAGER_PREVIEW',contentHash:row.contentHash}},tx);
      return {bytes:Buffer.from(row.bytes),mimeType:row.mimeType,originalName:row.originalName};
    });
  }
  async learner(actorId:string,enrollmentId:string,lessonId:string){
    return this.db.serializable(async tx=>{
      const scope=await this.content.learningAccess(tx,actorId,enrollmentId);
      const lesson=await this.content.learningLesson(tx,scope.version,lessonId);
      if(!lesson.mediaAssetId||!lesson.mediaHash)throw new NotFoundException('This lesson has no library media.');
      const asset=await assertAcademyMedia(tx,lesson.mediaAssetId,scope.version.centerOrganizationId,lesson.mediaHash,scope.version.catalogCourseId);
      await this.audit.record({actorId,action:'academy.media_accessed',resource:'AcademyMediaAsset',resourceId:asset.id,
        metadata:{mode:'ENROLLED_LEARNER',enrollmentId,lessonId,contentHash:asset.contentHash}},tx);
      return {bytes:Buffer.from(asset.bytes),mimeType:asset.mimeType,originalName:asset.originalName};
    });
  }
}
