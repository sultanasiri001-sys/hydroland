import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException,UnauthorizedException} from '@nestjs/common';
import {Prisma,type AcademyLiveClass} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {DatabaseService} from '../database/database.service';
import {AuditService} from '../audit/audit.service';
import {lockAccountIdentities} from '../admin/admin-authorization';
import {requireCourseCollection} from '../commerce/course-collection';
import {participationTrainingGate} from '../participation/participation-evaluator';
import {hasInstructorCenterAccess} from './training-center-scope';
import {assertTrainingStandardReady,standardRequest} from './training-standard-store';
import {courseSchedulable,sessionEvidence} from './training-session-policy';
import {AcademyContentService} from './academy-content.service';
import {AcademyZoomProvider,type ZoomMeeting} from './academy-zoom.provider';
import {AcademyZoomError,zoomChallenge,zoomDate,zoomHash,zoomMeetingId,zoomMeetingUuid,zoomObject,zoomRevision,zoomText,zoomTimezone,zoomUuid,zoomWebhookSignature} from './academy-zoom.domain';

type Tx=Prisma.TransactionClient;
const graph={trainingRecord:{include:{enrollment:true,certificate:{select:{id:true}}}}} satisfies Prisma.TrainingSessionInclude;
type Session=Prisma.TrainingSessionGetPayload<{include:typeof graph}>;
type Scope={session:Session;manager:boolean;participant:boolean;sourceHash:string;operationalEligible:boolean};
type Kind='CREATE'|'SYNC'|'CANCEL';
const fail=():never=>{throw new ForbiddenException('Current scoped academy live-class access is required.');};
const input=<T>(work:()=>T)=>{try{return work();}catch(error){if(error instanceof AcademyZoomError)throw new BadRequestException(error.message);throw error;}};

