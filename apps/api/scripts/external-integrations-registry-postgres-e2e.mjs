import assert from 'node:assert/strict';
import { createDecipheriv, randomBytes, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';

const databaseUrl = new URL(process.env.DATABASE_URL || 'postgresql://invalid/invalid');
if (process.env.CI !== 'true' || process.env.NODE_ENV !== 'test' ||
    !['localhost','127.0.0.1','[::1]'].includes(databaseUrl.hostname) ||
    !databaseUrl.pathname.endsWith('/external_registry_ci')) {
  throw new Error('Isolated loopback external_registry_ci database and CI test mode are required.');
}
const require = createRequire(import.meta.url);
const { DatabaseService } = require('../dist/database/database.service.js');
const { AuditService } = require('../dist/audit/audit.service.js');
const { ExternalIntegrationRegistryController } = require('../dist/integrations/external-integration-registry.controller.js');
const db = new DatabaseService(), audit = new AuditService(db);
const registry = new ExternalIntegrationRegistryController(db, audit);
const encryptionKey = randomBytes(32);
const previousKey = process.env.HYDROLAND_EXTERNAL_CREDENTIAL_ENCRYPTION_KEY;
const check = (condition, name) => { assert.ok(condition,name);console.log('PASS '+name); };
const rejected = async (operation, name) => {
  await assert.rejects(operation); console.log('PASS '+name);
};
const prefix = 'EXTERNAL_INTEGRATION:', secretPrefix='EXTERNAL_INTEGRATION_SECRET:';
try {
  await db.$connect();
  const actor = await db.account.create({data:{
    email:'external-registry-owner-'+randomUUID()+'@example.invalid',
    passwordHash:'fixture-not-login',
    status:'ACTIVE',emailVerifiedAt:new Date(),
    person:{create:{firstName:'External',lastName:'RegistryTest'}},
    roleAssignments:{create:{role:'ADMIN',status:'ACTIVE'}},
  }});
  const request={auth:{accountId:actor.id}};
  const template={name:'Isolated synthetic testing provider',category:'CERTIFICATION',
    baseUrl:'https://integration.example.org/v1',authMode:'API_KEY',environment:'SANDBOX'};
  await rejected(()=>registry.create(request,{...template,apiKey:'never-store-in-config'}),
    'secret property rejected');
  await rejected(()=>registry.create(request,{...template,baseUrl:'https://127.0.0.1/api'}),
    'loopback provider URL rejected');
  const entry=await registry.create(request,template);
  check(entry.status==='DRAFT'&&entry.adapterStatus==='NOT_IMPLEMENTED','new provider is inert draft');
  check((await db.auditEvent.count({where:{action:'EXTERNAL_INTEGRATION_DRAFT_CREATED',resourceId:entry.id}}))===1,
    'draft has exactly one audit event');
  delete process.env.HYDROLAND_EXTERNAL_CREDENTIAL_ENCRYPTION_KEY;
  await rejected(()=>registry.saveCredential(request,entry.id,{secret:'isolated-secret-first'}),
    'missing encryption key fails closed');
  check(!(await db.operationalSetting.findUnique({where:{key:secretPrefix+entry.id}})),
    'no ciphertext or plaintext persisted without key');
  process.env.HYDROLAND_EXTERNAL_CREDENTIAL_ENCRYPTION_KEY=encryptionKey.toString('base64');
  const first='synthetic-secret-'+randomUUID();
  const response=await registry.saveCredential(request,entry.id,{secret:first});
  check(response.saved===true&&!JSON.stringify(response).includes(first),'credential never echoed');
  const saved=await db.operationalSetting.findUniqueOrThrow({where:{key:secretPrefix+entry.id}});
  check(!JSON.stringify(saved).includes(first)&&saved.value.algorithm==='AES-256-GCM',
    'database contains ciphertext and not plaintext');
  const second='synthetic-rotated-'+randomUUID();
  await registry.saveCredential(request,entry.id,{secret:second});
  const rotated=await db.operationalSetting.findUniqueOrThrow({where:{key:secretPrefix+entry.id}});
  check(saved.value.iv!==rotated.value.iv&&saved.value.ciphertext!==rotated.value.ciphertext,
    'rotation changes nonce and ciphertext');
  const ciphertext=rotated.value;
  const decipher=createDecipheriv('aes-256-gcm',encryptionKey,Buffer.from(ciphertext.iv,'base64'));
  decipher.setAAD(Buffer.from('HYDROLAND_EXTERNAL_INTEGRATION:'+entry.id));
  decipher.setAuthTag(Buffer.from(ciphertext.tag,'base64'));
  check(Buffer.concat([decipher.update(Buffer.from(ciphertext.ciphertext,'base64')),
    decipher.final()]).toString('utf8')===second,'authenticated ciphertext bound to provider');
  const listing=await registry.list(request);
  check(listing.items.some(item=>item.id===entry.id&&item.credentialConfigured===true)&&
    !JSON.stringify(listing).includes(second)&&!JSON.stringify(listing).includes(ciphertext.ciphertext),
    'registry list never leaks encrypted envelope or secret');
  await db.account.update({where:{id:actor.id},data:{emailVerifiedAt:null}});
  await rejected(()=>registry.list(request),'unverified admin denied list');
  await rejected(()=>registry.create(request,template),'unverified admin denied create');
  await rejected(()=>registry.saveCredential(request,entry.id,{secret:second}),
    'unverified admin denied rotation');
  await rejected(()=>registry.disable(request,entry.id),'unverified admin denied disable');
  await db.account.update({where:{id:actor.id},data:{emailVerifiedAt:new Date()}});
  const disabled=await registry.disable(request,entry.id);
  check(disabled.status==='DISABLED','draft explicitly disabled');
  check(!(await db.operationalSetting.findUnique({where:{key:secretPrefix+entry.id}})),
    'encrypted credential removed on disable');
  await rejected(()=>registry.saveCredential(request,entry.id,{secret:second}),
    'disabled record cannot receive secrets');
  check((await db.auditEvent.count({where:{resource:'ExternalIntegration',resourceId:entry.id}}))===4,
    'exactly one audit event per successful change');
  const persisted=await db.operationalSetting.findUniqueOrThrow({where:{key:prefix+entry.id}});
  check(persisted.value.status==='DISABLED','durable record remains disabled');
  console.log('External integrations isolated PostgreSQL lifecycle passed.');
} finally {
  if(previousKey===undefined)delete process.env.HYDROLAND_EXTERNAL_CREDENTIAL_ENCRYPTION_KEY;
  else process.env.HYDROLAND_EXTERNAL_CREDENTIAL_ENCRYPTION_KEY=previousKey;
  await db.$disconnect();
}
