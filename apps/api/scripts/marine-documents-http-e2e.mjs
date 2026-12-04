import assert from 'node:assert/strict';
import { marineReviewFixture, marineTestToken } from './marine-review-fixture.mjs';
import {PrismaClient} from '@prisma/client';

const db=new PrismaClient();
const base=process.env.MARINE_DOCS_E2E_BASE_URL||'http://127.0.0.1:3101/api/v1';
const secret=process.env.JWT_SECRET;if(!secret)throw new Error('JWT_SECRET required');
const suffix=Date.now().toString();
const headers=t=>({authorization:`Bearer ${t}`,'content-type':'application/json'});
const expectOk=async response=>{const body=await response.json().catch(()=>null);if(!response.ok)throw new Error(`HTTP ${response.status}: ${JSON.stringify(body)}`);return body};
const persons=[],accounts=[];let org=null,member=null,adminRole=null,assetId=null,docId=null;
let reviewFixture;
try{
 for(const name of ['owner','other','admin','reviewer']){const person=await db.person.create({data:{firstName:name,lastName:'MarineDocsE2E'}});persons.push(person);const account=await db.account.create({data:{personId:person.id,email:`marine-${name}-${suffix}@example.invalid`,passwordHash:'e2e',status:'ACTIVE',emailVerifiedAt:new Date()}});accounts.push(account);}
 const [owner,other,admin,reviewer]=accounts;org=await db.organization.create({data:{displayName:'Marine E2E Org',kind:'MARINE_OPERATOR',status:'ACTIVE',ownerId:owner.id}});member=await db.organizationMember.create({data:{organizationId:org.id,accountId:owner.id,role:'OWNER',status:'ACTIVE'}});adminRole=await db.roleAssignment.create({data:{accountId:admin.id,role:'ADMIN',status:'ACTIVE',activeAt:new Date(),scope:{purpose:'MARINE_DOCS_E2E'}}});
 const ownerToken=await marineTestToken(db,owner.id,secret),otherToken=await marineTestToken(db,other.id,secret),adminToken=await marineTestToken(db,admin.id,secret);
 let response=await fetch(base+'/marine-operations/assets/mine');if(response.status!==401)throw new Error(`Anonymous assets/mine expected 401, got ${response.status}`);
 response=await fetch(base+'/marine-operations/assets',{method:'POST',headers:headers(ownerToken),body:JSON.stringify({organizationId:org.id,name:'E2E Dive Boat',assetType:'DIVE_BOAT',registrationNumber:'MAR-E2E-01',passengerCapacity:10})});const asset=await expectOk(response);assetId=asset.id;if(asset.organizationId!==org.id||asset.name!=='E2E Dive Boat')throw new Error('Marine asset creation mismatch');
 reviewFixture=await marineReviewFixture(db,base,other.id,admin.id,{storage:true});
 await reviewFixture.bind(ownerToken,assetId);
 response=await fetch(base+`/marine-operations/assets/${assetId}/documents`,{method:'POST',headers:headers(otherToken),body:JSON.stringify({documentType:'REGISTRATION',referenceNumber:'NOPE'})});if(response.status!==403)throw new Error(`Non-member document create expected 403, got ${response.status}`);
 response=await fetch(base+`/marine-operations/assets/${assetId}/documents`,{method:'POST',headers:headers(ownerToken),body:JSON.stringify({documentType:'UNKNOWN',referenceNumber:'BAD'})});if(response.status!==400)throw new Error(`Unsupported document type expected 400, got ${response.status}`);
 response=await fetch(base+`/marine-operations/assets/${assetId}/documents`,{method:'POST',headers:headers(ownerToken),body:JSON.stringify({documentType:'REGISTRATION',referenceNumber:'REG-E2E-7788',expiresAt:'2027-09-25'})});const doc=await expectOk(response);docId=doc.id;if(doc.status!=='PENDING'||doc.referenceNumber!=='REG-E2E-7788')throw new Error('Marine document submission mismatch');
 response=await fetch(base+`/marine-operations/assets/${assetId}/documents/${docId}`,{method:'PATCH',headers:headers(otherToken),body:JSON.stringify({referenceNumber:'HACK'})});if(response.status!==403)throw new Error(`Non-member document edit expected 403, got ${response.status}`);
 response=await fetch(base+'/marine-operations/admin/documents/pending',{headers:headers(ownerToken)});if(response.status!==403)throw new Error(`Non-admin pending review expected 403, got ${response.status}`);
 const {pending,call,ok,decide}=reviewFixture;
 const ownerPath='assets/'+assetId+'/documents/'+docId;
 const reviewerToken=await marineTestToken(db,reviewer.id,secret);
 await reviewFixture.prepareReviewer(reviewer);
 const delegate=(enabled)=>ok(adminToken,'admin/recommendation-delegates','POST',{email:reviewer.email,enabled});
 const cap=()=>ok(reviewerToken,'operations/capability');
 assert.equal((await cap()).canRecommend,false);
 assert.equal((await call(otherToken,'admin/recommendation-delegates','POST',{email:reviewer.email,enabled:true})).status,403);
 assert.equal((await call(adminToken,'admin/recommendation-delegates','POST',{email:other.email,enabled:true})).status,403);
 await delegate(true);
 assert.equal((await cap()).canRecommend,true);
 const opsRead=(id=docId)=>pending(reviewerToken,'operations',id);
 const recommend=async(id=docId)=>decide(reviewerToken,'operations',await opsRead(id),'RECOMMEND','Checked current attachment and recommend approval');
 const centerRead=()=>pending(otherToken,'center',docId);
 const adminRead=()=>pending(adminToken,'admin',docId);
 const ownerRead=async()=>(await ok(ownerToken,'assets/mine')).find(a=>a.id===assetId).documents.find(d=>d.id===docId);
 const decision=(token,stage,row,outcome,note)=>call(token,stage+'/documents/'+row.id+'/decision','POST',{outcome,note,expectedRevision:row.reviewRevision});
 const initial=await centerRead();
 assert(initial);assert.equal(await adminRead(),undefined);assert.equal(await pending(ownerToken,'center',docId),undefined);
 assert.equal((await decision(otherToken,'center',initial,'FORWARD')).status,409,'Attachment required');
 assert.equal((await decision(adminToken,'admin',initial,'VERIFIED')).status,409,'Center review is required');
 await ok(ownerToken,ownerPath,'PATCH',{...reviewFixture.file(),expectedRevision:initial.reviewRevision});
 await decide(otherToken,'center',await centerRead(),'FORWARD');
 assert.equal(await centerRead(),undefined);
 assert.equal(await adminRead(),undefined);
 const inOperations=await opsRead();
 assert.equal(inOperations.status,'OPERATIONS_PENDING');
 assert.equal((await decision(adminToken,'admin',inOperations,'VERIFIED')).status,409);
 assert.equal((await decision(reviewerToken,'operations',inOperations,'VERIFIED')).status,400);
 assert.equal((await decision(reviewerToken,'operations',inOperations,'RECOMMEND')).status,400);
 await delegate(false);
 assert.equal((await cap()).canRecommend,false);
 assert.equal((await call(reviewerToken,'operations/documents/'+docId+'/access')).status,403);
 assert.equal((await decision(reviewerToken,'operations',inOperations,'RECOMMEND','checked')).status,403);
 await delegate(true);
 await decide(reviewerToken,'operations',await opsRead(),'RETURNED','Resubmit to center');
 assert.equal((await ownerRead()).reviewNote,'Resubmit to center');
 await ok(ownerToken,ownerPath,'PATCH',{...reviewFixture.file(),expectedRevision:(await ownerRead()).reviewRevision});
 await decide(otherToken,'center',await centerRead(),'FORWARD');
 assert.equal((await decision(reviewerToken,'operations',inOperations,'RECOMMEND','old revision')).status,409);
 const opsAccess=await ok(reviewerToken,'operations/documents/'+docId+'/access');
 assert.equal((await fetch(opsAccess.url)).status,200);
 await recommend();
 const forwarded=await adminRead();
 assert.equal(forwarded.operationsRecommendedBy,reviewer.id);
 assert.equal(await opsRead(),undefined);
 assert.equal((await decision(adminToken,'admin',forwarded,'RETURNED')).status,400,'Return needs a note');
 await decide(adminToken,'admin',forwarded,'ON_HOLD','Waiting for confirmation');
 assert.equal((await ownerRead()).reviewNote,'Waiting for confirmation');
 assert.equal((await call(ownerToken,ownerPath,'PATCH',{referenceNumber:'held'})).status,400);
 await decide(adminToken,'admin',await adminRead(),'RETURNED','Replace the scan');
 const returned=await ownerRead();assert.equal(returned.reviewNote,'Replace the scan');
 assert.equal(await adminRead(),undefined);
 assert.equal((await call(ownerToken,ownerPath,'PATCH',{expectedRevision:returned.reviewRevision})).status,400);
 const priorAccess=await ok(ownerToken,ownerPath+'/access');
 const corrected=reviewFixture.file();
 await ok(ownerToken,ownerPath,'PATCH',{...corrected,expectedRevision:returned.reviewRevision});
 assert.equal((await fetch(priorAccess.url)).status,404,'Superseded private file is removed after successful replacement');
 assert.equal((await ownerRead()).status,'PENDING');assert.equal(await adminRead(),undefined);
 assert.equal((await decision(adminToken,'admin',forwarded,'VERIFIED')).status,409);
 const fresh=await centerRead();
 const access=await ok(otherToken,'center/documents/'+docId+'/access');
 const bytes=Buffer.from(await (await fetch(access.url)).arrayBuffer());
 assert.deepEqual(bytes,Buffer.from(corrected.base64,'base64'));
 await decide(otherToken,'center',fresh,'FORWARD');
 assert.equal(await adminRead(),undefined);
 await recommend();
 const verified=await decide(adminToken,'admin',await adminRead(),'VERIFIED');
 assert.equal(verified.status,'VERIFIED');assert(verified.verifiedAt);
 const second=await ok(ownerToken,'assets/'+assetId+'/documents','POST',{documentType:'PERIODIC_INSPECTION',...reviewFixture.file()});
 await decide(otherToken,'center',await pending(otherToken,'center',second.id),'RETURNED','Correct issue date');
 const secondView=(await ok(ownerToken,'assets/mine')).find(a=>a.id===assetId).documents.find(d=>d.id===second.id);
 await ok(ownerToken,'assets/'+assetId+'/documents/'+second.id,'PATCH',{expiresAt:'2030-03-01',expectedRevision:secondView.reviewRevision});
 await decide(otherToken,'center',await pending(otherToken,'center',second.id),'FORWARD');
 await recommend(second.id);
 await decide(adminToken,'admin',await pending(adminToken,'admin',second.id),'REJECTED','Document is invalid');
 const rejected=(await ok(ownerToken,'assets/mine')).find(a=>a.id===assetId).documents.find(d=>d.id===second.id);
 assert.equal(rejected.status,'REJECTED');assert.equal(rejected.reviewNote,'Document is invalid');

 // One independent private PDF upload per required boat slot. No real records or credentials.
 const required=['REGISTRATION','NAVIGATION_LICENSE','OPERATING_LICENSE','SAFETY_CERTIFICATE','PERIODIC_INSPECTION','COMMUNICATIONS_LICENSE'];
 const firstVerified=await ownerRead();
 assert.equal(firstVerified.documentType,'REGISTRATION');
 for(const kind of required.slice(1)){
  const pdf=reviewFixture.file();
  const item=await ok(ownerToken,'assets/'+assetId+'/documents','POST',{
   documentType:kind,referenceNumber:'SYNTHETIC-'+kind,expiresAt:'2099-12-31',...pdf
  });
  assert.equal(item.hasFile,true);
  const ownerAccess=await ok(ownerToken,'assets/'+assetId+'/documents/'+item.id+'/access');
  const stored=Buffer.from(await (await fetch(ownerAccess.url)).arrayBuffer());
  assert.deepEqual(stored,Buffer.from(pdf.base64,'base64'),'PDF bytes must persist per slot: '+kind);
  const centerRow=await pending(otherToken,'center',item.id);
  assert(centerRow);
  await decide(otherToken,'center',centerRow,'FORWARD');
  const opsRow=await pending(reviewerToken,'operations',item.id);
  assert.equal(opsRow.status,'OPERATIONS_PENDING');
  await decide(reviewerToken,'operations',opsRow,'RECOMMEND','Synthetic checked current PDF '+kind);
  const adminRow=await pending(adminToken,'admin',item.id);
  assert.equal(adminRow.status,'PLATFORM_PENDING');
  const approval=await decide(adminToken,'admin',adminRow,'VERIFIED','Synthetic document decision only');
  assert.equal(approval.status,'VERIFIED');
 }
 const allAssets=await ok(ownerToken,'assets/mine');
 const sixDocs=allAssets.find(asset=>asset.id===assetId);
 const verifiedTypes=new Set(sixDocs.documents.filter(doc=>doc.status==='VERIFIED').map(doc=>doc.documentType));
 assert.deepEqual([...verifiedTypes].sort(),[...required].sort());
 assert.equal(sixDocs.status,'DRAFT','Six verified synthetic documents never activate the boat automatically');
 // Asset activation is a distinct human administrative action and not operational sailing clearance.
 assert.equal((await call(ownerToken,'admin/assets/'+assetId+'/status','POST',{status:'ACTIVE'})).status,403);
 const activated=await ok(adminToken,'admin/assets/'+assetId+'/status','POST',{status:'ACTIVE'});
 assert.equal(activated.status,'ACTIVE','The authorized platform reviewer can record an administrative boat activation after six documents');
 const marineReadiness=await ok(ownerToken,'assets/'+assetId+'/readiness','POST');
 assert.equal(marineReadiness.status,'NEEDS_REVIEW','Administrative activation never invents a calendar or maritime operating clearance');
 assert(marineReadiness.reasonCodes.includes('CALENDAR_RESOURCE_NOT_LINKED'));

 console.log('SIX PDF acceptance: independent upload, private readback and center -> operations -> platform stages for every required boat slot.');

 response=await fetch(base+`/marine-operations/assets/${assetId}/documents/${docId}`,{method:'PATCH',headers:headers(ownerToken),body:JSON.stringify({referenceNumber:'EDIT-AFTER-VERIFY'})});if(response.status!==400)throw new Error(`Verified document edit expected 400, got ${response.status}`);
 const mine=await expectOk(await fetch(base+'/marine-operations/assets/mine',{headers:headers(ownerToken)}));const persisted=mine.find(x=>x.id===assetId)?.documents?.find(x=>x.id===docId);if(!persisted||persisted.status!=='VERIFIED'||persisted.referenceNumber!=='REG-E2E-7788')throw new Error('Verified marine document missing from owner asset view');
 const otherMine=await expectOk(await fetch(base+'/marine-operations/assets/mine',{headers:headers(otherToken)}));if(otherMine.length)throw new Error('Unrelated account can see marine assets');
 console.log('Marine documents HTTP/DB E2E passed: authenticated ownership scope, asset create, document validation, non-member isolation, admin review, verified immutability and persistence.');
}finally{
 await reviewFixture?.close();
 if(assetId)await db.marineAssetDocument.deleteMany({where:{marineAssetId:assetId}}).catch(()=>{});
 if(assetId){await db.marineReadinessSnapshot.deleteMany({where:{marineAssetId:assetId}}).catch(()=>{});await db.marineMaintenanceRecord.deleteMany({where:{marineAssetId:assetId}}).catch(()=>{});await db.marineAsset.deleteMany({where:{id:assetId}}).catch(()=>{});}
 if(member)await db.organizationMember.deleteMany({where:{id:member.id}}).catch(()=>{});if(org)await db.organization.deleteMany({where:{id:org.id}}).catch(()=>{});if(adminRole)await db.roleAssignment.deleteMany({where:{id:adminRole.id}}).catch(()=>{});
 await db.auditEvent.deleteMany({where:{actorId:{in:persons.map(p=>p.id)}}});
 for(const account of accounts){await db.session.deleteMany({where:{accountId:account.id}}).catch(()=>{});await db.account.deleteMany({where:{id:account.id}}).catch(()=>{});}for(const person of persons)await db.person.deleteMany({where:{id:person.id}}).catch(()=>{});await db.$disconnect();
}
