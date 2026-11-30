import { BadRequestException } from '@nestjs/common';
import { createHash } from 'node:crypto';

export const ACADEMY_CATALOG_KINDS = ['DOMAIN','AGENCY','TRACK','LEVEL','SPECIALTY','COURSE'] as const;
export type AcademyCatalogKind = typeof ACADEMY_CATALOG_KINDS[number];
export type AcademyDefinition = {minimumAge?:number;prerequisiteCourseCodes?:string[];requiredCredentialTitles?:string[];requiredCredentials?:{issuer:string;title:string}[];practicalRequirements?:string[];passingPercent?:number;maximumAttempts?:number;timeLimitMinutes?:number;operationalProfileId?:string;operationalProfileHash?:string;requiredExamKeys?:string[]};
export function catalogObject(value:unknown, allowed:string[]) {
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(key=>!allowed.includes(key)))throw new BadRequestException('Invalid academy catalog fields.');
 return value as Record<string,unknown>;
}
export function catalogText(value:unknown,label:string,max=1000,empty=false) {
 if(typeof value!=='string'||(!empty&&!value.trim())||value.length>max||/[\u0000-\u001f\u007f]/.test(value))throw new BadRequestException('Invalid '+label+'.');
 return value.trim();
}
export function catalogId(value:unknown) {if(typeof value!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value))throw new BadRequestException('An academy UUID is required.');return value;}
export function catalogRevision(value:unknown) {if(typeof value!=='number'||!Number.isSafeInteger(value)||value<1)throw new BadRequestException('Review the current academy revision.');return value;}
export function catalogDefinition(value:unknown):AcademyDefinition {
 const row=catalogObject(value??{},['minimumAge','prerequisiteCourseCodes','requiredCredentialTitles','requiredCredentials','practicalRequirements','passingPercent','maximumAttempts','timeLimitMinutes','operationalProfileId','operationalProfileHash','requiredExamKeys']);
 const out:AcademyDefinition={};
 for(const [key,min,max] of [['minimumAge',0,120],['passingPercent',1,100],['maximumAttempts',1,100],['timeLimitMinutes',1,1440]] as const){const v=row[key];if(v!==undefined){if(typeof v!=='number'||!Number.isSafeInteger(v)||v<min||v>max)throw new BadRequestException('Invalid academy '+key+'.');out[key]=v;}}
 for(const key of ['prerequisiteCourseCodes','requiredCredentialTitles','practicalRequirements'] as const){const v=row[key];if(v!==undefined){if(!Array.isArray(v)||v.length>50)throw new BadRequestException('Invalid academy '+key+'.');const values=v.map(s=>catalogText(s,key,500));if(new Set(values).size!==values.length)throw new BadRequestException('Duplicate academy '+key+'.');out[key]=values;}}
 if(row.requiredCredentials!==undefined){if(!Array.isArray(row.requiredCredentials)||row.requiredCredentials.length>50)throw new BadRequestException('Invalid academy required credentials.');const pairs=row.requiredCredentials.map(value=>{const v=catalogObject(value,['issuer','title']);return {issuer:catalogText(v.issuer,'credential issuer',100).toUpperCase(),title:catalogText(v.title,'credential title',200)};});if(new Set(pairs.map(v=>JSON.stringify(v))).size!==pairs.length)throw new BadRequestException('Duplicate academy required credentials.');out.requiredCredentials=pairs;}
 if(row.operationalProfileId!==undefined||row.operationalProfileHash!==undefined){out.operationalProfileId=catalogId(row.operationalProfileId);if(typeof row.operationalProfileHash!=='string'||!/^[a-f0-9]{64}$/.test(row.operationalProfileHash))throw new BadRequestException('An exact reviewed operational profile hash is required.');out.operationalProfileHash=row.operationalProfileHash;}
 if(row.requiredExamKeys!==undefined){
  if(!Array.isArray(row.requiredExamKeys)||row.requiredExamKeys.length>20)throw new BadRequestException('Select up to 20 required academy examination keys.');
  const values=row.requiredExamKeys.map(value=>{const key=catalogText(value,'required examination key',80);if(!/^[A-Za-z0-9][A-Za-z0-9_.:-]*$/.test(key))throw new BadRequestException('Invalid required examination key.');return key;});
  if(new Set(values).size!==values.length)throw new BadRequestException('Duplicate required academy examination keys.');out.requiredExamKeys=values.sort();
 }
 return out;
}
export function catalogHash(input:{kind:string;code:string;parentId:string|null;centerOrganizationId:string|null;courseCode:string|null;title:string;description:string;definition:unknown}) {return createHash('sha256').update(JSON.stringify({schemaVersion:1,kind:input.kind,code:input.code,parentId:input.parentId,centerOrganizationId:input.centerOrganizationId,courseCode:input.courseCode,title:input.title,description:input.description,definition:catalogDefinition(input.definition)})).digest('hex');}
export function assertCatalogParent(kind:string,parentKind:string|null) {
 const allowed:Record<string,(string|null)[]>={DOMAIN:[null],AGENCY:['DOMAIN'],TRACK:['AGENCY'],LEVEL:['TRACK'],SPECIALTY:['LEVEL'],COURSE:['AGENCY','TRACK','LEVEL','SPECIALTY']};
 if(!allowed[kind]?.includes(parentKind))throw new BadRequestException('Invalid academy hierarchy.');
}
