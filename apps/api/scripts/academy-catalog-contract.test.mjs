import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertCatalogParent, catalogDefinition, catalogHash, catalogObject, catalogRevision } from '../src/governance/academy-catalog-contract.ts';

const snapshot=definition=>({kind:'COURSE',code:'MARINE-NAV-101',parentId:'2a225753-d44d-449a-854a-5d65b038db47',centerOrganizationId:'2e8e5087-2750-438a-bda9-3b9086397785',courseCode:'MARINE-NAV-101',title:'Synthetic coastal navigation',description:'Synthetic acceptance material',definition});

test('reviewed catalog policy hashes survive PostgreSQL JSONB key reordering',()=>{
 const policy={minimumAge:16,passingPercent:75,maximumAttempts:2,timeLimitMinutes:30,prerequisiteCourseCodes:['NAV-BASIC'],requiredCredentialTitles:['Synthetic prerequisite'],requiredCredentials:[{issuer:'SYNTHETIC-AGENCY',title:'Verified prerequisite'}],practicalRequirements:['CHART-READING']};
 const reordered=Object.fromEntries(Object.entries(policy).reverse());
 assert.equal(catalogHash(snapshot(policy)),catalogHash(snapshot(reordered)));
 for(const [key,value] of [['minimumAge',18],['passingPercent',90],['maximumAttempts',1],['timeLimitMinutes',15],['prerequisiteCourseCodes',[]],['requiredCredentialTitles',[]],['requiredCredentials',[{issuer:'OTHER-AGENCY',title:'Verified prerequisite'}]],['practicalRequirements',[]]])assert.notEqual(catalogHash(snapshot(policy)),catalogHash(snapshot({...policy,[key]:value})));
});

test('arbitrary maritime domains and agencies use validated hierarchy without fixed domain codes',()=>{
 for(const [kind,parent] of [['DOMAIN',null],['AGENCY','DOMAIN'],['TRACK','AGENCY'],['LEVEL','TRACK'],['SPECIALTY','LEVEL'],['COURSE','AGENCY'],['COURSE','SPECIALTY']])assert.doesNotThrow(()=>assertCatalogParent(kind,parent));
 for(const [kind,parent] of [['DOMAIN','AGENCY'],['AGENCY',null],['LEVEL','DOMAIN'],['COURSE','DOMAIN'],['UNKNOWN','AGENCY']])assert.throws(()=>assertCatalogParent(kind,parent));
});

test('policy cannot smuggle authority, disable gates or provide invalid assessment limits',()=>{
 for(const policy of [{approved:true},{skipMedical:true},{minimumAge:-1},{minimumAge:121},{passingPercent:0},{passingPercent:101},{maximumAttempts:0},{timeLimitMinutes:1441},{prerequisiteCourseCodes:['NAV','NAV']},{requiredCredentialTitles:[123]},{practicalRequirements:Array(51).fill('PRACTICAL')},{requiredCredentials:[{issuer:' ',title:'Course'}]},{requiredCredentials:[{issuer:'Agency',title:'Course',approved:true}]},{requiredCredentials:[{issuer:'Agency',title:'Course'},{issuer:'AGENCY',title:'Course'}]}])assert.throws(()=>catalogDefinition(policy));
 assert.deepEqual(catalogDefinition({requiredCredentials:[{title:'Course',issuer:' agency '}]}).requiredCredentials,[{issuer:'AGENCY',title:'Course'}]);
 assert.deepEqual(catalogDefinition({minimumAge:0,passingPercent:100,maximumAttempts:1,timeLimitMinutes:1}),{minimumAge:0,passingPercent:100,maximumAttempts:1,timeLimitMinutes:1});
 assert.throws(()=>catalogObject({title:'Course',role:'ADMIN'},['title']));
 for(const revision of [0,-1,1.5,'1',null])assert.throws(()=>catalogRevision(revision));
});
