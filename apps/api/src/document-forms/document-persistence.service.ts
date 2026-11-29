import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DocumentTemplate, ManagedDocumentStatus, Prisma } from '@prisma/client';
import { createHash, randomUUID } from 'node:crypto';
import { PDFDocument } from 'pdf-lib';
import { DatabaseService } from '../database/database.service';
import { DocumentAuthorizationService } from './document-authorization.service';
import { COOPERATION_CODE } from './cooperation-contract.domain';
import { isLibraryCode, LIBRARY_PREFIX } from './contract-library.domain';
import { DOCUMENT_DEPARTMENTS } from './document-form.domain';
import { templateObject, templateText, templateFields, assertCompatibleTemplateFields, CUSTOM_TEMPLATE_PREFIX, isCustomTemplateCode } from './document-template-input';
import { validateDocumentPayload } from './document-payload';
import { PlatformDocumentSourceService } from './platform-document-source.service';
import { PLATFORM_SOURCE_KEY, sourceDigest } from './platform-document-source.domain';
import { assertNotParticipationSource, genericDocumentTemplateWhere } from '../participation/participation-privacy';

type Field={key:string;labelAr:string;labelEn:string;type:string;required:boolean;options?:string[];contentAr?:string;contentEn?:string};
@Injectable()
export class DocumentPersistenceService {
  constructor(private readonly db: DatabaseService, private readonly authz: DocumentAuthorizationService, private readonly sources: PlatformDocumentSourceService) {}

  private customContentHash(template:DocumentTemplate,payload:Record<string,unknown>){
    // Fixed acknowledgment/waiver text is part of the signed content, even
    // though it is not an answer field in the document payload.
    return 'sha256:'+sourceDigest({templateId:template.id,templateVersion:template.version,
      definition:{department:template.department,titleAr:template.titleAr,titleEn:template.titleEn,printable:template.printable,fields:template.fields},payload});
  }

  private async auditCustomTemplate(tx:Prisma.TransactionClient,accountId:string,template:DocumentTemplate,previous?:DocumentTemplate){
    const actor=await tx.account.findUniqueOrThrow({where:{id:accountId},select:{personId:true}});
    const schemaHash='sha256:'+sourceDigest({department:template.department,titleAr:template.titleAr,titleEn:template.titleEn,printable:template.printable,fields:template.fields});
    await tx.auditEvent.create({data:{actorId:actor.personId,action:previous?'DOCUMENT_CUSTOM_TEMPLATE_PUBLISHED':'DOCUMENT_CUSTOM_TEMPLATE_CREATED',resource:'DocumentTemplate',resourceId:template.id,
      metadata:{schemaVersion:1,actorAccountId:accountId,organizationId:template.organizationId,templateId:template.id,code:template.code,templateVersion:template.version,schemaHash,previousTemplateId:previous?.id??null,previousVersion:previous?.version??null}}});
  }

  private clientPayload(payload:unknown) {
    if(!payload||typeof payload!=='object'||Array.isArray(payload)||![Object.prototype,null].includes(Object.getPrototypeOf(payload))||Object.hasOwn(payload,PLATFORM_SOURCE_KEY))throw new BadRequestException('تختار مراجع المصدر فقط؛ بياناته تُقرأ من المنصة ولا يقبل إدخال نسخة منها.');
  }

