// Actual Nest controllers, serializable PostgreSQL and a disposable loopback
// Zoom protocol fixture. No live Zoom account, participant or message is used.
import assert from 'node:assert/strict';
import {createHmac,randomUUID} from 'node:crypto';
import {createServer} from 'node:http';
import {writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createAcademyAcceptanceFixture,createPublishedNode} from './academy-complete-test-support.mjs';

const root='/training/academy/live',reference='SYNTHETIC_LOOPBACK_ONLY_NOT_REAL_PROVIDER_APPROVAL';
export async function runAcademyLiveAcceptance(){
  const envKeys=['ZOOM_ACCOUNT_ID','ZOOM_CLIENT_ID','ZOOM_CLIENT_SECRET','ZOOM_HOST_USER_ID','ZOOM_WEBHOOK_SECRET','HYDROLAND_ZOOM_ENABLED','HYDROLAND_ZOOM_APPROVAL_REFERENCE','ACADEMY_ZOOM_TEST_ORIGIN','ACADEMY_ZOOM_TEST_CONFIRM'];
  const saved=Object.fromEntries(envKeys.map(key=>[key,process.env[key]]));for(const key of envKeys)delete process.env[key];
  let f,server,mode='normal',counter=98765432000;const providerCalls=[],meetings=new Map();
  try{
    f=await createAcademyAcceptanceFixture();const {db,ok,denied,check}=f;
    const api=(actor,path,method='GET',body)=>f.call(actor,root+path,method,body);
    const instructor=await f.loginActor('live-instructor','INSTRUCTOR');
    const member=await db.organizationMember.create({data:{accountId:instructor.id,organizationId:f.center.id,role:'INSTRUCTOR',status:'ACTIVE'}});
    const published=async input=>{const value=await createPublishedNode(f,input);return value.node??value;},code='SYNTHETIC_LIVE_'+randomUUID().slice(0,8).toUpperCase();
    const domain=await published({kind:'DOMAIN',code:'DOMAIN_'+code,title:'Synthetic general learning domain'}),agency=await published({kind:'AGENCY',code:'AGENCY_'+code,title:'Synthetic learning organization',parentId:domain.id});
    const profile={agencyCode:agency.code,programCode:code,level:'SYNTHETIC_SUPERVISED_ONLINE',edition:'SYNTHETIC_ONLY_V2',sources:[{authority:'AGENCY',reference,edition:'SYNTHETIC_ONLY_V2',locator:'isolated-native-online-fixture'}],requirements:{minimumAge:18,minimumCompletedSessions:1,minimumOpenWaterDives:0,minimumOpenWaterMinutes:0,instructorCredentialTitles:['SYNTHETIC_LIVE_INSTRUCTOR'],prerequisites:[],requiredSkillCodes:['SYNTHETIC_LIVE_REQUIRED_SKILL'],requiredFormCodes:[],supervision:[{environment:'ONLINE',minimumAge:18,maximumAge:120,studentsPerInstructor:1}]}};
    const program=ok(await f.call(f.author,'/training/standards','POST',{profile,reason:reference})),source=await db.policyControl.findUniqueOrThrow({where:{id:program.id}});
    ok(await f.call(f.reviewer,'/training/standards/'+program.id+'/decision','POST',{outcome:'APPROVE',reviewed:true,expectedUpdatedAt:source.updatedAt.toISOString(),approvalReference:reference,validUntil:f.dates.validUntil}));
    const credential=await db.credential.create({data:{personId:instructor.personId,issuer:agency.code,title:'SYNTHETIC_LIVE_INSTRUCTOR',verificationStatus:'VERIFIED',issuedAt:new Date('2000-01-01'),expiresAt:new Date('2099-01-01')}});
    const course=await published({kind:'COURSE',code,title:'Synthetic virtual course',parentId:agency.id,centerOrganizationId:f.center.id,definition:{minimumAge:18,passingPercent:70,maximumAttempts:2,timeLimitMinutes:10,practicalRequirements:[],operationalProfileId:program.id,operationalProfileHash:program.contentHash}});
    const provision=ok(await f.call(f.author,'/training/academy/admin/catalog/'+course.id+'/offer','POST',{requestId:randomUUID(),expectedRevision:course.revision,description:reference,locationName:'Synthetic loopback test',startsAt:f.dates.startsAt,endsAt:f.dates.endsAt,capacity:10,priceMinor:0}));
    let offer=await db.storeCourseOffer.findUniqueOrThrow({where:{id:provision.offerId??provision.offer?.id}});
    ok(await f.call(f.author,'/training/academy/admin/catalog/'+course.id+'/offer-status','POST',{expectedUpdatedAt:offer.updatedAt.toISOString(),status:'ACTIVE',reason:reference}));
    const draft=ok(await f.call(f.author,'/training/academy/center/offers/'+offer.id+'/curricula','POST',{requestId:randomUUID(),title:'Synthetic virtual curriculum',rightsReference:reference,rightsValidUntil:f.dates.validUntil,lessons:[{title:'Synthetic virtual lesson',text:'Synthetic lesson for isolated live-class verification.'}]}));
    const curriculum=ok(await f.call(f.reviewer,'/training/academy/review/curricula/'+draft.id+'/decision','POST',{outcome:'PUBLISH',expectedContentHash:draft.contentHash,reviewed:true,reviewReference:reference}));
    let enrollment=ok(await f.call(f.student,'/store/courses/'+offer.id+'/enroll','POST'));assert.equal(enrollment.status,'PENDING');
    ok(await f.call(f.centerOwner,'/center/me/training/enrollments/'+enrollment.id+'/instructor','PATCH',{instructorAccountId:instructor.id,expectedUpdatedAt:enrollment.updatedAt,transferUpcomingSessions:true,reason:reference}));
    enrollment=await db.trainingEnrollment.findUniqueOrThrow({where:{id:enrollment.id}});
    const subject={subject:enrollment,subjectType:'TRAINING_ENROLLMENT',subjectId:enrollment.id,serviceType:'TRAINING_ENROLLMENT',serviceId:enrollment.id,activityCode:code,account:f.student,organizationId:f.center.id};
    const policy=await f.signedSource('POLICY',f.policyTerms(subject)),identity=await f.signedSource('IDENTITY',f.identityTerms(subject));
    let participation=await f.createCase(subject,policy,identity);
    const consent=async()=>{participation=await f.readCase(participation,f.student);participation=await f.caseAction(participation,'SIGN_CONSENT',f.student,{consent:true,signedName:participation.signatureName,consentHash:participation.consentHash});participation=await f.caseAction(participation,'REVIEW',f.reviewer,{decision:'ELIGIBLE',reviewed:true,reason:reference});assert.equal(participation.status,'CLEARED');};
    await consent();
    const adopted=ok(await f.call(instructor,'/training/professional/me/enrollments/'+enrollment.id+'/standard','POST',{profileId:program.id,environment:'ONLINE',expectedUpdatedAt:(await db.trainingEnrollment.findUniqueOrThrow({where:{id:enrollment.id}})).updatedAt.toISOString(),reason:reference}));assert.equal(adopted.binding.profileId,program.id);
    participation=await f.readCase(participation,f.student);participation=await f.caseAction(participation,'REPLACE_SOURCES',f.reviewer,{policyDocumentId:policy.id,identityDocumentId:identity.id,reason:reference});await consent();
    ok(await f.call(f.centerOwner,'/training/enrollments/'+enrollment.id+'/status','PATCH',{status:'ACTIVE'}));
    ok(await f.call(f.author,'/training/academy/center/enrollments/'+enrollment.id+'/binding','POST',{curriculumVersionId:curriculum.id,expectedContentHash:curriculum.contentHash}));enrollment=await db.trainingEnrollment.findUniqueOrThrow({where:{id:enrollment.id}});
    const planPath='/training/professional/me/enrollments/'+enrollment.id+'/plan',nativePlan=ok(await f.call(instructor,planPath));
    ok(await f.call(instructor,planPath,'POST',{requestId:randomUUID(),expectedUpdatedAt:nativePlan.record.updatedAt,stageType:'SYNTHETIC_THEORY',deliveryMode:'ONLINE',skillCode:'SYNTHETIC_LIVE_PARTICIPATION',name:'Synthetic online participation',reason:reference}));
    const record=await db.trainingRecord.findUniqueOrThrow({where:{enrollmentId:enrollment.id}}),stage=await db.trainingStage.findFirstOrThrow({where:{trainingRecordId:record.id,deliveryMode:'ONLINE'}});
    const makeSession=async()=>{const current=await db.trainingEnrollment.findUniqueOrThrow({where:{id:enrollment.id}}),created=ok(await f.call(f.centerOwner,'/center/me/training/enrollments/'+enrollment.id+'/sessions','POST',{requestId:randomUUID(),trainingStageId:stage.id,instructorAccountId:instructor.id,startsAt:new Date(Date.now()+600000).toISOString(),endsAt:new Date(Date.now()+4200000).toISOString(),environment:'ONLINE',expectedUpdatedAt:current.updatedAt.toISOString(),reason:reference}));return db.trainingSession.findUniqueOrThrow({where:{id:created.id}});};
    const reschedule=async(value,offset)=>{ok(await f.call(f.centerOwner,'/center/me/training/sessions/'+value.id+'/schedule','PATCH',{startsAt:new Date(Date.now()+offset).toISOString(),endsAt:new Date(Date.now()+offset+3600000).toISOString(),expectedUpdatedAt:value.updatedAt.toISOString(),reason:reference}));return db.trainingSession.findUniqueOrThrow({where:{id:value.id}});};
    const cancel=async value=>{const current=await db.trainingSession.findUniqueOrThrow({where:{id:value.id}});ok(await f.call(f.centerOwner,'/center/me/training/sessions/'+value.id+'/actions','PATCH',{action:'CANCEL',expectedUpdatedAt:current.updatedAt.toISOString(),reason:reference}));return db.trainingSession.findUniqueOrThrow({where:{id:value.id}});};
    let session=await makeSession(),live,second,secondSession;
    const plan=async session=>ok(await api(f.author,'/sessions/'+session.id+'/plan','POST',{requestId:randomUUID(),expectedSessionRevision:session.updatedAt.toISOString(),topic:'Synthetic private academy class',timezone:'Asia/Riyadh'}));
    const operation=(actor,value,kind,requestId=randomUUID())=>api(actor,'/classes/'+value.id+'/'+kind,'POST',{requestId,expectedRevision:value.revision});
    const originalSnapshot=async()=>JSON.stringify(await Promise.all([db.trainingEnrollment.findUnique({where:{id:enrollment.id}}),db.trainingRecord.findUnique({where:{id:record.id}}),db.trainingSkill.findMany(),db.trainingCertificate.findMany(),db.financeEntry.findMany(),db.commerceCollectionEvidence.findMany()]));
    await check('disconnected mode permits scoped plans but creates no provider reservation or fake connection',async()=>{
      const configuration=ok(await api(f.student,'/configuration'));assert.equal(configuration.connectionState,'NOT_CONNECTED');assert.equal(configuration.officialConnectionVerified,false);assert.ok(!JSON.stringify(configuration).includes('configurationHash'));
      denied(await api(null,'/configuration'),401);denied(await api(f.secondStudent,'/sessions/'+session.id),403);denied(await api(f.student,'/sessions/'+session.id+'/plan','POST',{requestId:randomUUID(),expectedSessionRevision:session.updatedAt.toISOString(),topic:'Unauthorized',timezone:'UTC'}),403);
      denied(await api(f.author,'/sessions/'+session.id+'/plan','POST',{requestId:randomUUID(),expectedSessionRevision:new Date(0).toISOString(),topic:'Stale request',timezone:'UTC'}),409);
      live=await plan(session);assert.equal(live.state,'PLANNED');assert.equal(live.canJoin,false);assert.equal(live.joinUrl,null);
      denied(await operation(f.author,live,'provision'),409);assert.equal(await db.academyLiveOperation.count(),0);
      assert.equal(ok(await api(f.student,'/enrollments/'+enrollment.id+'/sessions')).sessions[0].trainingSessionId,session.id);
      assert.equal(ok(await api(instructor,'/enrollments/'+enrollment.id+'/sessions')).sessions[0].canManage,true);
      denied(await api(f.secondStudent,'/enrollments/'+enrollment.id+'/sessions'),403);
      assert.ok(ok(await api(f.centerOwner,'/manageable-sessions')).sessions.some(item=>item.trainingSessionId===session.id));denied(await api(f.author,'/manageable-sessions?unexpected=true'),400);
    });
    await check('published catalog cannot replace native source, qualification or exact canonical ONLINE context',async()=>{
      await f.changed('trainingEnrollment',{id:enrollment.id},{metadata:{...enrollment.metadata,trainingStandard:null}},async()=>{const denial=denied(await api(f.author,'/sessions/'+session.id),409);assert.ok(['STANDARD_SELECTION_REQUIRED','PARTICIPATION_NOT_CLEARED'].includes(denial.code));});
      await f.changed('trainingEnrollment',{id:enrollment.id},{metadata:{...enrollment.metadata,trainingStandard:{profileId:randomUUID()}}},async()=>denied(await api(f.author,'/sessions/'+session.id),409));
      await f.changed('credential',{id:credential.id},{verificationStatus:'PENDING'},async()=>denied(await api(f.author,'/sessions/'+session.id),409));
      for(const environment of ['POOL','CONFINED_WATER','OPEN_WATER','CLASSROOM','SURFACE',null])await f.changed('trainingSession',{id:session.id},{evidence:{...session.evidence,trainingStandardContext:environment?{environment}:null}},async()=>{
        denied(await api(f.author,'/sessions/'+session.id),409);
        denied(await api(f.author,'/sessions/'+session.id+'/plan','POST',{requestId:randomUUID(),expectedSessionRevision:session.updatedAt.toISOString(),topic:'Rejected non-online source',timezone:'UTC'}),409);
        assert.equal(ok(await api(f.student,'/enrollments/'+enrollment.id+'/sessions')).sessions.length,0);
        assert.ok(!ok(await api(f.centerOwner,'/manageable-sessions')).sessions.some(row=>row.trainingSessionId===session.id));
      });
    });
    server=createServer(async(req,res)=>{try{
      let text='';for await(const chunk of req)text+=chunk;const input=text?JSON.parse(text):null,path=new URL(req.url,'http://fixture').pathname;
      providerCalls.push({method:req.method,path,input});res.setHeader('content-type','application/json');
      if(path==='/oauth/token')return res.writeHead(200).end(JSON.stringify({access_token:'SYNTHETIC_ACCESS_TOKEN_ONLY_123456'}));
      if(req.method==='POST'){const id=String(++counter),meeting={id,uuid:'SYNTHETIC_'+id,join_url:'https://us02web.zoom.us/j/'+id+'?pwd=SYNTHETIC_ONLY',...input};meetings.set(id,meeting);return res.writeHead(201).end(JSON.stringify(mode==='bad_create'?{...meeting,join_url:'https://foreign.example.invalid/j/'+id}:meeting));}
      const id=path.split('/').at(-1),meeting=meetings.get(id);if(!meeting)return res.writeHead(404).end('{}');
      if(req.method==='PATCH'){Object.assign(meeting,input);return res.writeHead(mode==='bad_sync'?503:204).end(mode==='bad_sync'?'{}':undefined);}
      if(req.method==='DELETE'){meetings.delete(id);return res.writeHead(mode==='bad_cancel'?503:204).end(mode==='bad_cancel'?'{}':undefined);}
      return res.writeHead(200).end(JSON.stringify(meeting));
    }catch{res.writeHead(500).end('{}');}});
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    Object.assign(process.env,{ZOOM_ACCOUNT_ID:'SYNTHETIC_ACCOUNT_ONLY',ZOOM_CLIENT_ID:'SYNTHETIC_CLIENT_ONLY',ZOOM_CLIENT_SECRET:'SYNTHETIC_NOT_REAL_SECRET',ZOOM_HOST_USER_ID:'SYNTHETIC_HOST_ONLY',ZOOM_WEBHOOK_SECRET:'SYNTHETIC_WEBHOOK_SECRET_ONLY',HYDROLAND_ZOOM_ENABLED:'true',HYDROLAND_ZOOM_APPROVAL_REFERENCE:reference,ACADEMY_ZOOM_TEST_ORIGIN:'http://127.0.0.1:'+server.address().port,ACADEMY_ZOOM_TEST_CONFIRM:'DISPOSABLE_LOOPBACK_ONLY'});
    await check('guarded loopback provisioning is durable and idempotent while private join uses fresh learner and instructor scope',async()=>{
      const requestId=randomUUID(),responses=await Promise.all([operation(instructor,live,'provision',requestId),operation(instructor,live,'provision',requestId)]);assert.ok(responses.every(response=>response.status>=200&&response.status<300||response.status===409));assert.ok(responses.some(response=>response.status>=200&&response.status<300));live=ok(await api(f.author,'/sessions/'+session.id));assert.equal(live.state,'PROVISIONED');assert.equal(live.providerState,'TEST_RESPONSE_VERIFIED');assert.equal(live.officialConnectionVerified,false);assert.equal(live.joinUrl,null);
      const replay=ok(await api(instructor,'/classes/'+live.id+'/provision','POST',{requestId,expectedRevision:live.revision-1}));assert.equal(replay.operationReplayed,true);assert.equal(providerCalls.filter(call=>call.method==='POST'&&call.path.endsWith('/meetings')).length,1);
      assert.equal(ok(await api(f.student,'/classes/'+live.id+'/join')).expiresAt,null);ok(await api(instructor,'/classes/'+live.id+'/join'));denied(await api(f.author,'/classes/'+live.id+'/join'),403);denied(await api(f.secondStudent,'/classes/'+live.id+'/join'),403);
      await f.changed('organizationMember',{id:member.id},{status:'SUSPENDED'},async()=>{denied(await api(instructor,'/classes/'+live.id+'/join'),403);denied(await api(f.student,'/classes/'+live.id+'/join'),403);});
      await f.changed('roleAssignment',{id:instructor.assignment.id},{status:'SUSPENDED'},async()=>denied(await api(instructor,'/classes/'+live.id+'/join'),403));
      await f.changed('trainingEnrollment',{id:enrollment.id},{status:'SUSPENDED'},async()=>denied(await api(f.student,'/classes/'+live.id+'/join'),403));
      await f.changed('trainingRecord',{id:record.id},{status:'SUSPENDED'},async()=>denied(await api(f.student,'/classes/'+live.id+'/join'),403));
      await f.changed('credential',{id:credential.id},{verificationStatus:'PENDING'},async()=>denied(await api(f.student,'/classes/'+live.id+'/join'),409));
      await f.changed('policyControl',{id:program.id},{state:'REVOKED'},async()=>denied(await api(f.student,'/classes/'+live.id+'/join'),409));
      for(const environment of ['POOL','CONFINED_WATER','OPEN_WATER','CLASSROOM','SURFACE'])await f.changed('trainingSession',{id:session.id},{evidence:{...session.evidence,trainingStandardContext:{environment}}},async()=>{
        const before=providerCalls.length;denied(await api(f.student,'/classes/'+live.id+'/join'),409);denied(await operation(instructor,live,'sync'),409);denied(await operation(instructor,live,'provision'),409);assert.equal(providerCalls.length,before);
      });
    });
    await check('reschedule follows the canonical original session and suppresses stale joins until provider synchronization',async()=>{
      session=await reschedule(session,1200000);
      const stale=ok(await api(f.student,'/sessions/'+session.id));assert.equal(stale.sourceCurrent,false);assert.equal(stale.canJoin,false);denied(await api(f.student,'/classes/'+live.id+'/join'),403);
      live=ok(await operation(instructor,live,'sync'));assert.equal(live.sourceCurrent,true);assert.equal(live.startsAt,session.startsAt.toISOString());
      const mapping=await db.academyLiveClass.findUniqueOrThrow({where:{id:live.id}});assert.equal(meetings.get(mapping.meetingId).start_time,session.startsAt.toISOString());
    });
    const webhook=async(body,{timestamp=String(Math.floor(Date.now()/1000)),signature,raw=JSON.stringify(body)}={})=>{
      const bytes=Buffer.from(raw),sign=signature??'v0='+createHmac('sha256',process.env.ZOOM_WEBHOOK_SECRET).update('v0:'+timestamp+':').update(bytes).digest('hex');
      const response=await fetch(f.base+root+'/zoom/webhook',{method:'POST',headers:{'content-type':'application/json','x-zm-request-timestamp':timestamp,'x-zm-signature':sign},body:bytes});return{status:response.status,data:await response.json()};
    };
    await check('actual raw-body webhook HMAC, challenge, anti-replay receipt and source binding never grant training competence',async()=>{
      const before=await originalSnapshot(),mapping=await db.academyLiveClass.findUniqueOrThrow({where:{id:live.id}}),time=new Date().toISOString();
      const body={event:'meeting.participant_joined',payload:{account_id:process.env.ZOOM_ACCOUNT_ID,object:{id:mapping.meetingId,uuid:mapping.meetingUuid,participant:{id:'SYNTHETIC_STUDENT',email:f.student.email,join_time:time}}}};
      const response=await webhook({event:'endpoint.url_validation',payload:{plainToken:'SYNTHETIC_ONLY'}});assert.equal(response.status,200);const challenge=ok(response);assert.equal(challenge.encryptedToken,createHmac('sha256',process.env.ZOOM_WEBHOOK_SECRET).update('SYNTHETIC_ONLY').digest('hex'));
      denied(await webhook(body,{signature:'v0='+'0'.repeat(64)}),401);denied(await webhook(body,{timestamp:String(Math.floor(Date.now()/1000)-301)}),401);
      denied(await webhook({...body,payload:{...body.payload,account_id:'FOREIGN_ACCOUNT'}}),401);
      denied(await webhook({...body,payload:{...body.payload,object:{...body.payload.object,uuid:'FOREIGN_UUID'}}}),409);
      denied(await webhook({...body,payload:{...body.payload,object:{...body.payload.object,participant:{...body.payload.object.participant,email:f.secondStudent.email}}}}),403);
      for(const environment of ['POOL','CONFINED_WATER','OPEN_WATER','CLASSROOM','SURFACE'])await f.changed('trainingSession',{id:session.id},{evidence:{...session.evidence,trainingStandardContext:{environment}}},async()=>denied(await webhook(body),409));
      await f.changed('policyControl',{id:program.id},{state:'REVOKED'},async()=>denied(await webhook(body),409));
      assert.equal(await db.academyLiveAttendance.count({where:{liveClassId:live.id}}),0);
      assert.equal(ok(await webhook(body)).recorded,true);assert.equal(ok(await webhook(body)).replayed,true);
      assert.equal(ok(await webhook({...body,event:'meeting.participant_left',payload:{...body.payload,object:{...body.payload.object,participant:{...body.payload.object.participant,leave_time:time}}}})).recorded,true);
      assert.equal(await db.academyLiveAttendance.count({where:{liveClassId:live.id}}),2);assert.equal(await originalSnapshot(),before);
      assert.deepEqual((await db.trainingSession.findUniqueOrThrow({where:{id:session.id}})).evidence,session.evidence);
    });
    await check('original cancellation is required before provider cancellation and existing academic/financial state is retained',async()=>{
      denied(await operation(f.author,live,'cancel'),409);session=await cancel(session);
      const before=await originalSnapshot();live=ok(await operation(f.author,live,'cancel'));assert.equal(live.state,'CANCELLED');assert.equal(await originalSnapshot(),before);denied(await api(f.student,'/classes/'+live.id+'/join'),403);
    });
    await check('ambiguous creation is not retried and reviewed admin reconciliation adopts only the exact durable provider source',async()=>{
      secondSession=await makeSession();second=await plan(secondSession);mode='bad_create';denied(await operation(instructor,second,'provision'),409);mode='normal';second=ok(await api(f.author,'/sessions/'+secondSession.id));assert.equal(second.state,'UNCERTAIN');assert.equal(second.reconciliationRequired,true);assert.equal(second.canJoin,false);
      const before=providerCalls.length;denied(await operation(instructor,second,'provision'),409);assert.equal(providerCalls.length,before);
      const meetingId=[...meetings.keys()].at(-1),input={requestId:randomUUID(),expectedRevision:second.revision,meetingId,reviewed:true,reviewReference:reference};
      denied(await api(instructor,'/classes/'+second.id+'/reconcile','POST',input),403);
      denied(await api(f.reviewer,'/classes/'+second.id+'/reconcile','POST',{...input,requestId:randomUUID(),meetingId:'98765432999'}),409);
      second=ok(await api(f.reviewer,'/classes/'+second.id+'/reconcile','POST',input));assert.equal(second.state,'PROVISIONED');assert.equal(second.reconciliationRequired,false);
      const callsBeforeReplay=providerCalls.length;assert.equal(ok(await api(f.reviewer,'/classes/'+second.id+'/reconcile','POST',input)).operationReplayed,true);assert.equal(providerCalls.length,callsBeforeReplay);
      assert.equal(await db.academyLiveOperation.count({where:{liveClassId:second.id,kind:'CREATE',state:'RECONCILED'}}),1);
    });
    await check('ambiguous synchronization can reconcile its new reservation agenda and ambiguous cancellation verifies an exact provider 404',async()=>{
      secondSession=await reschedule(secondSession,900000);
      mode='bad_sync';denied(await operation(instructor,second,'sync'),409);mode='normal';second=ok(await api(f.author,'/sessions/'+secondSession.id));
      second=ok(await api(f.reviewer,'/classes/'+second.id+'/reconcile','POST',{requestId:randomUUID(),expectedRevision:second.revision,reviewed:true,reviewReference:reference}));assert.equal(second.sourceCurrent,true);
      secondSession=await cancel(secondSession);mode='bad_cancel';denied(await operation(f.author,second,'cancel'),409);mode='normal';second=ok(await api(f.author,'/sessions/'+secondSession.id));
      second=ok(await api(f.reviewer,'/classes/'+second.id+'/reconcile','POST',{requestId:randomUUID(),expectedRevision:second.revision,reviewed:true,reviewReference:reference}));assert.equal(second.state,'CANCELLED');assert.equal(second.canJoin,false);
    });
    await check('a durable reservation abandoned before finalization exposes safe recovery without another provider creation',async()=>{
      const original=await makeSession();let value=await plan(original);const requestId=randomUUID();mode='bad_create';denied(await operation(instructor,value,'provision',requestId),409);mode='normal';
      // Model a process interruption after the durable reservation/provider
      // creation but before the uncertainty handler could persist its state.
      await db.academyLiveOperation.update({where:{id:requestId},data:{state:'RESERVED',completedAt:null,createdAt:new Date(Date.now()-180000)}});
      await db.academyLiveClass.update({where:{id:value.id},data:{state:'PLANNED',providerState:'CONFIGURED_NOT_VERIFIED',revision:1}});
      value=ok(await api(f.author,'/sessions/'+original.id));assert.equal(value.pendingOperationState,'RESERVED');assert.equal(value.reconciliationRequired,true);assert.equal(value.canJoin,false);
      const before=providerCalls.length;denied(await operation(instructor,value,'provision'),409);assert.equal(providerCalls.length,before);
      await f.changed('trainingSession',{id:original.id},{evidence:{...original.evidence,trainingStandardContext:{environment:'SURFACE'}}},async()=>{
        value=ok(await api(f.reviewer,'/classes/'+value.id+'/reconcile','POST',{requestId:randomUUID(),expectedRevision:value.revision,meetingId:[...meetings.keys()].at(-1),reviewed:true,reviewReference:reference}));assert.equal(value.state,'PROVISIONED');assert.equal(value.reconciliationRequired,false);assert.equal(value.pendingOperationState,null);assert.equal(value.canJoin,false);assert.equal(value.sourceCurrent,false);denied(await api(f.student,'/classes/'+value.id+'/join'),409);
      });
      await cancel(original);
      const cancelled=await db.trainingSession.findUniqueOrThrow({where:{id:original.id}});
      await f.changed('trainingSession',{id:original.id},{evidence:{...cancelled.evidence,trainingStandardContext:{environment:'SURFACE'}}},async()=>{value=ok(await operation(f.author,value,'cancel'));assert.equal(value.state,'CANCELLED');assert.equal(value.canJoin,false);});
    });
    assert.deepEqual(f.externalAttempts,[]);assert.equal(await db.trainingCertificate.count(),0);
    const evidence={suite:'ACADEMY_LIVE_HTTP_POSTGRESQL_LOOPBACK_ZOOM',synthetic:true,realZoom:false,officialConnectionVerified:false,realOperationalAcceptance:false,passed:f.checks.length,failed:0,checks:f.checks,providerLoopbackCalls:providerCalls.length,schema:f.schema};
    if(process.env.ACADEMY_LIVE_EVIDENCE_FILE)await writeFile(process.env.ACADEMY_LIVE_EVIDENCE_FILE,JSON.stringify(evidence,null,2));console.log(JSON.stringify(evidence));return evidence;
  }finally{if(server)await new Promise(resolve=>server.close(resolve));if(f)await f.close();for(const[key,value]of Object.entries(saved))if(value===undefined)delete process.env[key];else process.env[key]=value;}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)runAcademyLiveAcceptance().catch(error=>{console.error(error);process.exitCode=1;});
