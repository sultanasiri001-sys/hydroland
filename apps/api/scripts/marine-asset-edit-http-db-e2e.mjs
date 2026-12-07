import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {dirname,resolve} from 'node:path';
import {marineTestToken} from './marine-review-fixture.mjs';

assert.equal(process.env.MARINE_EDIT_DB_CONFIRM,'DISPOSABLE_LOOPBACK_ONLY');
assert.equal(process.env.NODE_ENV,'test');
const database=new URL(process.env.DATABASE_URL||'invalid:');
assert(['postgresql:','postgres:'].includes(database.protocol));assert(['127.0.0.1','localhost','[::1]'].includes(database.hostname));
assert.match(database.pathname,/^\/marine_test(?:_[a-z0-9_]+)?$/);assert(!database.hash&&!database.search);
const require=createRequire(import.meta.url),root=resolve(dirname(fileURLToPath(import.meta.url)),'../../..'),load=file=>require(resolve(root,'apps/api/dist',file));
const {PrismaClient}=require('@prisma/client'),admin=new PrismaClient({datasourceUrl:database.href}),schema='marine_edit_'+randomUUID().replaceAll('-','');
const scoped=new URL(database);scoped.searchParams.set('schema',schema);scoped.searchParams.set('application_name','marine_metadata_test');
let db,app,base,service,audit,originalRecord,failure;const tokens=new Map(),checks=[];
const check=async(name,work)=>{await work();checks.push(name);console.log('MARINE EDIT PASS '+name);};
const counts=async id=>({documents:await db.marineAssetDocument.findMany({where:{marineAssetId:id},orderBy:{id:'asc'}}),readiness:await db.marineReadinessSnapshot.count({where:{marineAssetId:id}}),audit:await db.auditEvent.count({where:{resource:'MarineAsset',resourceId:id}}),asset:await db.marineAsset.findUnique({where:{id}})});
async function call(actor,path,method='GET',body){
  if(actor&&!tokens.has(actor.id))tokens.set(actor.id,await marineTestToken(db,actor.id,process.env.JWT_SECRET));
  const response=await fetch(base+'/marine-operations/'+path,{method,headers:{'content-type':'application/json',...(actor?{authorization:'Bearer '+tokens.get(actor.id)}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
  return{status:response.status,body:await response.json()};
}
const ok=(response,status=200)=>{assert.equal(response.status,status,JSON.stringify(response.body));return response.body;};
const fresh=async(actor,id)=>(ok(await call(actor,'assets/mine'))).find(asset=>asset.id===id);
const input=asset=>({name:asset.name+' revised',assetType:'RIB',passengerCapacity:6,reason:'Correct synthetic draft details before review',expectedRevision:asset.editRevision,confirmed:true});
try{
 await admin.$executeRawUnsafe('CREATE SCHEMA "'+schema+'"');process.env.DATABASE_URL=scoped.href;process.env.JWT_SECRET='synthetic-marine-edit-'+randomUUID();
 execFileSync(process.execPath,[require.resolve('prisma/build/index.js'),'db','push','--skip-generate','--schema',resolve(root,'apps/api/prisma/schema.prisma')],{env:process.env,cwd:root,stdio:'pipe',timeout:120000});
 const {DatabaseService}=load('database/database.service.js'),{AuditService}=load('audit/audit.service.js'),{AuthService}=load('auth/auth.service.js');
 const {AccessTokenGuard}=load('auth/access-token.guard.js'),{AdminGuard}=load('admin/admin.guard.js');
 const {MarineOperationsService}=load('marine-operations/marine-operations.service.js'),{MarineOperationsController}=load('marine-operations/marine-operations.controller.js');
 const {MarineTripManagementService}=load('marine-operations/marine-trip-management.service.js'),{MarineRegistrationService}=load('marine-operations/marine-registration.service.js');
 db=new DatabaseService();await db.$connect();audit=new AuditService(db);originalRecord=audit.record.bind(audit);service=new MarineOperationsService(db,{},audit);
 const forbiddenProvider=new Proxy({},{get(){throw new Error('No external provider permitted in marine metadata acceptance');}}),auth=new AuthService(db,forbiddenProvider,forbiddenProvider);
 const {Module}=require('@nestjs/common'),{NestFactory}=require('@nestjs/core');class Harness{}
 Module({controllers:[MarineOperationsController],providers:[{provide:DatabaseService,useValue:db},{provide:AuditService,useValue:audit},{provide:AuthService,useValue:auth},{provide:MarineOperationsService,useValue:service},{provide:MarineTripManagementService,useValue:{}},{provide:MarineRegistrationService,useValue:{}},AccessTokenGuard,AdminGuard]})(Harness);
 app=await NestFactory.create(Harness,{logger:false,abortOnError:false});app.setGlobalPrefix('api/v1');await app.listen(0,'127.0.0.1');base=await app.getUrl()+'/api/v1';
 const actor=async label=>db.account.create({data:{email:label+'-'+randomUUID()+'@example.invalid',passwordHash:'NOT-A-LOGIN',status:'ACTIVE',emailVerifiedAt:new Date(),person:{create:{firstName:'Synthetic',lastName:label}}}});
 const owner=await actor('owner'),outsider=await actor('outsider'),adminActor=await actor('administrator');
 const ownerRole=await db.roleAssignment.create({data:{accountId:owner.id,role:'BOAT_OWNER',status:'ACTIVE'}});
 await db.roleAssignment.create({data:{accountId:outsider.id,role:'BOAT_OWNER',status:'ACTIVE'}});await db.roleAssignment.create({data:{accountId:adminActor.id,role:'ADMIN',status:'ACTIVE'}});
 const organization=await db.organization.create({data:{ownerId:owner.id,kind:'MARINE_OPERATOR',status:'ACTIVE',displayName:'Synthetic marine operator'}});
 const member=await db.organizationMember.create({data:{organizationId:organization.id,accountId:owner.id,role:'OWNER',status:'ACTIVE'}});
 const asset=await db.marineAsset.create({data:{organizationId:organization.id,name:'Synthetic draft boat',assetType:'DIVE_BOAT',registrationNumber:'SYNTHETIC-REG',hullNumber:'SYNTHETIC-HULL',passengerCapacity:8}}),id=asset.id;
 const document=await db.marineAssetDocument.create({data:{marineAssetId:id,documentType:'REGISTRATION',status:'VERIFIED',verifiedAt:new Date(),centerApprovedBy:'synthetic-center',operationsRecommendedBy:'synthetic-ops'}});
 await check('native session and owner isolation reject anonymous, unrelated and administrator edits without writes',async()=>{
  const body=input(await fresh(owner,id)),before=await counts(id);
  assert.equal((await call(null,'assets/'+id,'PATCH',body)).status,401);assert.equal((await call(outsider,'assets/'+id,'PATCH',body)).status,403);assert.equal((await call(adminActor,'assets/'+id,'PATCH',body)).status,403);assert.deepEqual(await counts(id),before);
 });
 await check('current role and membership revocation are checked with the same live session',async()=>{
  const body=input(await fresh(owner,id)),before=await counts(id);
  await db.roleAssignment.update({where:{id:ownerRole.id},data:{status:'SUSPENDED'}});assert.equal((await call(owner,'assets/'+id,'PATCH',body)).status,403);await db.roleAssignment.update({where:{id:ownerRole.id},data:{status:'ACTIVE'}});
  await db.organizationMember.update({where:{id:member.id},data:{status:'SUSPENDED'}});assert.equal((await call(owner,'assets/'+id,'PATCH',body)).status,403);await db.organizationMember.update({where:{id:member.id},data:{status:'ACTIVE'}});assert.deepEqual(await counts(id),before);
 });
 await check('a new document decision invalidates an older metadata form',async()=>{
  const body=input(await fresh(owner,id));await db.marineAssetDocument.update({where:{id:document.id},data:{status:'ON_HOLD'}});const before=await counts(id);
  assert.equal((await call(owner,'assets/'+id,'PATCH',body)).status,409);assert.deepEqual(await counts(id),before);
 });
 await check('native draft edit preserves identity, resets reviews and appends readiness and audit atomically',async()=>{
  const before=await counts(id),body=input(await fresh(owner,id)),value=ok(await call(owner,'assets/'+id,'PATCH',body));assert.equal(value.activated,false);assert.equal(value.documentsReturnedForReview,1);
  const after=await counts(id);assert.equal(after.asset.name,body.name);assert.equal(after.asset.status,'DRAFT');assert.equal(after.asset.registrationNumber,asset.registrationNumber);assert.equal(after.asset.hullNumber,asset.hullNumber);assert.equal(after.documents.length,before.documents.length);assert.equal(after.documents[0].status,'PENDING');assert.equal(after.documents[0].centerApprovedBy,null);assert.equal(after.documents[0].operationsRecommendedBy,null);assert.equal(after.readiness,before.readiness+1);assert.equal(after.audit,before.audit+1);
  assert.equal((await call(owner,'assets/'+id,'PATCH',body)).status,409);
 });
 await check('injected identity fields, activated assets and linked calendar resources remain immutable through this route',async()=>{
  const body=input(await fresh(owner,id));assert.equal((await call(owner,'assets/'+id,'PATCH',{...body,status:'ACTIVE'})).status,400);assert.equal((await call(owner,'assets/'+id,'PATCH',{...body,hullNumber:'OTHER'})).status,400);
  await db.marineAsset.update({where:{id},data:{status:'ACTIVE'}});assert.equal((await call(owner,'assets/'+id,'PATCH',input(await fresh(owner,id)))).status,409);await db.marineAsset.update({where:{id},data:{status:'DRAFT'}});
  const resource=await db.calendarResource.create({data:{name:'Synthetic linked boat',type:'BOAT'}});await db.marineAsset.update({where:{id},data:{calendarResourceId:resource.id}});assert.equal((await call(owner,'assets/'+id,'PATCH',input(await fresh(owner,id)))).status,409);await db.marineAsset.update({where:{id},data:{calendarResourceId:null}});
 });
 await check('failed native audit rolls back metadata, review resets and readiness writes',async()=>{
  await db.marineAssetDocument.update({where:{id:document.id},data:{status:'VERIFIED'}});const before=await counts(id),body=input(await fresh(owner,id));
  audit.record=async()=>{throw new Error('Synthetic audit unavailable');};try{assert.equal((await call(owner,'assets/'+id,'PATCH',body)).status,500);}finally{audit.record=originalRecord;}assert.deepEqual(await counts(id),before);
 });
 await check('two concurrent corrections from one revision commit exactly one native change',async()=>{
  const body=input(await fresh(owner,id)),before=await counts(id),responses=await Promise.all([call(owner,'assets/'+id,'PATCH',body),call(owner,'assets/'+id,'PATCH',{...body,name:body.name+' second'})]);assert.deepEqual(responses.map(r=>r.status).sort(),[200,409]);const after=await counts(id);assert.equal(after.audit,before.audit+1);assert.equal(after.readiness,before.readiness+1);
 });
 await check('activation waits for draft correction and cannot use approvals invalidated before commit',async()=>{
  const required=['REGISTRATION','NAVIGATION_LICENSE','OPERATING_LICENSE','SAFETY_CERTIFICATE','PERIODIC_INSPECTION','COMMUNICATIONS_LICENSE'];await db.marineAssetDocument.deleteMany({where:{marineAssetId:id}});for(const documentType of required)await db.marineAssetDocument.create({data:{marineAssetId:id,documentType,status:'VERIFIED',expiresAt:new Date('2099-01-01')}});
  let release,reached;const atBarrier=new Promise(resolve=>{reached=resolve;}),gate=new Promise(resolve=>{release=resolve;});
  audit.record=async(value,tx)=>{if(value.action==='MARINE_ASSET_METADATA_CORRECTED'){reached();await gate;}return originalRecord(value,tx);};
  const editing=call(owner,'assets/'+id,'PATCH',input(await fresh(owner,id)));await Promise.race([atBarrier,new Promise((_,reject)=>setTimeout(()=>reject(new Error('Edit barrier not reached')),5000))]);
  const activating=call(adminActor,'admin/assets/'+id+'/status','POST',{status:'ACTIVE'});
  try{
   const deadline=Date.now()+5000;let waiting=false;while(Date.now()<deadline&&!waiting){const rows=await admin.$queryRaw`SELECT pid FROM pg_stat_activity WHERE application_name='marine_metadata_test' AND wait_event_type='Lock' AND query LIKE '%MarineAsset%FOR UPDATE%'`;waiting=rows.length>0;if(!waiting)await new Promise(resolve=>setTimeout(resolve,20));}assert(waiting,'Activation must be waiting on the native asset lock');
  }finally{release();audit.record=originalRecord;}
  ok(await editing);assert.equal((await activating).status,400);assert.equal((await db.marineAsset.findUniqueOrThrow({where:{id}})).status,'DRAFT');assert.equal(await db.marineAssetDocument.count({where:{marineAssetId:id,status:'VERIFIED'}}),0);
 });
 console.log('MARINE EDIT '+checks.length+'/'+checks.length+' groups passed; synthetic loopback data only; no operational acceptance.');
}catch(error){failure=error;console.error(error);}
finally{if(audit&&originalRecord)audit.record=originalRecord;await app?.close();await db?.$disconnect();await admin.$executeRawUnsafe('DROP SCHEMA IF EXISTS "'+schema+'" CASCADE');await admin.$disconnect();}
if(failure)process.exitCode=1;