  async addAttachment(accountId:string,id:string,input:{filename?:unknown;mimeType?:unknown;base64?:unknown}){
    const document=await this.db.managedDocument.findUnique({where:{id},select:{id:true,organizationId:true,status:true,template:{select:{code:true}}}});
    if(!document)throw new NotFoundException('Document not found.');
    assertNotParticipationSource(document.template.code);
    await this.authz.assert(accountId,document.organizationId,'REVISE');
    if(document.status!=='DRAFT')throw new ConflictException('أرفق ملفات PDF بالمسودة قبل إرسالها للاعتماد؛ السجلات المعتمدة غير قابلة للتعديل.');
    if(input?.mimeType!=='application/pdf'||typeof input?.base64!=='string'||input.base64.length>14_000_000)throw new BadRequestException('ارفع ملف PDF لا يتجاوز 10 ميغابايت.');
    const bytes=Buffer.from(input.base64,'base64');
    if(!bytes.length||bytes.length>10_000_000||bytes.subarray(0,5).toString('ascii')!=='%PDF-')throw new BadRequestException('محتوى الملف لا يطابق ملف PDF صالحًا أو يتجاوز الحد المسموح.');
    try{await PDFDocument.load(bytes,{updateMetadata:false});}catch{throw new BadRequestException('تعذر قراءة ملف PDF؛ تحقق من سلامة الملف.');}
    const rawName=typeof input.filename==='string'?input.filename.trim():'';
    const filename=(rawName||'attachment.pdf').replace(/[\\/\u0000-\u001f\u007f]/g,'_').slice(0,180);
    if(!filename.toLowerCase().endsWith('.pdf'))throw new BadRequestException('يجب أن يكون امتداد الملف PDF.');
    const sha256=createHash('sha256').update(bytes).digest('hex');
    return this.db.serializable(async tx=>{
      await this.authz.assert(accountId,document.organizationId,'REVISE',tx);
      const current=await tx.managedDocument.findUnique({where:{id},select:{organizationId:true,status:true,template:{select:{code:true}}}});
      if(!current||current.organizationId!==document.organizationId)throw new NotFoundException('Document not found.');
      assertNotParticipationSource(current.template.code);
      if(current.status!=='DRAFT')throw new ConflictException('أرفق ملفات PDF بالمسودة قبل إرسالها للاعتماد؛ السجلات المعتمدة غير قابلة للتعديل.');
      return tx.managedDocumentAttachment.upsert({
        where:{documentId_sha256:{documentId:id,sha256}},
        create:{documentId:id,organizationId:document.organizationId,uploadedByAccountId:accountId,filename,mimeType:'application/pdf',byteSize:bytes.length,sha256,content:new Uint8Array(bytes)},
        update:{},
        select:{id:true,documentId:true,filename:true,mimeType:true,byteSize:true,sha256:true,createdAt:true},
      });
    });
  }

  async listAttachments(accountId:string,id:string){
    const document=await this.db.managedDocument.findUnique({where:{id},select:{organizationId:true,template:{select:{code:true}}}});
    if(!document)throw new NotFoundException('Document not found.');
    assertNotParticipationSource(document.template.code);
    await this.authz.assert(accountId,document.organizationId,'DOCUMENT_READ');
    return this.db.managedDocumentAttachment.findMany({where:{documentId:id,organizationId:document.organizationId},select:{id:true,documentId:true,filename:true,mimeType:true,byteSize:true,sha256:true,createdAt:true},orderBy:{createdAt:'asc'}});
  }

  async attachmentBytes(accountId:string,id:string,attachmentId:string){
    const document=await this.db.managedDocument.findUnique({where:{id},select:{organizationId:true,template:{select:{code:true}}}});
    if(!document)throw new NotFoundException('Document not found.');
    assertNotParticipationSource(document.template.code);
    await this.authz.assert(accountId,document.organizationId,'DOCUMENT_READ');
    const attachment=await this.db.managedDocumentAttachment.findFirst({where:{id:attachmentId,documentId:id,organizationId:document.organizationId}});
    if(!attachment)throw new NotFoundException('PDF attachment not found.');
    const bytes=Buffer.from(attachment.content);
    if(createHash('sha256').update(bytes).digest('hex')!==attachment.sha256)throw new BadRequestException('بصمة ملف PDF غير متطابقة.');
    return {attachment,bytes};
  }

  async createCustomTemplate(accountId:string,input:{organizationId:string;titleAr:string;titleEn:string;department:string;fields:Field[];printable?:boolean}){
    templateObject(input,['organizationId','titleAr','titleEn','department','fields','printable']);
    return this.createTemplate(accountId,{...input,code:CUSTOM_TEMPLATE_PREFIX+randomUUID().replaceAll('-','').toUpperCase()},true);
  }

