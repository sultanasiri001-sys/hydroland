import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException} from '@nestjs/common';
import {createHash} from 'node:crypto';
import {Prisma} from '@prisma/client';
import {AuditService} from '../audit/audit.service';
import {DatabaseService} from '../database/database.service';
import {CredentialObjectStorageService} from '../credentials/credential-object-storage.service';
import {MARINE_ASSET_TYPES,REQUIRED_MARINE_DOCUMENTS,MarineAssetType,MarineReadinessResult,inspectMarineReadiness} from './marine-operations.domain';
import {lockAccountIdentities} from '../admin/admin-authorization';
import {eligibleReviewParticipant, reviewPlatform} from '../document-forms/internal-document-review.domain';
import {marineDocumentReviewRevision} from './marine-registration.domain';
import {marineHullNumber} from './marine-asset-identity.domain';

type ReviewStage = 'CENTER' | 'OPERATIONS' | 'PLATFORM';
type DocumentInput = {documentType?:string;referenceNumber?:string;expiresAt?:string;originalName?:string;mimeType?:string;base64?:string;expectedRevision?:string};
type Upload = {bytes:Buffer;name:string;type:string;sha256:string;storageKey:string};
type MarineAssetDecision='ACTIVE'|'SUSPENDED'|'OUT_OF_SERVICE';
type MarineAssetInput={organizationId:string;name:string;assetType:MarineAssetType;registrationNumber?:string;hullNumber?:string;passengerCapacity?:number};

