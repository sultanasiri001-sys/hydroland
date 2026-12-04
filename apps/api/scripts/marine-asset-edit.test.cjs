const {test}=require('node:test');
const assert=require('node:assert/strict');
const {marineAssetEditInput,marineAssetEditRevision}=require('../dist/marine-operations/marine-asset-edit.domain');
const {MarineOperationsService}=require('../dist/marine-operations/marine-operations.service');
const original=()=>({id:'boat',organizationId:'marine',name:'Original boat',assetType:'DIVE_BOAT',passengerCapacity:8,status:'DRAFT',calendarResourceId:null,updatedAt:new Date('2026-11-29T00:00:00Z'),documents:[{id:'document',status:'VERIFIED',updatedAt:new Date('2026-11-29T00:00:00Z'),verifiedAt:new Date(),centerApprovedBy:'center',operationsRecommendedBy:'ops',reviewNote:'Approved'}]});
const input=asset=>({name:'Corrected boat',assetType:'RIB',passengerCapacity:6,reason:'Correct the synthetic draft details',expectedRevision:marineAssetEditRevision(asset),confirmed:true});
const denied=status=>error=>error.getStatus()===status;

function fixture(options={}){
 let asset=original();Object.assign(asset,options.asset||{});const effects=[];
 const tx={
  $queryRaw:async()=>[],
  roleAssignment:{findFirst:async()=>options.role===false?null:{id:'owner-role'}},
  marineAsset:{findUnique:async()=>asset,update:async({data})=>{effects.push({type:'asset',data});return{...asset,...data}}},
  organizationMember:{findFirst:async()=>options.member===false?null:{id:'membership',role:options.memberRole||'OWNER',status:'ACTIVE'}},
  organization:{findUniqueOrThrow:async()=>({ownerId:options.owner||'actor',kind:options.kind||'MARINE_OPERATOR'})},
  marineAssetDocument:{updateMany:async value=>{effects.push({type:'documents',...value});return{count:1}}},
  marineReadinessSnapshot:{create:async value=>{effects.push({type:'readiness',...value});return{id:'readiness'}}}
 };
 const db={serializable:work=>work(tx)};
 const audit={record:async(value,client)=>{assert.equal(client,tx);effects.push({type:'audit',...value});}};
 const service=new MarineOperationsService(db,{},audit);
 return{asset,effects,service};
}

test('draft metadata validates explicit acknowledgement, revision and reason; identifiers and status cannot be injected',()=>{
 const good=input(original());assert.equal(marineAssetEditInput(good).name,good.name);
 for(const changed of [{registrationNumber:'NEW'},{hullNumber:'NEW'},{status:'ACTIVE'},{organizationId:'other'},{calendarResourceId:'boat-resource'},{confirmed:false},{expectedRevision:'old'},{reason:'short'},{name:'x'.repeat(121)},{name:'bad\nname'},{assetType:'SUBMARINE'},{passengerCapacity:0},{passengerCapacity:1.5},{passengerCapacity:'6'},{passengerCapacity:2147483648}])assert.throws(()=>marineAssetEditInput({...good,...changed}),denied(400));
 assert.equal(marineAssetEditInput({...good,passengerCapacity:null}).passengerCapacity,null);
});
test('edit revision binds document changes and asset changes while remaining independent of list order',()=>{
 const asset=original(),revision=marineAssetEditRevision(asset);
 for(const changed of [{name:'Another boat'},{passengerCapacity:10},{status:'ACTIVE'},{updatedAt:new Date('2026-11-29T01:00:00Z')},{documents:[{...asset.documents[0],status:'PLATFORM_PENDING'}]},{documents:[...asset.documents,{id:'new',status:'PENDING',updatedAt:new Date()}]}])assert.notEqual(marineAssetEditRevision({...asset,...changed}),revision);
 const documents=[...asset.documents,{id:'another',status:'PENDING',updatedAt:new Date()}];assert.equal(marineAssetEditRevision({...asset,documents}),marineAssetEditRevision({...asset,documents:[...documents].reverse()}));
});
test('current boat role, membership and canonical organization ownership are all required before any write',async()=>{
 for(const options of [{role:false},{member:false},{memberRole:'STAFF'},{owner:'another-owner'},{kind:'DIVE_CENTER'}]){const f=fixture(options);await assert.rejects(()=>f.service.editOwnedAsset('actor','boat',input(f.asset)),denied(403));assert.deepEqual(f.effects,[]);}
});
test('active, suspended, out-of-service or calendar-linked boats cannot use the draft edit route',async()=>{
 for(const asset of [{status:'ACTIVE'},{status:'SUSPENDED'},{status:'OUT_OF_SERVICE'},{calendarResourceId:'linked'}]){const f=fixture({asset});await assert.rejects(()=>f.service.editOwnedAsset('actor','boat',input(f.asset)),denied(409));assert.deepEqual(f.effects,[]);}
});
test('stale form and unchanged details produce no writes or misleading audit event',async()=>{
 for(const body of [{expectedRevision:'0'.repeat(64)},{name:'Original boat',assetType:'DIVE_BOAT',passengerCapacity:8}]){const f=fixture();await assert.rejects(()=>f.service.editOwnedAsset('actor','boat',{...input(f.asset),...body}),denied(409));assert.deepEqual(f.effects,[]);}
});
test('draft correction preserves identifiers, invalidates prior reviews and records reason and original values in the same transaction',async()=>{
 const f=fixture(),body=input(f.asset),result=await f.service.editOwnedAsset('actor','boat',body);
 assert.deepEqual(result,{id:'boat',name:'Corrected boat',assetType:'RIB',passengerCapacity:6,documentsReturnedForReview:1,activated:false});
 assert.deepEqual(f.effects[0],{type:'asset',data:{name:'Corrected boat',assetType:'RIB',passengerCapacity:6}});
 const documents=f.effects.find(row=>row.type==='documents');assert.deepEqual(documents.where,{marineAssetId:'boat',status:{in:['VERIFIED','OPERATIONS_PENDING','PLATFORM_PENDING','ON_HOLD']}});
 assert.deepEqual(documents.data,{status:'PENDING',verifiedAt:null,centerApprovedBy:null,operationsRecommendedBy:null,reviewNote:null});
 assert.equal(f.effects.find(row=>row.type==='readiness').data.status,'NOT_READY');
 const audit=f.effects.find(row=>row.type==='audit');assert.equal(audit.action,'MARINE_ASSET_METADATA_CORRECTED');assert.equal(audit.metadata.reason,body.reason);assert.deepEqual(audit.metadata.previous,{name:'Original boat',assetType:'DIVE_BOAT',passengerCapacity:8});assert.equal(audit.metadata.activated,false);
});