  async createTemplate(accountId:string,input:{organizationId:string;code:string;titleAr:string;titleEn:string;department:string;fields:Field[];printable?:boolean},custom=false){
    templateObject(input,['organizationId','code','titleAr','titleEn','department','fields','printable']);
    if(typeof input.organizationId!=='string'||!input.organizationId.trim())throw new BadRequestException('Organization scope is required.');
    await this.authz.assert(accountId,input.organizationId,'TEMPLATE_CREATE');
    if(input.code===COOPERATION_CODE||isLibraryCode(String(input.code??'').trim().toUpperCase())) throw new ForbiddenException('نموذج العقد محكوم بمكتبة العقود ومسار التوقيع.');
    const code=templateText(input.code,'Template code');
    assertNotParticipationSource(code.toUpperCase());
    if(code.startsWith(CUSTOM_TEMPLATE_PREFIX)&&(!custom||!isCustomTemplateCode(code)))throw new ForbiddenException('Custom template codes are allocated by the custom-template endpoint.');
    if(code===COOPERATION_CODE||isLibraryCode(code))throw new ForbiddenException('استخدم مسار العقود المتخصص.');
    if(!/^[A-Z][A-Z0-9-]{0,99}$/.test(code)||!DOCUMENT_DEPARTMENTS.includes(input.department as never))throw new BadRequestException('Invalid template code or department.');
    const titleAr=templateText(input.titleAr,'Arabic title'),titleEn=templateText(input.titleEn,'English title'),fields=templateFields(input.fields);
    return this.db.serializable(async tx=>{
      await this.authz.assert(accountId,input.organizationId,'TEMPLATE_CREATE',tx);
      const template=await tx.documentTemplate.create({data:{organizationId:input.organizationId,code,titleAr,titleEn,department:input.department,fields:fields as never,printable:input.printable!==false}});
      if(custom)await this.auditCustomTemplate(tx,accountId,template);
      return template;
    });
  }

  async updateTemplate(accountId:string,id:string,input:{titleAr?:string;titleEn?:string;fields?:Field[];printable?:boolean}){
    templateObject(input,['titleAr','titleEn','fields','printable']);
    const current=await this.db.documentTemplate.findUnique({where:{id}});
    if(!current) throw new NotFoundException('Document template not found.');
    assertNotParticipationSource(current.code);
    if(current.code===COOPERATION_CODE||isLibraryCode(current.code)) throw new ForbiddenException('نموذج العقد محدد الإصدار ولا يعدل من مسار المستندات.');
    await this.authz.assert(accountId,current.organizationId,'TEMPLATE_UPDATE');
    if(current.status!=='ACTIVE') throw new BadRequestException('Only ACTIVE templates can be revised.');
    const titleAr=templateText(input.titleAr??current.titleAr,'Arabic title');
    const titleEn=templateText(input.titleEn??current.titleEn,'English title');
    const fields=templateFields(input.fields??current.fields);
    // Only server-allocated custom forms have no catalog binding to migrate.
    // Prior documents keep their immutable template row, including its schema.
    if(!isCustomTemplateCode(current.code))assertCompatibleTemplateFields(current.fields,fields);
    return this.db.serializable(async tx=>{
      await this.authz.assert(accountId,current.organizationId,'TEMPLATE_UPDATE',tx);
      const latest=await tx.documentTemplate.findUnique({where:{id}});
      if(!latest||latest.status!=='ACTIVE'||latest.version!==current.version) throw new BadRequestException('Template changed concurrently; reload before revising.');
      assertNotParticipationSource(latest.code);
      await tx.documentTemplate.update({where:{id},data:{status:'INACTIVE'}});
      const template=await tx.documentTemplate.create({data:{organizationId:current.organizationId,code:current.code,titleAr,titleEn,department:current.department,version:current.version+1,status:'ACTIVE',printable:input.printable??current.printable,fields:fields as never}});
      if(isCustomTemplateCode(template.code))await this.auditCustomTemplate(tx,accountId,template,current);
      return template;
    });
  }