@Injectable()
export class AcademyLiveService {
  constructor(private readonly db:DatabaseService,private readonly audit:AuditService,private readonly provider:AcademyZoomProvider,private readonly learning:AcademyContentService){}
  configuration(){const {configurationHash:_hash,...safe}=this.provider.configuration();return safe;}
  private async account(tx:Tx,actorId:string){
    await lockAccountIdentities(tx,[actorId]);
    await tx.$queryRaw`SELECT "id" FROM "RoleAssignment" WHERE "accountId"::text=${actorId} FOR SHARE`;
    const account=await tx.account.findFirst({where:{id:actorId,status:'ACTIVE',emailVerifiedAt:{not:null}},select:{id:true,roleAssignments:{where:{status:'ACTIVE'},select:{role:true}}}});
    if(!account)fail();return account!;
  }
  private async scope(tx:Tx,actorId:string,sessionId:string,allowStudent=true,cleanup=false):Promise<Scope>{
    const actor=await this.account(tx,actorId);
    await tx.$queryRaw`SELECT "id" FROM "TrainingSession" WHERE "id"::text=${sessionId} FOR SHARE`;
    const session=await tx.trainingSession.findUnique({where:{id:sessionId},include:graph});
    if(!session)fail();
    await tx.$queryRaw`SELECT "id" FROM "TrainingEnrollment" WHERE "id"::text=${session!.trainingRecord.enrollmentId} FOR SHARE`;
    const enrollment=session!.trainingRecord.enrollment,centerId=enrollment.centerOrganizationId;
    if(!centerId)fail();
    await tx.$queryRaw`SELECT "id" FROM "Organization" WHERE "id"::text=${centerId} FOR SHARE`;
    const center=await tx.organization.findUnique({where:{id:centerId!},select:{status:true,kind:true}});
    const admin=actor.roleAssignments.some(row=>row.role==='ADMIN');
    if(!center||center.kind!=='DIVE_CENTER'||center.status!=='ACTIVE'&&!(cleanup&&admin))fail();
    await tx.$queryRaw`SELECT "id" FROM "OrganizationMember" WHERE "organizationId"::text=${centerId} AND "accountId"::text=${actorId} FOR SHARE`;
    const member=await tx.organizationMember.findFirst({where:{accountId:actorId,organizationId:centerId!,status:'ACTIVE',role:{in:['OWNER','ADMIN','OPERATOR']}},select:{id:true}});
    const operator=Boolean(member)&&actor.roleAssignments.some(row=>row.role==='DIVE_CENTER');
    const instructor=session!.instructorAccountId===actorId&&actor.roleAssignments.some(row=>row.role==='INSTRUCTOR')&&await hasInstructorCenterAccess(tx,actorId,centerId);
    const participant=enrollment.studentAccountId===actorId||instructor;
    const manager=admin||operator||instructor;
    if(!manager&&!(allowStudent&&enrollment.studentAccountId===actorId))fail();
    if(!cleanup){
      await tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id"::text=${session!.instructorAccountId} FOR SHARE`;
      await tx.$queryRaw`SELECT "id" FROM "RoleAssignment" WHERE "accountId"::text=${session!.instructorAccountId} AND "role"='INSTRUCTOR' FOR SHARE`;
      if(!await tx.account.findFirst({where:{id:session!.instructorAccountId,status:'ACTIVE',emailVerifiedAt:{not:null},roleAssignments:{some:{role:'INSTRUCTOR',status:'ACTIVE'}}},select:{id:true}})||!await hasInstructorCenterAccess(tx,session!.instructorAccountId,centerId))fail();
    }
    const context=sessionEvidence(session!.evidence).trainingStandardContext;
    const environment=context&&typeof context==='object'&&!Array.isArray(context)?context.environment:undefined;
    if(!cleanup){
      if(!session!.trainingStageId||environment!=='ONLINE')throw new ConflictException('The original session must explicitly adopt an approved native ONLINE environment.');
      const stage=await tx.trainingStage.findFirst({where:{id:session!.trainingStageId,trainingRecordId:session!.trainingRecordId,deliveryMode:{in:['ONLINE','BLENDED']}},select:{id:true}});
      if(!stage||session!.tripId||session!.vesselId||session!.facilityOrSiteId)throw new ConflictException('A physical training operation cannot be converted into a virtual class.');
    }
    if(!session!.endsAt||session!.endsAt<=session!.startsAt||session!.endsAt.getTime()-session!.startsAt.getTime()>86400000)throw new ConflictException('A bounded original session start and end are required.');
    if(!cleanup){
      if(enrollment.status!=='ACTIVE'||!courseSchedulable({...enrollment,record:session!.trainingRecord})||!await tx.account.findFirst({where:{id:enrollment.studentAccountId,status:'ACTIVE',emailVerifiedAt:{not:null}},select:{id:true}}))fail();
      const binding=await tx.academyEnrollmentBinding.findUnique({where:{enrollmentId:enrollment.id},select:{curriculumVersionId:true}});
      if(binding)await this.learning.learningAccess(tx,enrollment.studentAccountId,enrollment.id);
      // Catalog publication never substitutes for the original reviewed native
      // program, instructor qualifications or operational source adoption.
      await standardRequest(()=>assertTrainingStandardReady(tx,enrollment,session!.instructorAccountId,session!.startsAt,context??null));
      await requireCourseCollection(tx,enrollment);await participationTrainingGate(tx,enrollment.id,session!.startsAt,session!.endsAt??undefined);
    }
    const binding=await tx.academyEnrollmentBinding.findUnique({where:{enrollmentId:enrollment.id},select:{curriculumVersionId:true}});
    const metadata=enrollment.metadata&&typeof enrollment.metadata==='object'&&!Array.isArray(enrollment.metadata)?enrollment.metadata:{};
    const sourceHash=zoomHash(JSON.stringify({sessionId:session!.id,recordId:session!.trainingRecordId,stageId:session!.trainingStageId,instructorId:session!.instructorAccountId,enrollmentId:enrollment.id,studentId:enrollment.studentAccountId,centerId,courseCode:enrollment.courseCode,startsAt:session!.startsAt.toISOString(),endsAt:session!.endsAt.toISOString(),curriculumVersionId:binding?.curriculumVersionId??null,trainingStandard:metadata.trainingStandard??null,trainingStandardContext:context??null}));
    return{session:session!,manager,participant,sourceHash,operationalEligible:!cleanup};
  }
  private async row(tx:Tx,id:string,exclusive=false){
    if(exclusive)await tx.$queryRaw`SELECT "id" FROM "AcademyLiveClass" WHERE id=${id} FOR UPDATE`;
    const row=await tx.academyLiveClass.findUnique({where:{id}});if(!row)throw new NotFoundException('Live class not found.');return row;
  }
  private async view(tx:Tx,scope:Scope,row:AcademyLiveClass|null){
    const now=new Date(),session=scope.session,config=this.configuration();
    const sourceCurrent=Boolean(row&&row.sourceHash===scope.sourceHash&&!['CANCELLED','COMPLETED'].includes(session.status));
    const canJoin=Boolean(scope.operationalEligible&&scope.participant&&row?.state==='PROVISIONED'&&row.joinUrl&&sourceCurrent&&config.configured&&config.operationallyAuthorized&&now.getTime()>=session.startsAt.getTime()-1800000&&now<session.endsAt!);
    const attendance=row?await tx.academyLiveAttendance.findMany({where:{liveClassId:row.id},select:{accountId:true,eventType:true,occurredAt:true},orderBy:{occurredAt:'asc'},take:200}):[];
    const pending=row?await tx.academyLiveOperation.findFirst({where:{liveClassId:row.id,state:{in:['RESERVED','UNCERTAIN']},kind:{in:['CREATE','SYNC','CANCEL']}},select:{state:true,createdAt:true},orderBy:{createdAt:'desc'}}):null;
    const reconciliationRequired=Boolean(pending&&(pending.state==='UNCERTAIN'||pending.createdAt.getTime()<=now.getTime()-120000));
    return{id:row?.id??null,trainingSessionId:session.id,enrollmentId:session.trainingRecord.enrollmentId,courseCode:session.trainingRecord.enrollment.courseCode,topic:row?.topic??session.trainingRecord.enrollment.courseCode,startsAt:session.startsAt,endsAt:session.endsAt,timezone:row?.timezone??'UTC',state:row?.state??'UNPLANNED',revision:row?.revision??null,expectedSessionRevision:session.updatedAt,sourceCurrent,providerState:row?.providerState??config.connectionState,pendingOperationState:pending?.state??null,reconciliationRequired,canManage:scope.manager,canJoin:canJoin&&!pending,attendance,joinUrl:null,officialConnectionVerified:false,externalAdmissionControlledByProvider:true};
  }
  private async enrollmentRead(tx:Tx,actorId:string,enrollmentId:string){
    const actor=await this.account(tx,actorId);
    await tx.$queryRaw`SELECT "id" FROM "TrainingEnrollment" WHERE "id"::text=${enrollmentId} FOR SHARE`;
    const enrollment=await tx.trainingEnrollment.findUnique({where:{id:enrollmentId}});if(!enrollment||enrollment.status!=='ACTIVE'||!enrollment.centerOrganizationId)fail();
    const centerId=enrollment!.centerOrganizationId!;
    await tx.$queryRaw`SELECT "id" FROM "Organization" WHERE "id"::text=${centerId} FOR SHARE`;
    if(!await tx.organization.findFirst({where:{id:centerId,kind:'DIVE_CENTER',status:'ACTIVE'},select:{id:true}}))fail();
    const admin=actor.roleAssignments.some(row=>row.role==='ADMIN');
    const operator=actor.roleAssignments.some(row=>row.role==='DIVE_CENTER')&&Boolean(await tx.organizationMember.findFirst({where:{accountId:actorId,organizationId:centerId,status:'ACTIVE',role:{in:['OWNER','ADMIN','OPERATOR']}},select:{id:true}}));
    const instructor=actor.roleAssignments.some(row=>row.role==='INSTRUCTOR')&&await hasInstructorCenterAccess(tx,actorId,centerId)&&Boolean(await tx.trainingSession.findFirst({where:{instructorAccountId:actorId,trainingRecord:{enrollmentId}},select:{id:true}}));
    if(enrollment!.studentAccountId!==actorId&&!admin&&!operator&&!instructor)fail();
    const binding=await tx.academyEnrollmentBinding.findUnique({where:{enrollmentId},select:{enrollmentId:true}});
    if(binding)await this.learning.learningAccess(tx,enrollment!.studentAccountId,enrollmentId);
    else{await requireCourseCollection(tx,enrollment!);await participationTrainingGate(tx,enrollmentId);}
    return enrollment!;
  }
  async sessions(actorId:string,enrollmentId:string){
    return this.db.serializable(async tx=>{
      await this.enrollmentRead(tx,actorId,enrollmentId);
      const rows=await tx.trainingSession.findMany({where:{trainingRecord:{enrollmentId}},select:{id:true,trainingStageId:true,tripId:true,vesselId:true,facilityOrSiteId:true,evidence:true},orderBy:{startsAt:'asc'},take:100});
      const stages=await tx.trainingStage.findMany({where:{id:{in:rows.map(row=>row.trainingStageId).filter((id):id is string=>Boolean(id))},deliveryMode:{in:['ONLINE','BLENDED']}},select:{id:true}});
      const ids=new Set(stages.map(row=>row.id)),result=[];
      for(const row of rows){const context=sessionEvidence(row.evidence).trainingStandardContext;if(!context||typeof context!=='object'||Array.isArray(context)||context.environment!=='ONLINE'||!row.trainingStageId||!ids.has(row.trainingStageId)||row.tripId||row.vesselId||row.facilityOrSiteId)continue;const scoped=await this.scope(tx,actorId,row.id);result.push(await this.view(tx,scoped,await tx.academyLiveClass.findUnique({where:{trainingSessionId:row.id}})));}
      return{enrollmentId,sessions:result};
    });
  }
  async manageable(actorId:string,query:unknown){
    const body=input(()=>zoomObject(query,['enrollmentId']));const enrollmentId=body.enrollmentId===undefined?undefined:input(()=>zoomUuid(body.enrollmentId));
    return this.db.serializable(async tx=>{
      const actor=await this.account(tx,actorId),admin=actor.roleAssignments.some(row=>row.role==='ADMIN');
      const memberships=await tx.organizationMember.findMany({where:{accountId:actorId,status:'ACTIVE',role:{in:['OWNER','ADMIN','OPERATOR','INSTRUCTOR']},organization:{kind:'DIVE_CENTER',status:'ACTIVE'}},select:{organizationId:true,role:true}});
      const centerIds=actor.roleAssignments.some(row=>row.role==='DIVE_CENTER')?memberships.filter(row=>row.role!=='INSTRUCTOR').map(row=>row.organizationId):[];
      const instructor=actor.roleAssignments.some(row=>row.role==='INSTRUCTOR'),instructorCenterIds=memberships.filter(row=>['OWNER','ADMIN','INSTRUCTOR'].includes(row.role)).map(row=>row.organizationId);
      if(!admin&&!centerIds.length&&!instructor)fail();
      const candidates=await tx.trainingSession.findMany({where:{...(enrollmentId?{trainingRecord:{enrollmentId}}:{}),...(admin?{}:{OR:[{trainingRecord:{enrollment:{centerOrganizationId:{in:centerIds}}}},...(instructor?[{instructorAccountId:actorId,trainingRecord:{enrollment:{centerOrganizationId:{in:instructorCenterIds}}}}]:[])]})},include:graph,orderBy:{startsAt:'desc'},take:50});
      const stages=await tx.trainingStage.findMany({where:{id:{in:candidates.map(row=>row.trainingStageId).filter((id):id is string=>Boolean(id))},deliveryMode:{in:['ONLINE','BLENDED']}},select:{id:true}}),online=new Set(stages.map(row=>row.id));
      const sessions=[];
      for(const session of candidates){const context=sessionEvidence(session.evidence).trainingStandardContext;if(!context||typeof context!=='object'||Array.isArray(context)||context.environment!=='ONLINE'||!session.trainingStageId||!online.has(session.trainingStageId)||session.tripId||session.vesselId||session.facilityOrSiteId)continue;const live=await tx.academyLiveClass.findUnique({where:{trainingSessionId:session.id},select:{id:true,topic:true,state:true,revision:true}});sessions.push({trainingSessionId:session.id,enrollmentId:session.trainingRecord.enrollmentId,courseCode:session.trainingRecord.enrollment.courseCode,startsAt:session.startsAt,endsAt:session.endsAt,status:session.status,updatedAt:session.updatedAt,classId:live?.id??null,topic:live?.topic??null,classState:live?.state??'UNPLANNED',revision:live?.revision??null});}
      return{sessions};
    });
  }
  async get(actorId:string,sessionId:string){return this.db.serializable(async tx=>{const scope=await this.scope(tx,actorId,sessionId);return this.view(tx,scope,await tx.academyLiveClass.findUnique({where:{trainingSessionId:sessionId}}));});}
  async plan(actorId:string,sessionId:string,value:unknown){
    const body=input(()=>zoomObject(value,['requestId','expectedSessionRevision','topic','timezone'])),requestId=input(()=>zoomUuid(body.requestId)),expected=input(()=>zoomDate(body.expectedSessionRevision)),topic=input(()=>zoomText(body.topic,'live-class topic')),timezone=input(()=>zoomTimezone(body.timezone));
    return this.db.serializable(async tx=>{
      const scope=await this.scope(tx,actorId,sessionId,false);if(!scope.manager)fail();
      if(scope.session.status!=='SCHEDULED'||scope.session.startsAt<=new Date())throw new ConflictException('Plan a future scheduled original training session.');
      if(scope.session.updatedAt.toISOString()!==expected)throw new ConflictException('The original session changed; refresh before planning.');
      const existing=await tx.academyLiveClass.findUnique({where:{trainingSessionId:sessionId}});
      if(existing){if(existing.id===requestId&&existing.topic===topic&&existing.timezone===timezone&&existing.sourceHash===scope.sourceHash)return this.view(tx,scope,existing);throw new ConflictException('This session already has a live plan; review its current revision.');}
      if(await tx.academyLiveClass.findUnique({where:{id:requestId}}))throw new ConflictException('Live plan request identifier is already used.');
      const row=await tx.academyLiveClass.create({data:{id:requestId,trainingSessionId:sessionId,enrollmentId:scope.session.trainingRecord.enrollmentId,topic,timezone,state:'PLANNED',revision:1,sourceHash:scope.sourceHash,providerState:this.configuration().connectionState,createdByAccountId:actorId}});
      await this.audit.record({actorId,action:'academy.live_planned',resource:'AcademyLiveClass',resourceId:row.id,metadata:{trainingSessionId:sessionId,sourceHash:scope.sourceHash,officialConnectionVerified:false}},tx);
      return this.view(tx,scope,row);
    });
  }
  private agenda(id:string,hash:string){return'HYDROLAND:'+id+':'+hash;}
  async operate(actorId:string,id:string,kind:Kind,value:unknown){
    const body=input(()=>zoomObject(value,['requestId','expectedRevision'])),requestId=input(()=>zoomUuid(body.requestId)),revision=input(()=>zoomRevision(body.expectedRevision));
    const client=input(()=>this.provider.client()),configuration=client.configuration;
    if(!configuration.configured||!configuration.operationallyAuthorized)throw new ConflictException('Zoom is NOT_CONNECTED. Configure official credentials and operational authorization before provisioning.');
    const reserved=await this.db.serializable(async tx=>{
      await this.account(tx,actorId);const row=await this.row(tx,id,true),scope=await this.scope(tx,actorId,row.trainingSessionId,false,kind==='CANCEL');if(!scope.manager)fail();
      const digest=zoomHash(JSON.stringify({actorId,id,kind,revision,sourceHash:scope.sourceHash,configurationHash:configuration.configurationHash})),previous=await tx.academyLiveOperation.findUnique({where:{id:requestId}});
      if(previous){if(previous.liveClassId!==id||previous.kind!==kind||previous.digest!==digest)throw new ConflictException('Provider operation request identifier is already used.');if(previous.state==='SUCCEEDED')return{replayed:true as const,view:await this.view(tx,scope,row)};throw new ConflictException('This provider operation is pending or uncertain. Review it before another provider call.');}
      if(row.revision!==revision)throw new ConflictException('The live class revision changed.');
      if(await tx.academyLiveOperation.findFirst({where:{liveClassId:id,state:{in:['RESERVED','UNCERTAIN']}},select:{id:true}}))throw new ConflictException('A pending or uncertain provider operation requires reconciliation.');
      if(kind==='CREATE'&&(row.state!=='PLANNED'||row.meetingId))throw new ConflictException('Only an unprovisioned plan can create a meeting.');
      if(kind!=='CREATE'&&(!row.meetingId||!row.meetingUuid||row.state!=='PROVISIONED'))throw new ConflictException('A current provisioned meeting is required.');
      if(kind==='CANCEL'&&scope.session.status!=='CANCELLED')throw new ConflictException('Cancel the original training session before cancelling its provider meeting.');
      if(kind!=='CANCEL'&&(scope.session.status!=='SCHEDULED'||scope.session.startsAt<=new Date()))throw new ConflictException('Provider scheduling requires a future original scheduled session.');
      await tx.academyLiveOperation.create({data:{id:requestId,liveClassId:id,kind,digest,state:'RESERVED'}});
      await this.audit.record({actorId,action:'academy.live_provider_reserved',resource:'AcademyLiveOperation',resourceId:requestId,metadata:{liveClassId:id,kind,sourceHash:scope.sourceHash}},tx);
      return{replayed:false as const,row,scope};
    });
    if(reserved.replayed)return{...reserved.view,operationReplayed:true};
    const {row,scope}=reserved,schedule={topic:row.topic,timezone:row.timezone,startsAt:scope.session.startsAt,endsAt:scope.session.endsAt!,agenda:this.agenda(id,scope.sourceHash)};
    let meeting:ZoomMeeting|null=null;
    try{
      if(kind==='CREATE')meeting=await client.create(schedule);
      if(kind==='SYNC')meeting=await client.sync(row.meetingId!,row.meetingUuid!,this.agenda(id,row.sourceHash),schedule);
      if(kind==='CANCEL')await client.cancel(row.meetingId!,row.meetingUuid!,this.agenda(id,row.sourceHash));
      return await this.db.serializable(async tx=>{
        await this.account(tx,actorId);const current=await this.row(tx,id,true),fresh=await this.scope(tx,actorId,current.trainingSessionId,false,kind==='CANCEL');
        if(!fresh.manager||current.revision!==revision||fresh.sourceHash!==scope.sourceHash||this.provider.configuration().configurationHash!==configuration.configurationHash)throw new ConflictException('Authority, session or configuration changed during the provider operation.');
        const operation=await tx.academyLiveOperation.findUniqueOrThrow({where:{id:requestId}});if(operation.state!=='RESERVED')throw new ConflictException('Provider operation no longer reserved.');
        const updated=await tx.academyLiveClass.update({where:{id},data:{...(meeting?{meetingId:meeting.meetingId,meetingUuid:meeting.meetingUuid,joinUrl:meeting.joinUrl}:{}),state:kind==='CANCEL'?'CANCELLED':'PROVISIONED',sourceHash:fresh.sourceHash,revision:revision+1,providerState:configuration.syntheticTransport?'TEST_RESPONSE_VERIFIED':'PROVIDER_RESPONSE_VERIFIED'}});
        await tx.academyLiveOperation.update({where:{id:requestId},data:{state:'SUCCEEDED',completedAt:new Date()}});
        await this.audit.record({actorId,action:'academy.live_provider_completed',resource:'AcademyLiveOperation',resourceId:requestId,metadata:{liveClassId:id,kind,syntheticTransport:configuration.syntheticTransport,officialConnectionVerified:false}},tx);
        await tx.notification.createMany({data:[...new Set([fresh.session.instructorAccountId,fresh.session.trainingRecord.enrollment.studentAccountId])].map(accountId=>({accountId,type:'TRAINING_SESSION_CHANGED',status:'SENT',sentAt:new Date(),payload:{title:'تحديث الفصل الافتراضي',message:'تم تحديث رابط الفصل المرتبط بموعد التدريب الأصلي.',trainingSessionId:fresh.session.id,liveClassId:id}}))});
        return{...await this.view(tx,fresh,updated),operationReplayed:false};
      });
    }catch{
      // The provider call is never inside a retried database transaction. After
      // any ambiguous response/finalization failure, forbid automatic re-create.
      await this.db.serializable(async tx=>{await tx.$queryRaw`SELECT "id" FROM "AcademyLiveClass" WHERE id=${id} FOR UPDATE`;const operation=await tx.academyLiveOperation.findUnique({where:{id:requestId}});if(operation?.state==='RESERVED'){await tx.academyLiveOperation.update({where:{id:requestId},data:{state:'UNCERTAIN',completedAt:new Date()}});await tx.academyLiveClass.update({where:{id},data:{state:'UNCERTAIN',providerState:'RECONCILIATION_REQUIRED',revision:{increment:1}}});await this.audit.record({actorId,action:'academy.live_provider_uncertain',resource:'AcademyLiveOperation',resourceId:requestId,metadata:{liveClassId:id,kind}},tx);}});
      throw new ConflictException('The provider operation is uncertain. Do not retry creation; an authorized provider reconciliation is required.');
    }
  }
  async reconcile(actorId:string,id:string,value:unknown){
    const body=input(()=>zoomObject(value,['requestId','expectedRevision','meetingId','reviewed','reviewReference'])),requestId=input(()=>zoomUuid(body.requestId)),revision=input(()=>zoomRevision(body.expectedRevision)),suppliedMeeting=body.meetingId===undefined?undefined:input(()=>zoomMeetingId(body.meetingId)),reference=input(()=>zoomText(body.reviewReference,'provider reconciliation reference',300));
    if(body.reviewed!==true||reference.length<10)throw new BadRequestException('A reviewed provider reconciliation reference is required.');
    const client=input(()=>this.provider.client()),configuration=client.configuration;
    if(!configuration.configured||!configuration.operationallyAuthorized)throw new ConflictException('Zoom is NOT_CONNECTED.');
    const digest=zoomHash(JSON.stringify({actorId,id,revision,suppliedMeeting,reference,configurationHash:configuration.configurationHash}));
    const inspected=await this.db.serializable(async tx=>{
      const actor=await this.account(tx,actorId);if(!actor.roleAssignments.some(row=>row.role==='ADMIN'))fail();
      const row=await this.row(tx,id,true),scope=await this.scope(tx,actorId,row.trainingSessionId,false,true),previous=await tx.academyLiveOperation.findUnique({where:{id:requestId}});
      if(previous){if(previous.liveClassId!==id||previous.kind!=='RECONCILE'||previous.digest!==digest||previous.state!=='SUCCEEDED')throw new ConflictException('Reconciliation request identifier is already used.');return{replayed:true as const,view:await this.view(tx,scope,row)};}
      if(row.revision!==revision)throw new ConflictException('The live class revision changed.');
      const pending=await tx.academyLiveOperation.findFirst({where:{liveClassId:id,state:{in:['RESERVED','UNCERTAIN']},kind:{in:['CREATE','SYNC','CANCEL']}},orderBy:{createdAt:'desc'}});
      if(!pending||pending.state==='RESERVED'&&pending.createdAt.getTime()>Date.now()-120000)throw new ConflictException('Only an uncertain or abandoned provider operation can be reconciled.');
      const evidence=await tx.auditEvent.findFirst({where:{action:'academy.live_provider_reserved',resource:'AcademyLiveOperation',resourceId:pending.id},select:{metadata:true}}),metadata=evidence?.metadata;
      const reservedHash=metadata&&typeof metadata==='object'&&!Array.isArray(metadata)?metadata.sourceHash:undefined;
      if(typeof reservedHash!=='string'||!/^[a-f0-9]{64}$/.test(reservedHash))throw new ConflictException('The durable provider reservation evidence is incomplete.');
      const meetingId=row.meetingId??suppliedMeeting;if(!meetingId||row.meetingId&&suppliedMeeting&&row.meetingId!==suppliedMeeting)throw new ConflictException('The exact provider meeting identifier must be reviewed.');
      return{replayed:false as const,row,scope,pending,meetingId,hashes:[...new Set([row.sourceHash,reservedHash])]};
    });
    if(inspected.replayed)return{...inspected.view,operationReplayed:true};
    let meeting:ZoomMeeting|null;
    try{meeting=await client.reconcileRead(inspected.meetingId,inspected.hashes.map(hash=>this.agenda(id,hash)));}catch{throw new ConflictException('Provider reconciliation did not verify the exact meeting. No local state changed.');}
    if(meeting&&inspected.row.meetingUuid&&meeting.meetingUuid!==inspected.row.meetingUuid)throw new ConflictException('The provider meeting UUID differs from its durable mapping.');
    if(!meeting&&inspected.pending.kind!=='CANCEL')throw new ConflictException('A missing meeting cannot prove an ambiguous creation or synchronization did not occur. Review the provider account directly.');
    return this.db.serializable(async tx=>{
      const actor=await this.account(tx,actorId);if(!actor.roleAssignments.some(row=>row.role==='ADMIN'))fail();
      const current=await this.row(tx,id,true),scope=await this.scope(tx,actorId,current.trainingSessionId,false,true);
      const previous=await tx.academyLiveOperation.findUnique({where:{id:requestId}});if(previous){if(previous.kind==='RECONCILE'&&previous.liveClassId===id&&previous.digest===digest&&previous.state==='SUCCEEDED')return{...await this.view(tx,scope,current),operationReplayed:true};throw new ConflictException('Reconciliation request identifier is already used.');}
      const pending=await tx.academyLiveOperation.findUnique({where:{id:inspected.pending.id}});
      if(current.revision!==revision||!pending||!['RESERVED','UNCERTAIN'].includes(pending.state)||this.provider.configuration().configurationHash!==configuration.configurationHash)throw new ConflictException('The class, operation or provider configuration changed during reconciliation.');
      if(!meeting&&scope.session.status!=='CANCELLED')throw new ConflictException('A provider cancellation must match a cancelled original training session.');
      const adoptedHash=meeting?meeting.agenda.slice(('HYDROLAND:'+id+':').length):current.sourceHash;
      const updated=await tx.academyLiveClass.update({where:{id},data:{...(meeting?{meetingId:meeting.meetingId,meetingUuid:meeting.meetingUuid,joinUrl:meeting.joinUrl}:{}),state:meeting?'PROVISIONED':'CANCELLED',sourceHash:adoptedHash,revision:{increment:1},providerState:configuration.syntheticTransport?'TEST_RESPONSE_VERIFIED':'PROVIDER_RESPONSE_VERIFIED'}});
      await tx.academyLiveOperation.update({where:{id:pending.id},data:{state:'RECONCILED',completedAt:new Date()}});
      await tx.academyLiveOperation.create({data:{id:requestId,liveClassId:id,kind:'RECONCILE',digest,state:'SUCCEEDED',completedAt:new Date()}});
      await this.audit.record({actorId,action:'academy.live_provider_reconciled',resource:'AcademyLiveOperation',resourceId:requestId,metadata:{liveClassId:id,originalOperationId:pending.id,reviewReference:reference,providerMeetingPresent:Boolean(meeting),syntheticTransport:configuration.syntheticTransport,officialConnectionVerified:false}},tx);
      return{...await this.view(tx,scope,updated),operationReplayed:false};
    });
  }
  async join(actorId:string,id:string){
    return this.db.serializable(async tx=>{const row=await this.row(tx,id),scope=await this.scope(tx,actorId,row.trainingSessionId);const view=await this.view(tx,scope,row);if(!view.canJoin||!row.joinUrl)fail();
      await this.audit.record({actorId,action:'academy.live_join_access',resource:'AcademyLiveClass',resourceId:id,metadata:{trainingSessionId:scope.session.id,sourceHash:scope.sourceHash}},tx);
      return{url:row.joinUrl,provider:'ZOOM',expiresAt:null,providerControlsAdmission:true,urlExpiryEnforcedByProvider:false};
    });
  }
  async webhook(raw:Buffer|undefined,headers:Record<string,string|string[]|undefined>,body:unknown){
    const config=this.configuration(),secret=process.env.ZOOM_WEBHOOK_SECRET;
    if(!config.configured||!config.operationallyAuthorized||!config.webhookConfigured||!secret||!Buffer.isBuffer(raw))throw new UnauthorizedException('Zoom webhook is not configured.');
    const timestamp=headers['x-zm-request-timestamp'],signature=headers['x-zm-signature'];
    try{zoomWebhookSignature(secret,typeof timestamp==='string'?timestamp:undefined,typeof signature==='string'?signature:undefined,raw);}catch{throw new UnauthorizedException('Invalid or expired Zoom webhook signature.');}
    let parsed:unknown;try{parsed=JSON.parse(raw.toString('utf8'));}catch{throw new BadRequestException('Invalid Zoom webhook body.');}
    if(JSON.stringify(parsed)!==JSON.stringify(body))throw new BadRequestException('Zoom webhook body does not match signed bytes.');
    if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw new BadRequestException('Invalid Zoom webhook envelope.');
    const envelope=parsed as Record<string,unknown>,payload=envelope.payload as Record<string,unknown>|undefined;
    if(envelope.event==='endpoint.url_validation')return input(()=>zoomChallenge(secret,payload?.plainToken));
    if(!['meeting.participant_joined','meeting.participant_left'].includes(String(envelope.event)))return{accepted:true,recorded:false};
    if(payload?.account_id!==process.env.ZOOM_ACCOUNT_ID)throw new UnauthorizedException('Zoom account does not match the configured academy account.');
    const object=payload?.object as Record<string,unknown>|undefined,participant=object?.participant as Record<string,unknown>|undefined;
    const meetingId=input(()=>zoomMeetingId(object?.id)),meetingUuid=input(()=>zoomMeetingUuid(object?.uuid));
    const email=participant?.email;if(typeof email!=='string'||email.length>320||email!==email.trim()||!email.includes('@'))throw new BadRequestException('A verified participant email is required.');
    const eventType=envelope.event==='meeting.participant_joined'?'JOINED':'LEFT',time=participant?.[eventType==='JOINED'?'join_time':'leave_time'];
    if(typeof time!=='string'||!Number.isFinite(Date.parse(time)))throw new BadRequestException('A native provider attendance time is required.');
    const occurredAt=new Date(time);if(occurredAt.getTime()>Date.now()+300000||occurredAt.getTime()<Date.now()-86400000)throw new BadRequestException('Provider attendance time is outside its accepted delivery window.');
    const eventKey=zoomHash(JSON.stringify({meetingId,meetingUuid,eventType,time:occurredAt.toISOString(),participantId:participant?.id??participant?.user_id??null,email:email.toLowerCase()}));
    return this.db.serializable(async tx=>{
      const initial=await tx.academyLiveClass.findUnique({where:{meetingId}});if(!initial)throw new NotFoundException('Mapped academy meeting not found.');
      await tx.$queryRaw`SELECT "id" FROM "AcademyLiveClass" WHERE id=${initial.id} FOR SHARE`;
      const row=await this.row(tx,initial.id);if(row.state!=='PROVISIONED'||row.meetingUuid!==meetingUuid)throw new ConflictException('Provider meeting source is not current.');
      const session=await tx.trainingSession.findUnique({where:{id:row.trainingSessionId},include:graph});if(!session)fail();
      const account=await tx.account.findFirst({where:{email:{equals:email,mode:'insensitive'},status:'ACTIVE',emailVerifiedAt:{not:null},id:{in:[session!.instructorAccountId,session!.trainingRecord.enrollment.studentAccountId]}},select:{id:true}});if(!account)fail();
      const scoped=await this.scope(tx,account!.id,row.trainingSessionId);if(!scoped.participant||scoped.sourceHash!==row.sourceHash||['CANCELLED','COMPLETED'].includes(scoped.session.status))throw new ConflictException('Attendance source is no longer eligible.');
      if(occurredAt.getTime()<scoped.session.startsAt.getTime()-1800000||occurredAt.getTime()>scoped.session.endsAt!.getTime()+1800000)throw new ConflictException('Attendance does not match the original class window.');
      const inserted=await tx.academyLiveAttendance.createMany({data:[{id:randomUUID(),liveClassId:row.id,eventKey,accountId:account!.id,eventType,occurredAt,meetingUuid}],skipDuplicates:true});
      if(inserted.count)await this.audit.record({actorId:account!.id,action:'academy.live_attendance_observed',resource:'AcademyLiveClass',resourceId:row.id,metadata:{eventKey,eventType,occurredAt:occurredAt.toISOString(),provider:'ZOOM',syntheticTransport:config.syntheticTransport}},tx);
      return{accepted:true,recorded:Boolean(inserted.count),replayed:inserted.count===0,changesTrainingAttendance:false,changesCompetence:false};
    });
  }
}
