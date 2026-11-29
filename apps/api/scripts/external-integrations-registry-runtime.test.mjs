import assert from 'node:assert/strict';
import { randomBytes, createDecipheriv } from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { ExternalIntegrationRegistryController } = require('../dist/integrations/external-integration-registry.controller.js');
const PREFIX='EXTERNAL_INTEGRATION:', SEC='EXTERNAL_INTEGRATION_SECRET:';
const storage=new Map(), auditLog=[];
let verified=true, attempts=0, beforeTransaction;
const model={
  findMany:async ({where,select,take})=>[...storage].filter(([key])=>key.startsWith(where.key.startsWith)).slice(0,take).map(([key,value])=>select?.key?{key}:{key,value,updatedAt:new Date()}),
  findUnique:async ({where})=>storage.has(where.key)?{key:where.key,value:storage.get(where.key)}:null,
  create:async ({data})=>{if(storage.has(data.key))throw Error('duplicate key');storage.set(data.key,data.value);return data;},
  upsert:async ({where,create,update})=>{storage.set(where.key,storage.has(where.key)?update.value:create.value);return{key:where.key,value:storage.get(where.key)};},
  update:async ({where,data})=>{if(!storage.has(where.key))throw Error('missing');storage.set(where.key,data.value);return{key:where.key,value:data.value};},
  deleteMany:async ({where})=>{const count=storage.delete(where.key)?1:0;return{count};},
};
const db={account:{findFirst:async()=>verified?{id:'test-owner',personId:'test-person'}:null},
  operationalSetting:model,$queryRaw:async()=>[],serializable:async work=>{attempts++;if(beforeTransaction){const hook=beforeTransaction;beforeTransaction=undefined;hook();}return work(db);}};