  async listTemplates(accountId:string,organizationId:string,department?:string){
    await this.authz.assert(accountId,organizationId,'TEMPLATE_LIST');
    return this.db.documentTemplate.findMany({where:{organizationId,status:'ACTIVE',NOT:[{code:COOPERATION_CODE},{code:{startsWith:LIBRARY_PREFIX}}],AND:[genericDocumentTemplateWhere],...(department?{department}:{})},orderBy:[{department:'asc'},{code:'asc'}]});
  }

  async createDocument(accountId:string,input:{organizationId:string;templateId:string;department:string;contentHash:string;payload:Record<string,unknown>;sourceBinding?:unknown}){
    templateObject(input,['organizationId','templateId','department','contentHash','payload','sourceBinding']);
    await this.authz.assert(accountId,input.organizationId,'DOCUMENT_CREATE');
    const t=await this.db.documentTemplate.findFirst({where:{id:input.templateId,organizationId:input.organizationId,status:'ACTIVE'}});
    if(!t) throw new NotFoundException('Active document template not found in organization scope.');
    assertNotParticipationSource(t.code);
    if(t.code===COOPERATION_CODE||isLibraryCode(t.code)) throw new ForbiddenException('أنشئ العقد من مساحة العقود لضبط الأطراف والتوقيعات.');
    if(t.department!==input.department) throw new BadRequestException('Document department does not match template.');
    if(typeof input.contentHash!=='string'||!input.contentHash.trim()||input.contentHash.length>512) throw new BadRequestException('Content hash is required.');
    this.clientPayload(input.payload);
    if(input.sourceBinding===undefined)validateDocumentPayload(t.fields,input.payload);
    return this.db.serializable(async tx=>{
      await this.authz.assert(accountId,input.organizationId,'DOCUMENT_CREATE',tx);
      const live=await tx.documentTemplate.findFirst({where:{id:t.id,organizationId:input.organizationId,status:'ACTIVE'}});
      if(!live||live.version!==t.version)throw new BadRequestException('Template changed concurrently; reload before creating a document.');
      assertNotParticipationSource(live.code);
      const source=input.sourceBinding===undefined?null:await this.sources.capture(tx,accountId,input.organizationId,live.fields,input.sourceBinding);
      const payload=input.sourceBinding===undefined?input.payload:this.sources.withSnapshot(input.payload,source);
      validateDocumentPayload(live.fields,payload);
      const contentHash=isCustomTemplateCode(live.code)?this.customContentHash(live,payload):input.sourceBinding===undefined?input.contentHash:'sha256:'+sourceDigest(payload);
      const year=new Date().getUTCFullYear();
      const counter=await tx.documentReferenceCounter.upsert({
        where:{organizationId_department_year:{organizationId:input.organizationId,department:t.department,year}},
        create:{organizationId:input.organizationId,department:t.department,year,lastNumber:1},
        update:{lastNumber:{increment:1}},
      });
      const sequence=String(counter.lastNumber).padStart(6,'0');
      const referenceNumber=`HYD-${t.department}-${year}-${sequence}`;
      const org=await tx.organization.findUnique({where:{id:input.organizationId},select:{documentBrandVersion:true,documentLogoAssetId:true,documentBrandNameAr:true,documentBrandNameEn:true,documentFooterAr:true,documentFooterEn:true,displayName:true}});
      if(!org) throw new NotFoundException('Organization not found.');
      const snapshot=await tx.documentBrandSnapshot.findUnique({where:{organizationId_brandVersion:{organizationId:input.organizationId,brandVersion:org.documentBrandVersion}}});
      if(!snapshot){
        if(org.documentBrandVersion!==1) throw new BadRequestException('Organization branding snapshot invariant is broken.');
        await tx.documentBrandSnapshot.create({data:{organizationId:input.organizationId,brandVersion:1,logoAssetId:org.documentLogoAssetId,brandNameAr:org.documentBrandNameAr??org.displayName,brandNameEn:org.documentBrandNameEn??org.displayName,footerAr:org.documentFooterAr,footerEn:org.documentFooterEn}});
      }
      const d=await tx.managedDocument.create({data:{organizationId:input.organizationId,templateId:t.id,referenceNumber,department:t.department,contentHash,documentBrandVersion:org.documentBrandVersion,payload:payload as Prisma.InputJsonValue,createdByAccountId:accountId}});
      await tx.documentRevision.create({data:{documentId:d.id,version:d.version,contentHash:d.contentHash,payload:d.payload as Prisma.InputJsonValue,createdByAccountId:accountId}});
      // Server-owned presentation evidence is pinned only for newly created
      // administrative documents. Do not backfill or revise existing records.
      await tx.documentLifecycleEvent.create({data:{documentId:d.id,actorAccountId:accountId,action:'CREATE',toStatus:ManagedDocumentStatus.DRAFT,version:d.version,metadata:{pdfProfile:'ADMINISTRATIVE_FORM_V1'} as Prisma.InputJsonValue}});
      return d;
    });
  }

