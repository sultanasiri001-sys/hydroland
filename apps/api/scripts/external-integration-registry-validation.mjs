import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {ExternalIntegrationRegistry}=require('../dist/integrations/external-integration.controller.js');

const records=new Map(),events=[];
const table={
  async create({data}){if(records.has(data.key))throw Error('Duplicate key');records.set(data.key,{...data});return data;},
  async findMany({where}){return [...records.values()].filter(row=>row.key.startsWith(where.key.startsWith));},
  async findUnique({where}){return records.get(where.key)||null;},
  async update({where,data}){const row={...records.get(where.key),...data};records.set(where.key,row);return row;},
};
const db={operationalSetting:table,serializable:work=>work({operationalSetting:table})};
const audit={record:async event=>events.push(event)};
const registry=new ExternalIntegrationRegistry(db,audit);
const entry={name:'Sandbox Provider',category:'CERTIFICATION',baseUrl:'https://sandbox.example.com/v1',
  testPath:'/health',authentication:'API_KEY',credential:'synthetic-test-only-not-real'};
const guard=async (body,code=400)=>{
  await assert.rejects(registry.create('test-actor',body),e=>e?.getStatus?.()===code);
};
process.env.HYDROLAND_EXTERNAL_INTEGRATIONS_KEY='0123456789abcdef'.repeat(4);
delete process.env.HYDROLAND_EXTERNAL_INTEGRATION_TEST_HOSTS;
const created=await registry.create('test-actor',entry);
assert.equal(created.state,'DRAFT');
assert.equal(created.productionEnabled,false);
assert.equal(created.hasCredential,true);
assert.equal(created.credential,undefined);
const stored=[...records.values()][0].value;
assert.ok(stored.encryptedCredential&&!stored.encryptedCredential.includes(entry.credential));
const listed=await registry.list();
assert.equal(listed.length,1);
assert.equal(listed[0].credential,undefined);
assert.equal(listed[0].encryptedCredential,undefined);
await guard({...entry,baseUrl:'http://sandbox.example.com/v1'});
await guard({...entry,baseUrl:'https://127.0.0.1/'});
await guard({...entry,baseUrl:'https://localhost/'});
await guard({...entry,baseUrl:'https://sandbox.example.com:8080/'});
await guard({...entry,baseUrl:'https://user:pass@sandbox.example.com/'});
await guard({...entry,testPath:'//evil.example.com/'});
await guard({...entry,testPath:'/..'});
await guard({...entry,authentication:'BEARER',credential:''});
await guard({...entry,category:'UNRECOGNIZED'});
await assert.rejects(registry.test('test-actor',created.id),e=>e?.getStatus?.()===503);
assert.equal((await registry.list())[0].lastCheckAt,null);
const disabled=await registry.disable('test-actor',created.id);
assert.equal(disabled.state,'DISABLED');
await assert.rejects(registry.test('test-actor',created.id),e=>e?.getStatus?.()===400);
const log=JSON.stringify(events);
assert.ok(log.includes('EXTERNAL_INTEGRATION_DRAFT_CREATED'));
assert.ok(log.includes('EXTERNAL_INTEGRATION_DISABLED'));
assert.ok(!log.includes(entry.credential),'audit must not contain any secret');
delete process.env.HYDROLAND_EXTERNAL_INTEGRATIONS_KEY;
await guard(entry,503);
console.log('External integration registry: sandbox-only registration, encryption, SSRF rejection, disable and audit checks PASS');