const audit={record:async (event)=>{auditLog.push(event);}};
const ctl=new ExternalIntegrationRegistryController(db,audit);
const actor={auth:{accountId:'test-owner'}};
const key=randomBytes(32);const original=process.env.HYDROLAND_EXTERNAL_CREDENTIAL_ENCRYPTION_KEY;
let checks=0;const pass=(assertion,label)=>{assert.ok(assertion,label);checks++;console.log('PASS '+label);};
const draft={name:'Synthetic Provider',category:'CERTIFICATION',baseUrl:'https://api.provider.example.org/v1',authMode:'API_KEY',environment:'SANDBOX'};
const expectReject=async(work,label)=>{await assert.rejects(work);checks++;console.log('PASS '+label);};
try {
  await expectReject(()=>ctl.create(actor,{...draft,apiKey:'never'}),'unknown secret field rejected');
  await expectReject(()=>ctl.create(actor,{...draft,baseUrl:'http://localhost/private'}),'localhost and insecure URL rejected');
  await expectReject(()=>ctl.create(actor,{...draft,baseUrl:'https://127.0.0.1/'}),'private IP endpoint rejected');
  verified=false;
  await expectReject(()=>ctl.create(actor,draft),'non-verified ADMIN cannot create');
  await expectReject(()=>ctl.list(actor),'non-verified ADMIN cannot read');
  verified=true;
  const entry=await ctl.create(actor,draft);
  pass(entry.status==='DRAFT'&&entry.adapterStatus==='NOT_IMPLEMENTED','provider remains non-operational draft');
  pass(storage.has(PREFIX+entry.id),'draft is durably recorded');
  const first='synthetic-secret-first-only-not-real';
  delete process.env.HYDROLAND_EXTERNAL_CREDENTIAL_ENCRYPTION_KEY;
  await expectReject(()=>ctl.saveCredential(actor,entry.id,{secret:first}),'missing vault key refuses credential persistence');
  pass(!storage.has(SEC+entry.id),'missing key creates no secret record');
  process.env.HYDROLAND_EXTERNAL_CREDENTIAL_ENCRYPTION_KEY=key.toString('base64');
  const saved=await ctl.saveCredential(actor,entry.id,{secret:first});
  pass(saved.saved===true&&!JSON.stringify(saved).includes(first),'secret never reflected in API response');
  const envelope1=storage.get(SEC+entry.id);
  pass(envelope1.algorithm==='AES-256-GCM'&&!JSON.stringify(envelope1).includes(first),'only authenticated ciphertext stored');
  const second='synthetic-rotated-secret-not-real';
  await ctl.saveCredential(actor,entry.id,{secret:second});
  const envelope2=storage.get(SEC+entry.id);
  pass(envelope1.ciphertext!==envelope2.ciphertext&&envelope1.iv!==envelope2.iv,'rotation generates fresh IV and ciphertext');
  const dec=createDecipheriv('aes-256-gcm',key,Buffer.from(envelope2.iv,'base64'));
  dec.setAAD(Buffer.from('HYDROLAND_EXTERNAL_INTEGRATION:'+entry.id));
  dec.setAuthTag(Buffer.from(envelope2.tag,'base64'));
  const plaintext=Buffer.concat([dec.update(Buffer.from(envelope2.ciphertext,'base64')),dec.final()]).toString('utf8');
  pass(plaintext===second,'stored envelope binds to expected secret and provider');
  await expectReject(async()=>{
    const wrong=createDecipheriv('aes-256-gcm',key,Buffer.from(envelope2.iv,'base64'));
    wrong.setAAD(Buffer.from('HYDROLAND_EXTERNAL_INTEGRATION:not-the-provider'));
    wrong.setAuthTag(Buffer.from(envelope2.tag,'base64'));
    Buffer.concat([wrong.update(Buffer.from(envelope2.ciphertext,'base64')),wrong.final()]);
  },'tampered provider identity invalidates authentication tag');
  const listing=await ctl.list(actor);
  pass(listing.items.length===1&&listing.items[0].credentialConfigured===true,'admin list indicates configured credential');
  pass(!JSON.stringify(listing).includes(first)&&!JSON.stringify(listing).includes(second)&&!JSON.stringify(listing).includes(envelope2.ciphertext),'list reveals no credential or encrypted envelope');
  const disabled=await ctl.disable(actor,entry.id);
  pass(disabled.status==='DISABLED'&&!storage.has(SEC+entry.id),'disable removes encrypted credential');
  await expectReject(()=>ctl.saveCredential(actor,entry.id,{secret:second}),'disabled entry rejects new credentials');
  pass(auditLog.length===4&&auditLog.every(event=>!JSON.stringify(event).includes(second)&&!JSON.stringify(event).includes(first)),'one audit entry per successful mutation; no secrets logged');
  pass(attempts===5,'all mutations including rejected disabled update use serializable transaction');
  // Simulate revocation after the preliminary check but before entering the write transaction.
  const countBefore=storage.size, auditBefore=auditLog.length;
  beforeTransaction=()=>{verified=false;};
  await expectReject(()=>ctl.create(actor,draft),'revocation before transaction prevents draft creation');
  pass(storage.size===countBefore&&auditLog.length===auditBefore,'revoked draft creation writes neither registry nor audit');
  verified=true;
  const another=await ctl.create(actor,draft);
  await ctl.saveCredential(actor,another.id,{secret:first});
  const envelopeBefore=JSON.stringify(storage.get(SEC+another.id)), auditBeforeRotate=auditLog.length;
  beforeTransaction=()=>{verified=false;};
  await expectReject(()=>ctl.saveCredential(actor,another.id,{secret:second}),'revocation before transaction prevents credential rotation');
  pass(JSON.stringify(storage.get(SEC+another.id))===envelopeBefore&&auditLog.length===auditBeforeRotate,'revoked rotation preserves prior credential and audit');
  verified=true;
  const registryBeforeDisable=JSON.stringify(storage.get(PREFIX+another.id));
  const envelopeBeforeDisable=JSON.stringify(storage.get(SEC+another.id));
  const auditBeforeDisable=auditLog.length;
  beforeTransaction=()=>{verified=false;};
  await assert.rejects(()=>ctl.disable(actor,another.id),err=>err?.getStatus?.()===403);
  checks++;console.log('PASS revoked administrator receives 403 before disabling draft');
  pass(JSON.stringify(storage.get(PREFIX+another.id))===registryBeforeDisable&&JSON.stringify(storage.get(SEC+another.id))===envelopeBeforeDisable&&auditLog.length===auditBeforeDisable,'revoked disable preserves registry, credential and audit');
  verified=true;
  console.log('External integration runtime: '+checks+' assertions passed (isolated in-memory fixture, no provider HTTP).');
} finally {
  if(original===undefined)delete process.env.HYDROLAND_EXTERNAL_CREDENTIAL_ENCRYPTION_KEY;
  else process.env.HYDROLAND_EXTERNAL_CREDENTIAL_ENCRYPTION_KEY=original;
}
