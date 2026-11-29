// Real Nest controllers/guards and PostgreSQL. No external providers or application workers.
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';

const databaseUrl=new URL(process.env.DATABASE_URL||'postgresql://missing');
// The existing guarded form-library replay retains this exact isolated CI database name.
const formLibraryReplay=process.env.CI==='true'&&process.env.FORM_LIBRARY_E2E_CONFIRM==='ISOLATED_LOOPBACK_DATABASE'
  &&databaseUrl.pathname==='/hydroland_form_library_ci';
assert(['127.0.0.1','localhost','[::1]'].includes(databaseUrl.hostname)
  &&(/test/.test(databaseUrl.pathname)||formLibraryReplay)&&process.env.STORE_REPORT_DB_TEST_CONFIRM==='DISPOSABLE_LOOPBACK_ONLY',
  'Requires an explicitly confirmed disposable loopback test database');
Object.assign(process.env,{NODE_ENV:'test',JWT_SECRET:'synthetic-store-report-auth-secret-at-least-32'});
const require=createRequire(import.meta.url),{Module}=require('@nestjs/common'),{NestFactory}=require('@nestjs/core');
const load=(file,name)=>require('../dist/'+file+'.js')[name];
const DatabaseModule=load('database/database.module','DatabaseModule'),DatabaseService=load('database/database.service','DatabaseService');
const AuthModule=load('auth/auth.module','AuthModule'),AdminModule=load('admin/admin.module','AdminModule');
const StoreOfferingsController=load('store/store-offerings.controller','StoreOfferingsController'),StoreOfferingsService=load('store/store-offerings.service','StoreOfferingsService');
class FixtureModule{}
Module({imports:[DatabaseModule,AuthModule,AdminModule],controllers:[StoreOfferingsController],providers:[StoreOfferingsService]})(FixtureModule);
const nativeFetch=globalThis.fetch;
globalThis.fetch=(input,options)=>{
  assert(['127.0.0.1','localhost','[::1]'].includes(new URL(String(input)).hostname),'No external requests in this fixture');
  return nativeFetch(input,options);
};
const actors=[],organizations=[],products=[],orders=[],deliveries=[];
let app,db,base,checks=0;
const pass=message=>{checks++;console.log('PASS '+message)};
async function actor(name){
  const account=await db.account.create({data:{email:'report-'+randomUUID()+'@example.invalid',passwordHash:'synthetic',status:'ACTIVE',emailVerifiedAt:new Date(),person:{create:{firstName:name,lastName:'Report fixture'}}}});
  const session=await db.session.create({data:{accountId:account.id,tokenHash:randomUUID(),expiresAt:new Date(Date.now()+900000)}});
  const now=Math.floor(Date.now()/1000),enc=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
  const body=enc({alg:'HS256',typ:'JWT'})+'.'+enc({sub:account.id,sid:session.id,iat:now,exp:now+900});
  const result={...account,session,token:body+'.'+createHmac('sha256',process.env.JWT_SECRET).update(body).digest('base64url')};actors.push(result);return result;
}
async function center(owner){
  const org=await db.organization.create({data:{displayName:'Synthetic report '+randomUUID(),kind:'DIVE_CENTER',status:'ACTIVE',ownerId:owner.id}});organizations.push(org.id);
  await db.organizationMember.create({data:{organizationId:org.id,accountId:owner.id,role:'OWNER',status:'ACTIVE'}});
  await db.roleAssignment.create({data:{accountId:owner.id,role:'DIVE_CENTER',status:'ACTIVE'}});return org;
}
async function product(org){
  const row=await db.storeProduct.create({data:{sku:'report-'+randomUUID(),nameAr:'صنف تجريبي',priceMinor:99999,stockQuantity:0,organizationId:org.id,status:'INACTIVE'}});products.push(row.id);return row;
}
const query={from:'2026-11-02',to:'2026-11-02',compareFrom:'2026-11-01',compareTo:'2026-11-01'};
const path='/store/provider/reports/orders/comparison';
async function api(actor,params=query,status=200,endpoint=path){
  const response=await fetch(base+endpoint+'?'+new URLSearchParams(params),{headers:actor?{authorization:'Bearer '+actor.token}:{}});
  const data=await response.json();assert.equal(response.status,status,JSON.stringify(data));return data;
}
function group(report,currency,status){return report.groups.find(row=>row.currency===currency&&row.status===status)}
try{
  app=await NestFactory.create(FixtureModule,{logger:false});app.setGlobalPrefix('api/v1');await app.listen(0,'127.0.0.1');
  base=(await app.getUrl())+'/api/v1';db=app.get(DatabaseService);
  const a=await actor('Owner A'),b=await actor('Owner B'),buyer=await actor('Customer'),staff=await actor('Staff');
  const orgA=await center(a),orgB=await center(b),pA=await product(orgA),pA2=await product(orgA),pB=await product(orgB);
  await db.organizationMember.create({data:{organizationId:orgA.id,accountId:staff.id,role:'STAFF',status:'ACTIVE'}});
  await db.roleAssignment.create({data:{accountId:staff.id,role:'DIVE_CENTER',status:'ACTIVE'}});
  const line=(product,amount,quantity=1,issuer=product.organizationId)=>({productId:product.id,quantity,unitPriceMinor:amount,contractSnapshot:{issuer:{organizationId:issuer}}});
  const add=async(createdAt,status,items,currency='SAR')=>{
    const order=await db.storeOrder.create({data:{accountId:buyer.id,createdAt:new Date(createdAt),status,currency,totalMinor:items.reduce((total,item)=>total+item.quantity*item.unitPriceMinor,0),items:{create:items}},include:{items:true}});orders.push(order.id);return order;
  };
  const batch=Array.from({length:205},()=>({id:randomUUID(),accountId:buyer.id,createdAt:new Date('2026-11-02T09:00:00Z'),status:'CREATED',currency:'SAR',totalMinor:100}));
  orders.push(...batch.map(row=>row.id));await db.storeOrder.createMany({data:batch});
  await db.storeOrderItem.createMany({data:batch.map(row=>({orderId:row.id,...line(pA,100)}))});
  await add('2026-11-01T21:00:00Z','CREATED',[line(pA,100)]); // First instant of Riyadh Nov 2.
  await add('2026-11-02T20:59:59.999Z','CREATED',[line(pA,200)]);
  await add('2026-11-02T21:00:00Z','CREATED',[line(pA,500)]); // Excluded upper bound.
  await add('2026-10-31T20:59:59.999Z','CREATED',[line(pA,1000)]); // Excluded before comparison.
  const comparisonStart=await add('2026-10-31T21:00:00Z','CREATED',[line(pA,300)]);
  const comparisonEnd=await add('2026-11-01T20:59:59.999Z','CREATED',[line(pA,700)]);
  await add('2026-11-02T09:00:00Z','CREATED',[line(pA,125,2),line(pA2,50),line(pB,9000)]);
  await add('2026-11-02T09:00:00Z','CANCELLED',[line(pA,500)]);
  await add('2026-11-01T09:00:00Z','CANCELLED',[line(pA,400)]);
  const returned=await add('2026-11-02T09:00:00Z','FULFILLED',[line(pA,100,4)]);
  const delivery=await db.storeGoodsDelivery.create({data:{id:randomUUID(),itemId:returned.items[0].id,customerAccountId:buyer.id,organizationId:orgA.id,quantity:4,receivedAt:new Date(),policyVersion:'synthetic'}});deliveries.push(delivery.id);
  await db.storeGoodsReturn.create({data:{id:randomUUID(),deliveryId:delivery.id,quantity:2,reason:'Synthetic return',sellerReceivedAt:new Date(),sellerAccountId:a.id}});
  await add('2026-11-02T09:00:00Z','FULFILLED',[line(pA,12345)],'USD');
  await add('2026-11-01T09:00:00Z','FULFILLED',[line(pA,5000)],'USD');
  await add('2026-11-02T09:00:00Z','FULFILLED',[line(pB,20000)],'EUR');
  // A current owner change cannot transfer an original contractual sale to another seller.
  await add('2026-11-02T09:00:00Z','CONFIRMED',[line(pB,150,1,orgA.id)]);
  await add('2026-11-02T09:00:00Z','CONFIRMED',[line(pA,250,1,orgB.id)]);
  // Only pre-contract SQL NULL rows use the recorded catalog owner.
  await add('2026-11-02T09:00:00Z','CONFIRMED',[{productId:pA.id,quantity:1,unitPriceMinor:350}]);
  await add('2026-11-02T09:00:00Z','CONFIRMED',[{productId:pB.id,quantity:1,unitPriceMinor:450}]);
  await api(null,query,401);await api(buyer,query,403);await api(staff,query,403);
  pass('real access-token guard and active center owner/admin scope reject anonymous, customer and staff accounts');
  const report=await api(a),peer=await api(b);
  assert.equal(report.basis,'ORIGINAL_STORE_ORDER_ITEMS');assert.equal(report.timeZone,'Asia/Riyadh');
  assert.deepEqual(report.current,{from:query.from,to:query.to});assert.deepEqual(report.comparison,{from:query.compareFrom,to:query.compareTo});
  assert.deepEqual(group(report,'SAR','CREATED'),{currency:'SAR',status:'CREATED',current:{orderCount:'208',totalMinor:'21100'},comparison:{orderCount:'2',totalMinor:'1000'},change:{orderCount:'206',totalMinor:'20100'}});
  const serializable=db.serializable.bind(db);
  for(const zone of ['UTC','Asia/Riyadh']){
    db.serializable=work=>serializable(async tx=>{await tx.$queryRaw`SELECT set_config('TimeZone',${zone},true)`;return work(tx)});
    assert.deepEqual(await api(a),report,'Riyadh boundaries must not depend on the PostgreSQL session time zone');
    const details=await api(a,{from:query.compareFrom,to:query.compareTo},200,'/store/provider/reports/orders');
    assert.deepEqual(details.filter(row=>row.status==='CREATED').map(row=>row.id).sort(),[comparisonStart.id,comparisonEnd.id].sort(),'The existing detail period must agree with the comparison bounds');
  }
  db.serializable=serializable;
  pass('inclusive calendar bounds are identical under UTC and Asia/Riyadh PostgreSQL sessions');
  const limited=await api(a,{from:query.from,to:query.to},200,'/store/provider/reports/orders');
  assert.equal(limited.length,200);assert.ok(limited.every(row=>typeof row.totalMinor==='number'));
  pass('all 208 created orders contribute beyond the unchanged 200-detail cap; inclusive Riyadh date edges and original discounted prices are exact');
  assert.deepEqual(group(peer,'SAR','CREATED').current,{orderCount:'1',totalMinor:'9000'});
  assert.deepEqual(group(report,'SAR','CONFIRMED').current,{orderCount:'2',totalMinor:'500'});
  assert.deepEqual(group(peer,'SAR','CONFIRMED').current,{orderCount:'2',totalMinor:'700'});
  assert.equal(group(report,'EUR','FULFILLED'),undefined);
  assert.deepEqual((await api(a,{...query,organizationId:orgB.id})),report);
  for(const value of [a.id,b.id,buyer.id,orgA.id,orgB.id,...orders])assert.equal(JSON.stringify(report).includes(value),false);
  pass('two sellers share one order without double counting or leaked peer/customer identifiers; immutable issuer wins and only legacy NULL rows fall back');
  assert.deepEqual(group(report,'SAR','FULFILLED').current,{orderCount:'1',totalMinor:'400'});
  assert.deepEqual(group(report,'SAR','CANCELLED').current,{orderCount:'1',totalMinor:'500'});
  assert.deepEqual(group(report,'SAR','CANCELLED').comparison,{orderCount:'1',totalMinor:'400'});
  assert.deepEqual(group(report,'USD','FULFILLED'),{currency:'USD',status:'FULFILLED',current:{orderCount:'1',totalMinor:'12345'},comparison:{orderCount:'1',totalMinor:'5000'},change:{orderCount:'0',totalMinor:'7345'}});
  assert.equal(await db.storePayment.count({where:{orderId:{in:orders}}}),0);
  assert.equal(await db.storeGoodsReturn.count({where:{deliveryId:delivery.id}}),1);
  pass('cancelled/fulfilled values remain separate, received returns do not rewrite original sales, unpaid fulfillment is not collection and currencies never mix');
  const reverse=await api(a,{from:query.compareFrom,to:query.compareTo,compareFrom:query.from,compareTo:query.to});
  assert.equal(group(reverse,'SAR','CREATED').change.totalMinor,'-20100');
  assert.deepEqual(group(reverse,'SAR','FULFILLED').current,{orderCount:'0',totalMinor:'0'});
  const same=await api(a,{...query,compareFrom:query.from,compareTo:query.to});
  assert.ok(same.groups.every(row=>row.change.totalMinor==='0'&&row.change.orderCount==='0'));
  assert.deepEqual((await api(a,{from:'2060-01-01',to:'2060-02-01',compareFrom:'2059-01-01',compareTo:'2059-02-01'})).groups,[]);
  pass('missing groups compare against zero, signed differences are exact, overlapping windows compare consistently and empty periods stay empty');
  for(const changes of [{from:''},{from:'2026-02-31'},{from:'2026-02-29'},{from:'0000-01-01'},{to:'2026-11-01'},{compareFrom:'2026-11-02'},{compareTo:'invalid'},{from:"2026-11-02'; SELECT 1--"}])await api(a,{...query,...changes},400);
  await api(a,{},400);await api(a,new URLSearchParams([...Object.entries(query),['from','2026-11-03']]),400);
  pass('both periods require real calendar dates, ordered bounds and singular values');
  await db.organizationMember.updateMany({where:{accountId:a.id},data:{status:'SUSPENDED'}});
  await api(a,query,403);
  await db.organizationMember.updateMany({where:{accountId:a.id},data:{status:'ACTIVE'}});
  await db.roleAssignment.updateMany({where:{accountId:a.id},data:{status:'SUSPENDED'}});
  await api(a,query,403);
  await db.session.delete({where:{id:b.session.id}});await api(b,query,401);
  pass('revoked membership, suspended role and revoked sessions lose read access immediately');
  console.log(`PASS ${checks}/${checks} store comparison HTTP/PostgreSQL checks`);
}finally{
  globalThis.fetch=nativeFetch;
  if(db){
    await db.storeGoodsReturn.deleteMany({where:{deliveryId:{in:deliveries}}});
    await db.storeGoodsDelivery.deleteMany({where:{id:{in:deliveries}}});
    await db.storeOrder.deleteMany({where:{id:{in:orders}}});
    await db.storeProduct.deleteMany({where:{id:{in:products}}});
    await db.organizationMember.deleteMany({where:{organizationId:{in:organizations}}});
    await db.organization.deleteMany({where:{id:{in:organizations}}});
    const accountIds=actors.map(row=>row.id);
    await db.roleAssignment.deleteMany({where:{accountId:{in:accountIds}}});
    await db.session.deleteMany({where:{accountId:{in:accountIds}}});
    await db.account.deleteMany({where:{id:{in:accountIds}}});
    await db.person.deleteMany({where:{id:{in:actors.map(row=>row.personId)}}});
  }
  await app?.close();
}