  async revise(accountId:string,id:string,input:{contentHash:string;payload:Record<string,unknown>;sourceBinding?:unknown;expectedDocumentVersion?:number}){
    templateObject(input,['contentHash','payload','sourceBinding','expectedDocumentVersion']);
    if(input.expectedDocumentVersion!==undefined&&(!Number.isSafeInteger(input.expectedDocumentVersion)||input.expectedDocumentVersion<1))throw new BadRequestException('Expected document version must be a positive safe integer.');
    const d=await this.db.managedDocument.findUnique({where:{id},include:{template:true}});
    if(!d) throw new NotFoundException('Document not found.');
    this.assertGeneric(d.template.code);
    await this.authz.assert(accountId,d.organizationId,'REVISE');
    if(d.status!=='DRAFT') throw new BadRequestException('Only DRAFT documents can be revised. Approved, signed and archived records are immutable.');
    if(typeof input.contentHash!=='string'||!input.contentHash.trim()||input.contentHash.length>512) throw new BadRequestException('Content hash is required.');
    this.clientPayload(input.payload);
    if(input.sourceBinding!==undefined&&input.expectedDocumentVersion!==d.version)throw new BadRequestException('تغير إصدار المستند؛ أعد قراءته قبل تغيير المصدر.');
    if(input.sourceBinding===undefined&&!Object.hasOwn((d.payload??{}) as object,PLATFORM_SOURCE_KEY))validateDocumentPayload(d.template.fields,input.payload);
    return this.db.serializable(async tx=>{
      await this.authz.assert(accountId,d.organizationId,'REVISE',tx);
      // A client pin applies to ordinary and source-bound revisions alike. Read
      // it under the same record lock as the CAS and immutable revision write.
      await tx.$queryRaw`SELECT "id" FROM "ManagedDocument" WHERE "id"::text=${id} FOR UPDATE`;
      const current=await tx.managedDocument.findUnique({where:{id}});
      if(!current) throw new NotFoundException('Document not found.');
      if(input.expectedDocumentVersion!==undefined&&current.version!==input.expectedDocumentVersion)throw new ConflictException('Document version changed; reload before revising.');
      if(current.status!=='DRAFT'||current.version!==d.version) throw new BadRequestException('Document changed concurrently; reload before revising.');
      let payload=input.payload;
      if(input.sourceBinding!==undefined){
        const source=await this.sources.capture(tx,accountId,d.organizationId,d.template.fields,input.sourceBinding);
        payload=this.sources.withSnapshot(input.payload,source);
      }else if(Object.hasOwn((current.payload??{}) as object,PLATFORM_SOURCE_KEY)){
        payload=this.sources.retained(input.payload,current.payload as Record<string,unknown>,d.organizationId);
      }
      validateDocumentPayload(d.template.fields,payload);
      const contentHash=isCustomTemplateCode(d.template.code)?this.customContentHash(d.template,payload):input.sourceBinding!==undefined||Object.hasOwn(payload,PLATFORM_SOURCE_KEY)?'sha256:'+sourceDigest(payload):input.contentHash;
      const nextVersion=current.version+1;
      const claimed=await tx.managedDocument.updateMany({where:{id,status:'DRAFT',version:current.version},data:{contentHash,payload:payload as Prisma.InputJsonValue,version:{increment:1}}});
      if(claimed.count!==1) throw new BadRequestException('Document changed concurrently; reload before revising.');
      const updated=await tx.managedDocument.findUniqueOrThrow({where:{id}});
      await tx.documentRevision.create({data:{documentId:id,version:nextVersion,contentHash:updated.contentHash,payload:updated.payload as Prisma.InputJsonValue,createdByAccountId:accountId}});
      await tx.documentLifecycleEvent.create({data:{documentId:id,actorAccountId:accountId,action:'REVISE',fromStatus:ManagedDocumentStatus.DRAFT,toStatus:ManagedDocumentStatus.DRAFT,version:nextVersion,metadata:{previousVersion:current.version} as Prisma.InputJsonValue}});
      return updated;
    });
  }