@Injectable()
export class MarineOperationsService{
 constructor(private readonly db:DatabaseService,private readonly storage:CredentialObjectStorageService,private readonly audit:AuditService){}
 async overviewMine(accountId:string){
  const role=await this.db.roleAssignment.findFirst({where:{accountId,role:'BOAT_OWNER',status:'ACTIVE',account:{status:'ACTIVE'}},select:{id:true}});
  if(!role)throw new ForbiddenException('Active marine brokerage role required.');
  const memberships=await this.db.organizationMember.findMany({where:{accountId,status:'ACTIVE',organization:{status:'ACTIVE'}},select:{organizationId:true}});
  const ids=memberships.map(x=>x.organizationId);if(!ids.length)return{generatedAt:new Date(),metrics:{activeAssets:0,scheduledTrips:0,openMaintenance:0,confirmedBookings:0}};
  const now=new Date(),scope={organizationId:{in:ids}};
  const [activeAssets,scheduledTrips,openMaintenance,confirmedBookings]=await Promise.all([
   this.db.marineAsset.count({where:{...scope,status:'ACTIVE'}}),
   this.db.trip.count({where:{...scope,status:'OPEN',startsAt:{gte:now}}}),
   this.db.marineMaintenanceRecord.count({where:{status:{notIn:['COMPLETED','CANCELLED']},marineAsset:{organizationId:{in:ids}}}}),
   this.db.booking.count({where:{status:'CONFIRMED',trip:{...scope,status:'OPEN',startsAt:{gte:now}}}}),
  ]);
  return{generatedAt:now,metrics:{activeAssets,scheduledTrips,openMaintenance,confirmedBookings}};
 }
 private async requireMember(accountId:string,organizationId:string,write=false,tx:Prisma.TransactionClient=this.db){
  const member=await tx.organizationMember.findFirst({where:{organizationId,accountId,status:'ACTIVE',account:{status:'ACTIVE'},organization:{status:'ACTIVE',kind:{in:['DIVE_CENTER','MARINE_OPERATOR']}}},select:{id:true,status:true,role:true}});
  if(!member||member.status!=='ACTIVE')throw new ForbiddenException('Active organization membership required.');
  if(write&&!['OWNER','ADMIN','OPERATOR','STAFF'].includes(member.role))throw new ForbiddenException('Marine asset write scope required.');
  return member;
 }
 private async requireOwnedAsset(accountId:string,marineAssetId:string,write=false,tx:Prisma.TransactionClient=this.db){
  const asset=await tx.marineAsset.findUnique({where:{id:marineAssetId},select:{id:true,organizationId:true}});
  if(!asset)throw new NotFoundException('Marine asset not found.');
  await this.requireMember(accountId,asset.organizationId,write,tx);
  return asset;
 }
 private parseExpiry(value?:string){if(!value)return null;const date=new Date(value);if(Number.isNaN(date.getTime()))throw new BadRequestException('Invalid document expiry date.');return date;}
 private decodeDocument(value:string){const base64=String(value||'').trim();if(!base64||base64.length>13_400_000||base64.length%4!==0)throw new BadRequestException('Invalid document payload.');const bytes=Buffer.from(base64,'base64');if(!bytes.length||bytes.length>10_000_000||bytes.toString('base64')!==base64)throw new BadRequestException('Document must be valid and no larger than 10 MB.');return bytes;}
 private validateDocument(originalName:string,mimeType:string,bytes:Buffer){const name=String(originalName||'').split(/[\\/]/).pop()?.trim()||'';if(!name||name.length>180)throw new BadRequestException('Invalid document file name.');const type=String(mimeType||'').trim().toLowerCase();if(!['application/pdf','image/jpeg','image/png'].includes(type))throw new BadRequestException('Only PDF, JPEG and PNG documents are supported.');const lower=name.toLowerCase(),extensionOk=type==='application/pdf'?lower.endsWith('.pdf'):type==='image/png'?lower.endsWith('.png'):lower.endsWith('.jpg')||lower.endsWith('.jpeg');if(!extensionOk)throw new BadRequestException('File extension does not match the declared content type.');const signatureOk=type==='application/pdf'?bytes.subarray(0,5).toString('ascii')==='%PDF-':type==='image/png'?bytes.length>=8&&bytes.subarray(0,8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a])):bytes.length>=3&&bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff;if(!signatureOk)throw new BadRequestException('Document signature does not match the declared content type.');return{name,type};}
 private publicDocument<T extends {storageKey?:string|null;sha256?:string|null}>(document:T){const{storageKey,sha256,...safe}=document;return{...safe,hasFile:Boolean(storageKey)};}
 private parseDueAt(value?:string){if(!value)return null;const date=new Date(value);if(Number.isNaN(date.getTime()))throw new BadRequestException('Invalid maintenance due date.');return date;}
 async createAsset(input:MarineAssetInput,tx:Prisma.TransactionClient=this.db){
  if(!MARINE_ASSET_TYPES.includes(input.assetType))throw new BadRequestException('Unsupported marine asset type.');
  if(!input.name?.trim())throw new BadRequestException('Marine asset name is required.');
  if(input.passengerCapacity!==undefined&&(!Number.isInteger(input.passengerCapacity)||input.passengerCapacity<1))throw new BadRequestException('Passenger capacity must be a positive integer.');
  const hullNumber=marineHullNumber(input.hullNumber);
  const org=await tx.organization.findUnique({where:{id:input.organizationId},select:{id:true,kind:true,status:true}});
  if(!org||org.status!=='ACTIVE')throw new NotFoundException('Active organization not found.');
  if(!['DIVE_CENTER','MARINE_OPERATOR'].includes(org.kind))throw new BadRequestException('Marine assets must belong to an active dive center or marine operator.');
  try{return await tx.marineAsset.create({data:{organizationId:org.id,assetType:input.assetType,passengerCapacity:input.passengerCapacity,name:input.name.trim(),registrationNumber:input.registrationNumber?.trim()||null,hullNumber}})}
  catch(error){
   if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==='P2002')throw new ConflictException('رقم التسجيل أو رقم الهيكل مسجل مسبقًا. راجع الأرقام.');
   throw error;
  }
 }
 async createOwnedAsset(accountId:string,input:MarineAssetInput){
  return this.db.serializable(async tx=>{
   await this.requireMember(accountId,input.organizationId,true,tx);
   return this.createAsset(input,tx);
  });
 }
 // F02 roster registration is separate from trip staffing. No approval or
 // operational eligibility is conferred by these draft records.
 private async requireBoatOwner(tx:Prisma.TransactionClient,actor:string,assetId:string,write=false){
  if(write)await lockAccountIdentities(tx,[actor]);
  const asset=await tx.marineAsset.findUnique({where:{id:assetId},select:{id:true,organizationId:true,status:true}});
  if(!asset)throw new NotFoundException('Marine asset not found.');
  const org=await tx.organization.findUnique({where:{id:asset.organizationId},select:{kind:true,status:true,ownerId:true}});
  const [role,member]=await Promise.all([
   tx.roleAssignment.findFirst({where:{accountId:actor,role:'BOAT_OWNER',status:'ACTIVE',account:{status:'ACTIVE'}},select:{id:true}}),
   tx.organizationMember.findFirst({where:{organizationId:asset.organizationId,accountId:actor,status:'ACTIVE',role:'OWNER'},select:{id:true}})
  ]);
  if(!org||org.kind!=='MARINE_OPERATOR'||org.status!=='ACTIVE'||org.ownerId!==actor||!role||!member)
   throw new ForbiddenException('Active marine operator owner authorization required.');
  return asset;
 }
 async boatCrewMine(actor:string,assetId:string){
  return this.db.serializable(async tx=>{
   await this.requireBoatOwner(tx,actor,assetId);
   const rows=await tx.marineCrewMember.findMany({
    where:{marineAssetId:assetId},
    include:{account:{select:{email:true,person:{select:{firstName:true,lastName:true,phone:true}}}},documents:{select:{id:true,documentType:true,referenceNumber:true,expiresAt:true,originalName:true,mimeType:true,byteSize:true,status:true,createdAt:true,updatedAt:true,storageKey:true}}},
    orderBy:[{createdAt:'desc'},{id:'desc'}]
   });
   return rows.map(({documents,account,...row})=>({...row,memberName:[account.person.firstName,account.person.lastName].filter(Boolean).join(' '),
    memberEmail:account.email,memberPhone:account.person.phone,operationalReady:false,
    documents:documents.map(({storageKey,...doc})=>({...doc,hasFile:Boolean(storageKey)}))}));
  });
 }
 async registerBoatCrew(actor:string,assetId:string,input:unknown){
  if(!input||typeof input!=='object'||Array.isArray(input))throw new BadRequestException('Invalid crew registration.');
  const body=input as Record<string,unknown>;
  if(Object.keys(body).some(key=>!['email','duty'].includes(key)))throw new BadRequestException('Invalid crew registration fields.');
  const email=typeof body.email==='string'?body.email.trim().toLowerCase():'';
  const duty=typeof body.duty==='string'?body.duty.trim():'';
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||!['CAPTAIN','CREW','ENGINEER','GUIDE'].includes(duty))
   throw new BadRequestException('A valid registered crew email and duty are required.');
  return this.db.serializable(async tx=>{
   await tx.$queryRaw`SELECT "id" FROM "MarineAsset" WHERE "id"::text=${assetId} FOR UPDATE`;
   const asset=await this.requireBoatOwner(tx,actor,assetId,true);
   if(['RETIRED','OUT_OF_SERVICE'].includes(asset.status))throw new ConflictException('Unavailable boat cannot register crew.');
   const member=await tx.organizationMember.findFirst({where:{organizationId:asset.organizationId,status:'ACTIVE',
    account:{email:{equals:email,mode:'insensitive'},status:'ACTIVE'}},select:{accountId:true}});
   if(!member)throw new BadRequestException('Crew member must have an active linked account and operator membership.');
   const existing=await tx.marineCrewMember.findUnique({where:{marineAssetId_accountId:{marineAssetId:assetId,accountId:member.accountId}}});
   if(existing)throw new ConflictException('Crew member is already registered on this boat; use the existing record for corrections.');
   const row=await tx.marineCrewMember.create({data:{marineAssetId:assetId,accountId:member.accountId,duty,status:'DRAFT'}});
   await this.audit.record({actorId:actor,action:'MARINE_BOAT_CREW_DRAFT_CREATED',resource:'MarineCrewMember',resourceId:row.id,
    metadata:{marineAssetId:assetId,organizationId:asset.organizationId,duty,status:'DRAFT',operationalReady:false}},tx);
   return {id:row.id,marineAssetId:row.marineAssetId,duty:row.duty,status:row.status,revision:row.revision,
    operationalReady:false,documents:[]};
  });
 }
 async updateBoatCrewDraft(actor:string,assetId:string,memberId:string,input:unknown){
  if(!input||typeof input!=='object'||Array.isArray(input))throw new BadRequestException('Invalid crew draft correction.');
  const body=input as Record<string,unknown>;
  if(Object.keys(body).some(key=>!['duty','expectedRevision'].includes(key))||!['CAPTAIN','CREW','ENGINEER','GUIDE'].includes(String(body.duty))||
   !Number.isInteger(body.expectedRevision)||Number(body.expectedRevision)<1)
   throw new BadRequestException('Current crew draft revision and valid duty are required.');
  return this.db.serializable(async tx=>{
   await this.requireBoatOwner(tx,actor,assetId,true);
   await tx.$queryRaw`SELECT "id" FROM "MarineCrewMember" WHERE "id"=${memberId} FOR UPDATE`;
   const member=await tx.marineCrewMember.findFirst({where:{id:memberId,marineAssetId:assetId}});
   if(!member||!['DRAFT','RETURNED'].includes(member.status)||member.revision!==body.expectedRevision)
    throw new ConflictException('Crew draft has changed or cannot be edited.');
   if(member.duty===body.duty)throw new ConflictException('No draft correction was supplied.');
   const row=await tx.marineCrewMember.update({where:{id:memberId},data:{duty:String(body.duty),status:'DRAFT',revision:{increment:1},
    reviewNote:null,centerReviewedBy:null,operationsReviewedBy:null,platformReviewedBy:null,approvedAt:null}});
   // A changed duty invalidates old license/qualification evidence even when PDF bytes remain retained.
   await tx.marineCrewDocument.updateMany({where:{marineCrewMemberId:memberId},data:{status:'STALE'}});
   await this.audit.record({actorId:actor,action:'MARINE_BOAT_CREW_DRAFT_CORRECTED',resource:'MarineCrewMember',resourceId:memberId,
    metadata:{marineAssetId:assetId,previousDuty:member.duty,duty:row.duty,revision:row.revision}},tx);
   return {id:row.id,revision:row.revision,duty:row.duty,status:'DRAFT' as const,operationalReady:false};
  });
 }
 async removeBoatCrewDraft(actor:string,assetId:string,memberId:string,input:unknown){
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input as Record<string,unknown>).some(key=>key!=='expectedRevision')||
    !Number.isInteger((input as Record<string,unknown>).expectedRevision))
   throw new BadRequestException('Current crew draft revision is required.');
  return this.db.serializable(async tx=>{
   await this.requireBoatOwner(tx,actor,assetId,true);
   await tx.$queryRaw`SELECT "id" FROM "MarineCrewMember" WHERE "id"=${memberId} FOR UPDATE`;
   const member=await tx.marineCrewMember.findFirst({where:{id:memberId,marineAssetId:assetId}});
   if(!member||!['DRAFT','RETURNED'].includes(member.status)||member.revision!==(input as Record<string,unknown>).expectedRevision)
    throw new ConflictException('Only a current unapproved crew draft can be removed by its owner.');
   const assignments=await tx.crewAssignment.count({where:{accountId:member.accountId,trip:{marineAssetId:assetId},
    status:{in:['WAITLISTED','PROPOSED','PENDING','ACCEPTED']}}});
   if(assignments)throw new ConflictException('Active trip assignments must be resolved first.');
   const row=await tx.marineCrewMember.update({where:{id:memberId},data:{status:'REMOVED',removedAt:new Date(),revision:{increment:1}}});
   await this.audit.record({actorId:actor,action:'MARINE_BOAT_CREW_DRAFT_REMOVED',resource:'MarineCrewMember',resourceId:memberId,
    metadata:{marineAssetId:assetId,previousStatus:member.status,preservedDocuments:true,revision:row.revision}},tx);
   return {id:row.id,status:'REMOVED' as const,revision:row.revision,preservedHistory:true,operationalReady:false};
  });
 }
 private crewDocumentBundle(member:{documents:Array<{documentType:string;storageKey:string|null;expiresAt:Date|null;status:string;createdAt:Date;id:string}>},now=new Date()){
  const expected=['CREW_LICENSE','QUALIFICATION','CONTRACT'];
  for(const kind of expected){
   const recent=member.documents.filter(d=>d.documentType===kind).sort((a,b)=>b.createdAt.getTime()-a.createdAt.getTime()||b.id.localeCompare(a.id))[0];
   if(!recent||recent.status!=='PENDING'||!recent.storageKey||(recent.expiresAt&&recent.expiresAt<=now))
    throw new ConflictException('Current crew document is missing, stale or expired: '+kind);
  }
 }
 async submitBoatCrewForReview(actor:string,assetId:string,memberId:string,input:unknown){
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input as Record<string,unknown>).some(k=>k!=='expectedRevision')||
   !Number.isInteger((input as Record<string,unknown>).expectedRevision))
   throw new BadRequestException('Current crew revision required.');
  return this.db.serializable(async tx=>{
   const asset=await this.requireBoatOwner(tx,actor,assetId,true);
   if(asset.status==='RETIRED'||asset.status==='OUT_OF_SERVICE')throw new ConflictException('Boat cannot submit crew for review.');
   const reviewingAsset=await tx.marineAsset.findUniqueOrThrow({where:{id:assetId},select:{reviewCenterId:true}});
   if(!reviewingAsset.reviewCenterId)throw new ConflictException('Select an affiliated review center first.');
   await tx.$queryRaw`SELECT "id" FROM "MarineCrewMember" WHERE "id"=${memberId} FOR UPDATE`;
   const member=await tx.marineCrewMember.findFirst({where:{id:memberId,marineAssetId:assetId},include:{documents:true}});
   if(!member||!['DRAFT','RETURNED'].includes(member.status)||member.revision!==(input as Record<string,unknown>).expectedRevision)
    throw new ConflictException('Crew draft changed. Refresh before submitting.');
   this.crewDocumentBundle(member);
   const updated=await tx.marineCrewMember.update({where:{id:memberId},data:{status:'CENTER_PENDING',reviewNote:null,
    centerReviewedBy:null,operationsReviewedBy:null,platformReviewedBy:null,approvedAt:null,revision:{increment:1}}});
   await this.audit.record({actorId:actor,action:'MARINE_BOAT_CREW_SUBMITTED',resource:'MarineCrewMember',resourceId:memberId,
    metadata:{marineAssetId:assetId,reviewCenterId:reviewingAsset.reviewCenterId,revision:updated.revision,operationalReady:false}},tx);
   return{id:memberId,status:updated.status,revision:updated.revision,operationalReady:false};
  });
 }
 private async requireCrewCenterReviewer(tx:Prisma.TransactionClient,actor:string,reviewCenterId:string|null,boatOwnerId:string){
  if(!reviewCenterId)throw new ForbiddenException('Affiliated center required.');
  const [center,role,member]=await Promise.all([
   tx.organization.findFirst({where:{id:reviewCenterId,kind:'DIVE_CENTER',status:'ACTIVE',ownerId:actor},select:{id:true}}),
   tx.roleAssignment.findFirst({where:{accountId:actor,role:'DIVE_CENTER',status:'ACTIVE',account:{status:'ACTIVE',emailVerifiedAt:{not:null}}},select:{id:true}}),
   tx.organizationMember.findFirst({where:{organizationId:reviewCenterId,accountId:actor,role:'OWNER',status:'ACTIVE'},select:{id:true}})
  ]);
  if(!center||!role||!member)throw new ForbiddenException('Independent dive-center reviewer authority required.');
  const actors=await tx.account.findMany({where:{id:{in:[actor,boatOwnerId]}},select:{id:true,personId:true}});
  const reviewer=actors.find(x=>x.id===actor),owner=actors.find(x=>x.id===boatOwnerId);
  if(!reviewer||!owner||reviewer.personId===owner.personId)
   throw new ForbiddenException('Crew center review must be independent of boat ownership.');
 }
 async pendingBoatCrewCenterReviews(actor:string){
  return this.db.serializable(async tx=>{
   await lockAccountIdentities(tx,[actor]);
   const centers=await tx.organization.findMany({where:{ownerId:actor,kind:'DIVE_CENTER',status:'ACTIVE'},select:{id:true}});
   if(!centers.length)return [];
   const members=await tx.marineCrewMember.findMany({
    where:{status:'CENTER_PENDING',marineAsset:{reviewCenterId:{in:centers.map(c=>c.id)}}},
    include:{marineAsset:{select:{id:true,name:true,reviewCenterId:true,organizationId:true}},
     account:{select:{person:{select:{firstName:true,lastName:true}}}},
     documents:{select:{id:true,documentType:true,referenceNumber:true,expiresAt:true,originalName:true,storageKey:true,status:true}}},
    orderBy:[{updatedAt:'asc'},{id:'asc'}]});
   const orgIds=[...new Set(members.map(row=>row.marineAsset.organizationId))];
   const operators=await tx.organization.findMany({where:{id:{in:orgIds}},select:{id:true,ownerId:true}});
   const owners=new Map(operators.map(org=>[org.id,org.ownerId]));
   const rows=[];
   for(const row of members){
    const owner=owners.get(row.marineAsset.organizationId);
    if(!owner)continue;
    try{await this.requireCrewCenterReviewer(tx,actor,row.marineAsset.reviewCenterId,owner);}
    catch(error){if(error instanceof ForbiddenException)continue;throw error}
    rows.push({id:row.id,revision:row.revision,status:row.status,marineAssetId:row.marineAssetId,boatName:row.marineAsset.name,
     duty:row.duty,memberName:[row.account.person.firstName,row.account.person.lastName].filter(Boolean).join(' '),
     documents:row.documents.map(({storageKey,...doc})=>({...doc,hasFile:Boolean(storageKey)}))});
   }
   return rows;
  });
 }
 async centerCrewDecision(actor:string,memberId:string,input:unknown){
  if(!input||typeof input!=='object'||Array.isArray(input))throw new BadRequestException('Invalid crew review.');
  const body=input as Record<string,unknown>,outcome=String(body.outcome),note=typeof body.note==='string'?body.note.trim():'';
  if(Object.keys(body).some(k=>!['expectedRevision','outcome','note'].includes(k))||!['FORWARD','RETURN'].includes(outcome)||
    !Number.isInteger(body.expectedRevision)||!note||note.length>1000)
   throw new BadRequestException('Current revision and an explicit review reason are required.');
  return this.db.serializable(async tx=>{
   await lockAccountIdentities(tx,[actor]);
   await tx.$queryRaw`SELECT "id" FROM "MarineCrewMember" WHERE "id"=${memberId} FOR UPDATE`;
   const member=await tx.marineCrewMember.findUnique({where:{id:memberId},include:{documents:true,
    marineAsset:{select:{id:true,reviewCenterId:true,organizationId:true}}}});
   if(!member||member.status!=='CENTER_PENDING'||member.revision!==body.expectedRevision)
    throw new ConflictException('Crew review version or stage changed.');
   const boatOrg=await tx.organization.findUnique({where:{id:member.marineAsset.organizationId},select:{ownerId:true}});
   if(!boatOrg)throw new ForbiddenException('Marine operator not available.');
   await this.requireCrewCenterReviewer(tx,actor,member.marineAsset.reviewCenterId,boatOrg.ownerId);
   if(outcome==='FORWARD')this.crewDocumentBundle(member);
   const next=outcome==='FORWARD'?'OPERATIONS_PENDING':'RETURNED';
   const updated=await tx.marineCrewMember.update({where:{id:memberId},data:{status:next,reviewNote:note,
    centerReviewedBy:outcome==='FORWARD'?actor:null,operationsReviewedBy:null,platformReviewedBy:null,revision:{increment:1}}});
   await this.audit.record({actorId:actor,action:'MARINE_BOAT_CREW_CENTER_DECISION',resource:'MarineCrewMember',resourceId:memberId,
    metadata:{marineAssetId:member.marineAssetId,previousStatus:member.status,outcome,note,revision:updated.revision}},tx);
   return{id:memberId,status:updated.status,revision:updated.revision,operationalReady:false};
  });
 }
 async crewCenterDocumentAccess(actor:string,memberId:string,documentId:string){
  const read=async(tx:Prisma.TransactionClient)=>{
   await lockAccountIdentities(tx,[actor]);
   const member=await tx.marineCrewMember.findUnique({where:{id:memberId},include:{marineAsset:{select:{reviewCenterId:true,organizationId:true}}}});
   if(!member||member.status!=='CENTER_PENDING')throw new NotFoundException('Pending crew review not found.');
   const boatOrg=await tx.organization.findUnique({where:{id:member.marineAsset.organizationId},select:{ownerId:true}});
   if(!boatOrg)throw new ForbiddenException('Marine operator not available.');
   await this.requireCrewCenterReviewer(tx,actor,member.marineAsset.reviewCenterId,boatOrg.ownerId);
   return tx.marineCrewDocument.findFirst({where:{id:documentId,marineCrewMemberId:memberId},select:{storageKey:true}});
  };
  const doc=await this.db.serializable(read);
  if(!doc?.storageKey||!await this.storage.exists(doc.storageKey))throw new NotFoundException('Crew document file not found.');
  return this.db.serializable(async tx=>{
   const current=await read(tx);
   if(current?.storageKey!==doc.storageKey)throw new ConflictException('Review document changed.');
   const access=this.storage.signedGet(doc.storageKey!,300);
   await this.audit.record({actorId:actor,action:'MARINE_CREW_CENTER_FILE_ACCESSED',resource:'MarineCrewDocument',resourceId:documentId,
    metadata:{marineCrewMemberId:memberId,expiresAt:access.expiresAt}},tx);
   return access;
  });
 }
 private crewReviewInput(input:unknown,outcomes:string[]){
  if(!input||typeof input!=='object'||Array.isArray(input))throw new BadRequestException('Invalid crew review.');
  const body=input as Record<string,unknown>,outcome=String(body.outcome),note=typeof body.note==='string'?body.note.trim():'';
  if(Object.keys(body).some(k=>!['outcome','expectedRevision','note'].includes(k))||
    !outcomes.includes(outcome)||!Number.isInteger(body.expectedRevision)||Number(body.expectedRevision)<1||
    !note||note.length>1000)throw new BadRequestException('Current revision and documented decision required.');
  return {outcome,note,revision:Number(body.expectedRevision)};
 }
 private async crewIndependent(tx:Prisma.TransactionClient,actor:string,others:string[]){
  if(others.includes(actor))throw new ForbiddenException('A reviewer cannot review their own application or earlier decision.');
  const ids=[...new Set([actor,...others])];
  const people=await tx.account.findMany({where:{id:{in:ids},status:'ACTIVE'},select:{id:true,personId:true}});
  const reviewer=people.find(p=>p.id===actor);
  if(!reviewer||people.length!==ids.length||people.some(p=>p.id!==actor&&p.personId===reviewer.personId))
   throw new ForbiddenException('Independent active reviewer identity required.');
 }
 private async crewStageAuthority(tx:Prisma.TransactionClient,actor:string,member:{
  centerReviewedBy:string|null;operationsReviewedBy:string|null;marineAsset:{organizationId:string;reviewCenterId:string|null}
 },stage:'OPERATIONS'|'PLATFORM'){
  const operator=await tx.organization.findUnique({where:{id:member.marineAsset.organizationId},select:{ownerId:true,status:true}});
  if(!operator||operator.status!=='ACTIVE')throw new ForbiddenException('Marine operator not active.');
  if(!member.centerReviewedBy||!member.marineAsset.reviewCenterId)
   throw new ForbiddenException('Independent center review required.');
  const center=await tx.organization.findUnique({where:{id:member.marineAsset.reviewCenterId},select:{id:true,ownerId:true,status:true,kind:true}});
  if(!center||center.status!=='ACTIVE'||center.kind!=='DIVE_CENTER'||center.ownerId!==member.centerReviewedBy)
   throw new ForbiddenException('Center review authority expired.');
  await this.requireCrewCenterReviewer(tx,member.centerReviewedBy,center.id,operator.ownerId);
  if(stage==='OPERATIONS')await this.operationsDelegate(tx,actor);
  else {
   const platform=await reviewPlatform(tx);
   if(platform.ownerId!==actor)throw new ForbiddenException('Final platform owner authority required.');
   if(!member.operationsReviewedBy)throw new ForbiddenException('Marine Operations recommendation required.');
   await this.operationsDelegate(tx,member.operationsReviewedBy);
  }
  await this.crewIndependent(tx,actor,[operator.ownerId,member.centerReviewedBy,...(stage==='PLATFORM'?[member.operationsReviewedBy!]:[])]);
 }
 async pendingBoatCrewStage(actor:string,stage:'OPERATIONS'|'PLATFORM'){
  return this.db.serializable(async tx=>{
   await lockAccountIdentities(tx,[actor]);
   if(stage==='OPERATIONS')await this.operationsDelegate(tx,actor);
   else {const platform=await reviewPlatform(tx);if(platform.ownerId!==actor)throw new ForbiddenException('Platform owner required.');}
   const rows=await tx.marineCrewMember.findMany({where:{status:stage==='OPERATIONS'?'OPERATIONS_PENDING':'PLATFORM_PENDING'},
    include:{marineAsset:{select:{id:true,name:true,organizationId:true,reviewCenterId:true}},
     account:{select:{person:{select:{firstName:true,lastName:true}}}},
     documents:{select:{id:true,documentType:true,referenceNumber:true,originalName:true,expiresAt:true,storageKey:true}}},
    orderBy:[{updatedAt:'asc'},{id:'asc'}]});
   const result=[];
   for(const row of rows){
    try{await this.crewStageAuthority(tx,actor,row,stage);}
    catch(error){if(error instanceof ForbiddenException)continue;throw error}
    result.push({id:row.id,revision:row.revision,status:row.status,marineAssetId:row.marineAssetId,boatName:row.marineAsset.name,
     duty:row.duty,memberName:[row.account.person.firstName,row.account.person.lastName].filter(Boolean).join(' '),
     documents:row.documents.map(({storageKey,...doc})=>({...doc,hasFile:Boolean(storageKey)}))});
   }
   return result;
  });
 }
 async crewStageDecision(actor:string,memberId:string,input:unknown,stage:'OPERATIONS'|'PLATFORM'){
  const {outcome,note,revision}=this.crewReviewInput(input,stage==='OPERATIONS'?['RECOMMEND','RETURN']:['APPROVE','RETURN','REJECT']);
  return this.db.serializable(async tx=>{
   await lockAccountIdentities(tx,[actor]);
   await tx.$queryRaw`SELECT "id" FROM "MarineCrewMember" WHERE "id"=${memberId} FOR UPDATE`;
   const row=await tx.marineCrewMember.findUnique({where:{id:memberId},include:{documents:true,
    account:{select:{status:true,personId:true}},marineAsset:{select:{id:true,status:true,organizationId:true,reviewCenterId:true}}}});
   const expected=stage==='OPERATIONS'?'OPERATIONS_PENDING':'PLATFORM_PENDING';
   if(!row||row.status!==expected||row.revision!==revision)throw new ConflictException('Crew review state changed.');
   await this.crewStageAuthority(tx,actor,row,stage);
   if(['RECOMMEND','APPROVE'].includes(outcome)) {
    if(row.account.status!=='ACTIVE'||['RETIRED','OUT_OF_SERVICE'].includes(row.marineAsset.status))
     throw new ConflictException('Crew account or boat is not operationally eligible.');
    this.crewDocumentBundle(row);
   }
   if(outcome==='APPROVE'){
    // Never infer professional eligibility from an arbitrary verified credential or a PDF.
    // Role-specific qualification-to-duty mapping and independent source verification
    // must be integrated before the final APPROVED transition is enabled.
    throw new ConflictException('F02_ROLE_SPECIFIC_QUALIFICATION_GATE_NOT_ACCEPTED');
   }
   const next=outcome==='RECOMMEND'?'PLATFORM_PENDING':outcome==='APPROVE'?'APPROVED':outcome==='REJECT'?'REJECTED':'RETURNED';
   const updated=await tx.marineCrewMember.update({where:{id:memberId},data:{status:next,reviewNote:note,revision:{increment:1},
    ...(stage==='OPERATIONS'?{operationsReviewedBy:outcome==='RECOMMEND'?actor:null,platformReviewedBy:null}:
     {platformReviewedBy:actor,approvedAt:outcome==='APPROVE'?new Date():null}),
    ...(next==='RETURNED'?{centerReviewedBy:null,operationsReviewedBy:null,approvedAt:null}:{})}});
   await this.audit.record({actorId:actor,action:stage==='OPERATIONS'?'MARINE_BOAT_CREW_OPERATIONS_DECISION':'MARINE_BOAT_CREW_PLATFORM_DECISION',
    resource:'MarineCrewMember',resourceId:memberId,metadata:{marineAssetId:row.marineAssetId,from:row.status,to:next,outcome,reason:note,
     revision:updated.revision,operationalReady:false}},tx);
   return {id:memberId,status:next,revision:updated.revision,operationalReady:false};
  });
 }
 async crewStageDocumentAccess(actor:string,memberId:string,documentId:string,stage:'OPERATIONS'|'PLATFORM'){
  const read=async(tx:Prisma.TransactionClient)=>{
   await lockAccountIdentities(tx,[actor]);
   const row=await tx.marineCrewMember.findUnique({where:{id:memberId},
    include:{marineAsset:{select:{organizationId:true,reviewCenterId:true}}}});
   if(!row||row.status!==(stage==='OPERATIONS'?'OPERATIONS_PENDING':'PLATFORM_PENDING'))
    throw new NotFoundException('Crew reviewer document unavailable.');
   await this.crewStageAuthority(tx,actor,row,stage);
   return tx.marineCrewDocument.findFirst({where:{id:documentId,marineCrewMemberId:memberId},select:{storageKey:true}});
  };
  const doc=await this.db.serializable(read);
  if(!doc?.storageKey||!await this.storage.exists(doc.storageKey))throw new NotFoundException('Crew file unavailable.');
  return this.db.serializable(async tx=>{
   const current=await read(tx);
   if(current?.storageKey!==doc.storageKey)throw new ConflictException('Crew document changed.');
   const access=this.storage.signedGet(doc.storageKey!,300);
   await this.audit.record({actorId:actor,action:'MARINE_BOAT_CREW_REVIEW_FILE_ACCESSED',resource:'MarineCrewDocument',resourceId:documentId,
    metadata:{memberId,stage,expiresAt:access.expiresAt}},tx);
   return access;
  });
 }
 async addBoatCrewDocument(actor:string,assetId:string,memberId:string,input:unknown){
  if(!input||typeof input!=='object'||Array.isArray(input))throw new BadRequestException('Invalid crew document.');
  const body=input as Record<string,unknown>;
  if(Object.keys(body).some(key=>!['documentType','referenceNumber','expiresAt','originalName','mimeType','base64'].includes(key)))
   throw new BadRequestException('Invalid crew document fields.');
  const documentType=typeof body.documentType==='string'?body.documentType:'';
  if(!['CREW_LICENSE','QUALIFICATION','CONTRACT'].includes(documentType))
   throw new BadRequestException('Unsupported crew document type.');
  if(typeof body.base64!=='string'||typeof body.originalName!=='string'||body.mimeType!=='application/pdf')
   throw new BadRequestException('A PDF document is required.');
  if(typeof body.referenceNumber!=='undefined'&&(typeof body.referenceNumber!=='string'||body.referenceNumber.length>120))
   throw new BadRequestException('Invalid document reference.');
  if(typeof body.expiresAt!=='undefined'&&typeof body.expiresAt!=='string')
   throw new BadRequestException('Invalid document expiry.');
  const expiresAt=this.parseExpiry(body.expiresAt as string|undefined);
  // Never accept account, status, reviewer or storage identity from the client.
  await this.db.serializable(async tx=>{
   await this.requireBoatOwner(tx,actor,assetId,true);
   const member=await tx.marineCrewMember.findFirst({where:{id:memberId,marineAssetId:assetId},select:{status:true}});
   if(!member||!['DRAFT','RETURNED'].includes(member.status))throw new ConflictException('Crew documents cannot be modified at this stage.');
  });
  const bytes=this.decodeDocument(body.base64);
  const {name,type}=this.validateDocument(body.originalName,body.mimeType,bytes);
  const sha256=createHash('sha256').update(bytes).digest('hex');
  const storageKey=this.storage.key(actor,memberId,type,'marine-assets');
  await this.storage.put(storageKey,bytes,type);
  try{
   return await this.db.serializable(async tx=>{
    const asset=await this.requireBoatOwner(tx,actor,assetId,true);
    await tx.$queryRaw`SELECT "id" FROM "MarineCrewMember" WHERE "id"=${memberId} FOR UPDATE`;
    const member=await tx.marineCrewMember.findFirst({where:{id:memberId,marineAssetId:asset.id}});
    if(!member||!['DRAFT','RETURNED'].includes(member.status))throw new ConflictException('Crew review state changed.');
    const row=await tx.marineCrewDocument.create({data:{marineCrewMemberId:memberId,documentType,referenceNumber:typeof body.referenceNumber==='string'?body.referenceNumber.trim()||null:null,
     expiresAt,storageKey,originalName:name,mimeType:type,byteSize:bytes.length,sha256,status:'PENDING'}});
    await tx.marineCrewMember.update({where:{id:memberId},data:{status:'DRAFT',reviewNote:null,centerReviewedBy:null,operationsReviewedBy:null,platformReviewedBy:null,approvedAt:null,revision:{increment:1}}});
    await this.audit.record({actorId:actor,action:'MARINE_BOAT_CREW_DOCUMENT_UPLOADED',resource:'MarineCrewDocument',resourceId:row.id,
     metadata:{marineAssetId:assetId,marineCrewMemberId:memberId,documentType,sha256}},tx);
    return {id:row.id,documentType,referenceNumber:row.referenceNumber,expiresAt:row.expiresAt,originalName:name,mimeType:type,
     byteSize:bytes.length,status:'PENDING',hasFile:true,operationalReady:false};
   });
  }catch(error){
   const persisted=await this.db.marineCrewDocument.findFirst({where:{storageKey},select:{id:true}}).catch(()=>({id:'unknown'}));
   if(!persisted)await this.storage.delete(storageKey);
   throw error;
  }
 }
 async boatCrewDocumentAccess(actor:string,assetId:string,memberId:string,documentId:string){
  const doc=await this.db.serializable(async tx=>{
   await this.requireBoatOwner(tx,actor,assetId);
   return tx.marineCrewDocument.findFirst({where:{id:documentId,marineCrewMemberId:memberId,marineCrewMember:{marineAssetId:assetId}},select:{storageKey:true}});
  });
  if(!doc?.storageKey||!await this.storage.exists(doc.storageKey))throw new NotFoundException('Crew document not found.');
  return this.db.serializable(async tx=>{
   await this.requireBoatOwner(tx,actor,assetId);
   const current=await tx.marineCrewDocument.findFirst({where:{id:documentId,marineCrewMemberId:memberId,storageKey:doc.storageKey,
    marineCrewMember:{marineAssetId:assetId}},select:{id:true}});
   if(!current)throw new ConflictException('Crew document changed.');
   const access=this.storage.signedGet(doc.storageKey!,300);
   await this.audit.record({actorId:actor,action:'MARINE_BOAT_CREW_DOCUMENT_ACCESSED',resource:'MarineCrewDocument',resourceId:documentId,
    metadata:{marineAssetId:assetId,marineCrewMemberId:memberId,expiresAt:access.expiresAt}},tx);
   return access;
  });
 }
 async listMine(accountId:string){
  const memberships=await this.db.organizationMember.findMany({where:{accountId,status:'ACTIVE',account:{status:'ACTIVE'},organization:{status:'ACTIVE',kind:{in:['DIVE_CENTER','MARINE_OPERATOR']}}},select:{organizationId:true}});
  const ids=memberships.map(x=>x.organizationId);if(!ids.length)return[];
  const assets=await this.db.marineAsset.findMany({where:{organizationId:{in:ids}},include:{documents:{orderBy:{updatedAt:'desc'}},maintenance:{orderBy:{updatedAt:'desc'}},readiness:{orderBy:{checkedAt:'desc'},take:1}},orderBy:{updatedAt:'desc'}});return assets.map(asset=>({...asset,documents:asset.documents.map(document=>({...this.publicDocument(document),reviewRevision:marineDocumentReviewRevision(document,this.assetIdentity(asset))}))}));
 }
 private assetIdentity<T extends {documents?:unknown;maintenance?:unknown;readiness?:unknown}>(asset:T){
  const {documents:_docs,maintenance:_maintenance,readiness:_readiness,...identity}=asset;
  return identity;
 }
 reviewCenters(){
  return this.db.organization.findMany({where:{kind:'DIVE_CENTER',status:'ACTIVE'},select:{id:true,displayName:true},orderBy:[{displayName:'asc'},{id:'asc'}]});
 }
 async bindCenter(actor:string,id:string,centerId:unknown){
  if(typeof centerId!=='string'||!centerId||centerId.length>100)throw new BadRequestException('اختر المركز الذي يتبع له القارب.');
  return this.db.serializable(async tx=>{
   const asset=await this.requireOwnedAsset(actor,id,true,tx);
   const org=await tx.organization.findUniqueOrThrow({where:{id:asset.organizationId}});
   if(org.kind!=='MARINE_OPERATOR'||org.ownerId!==actor)throw new ForbiddenException('تحديد المركز متاح لصاحب الجهة البحرية.');
   const center=await tx.organization.findFirst({where:{id:centerId,kind:'DIVE_CENTER',status:'ACTIVE'},select:{id:true}});
   if(!center)throw new BadRequestException('المركز المحدد غير متاح.');
   const current=await tx.marineAsset.findUniqueOrThrow({where:{id}});
   if(current.reviewCenterId===center.id)return {reviewCenterId:center.id};
   if(current.reviewCenterId)throw new ConflictException('سبق تحديد مركز القارب.');
   const claimed=await tx.marineAsset.updateMany({where:{id,reviewCenterId:null},data:{reviewCenterId:center.id}});
   if(claimed.count!==1)throw new ConflictException('تغير مركز القارب. حدّث الصفحة.');
   await this.audit.record({actorId:actor,action:'MARINE_REVIEW_CENTER_SELECTED',resource:'MarineAsset',resourceId:id,metadata:{centerId:center.id}},tx);
   return {reviewCenterId:center.id};
  });
 }
 private async operationsDelegate(tx:Prisma.TransactionClient, actor:string) {
  const platform = await reviewPlatform(tx);
  const key = this.marineGrantKey(platform.id, actor);
  const setting = await tx.operationalSetting.findUnique({where:{key}});
  if (!setting || platform.ownerId === actor) throw new ForbiddenException('يلزم تفويض مراجعة مستندات القوارب.');
  const participant = await eligibleReviewParticipant(tx, platform.id, 'MARINE_OPERATIONS', actor);
  const binding = this.marineGrantBinding(platform, participant.binding);
  if (setting.value !== binding) throw new ForbiddenException('تفويض مراجعة مستندات القوارب غير ساري.');
 }
 private marineGrantKey(organizationId:string, accountId:string) {
  return 'MARINE_DOCUMENT_RECOMMENDER:v1:' + organizationId + ':' + accountId;
 }
 private marineGrantBinding(platform:Awaited<ReturnType<typeof reviewPlatform>>, participant:Awaited<ReturnType<typeof eligibleReviewParticipant>>['binding']) {
  const scope = {platformId:platform.id, ownerId:platform.ownerId, platformRevision:platform.platformRevision,
   ownerAuthority:platform.ownerAuthorityRevision, ownerMembership:platform.ownerMemberRevision, ownerStatus:platform.ownerStatusRevision, participant};
  return createHash('sha256').update(JSON.stringify(scope)).digest('hex');
 }
 async recommendationCapability(actor:string) {
  try {
   await this.db.serializable(tx=>this.operationsDelegate(tx, actor));
   return {canRecommend:true};
  } catch (error) {
   if (error instanceof ForbiddenException) return {canRecommend:false};
   throw error;
  }
 }
 async setRecommendationDelegate(actor:string, input:{email?:string; enabled?:boolean}) {
  if (!input || typeof input.email!=='string' || !input.email.trim() || input.email.length>254 || typeof input.enabled!=='boolean')
   throw new BadRequestException('حدّد بريد موظف العمليات البحرية وإجراء التفويض.');
  const email=input.email.trim().toLowerCase(), enabled=input.enabled;
  return this.db.serializable(async tx=>{
   const platform=await reviewPlatform(tx);
   if(platform.ownerId!==actor) throw new ForbiddenException('تفويض التوصية من اختصاص الإدارة العليا.');
   const account=await tx.account.findUnique({where:{email},select:{id:true}});
   if(!account || account.id===actor) throw new BadRequestException('اختر حساب موظف عمليات بحرية مستقل.');
   const key=this.marineGrantKey(platform.id,account.id);
   if(enabled){
    const participant=await eligibleReviewParticipant(tx,platform.id,'MARINE_OPERATIONS',account.id);
    const value=this.marineGrantBinding(platform,participant.binding);
    await tx.operationalSetting.upsert({where:{key},create:{key,value},update:{value}});
   } else {
    await tx.operationalSetting.deleteMany({where:{key}});
   }
   await this.audit.record({actorId:actor,action:enabled?'MARINE_RECOMMENDER_GRANTED':'MARINE_RECOMMENDER_REVOKED',resource:'Organization',resourceId:platform.id,metadata:{accountId:account.id}},tx);
   return {enabled};
  });
 }
 private async reviewScope(tx:Prisma.TransactionClient,actor:string,stage:ReviewStage):Promise<Prisma.MarineAssetDocumentWhereInput>{
  if(stage==='PLATFORM'){
   const platform=await reviewPlatform(tx);
   if(actor!==platform.ownerId)throw new ForbiddenException('يتطلب القرار صلاحية الإدارة العليا للمنصة.');
   return {status:{in:['PLATFORM_PENDING','ON_HOLD']},centerApprovedBy:{not:null},operationsRecommendedBy:{not:null}};
  }
  if(stage==='OPERATIONS'){
   await this.operationsDelegate(tx,actor);
   return {status:{in:['OPERATIONS_PENDING','PLATFORM_PENDING','ON_HOLD']},centerApprovedBy:{not:null,notIn:[actor]},operationsRecommendedBy:null};
  }
  const centers=await tx.organization.findMany({where:{ownerId:actor,kind:'DIVE_CENTER',status:'ACTIVE',owner:{status:'ACTIVE',emailVerifiedAt:{not:null}},
   NOT:{members:{some:{accountId:actor,status:{not:'ACTIVE'}}}}},select:{id:true}});
  const ids=centers.map(center=>center.id);
  return {status:'PENDING',marineAsset:{OR:[{organizationId:{in:ids}},{reviewCenterId:{in:ids}}]}};
 }
 private async prepareFile(accountId:string,assetId:string,input:DocumentInput,currentDigest?:string|null):Promise<Upload|null>{
  if(input.base64===undefined&&input.originalName===undefined&&input.mimeType===undefined)return null;
  if(!input.base64||!input.originalName||!input.mimeType)throw new BadRequestException('Complete file metadata and content are required.');
  const bytes=this.decodeDocument(input.base64),{name,type}=this.validateDocument(input.originalName,input.mimeType,bytes);
  const sha256=createHash('sha256').update(bytes).digest('hex');
  if(currentDigest===sha256)return null;
  if(await this.db.marineAssetDocument.findUnique({where:{sha256},select:{id:true}}))throw new BadRequestException('This document has already been uploaded.');
  const file={bytes,name,type,sha256,storageKey:this.storage.key(accountId,assetId,type,'marine-assets')};
  await this.storage.put(file.storageKey,file.bytes,file.type);
  return file;
 }
 private fileFields(file:Upload|null){
  return file?{storageKey:file.storageKey,originalName:file.name,mimeType:file.type,byteSize:file.bytes.length,sha256:file.sha256}:{};
 }
 private async discardUncommitted(file:Upload|null){
  if(file){
   const retained=await this.db.marineAssetDocument.findUnique({where:{storageKey:file.storageKey},select:{id:true}}).catch(()=>true);
   if(!retained)await this.storage.delete(file.storageKey);
  }
 }
 async addDocument(accountId:string,marineAssetId:string,input:{documentType:string;referenceNumber?:string;expiresAt?:string;originalName?:string;mimeType?:string;base64?:string}){
  await this.requireOwnedAsset(accountId,marineAssetId,true);
  if(!(REQUIRED_MARINE_DOCUMENTS as readonly string[]).includes(input.documentType))throw new BadRequestException('Unsupported marine document type.');
  const expiresAt=this.parseExpiry(input.expiresAt);
  const file=await this.prepareFile(accountId,marineAssetId,input);
  try{return await this.db.serializable(async tx=>{
   await this.requireOwnedAsset(accountId,marineAssetId,true,tx);
   const row=await tx.marineAssetDocument.create({data:{marineAssetId,documentType:input.documentType,referenceNumber:input.referenceNumber?.trim()||null,expiresAt,status:'PENDING',verifiedAt:null,...this.fileFields(file)}});
   await this.audit.record({actorId:accountId,action:'MARINE_DOCUMENT_CREATED',resource:'MarineAssetDocument',resourceId:row.id,metadata:{marineAssetId,hasFile:Boolean(file)}},tx);
   return this.publicDocument(row);
  });}
  catch(error){await this.discardUncommitted(file);throw error}
 }
 async documentAccess(accountId:string,marineAssetId:string,documentId:string){
  const document=await this.db.marineAssetDocument.findFirst({where:{id:documentId,marineAssetId},include:{marineAsset:{select:{organizationId:true}}}});
  if(!document?.storageKey)throw new NotFoundException('Marine document file not found.');
  await this.requireMember(accountId,document.marineAsset.organizationId);
  if(!await this.storage.exists(document.storageKey))throw new NotFoundException('Marine document bytes not found.');
  return this.db.serializable(async tx=>{
   await this.requireOwnedAsset(accountId,marineAssetId,false,tx);
   const current=await tx.marineAssetDocument.findFirst({where:{id:documentId,marineAssetId,storageKey:document.storageKey},select:{id:true}});
   if(!current)throw new NotFoundException('Marine document file changed.');
   const access=this.storage.signedGet(document.storageKey!,300);await this.audit.record({actorId:accountId,action:'MARINE_DOCUMENT_ACCESS_ISSUED',resource:'MarineAssetDocument',resourceId:document.id,metadata:{accountId,marineAssetId,mode:'OWNER',expiresAt:access.expiresAt}},tx);return access;
  });
 }
 async reviewerDocumentAccess(accountId:string,documentId:string,stage:ReviewStage='PLATFORM'){
  const read=async(tx:Prisma.TransactionClient)=>{
   const scope=await this.reviewScope(tx,accountId,stage);
   return tx.marineAssetDocument.findFirst({where:{AND:[scope,{id:documentId}]},select:{storageKey:true}});
  };
  const document=await this.db.serializable(read);
  if(!document?.storageKey||!await this.storage.exists(document.storageKey))throw new NotFoundException('Marine document file not found.');
  return this.db.serializable(async tx=>{
   const current=await read(tx);
   if(current?.storageKey!==document.storageKey)throw new ConflictException('تغيرت الوثيقة أو مرحلة مراجعتها.');
   const access=this.storage.signedGet(document.storageKey!,300);
   await this.audit.record({actorId:accountId,action:'MARINE_DOCUMENT_ACCESS_ISSUED',resource:'MarineAssetDocument',resourceId:documentId,metadata:{mode:stage,expiresAt:access.expiresAt}},tx);
   return access;
  });
 }
 async updateDocument(accountId:string,marineAssetId:string,documentId:string,input:DocumentInput){
  await this.requireOwnedAsset(accountId,marineAssetId,true);
  if(!input||Object.keys(input).some(k=>!['referenceNumber','expiresAt','expectedRevision','base64','originalName','mimeType'].includes(k)))throw new BadRequestException('حقول التعديل غير صالحة.');
  if(input.referenceNumber!==undefined&&(typeof input.referenceNumber!=='string'||input.referenceNumber.length>120))throw new BadRequestException('رقم مرجع الوثيقة غير صالح.');
  if(input.expiresAt!==undefined&&typeof input.expiresAt!=='string')throw new BadRequestException('تاريخ انتهاء الوثيقة غير صالح.');
  const initial=await this.db.marineAssetDocument.findFirst({where:{id:documentId,marineAssetId},include:{marineAsset:true}});
  if(!initial)throw new NotFoundException('Marine document not found.');
  if(!['PENDING','RETURNED'].includes(initial.status))throw new BadRequestException('هذه الوثيقة غير متاحة للتعديل.');
  const {marineAsset,...before}=initial;
  const revision=marineDocumentReviewRevision(before,marineAsset);
  if((input.expectedRevision!==undefined||initial.status==='RETURNED')&&input.expectedRevision!==revision)throw new ConflictException('حدّث الوثيقة قبل التعديل.');
  const expiresAt=input.expiresAt===undefined?initial.expiresAt:this.parseExpiry(input.expiresAt);
  const file=await this.prepareFile(accountId,marineAssetId,input,initial.sha256);
  let updated;
  try{updated=await this.db.serializable(async tx=>{
   await this.requireOwnedAsset(accountId,marineAssetId,true,tx);
   const current=await tx.marineAssetDocument.findUniqueOrThrow({where:{id:documentId},include:{marineAsset:true}});
   const {marineAsset:asset,...doc}=current;
   if(marineDocumentReviewRevision(doc,asset)!==revision)throw new ConflictException('تغيرت الوثيقة أثناء الحفظ.');
   const reference=input.referenceNumber===undefined?doc.referenceNumber:input.referenceNumber.trim()||null;
   if(doc.status==='RETURNED'&&!file&&reference===doc.referenceNumber&&expiresAt?.getTime()===doc.expiresAt?.getTime())throw new BadRequestException('أرفق نسخة معدلة أو صحح بيانات الوثيقة.');
   const row=await tx.marineAssetDocument.update({where:{id:documentId},data:{referenceNumber:reference,expiresAt,...this.fileFields(file),status:'PENDING',verifiedAt:null,centerApprovedBy:null,operationsRecommendedBy:null,reviewNote:null}});
   await this.audit.record({actorId:accountId,action:'MARINE_DOCUMENT_RESUBMITTED',resource:'MarineAssetDocument',resourceId:documentId,metadata:{previousRevision:revision,previousFileHash:doc.sha256,fileHash:row.sha256,from:doc.status}},tx);
   return this.publicDocument(row);
  })}catch(error){await this.discardUncommitted(file);throw error}
  if(file&&initial.storageKey)await this.storage.delete(initial.storageKey);
  return updated;
 }
 async pendingDocuments(actor:string,stage:ReviewStage){
  return this.db.serializable(async tx=>{
   const where=await this.reviewScope(tx,actor,stage);
   const rows=await tx.marineAssetDocument.findMany({where,include:{marineAsset:true},orderBy:[{createdAt:'asc'},{id:'asc'}]});
   return rows.map(({marineAsset,...doc})=>({...this.publicDocument(doc),marineAsset,reviewRevision:marineDocumentReviewRevision(doc,marineAsset)}));
  });
 }
 async decideDocument(actorId:string,documentId:string,body:unknown,stage:ReviewStage='PLATFORM'){
  if(!body||typeof body!=='object'||Array.isArray(body))throw new BadRequestException('Invalid marine document decision.');
  const input=body as Record<string,unknown>,outcome=String(input.outcome);
  const outcomes={CENTER:['FORWARD','RETURNED'],OPERATIONS:['RECOMMEND','RETURNED'],PLATFORM:['VERIFIED','REJECTED','RETURNED','ON_HOLD']}[stage];
  if(Object.keys(input).some(k=>!['outcome','expectedRevision','note'].includes(k))||!outcomes.includes(outcome)||typeof input.expectedRevision!=='string'||!/^[a-f0-9]{64}$/.test(input.expectedRevision))throw new BadRequestException('راجع الوثيقة قبل اتخاذ القرار.');
  const note=typeof input.note==='string'?input.note.trim():'';
  if(note.length>1000||(['RECOMMEND','REJECTED','RETURNED','ON_HOLD'].includes(outcome)&&!note))throw new BadRequestException('اكتب سبب القرار أو التعديل المطلوب.');
  return this.db.serializable(async tx=>{
   await lockAccountIdentities(tx,[actorId]);
   const scope=await this.reviewScope(tx,actorId,stage);
   const row=await tx.marineAssetDocument.findFirst({where:{AND:[scope,{id:documentId}]},include:{marineAsset:true}});
   if(!row)throw new ConflictException('الوثيقة غير متاحة في مرحلة المراجعة الحالية.');
   const {marineAsset,...doc}=row;
   if(marineDocumentReviewRevision(doc,marineAsset)!==input.expectedRevision)throw new ConflictException('تغيرت الوثيقة أو هوية القارب؛ أعد القراءة والمراجعة.');
   if(['FORWARD','RECOMMEND','VERIFIED'].includes(outcome)&&!doc.storageKey)throw new ConflictException('أرفق ملف الوثيقة قبل اعتمادها.');
   if(stage==='PLATFORM'&&(doc.centerApprovedBy===actorId||doc.operationsRecommendedBy===actorId))throw new ForbiddenException('يتطلب القرار النهائي حساب الإدارة العليا المستقل عن تدقيق المركز.');
   if(outcome==='ON_HOLD'&&doc.status==='ON_HOLD')throw new ConflictException('الطلب معلق بالفعل.');
   const status=outcome==='FORWARD'?'OPERATIONS_PENDING':outcome==='RECOMMEND'?'PLATFORM_PENDING':outcome;
   const updated=await tx.marineAssetDocument.update({where:{id:documentId},data:{status,verifiedAt:outcome==='VERIFIED'?new Date():null,reviewNote:note||null,
    ...(outcome==='FORWARD'?{centerApprovedBy:actorId,operationsRecommendedBy:null}:outcome==='RECOMMEND'?{operationsRecommendedBy:actorId}:outcome==='RETURNED'?{centerApprovedBy:null,operationsRecommendedBy:null}:{})}});
   await this.audit.record({actorId,action:{CENTER:'MARINE_DOCUMENT_CENTER_REVIEWED',OPERATIONS:'MARINE_DOCUMENT_OPERATIONS_REVIEWED',PLATFORM:'MARINE_DOCUMENT_REVIEWED'}[stage],resource:'MarineAssetDocument',resourceId:documentId,
    metadata:{accountId:actorId,from:doc.status,outcome,expectedRevision:input.expectedRevision,marineAssetId:marineAsset.id,registrationNumber:marineAsset.registrationNumber,note}},tx);
   return this.publicDocument(updated);
  });
 }
 async addMaintenance(marineAssetId:string,input:{maintenanceType:string;dueAt?:string;notes?:string}){
  const asset=await this.db.marineAsset.findUnique({where:{id:marineAssetId},select:{id:true}});
  if(!asset)throw new NotFoundException('Marine asset not found.');
  if(!input.maintenanceType?.trim())throw new BadRequestException('Maintenance type is required.');
  return this.db.marineMaintenanceRecord.create({data:{marineAssetId,maintenanceType:input.maintenanceType.trim(),dueAt:this.parseDueAt(input.dueAt),notes:input.notes?.trim()||null}});
 }
 async addOwnedMaintenance(accountId:string,marineAssetId:string,input:{maintenanceType:string;dueAt?:string;notes?:string}){
  await this.requireOwnedAsset(accountId,marineAssetId,true);
  return this.addMaintenance(marineAssetId,input);
 }
 async completeMaintenance(recordId:string){
  const [schema]=await this.db.$queryRaw<Array<{present:boolean}>>`SELECT to_regclass('"MaintenanceWorkOrder"') IS NOT NULL AS present`;
  if(schema.present){const managed=await this.db.$queryRaw<Array<{id:string}>>`SELECT "id" FROM "MaintenanceWorkOrder" WHERE "maintenanceRecordId"::text=${recordId} LIMIT 1`;if(managed.length)throw new BadRequestException('أمر الصيانة يتطلب إثبات التنفيذ والفحص والإقفال من مسار أوامر العمل.');}
  const record=await this.db.marineMaintenanceRecord.findUnique({where:{id:recordId}});
  if(!record)throw new NotFoundException('Marine maintenance record not found.');
  if(record.status==='COMPLETED')throw new BadRequestException('Marine maintenance record is already completed.');
  return this.db.marineMaintenanceRecord.update({where:{id:recordId},data:{status:'COMPLETED',completedAt:new Date()}});
 }
 async completeOwnedMaintenance(accountId:string,marineAssetId:string,recordId:string){
  const record=await this.db.marineMaintenanceRecord.findFirst({where:{id:recordId,marineAssetId},include:{marineAsset:{select:{organizationId:true}}}});
  if(!record)throw new NotFoundException('Marine maintenance record not found.');
  await this.requireMember(accountId,record.marineAsset.organizationId,true);
  return this.completeMaintenance(recordId);
 }
 async evaluateOwnedReadiness(accountId:string,marineAssetId:string){
  await this.requireOwnedAsset(accountId,marineAssetId);
  return this.evaluateReadiness(marineAssetId,undefined,accountId);
 }
 async reviewAssets(){
  const assets=await this.db.marineAsset.findMany({include:{documents:{where:{status:{in:['OPERATIONS_PENDING','PLATFORM_PENDING','ON_HOLD','VERIFIED','REJECTED']}},orderBy:{updatedAt:'desc'}},maintenance:{orderBy:{updatedAt:'desc'}},readiness:{orderBy:{checkedAt:'desc'},take:1}},orderBy:{updatedAt:'desc'},take:200});
  return assets.map(asset=>({...asset,documents:asset.documents.map(document=>this.publicDocument(document))}));
 }
 async decideAssetStatus(marineAssetId:string,status:MarineAssetDecision){
  if(!['ACTIVE','SUSPENDED','OUT_OF_SERVICE'].includes(status))throw new BadRequestException('Invalid marine asset status decision.');
  const asset=await this.db.marineAsset.findUnique({where:{id:marineAssetId},select:{id:true}});
  if(!asset)throw new NotFoundException('Marine asset not found.');
  if(status==='ACTIVE'){
   const readiness=await this.evaluateReadiness(marineAssetId);
   const blockers=readiness.reasonCodes.filter(code=>code!=='ASSET_NOT_ACTIVE'&&code!=='CALENDAR_RESOURCE_NOT_LINKED');
   if(blockers.length)throw new BadRequestException('Marine asset cannot be activated until required documents and blocking maintenance are resolved.');
  }
  return this.db.marineAsset.update({where:{id:marineAssetId},data:{status}});
 }
 async linkCalendarResource(marineAssetId:string,resourceId:string){
  const [asset,resource]=await Promise.all([this.db.marineAsset.findUnique({where:{id:marineAssetId}}),this.db.calendarResource.findUnique({where:{id:resourceId}})]);
  if(!asset)throw new NotFoundException('Marine asset not found.');
  if(!resource||resource.type!=='BOAT'||!resource.active)throw new BadRequestException('Active BOAT calendar resource is required.');
  if(resource.referenceId&&resource.referenceId!==marineAssetId)throw new BadRequestException('Calendar resource is linked to another reference.');
  return this.db.$transaction(async tx=>{
   await tx.calendarResource.update({where:{id:resourceId},data:{referenceId:marineAssetId}});
   return tx.marineAsset.update({where:{id:marineAssetId},data:{calendarResourceId:resourceId}});
  });
 }
 async readinessForCalendarResource(resourceId:string,tripId?:string,checkedByAccountId?:string,tx:Prisma.TransactionClient=this.db){
  const asset=await tx.marineAsset.findUnique({where:{calendarResourceId:resourceId},select:{id:true}});
  if(!asset)return{status:'NOT_READY' as const,reasonCodes:['MARINE_ASSET_NOT_LINKED']};
  return this.evaluateReadiness(asset.id,tripId,checkedByAccountId,tx);
 }
 async evaluateReadiness(marineAssetId:string,tripId?:string,checkedByAccountId?:string,tx:Prisma.TransactionClient=this.db):Promise<MarineReadinessResult>{
  const asset=await tx.marineAsset.findUnique({where:{id:marineAssetId},include:{documents:true,maintenance:true}});
  if(!asset)throw new NotFoundException('Marine asset not found.');
  const{status,reasonCodes:reasons}=inspectMarineReadiness(asset);
  await tx.marineReadinessSnapshot.create({data:{marineAssetId,tripId:tripId??null,status,reasonCodes:reasons,checkedByAccountId:checkedByAccountId??null}});
  return{status,reasonCodes:reasons};
 }
}