  async archiveInTransaction(tx:Prisma.TransactionClient,accountId:string,id:string,expectedVersion:number,expectedContentHash:string){
    const d=await tx.managedDocument.findUnique({where:{id},include:{template:true}});
    if(!d) throw new NotFoundException('Document not found.');
    this.assertGeneric(d.template.code);
    await this.authz.assert(accountId,d.organizationId,'ARCHIVE',tx);
    if(d.status!==ManagedDocumentStatus.SIGNED||d.version!==expectedVersion||d.contentHash!==expectedContentHash) throw new ConflictException('ADMIN_DOCUMENT_SNAPSHOT_NOT_ARCHIVABLE');
    const archivedAt=new Date();
    const claimed=await tx.managedDocument.updateMany({where:{id,status:ManagedDocumentStatus.SIGNED,version:expectedVersion,contentHash:expectedContentHash},data:{status:ManagedDocumentStatus.ARCHIVED,archivedByAccountId:accountId,archivedAt}});
    if(claimed.count!==1) throw new ConflictException('ADMIN_DOCUMENT_SNAPSHOT_CHANGED');
    const updated=await tx.managedDocument.findUniqueOrThrow({where:{id}});
    await tx.documentLifecycleEvent.create({data:{documentId:id,actorAccountId:accountId,action:'ARCHIVED',fromStatus:ManagedDocumentStatus.SIGNED,toStatus:ManagedDocumentStatus.ARCHIVED,version:updated.version,metadata:{administrativeArchive:true}}});
    return updated;
  }

  async transition(accountId:string,id:string,to:ManagedDocumentStatus){
    const d=await this.db.managedDocument.findUnique({where:{id},include:{template:true}});
    if(!d) throw new NotFoundException('Document not found.');
    this.assertGeneric(d.template.code);
    if(to===ManagedDocumentStatus.ARCHIVED){
      const administrativeRecord=await this.db.administrativeRecord.findUnique({where:{managedDocumentId:id},select:{status:true}});
      if(administrativeRecord&&administrativeRecord.status!=='ARCHIVED')throw new ConflictException('ADMIN_RECORD_MUST_ARCHIVE_FIRST');
    }
    const access=await this.authz.assert(accountId,d.organizationId,to==='PENDING_APPROVAL'?'SUBMIT':to==='APPROVED'?'APPROVE':to==='SIGNED'?'SIGN':'ARCHIVE');
    const allowed:Record<string,string[]>={DRAFT:['PENDING_APPROVAL'],PENDING_APPROVAL:['APPROVED'],APPROVED:['SIGNED'],SIGNED:['ARCHIVED'],ARCHIVED:[]};
    if(!allowed[d.status]?.includes(to)) throw new BadRequestException(`Invalid document transition ${d.status} -> ${to}`);
    if(to!==ManagedDocumentStatus.ARCHIVED)validateDocumentPayload(d.template.fields,d.payload);
    if(to==='APPROVED' && accountId===d.createdByAccountId) throw new BadRequestException('Creator cannot approve own document.');
    if(to==='SIGNED' && (accountId===d.createdByAccountId||accountId===d.approvedByAccountId)) throw new BadRequestException('Signer must be independent from creator and approver.');
    if('accessBasis' in access&&access.accessBasis==='PLATFORM_OWNER'&&['APPROVED','SIGNED'].includes(to))throw new ForbiddenException('استخدم تكليف المراجعة المستقلة لهذا الإصدار؛ الاعتماد والتوقيع من حسابي المكلّفين فقط.');
    return this.db.serializable(async tx=>{
      await this.authz.assert(accountId,d.organizationId,to==='PENDING_APPROVAL'?'SUBMIT':to==='APPROVED'?'APPROVE':to==='SIGNED'?'SIGN':'ARCHIVE',tx);
      await tx.$queryRaw`SELECT "id" FROM "ManagedDocument" WHERE "id"::text=${id} FOR UPDATE`;
      const current=await tx.managedDocument.findUnique({where:{id}});
      if(!current) throw new NotFoundException('Document not found.');
      if(to===ManagedDocumentStatus.ARCHIVED){
        const administrativeRecord=await tx.administrativeRecord.findUnique({where:{managedDocumentId:id},select:{status:true}});
        if(administrativeRecord&&administrativeRecord.status!=='ARCHIVED')throw new ConflictException('ADMIN_RECORD_MUST_ARCHIVE_FIRST');
      }
      if(current.status!==d.status||current.version!==d.version) throw new BadRequestException('Document status or version changed concurrently; reload before transition.');
      const data:any={status:to};
      if(to==='APPROVED'){data.approvedByAccountId=accountId;data.approvedAt=new Date();}
      if(to==='SIGNED'){data.signedByAccountId=accountId;data.signedAt=new Date();}
      if(to==='ARCHIVED'){data.archivedByAccountId=accountId;data.archivedAt=new Date();}
      const claimed=await tx.managedDocument.updateMany({where:{id,status:d.status,version:d.version},data});
      if(claimed.count!==1) throw new BadRequestException('Document status changed concurrently; retry transition.');
      const updated=await tx.managedDocument.findUniqueOrThrow({where:{id}});
      await tx.documentLifecycleEvent.create({data:{documentId:id,actorAccountId:accountId,action:to,fromStatus:d.status,toStatus:to,version:updated.version}});
      return updated;
    });
  }

  async listRevisions(accountId:string,id:string){
    const d=await this.db.managedDocument.findUnique({where:{id},select:{organizationId:true,template:{select:{code:true}}}});
    if(!d) throw new NotFoundException('Document not found.');
    this.assertGeneric(d.template.code);
    await this.authz.assert(accountId,d.organizationId,'DOCUMENT_READ');
    return this.db.documentRevision.findMany({where:{documentId:id},orderBy:{version:'asc'}});
  }

  async getRevision(accountId:string,id:string,version:number){
    if(!Number.isInteger(version)||version<1) throw new BadRequestException('Revision version must be a positive integer.');
    const d=await this.db.managedDocument.findUnique({where:{id},select:{organizationId:true,template:{select:{code:true}}}});
    if(!d) throw new NotFoundException('Document not found.');
    this.assertGeneric(d.template.code);
    await this.authz.assert(accountId,d.organizationId,'DOCUMENT_READ');
    const revision=await this.db.documentRevision.findUnique({where:{documentId_version:{documentId:id,version}}});
    if(!revision) throw new NotFoundException('Document revision not found.');
    return revision;
  }

  async get(accountId:string,id:string){
    const d=await this.db.managedDocument.findUnique({where:{id},include:{lifecycleEvents:{orderBy:{occurredAt:'asc'}},template:true}});
    if(!d) throw new NotFoundException('Document not found.');
    this.assertGeneric(d.template.code);
    await this.authz.assert(accountId,d.organizationId,'DOCUMENT_READ');
    return d;
  }

  private assertGeneric(code:string){
    assertNotParticipationSource(code);
    if(code===COOPERATION_CODE||isLibraryCode(code)) throw new ForbiddenException('استخدم مكتبة العقود أو مساحة أطراف العقد.');
  }
}

