import { BadRequestException, Controller, Get, Injectable, Param, Patch, Post, Body, Req, ServiceUnavailableException, UseGuards } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { request as httpsRequest } from 'node:https';
import { isIP } from 'node:net';
import { AccessTokenGuard } from '../auth/access-token.guard';
import { AdminGuard } from '../admin/admin.guard';
import { AuditService } from '../audit/audit.service';
import { DatabaseService } from '../database/database.service';

// Registration of an integration is not permission to use it for platform operations.
// All new providers start inactive, and provider-specific adapters remain separate.
type ExternalCategory = 'CERTIFICATION'|'GOVERNMENT'|'MARINE'|'PAYMENT'|'MESSAGING'|'OTHER';
type Authentication = 'NONE'|'BEARER'|'API_KEY';
type ExternalRecord = {
  id:string; name:string; category:ExternalCategory; baseUrl:string; testPath:string;
  authentication:Authentication; encryptedCredential:string|null;
  state:'DRAFT'|'TESTED_SANDBOX'|'DISABLED'; lastCheckAt:string|null;
  lastCheckResult:'PASS'|'FAIL'|null; createdAt:string; updatedAt:string;
};
const PREFIX='EXTERNAL_INTEGRATION:';
const CATEGORIES=new Set<ExternalCategory>(['CERTIFICATION','GOVERNMENT','MARINE','PAYMENT','MESSAGING','OTHER']);
const AUTHENTICATIONS=new Set<Authentication>(['NONE','BEARER','API_KEY']);
const VALID_NAME=/^[^<>\u0000-\u001f]{2,120}$/;
const validHost=(host:string)=>host.length<=253&&host.includes('.')&&!host.endsWith('.')&&
  host.split('.').every(part=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(part));
const isPublicAddress=(ip:string)=>{
  if(isIP(ip)===4){
    const [a,b]=ip.split('.').map(Number);
    return a!==0&&a!==10&&a!==127&&a!==169&&a!==172&&!(a===192&&(b===168||b===0))&&
      !(a===172&&b>=16&&b<=31)&&a!==100&&a!==198&&a!==203&&a!==224&&a!==240&&a!==255;
  }
  if(isIP(ip)===6){
    const value=ip.toLowerCase();
    return !value.includes('%')&&!value.startsWith('::ffff:')&&!value.startsWith('fe80:')&&
      !value.startsWith('fc')&&!value.startsWith('fd')&&!value.startsWith('ff')&&
      !value.startsWith('2001:db8:')&&value!=='::1'&&value!=='::'&&value!=='0:0:0:0:0:0:0:1';
  }
  return false;
};
function secureUrl(input:unknown){
  if(typeof input!=='string'||input.length>1024)throw new BadRequestException('Invalid API base URL.');
  let value:URL;try{value=new URL(input)}catch{throw new BadRequestException('Invalid API base URL.')}
  if(value.protocol!=='https:'||value.username||value.password||value.hash||value.search||
     (value.port&&value.port!=='443')||!validHost(value.hostname)||isIP(value.hostname))
    throw new BadRequestException('A public HTTPS host on port 443 is required.');
  return value.origin+value.pathname.replace(/\/$/,'');
}
function testPath(input:unknown){
  if(typeof input!=='string'||input.length>200||!/^\/(?:[a-zA-Z0-9._~!$&'()*+,;=:@/-]*)$/.test(input)||
     input.includes('..')||input.includes('//'))throw new BadRequestException('Invalid read-only test path.');
  return input;
}
function encryptionKey(){
  const raw=process.env.HYDROLAND_EXTERNAL_INTEGRATIONS_KEY?.trim()||'';
  if(!/^[0-9a-fA-F]{64}$/.test(raw))throw new ServiceUnavailableException('Integration vault key is not configured.');
  return Buffer.from(raw,'hex');
}
function encrypt(secret:string){
  if(secret.length<4||secret.length>4096)throw new BadRequestException('Invalid credential length.');
  const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',encryptionKey(),iv);
  const data=Buffer.concat([cipher.update(secret,'utf8'),cipher.final()]);
  return [iv,cipher.getAuthTag(),data].map(b=>b.toString('base64url')).join('.');
}
function decrypt(ciphertext:string){
  const [iv,tag,body]=ciphertext.split('.');
  if(!iv||!tag||!body)throw new ServiceUnavailableException('Invalid vault record.');
  const decipher=createDecipheriv('aes-256-gcm',encryptionKey(),Buffer.from(iv,'base64url'));
  decipher.setAuthTag(Buffer.from(tag,'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(body,'base64url')),decipher.final()]).toString('utf8');
}
const safe=(row:ExternalRecord)=>({
  id:row.id,name:row.name,category:row.category,baseUrl:row.baseUrl,testPath:row.testPath,
  authentication:row.authentication,hasCredential:Boolean(row.encryptedCredential),state:row.state,
  lastCheckAt:row.lastCheckAt,lastCheckResult:row.lastCheckResult,createdAt:row.createdAt,updatedAt:row.updatedAt,
  productionEnabled:false,providerAuthorityGranted:false,
});
@Injectable()
export class ExternalIntegrationRegistry {
  constructor(private readonly db:DatabaseService,private readonly audit:AuditService){}
  private async get(id:string){
    if(!/^[0-9a-f-]{36}$/.test(id))throw new BadRequestException('Invalid integration identifier.');
    const found=await this.db.operationalSetting.findUnique({where:{key:PREFIX+id}});
    if(!found)throw new BadRequestException('Integration not found.');
    return found.value as ExternalRecord;
  }
  async list(){
    const records=await this.db.operationalSetting.findMany({where:{key:{startsWith:PREFIX}},orderBy:{updatedAt:'desc'}});
    return records.map(r=>safe(r.value as ExternalRecord));
  }
  async create(actor:string,input:Record<string,unknown>){
    const name=typeof input.name==='string'?input.name.trim():'';
    if(!VALID_NAME.test(name))throw new BadRequestException('Integration name must be 2–120 characters.');
    if(!CATEGORIES.has(input.category as ExternalCategory)||!AUTHENTICATIONS.has(input.authentication as Authentication))
      throw new BadRequestException('Unsupported integration category or authentication.');
    const baseUrl=secureUrl(input.baseUrl),path=testPath(input.testPath??'/');
    const rawCredential=input.credential;
    if(rawCredential!==undefined&&typeof rawCredential!=='string')throw new BadRequestException('Invalid credential.');
    if(input.authentication!=='NONE'&&!rawCredential)throw new BadRequestException('Credential is required.');
    if(input.authentication==='NONE'&&rawCredential)throw new BadRequestException('Credential must be omitted for NONE.');
    const now=new Date().toISOString(),id=randomUUID();
    const row:ExternalRecord={id,name,category:input.category as ExternalCategory,baseUrl,testPath:path,
      authentication:input.authentication as Authentication,encryptedCredential:rawCredential?encrypt(rawCredential):null,
      state:'DRAFT',lastCheckAt:null,lastCheckResult:null,createdAt:now,updatedAt:now};
    await this.db.serializable(async tx=>{
      await tx.operationalSetting.create({data:{key:PREFIX+id,value:row as unknown as Prisma.InputJsonValue}});
      await this.audit.record({actorId:actor,action:'EXTERNAL_INTEGRATION_DRAFT_CREATED',resource:'ExternalIntegration',resourceId:id,
        metadata:{name,category:row.category,host:new URL(baseUrl).hostname,credentialStored:Boolean(rawCredential),state:'DRAFT'}},tx);
    });
    return safe(row);
  }
  async disable(actor:string,id:string){
    return this.db.serializable(async tx=>{
      const found=await tx.operationalSetting.findUnique({where:{key:PREFIX+id}});
      if(!found)throw new BadRequestException('Integration not found.');
      const row=found.value as ExternalRecord;
      const next:ExternalRecord={...row,state:'DISABLED',updatedAt:new Date().toISOString()};
      await tx.operationalSetting.update({where:{key:PREFIX+id},data:{value:next as unknown as Prisma.InputJsonValue}});
      await this.audit.record({actorId:actor,action:'EXTERNAL_INTEGRATION_DISABLED',resource:'ExternalIntegration',resourceId:id},tx);
      return safe(next);
    });
  }
  // Only exact operator-approved hosts are probed; never auto-activate or follow redirects.
  async test(actor:string,id:string){
    const row=await this.get(id);
    if(row.state==='DISABLED')throw new BadRequestException('Disabled integration cannot be tested.');
    const url=new URL(row.baseUrl+row.testPath);
    const allowed=(process.env.HYDROLAND_EXTERNAL_INTEGRATION_TEST_HOSTS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
    if(!allowed.includes(url.hostname))throw new ServiceUnavailableException('Host requires a pre-approved sandbox allowlist.');
    const candidates=await lookup(url.hostname,{all:true,verbatim:true});
    if(!candidates.length||candidates.some(a=>!isPublicAddress(a.address)))
      throw new ServiceUnavailableException('Provider address is not a permitted public destination.');
    const pinned=candidates[0];
    const credential=row.encryptedCredential?decrypt(row.encryptedCredential):null;
    const headers:Record<string,string>={'Accept':'application/json','User-Agent':'HYDROLAND-Sandbox-Readiness/1'};
    if(row.authentication==='BEARER'&&credential)headers.Authorization='Bearer '+credential;
    if(row.authentication==='API_KEY'&&credential)headers['X-API-Key']=credential;
    // No request body, fixed GET, no redirects, bounded timeout and response.
    const statusCode=await new Promise<number>((resolve,reject)=>{
      const request=httpsRequest(url,{method:'GET',headers,timeout:5000,
        lookup:(_hostname,_options,callback)=>callback(null,pinned.address,pinned.family)},response=>{
        const code=response.statusCode??0;response.destroy();resolve(code);
      });
      request.on('timeout',()=>request.destroy(new Error('Provider timeout')));
      request.on('error',reject);request.end();
    }).catch(()=>0);
    const passed=statusCode>=200&&statusCode<300;
    const next:ExternalRecord={...row,state:passed?'TESTED_SANDBOX':'DRAFT',
      lastCheckAt:new Date().toISOString(),lastCheckResult:passed?'PASS':'FAIL',updatedAt:new Date().toISOString()};
    const saved=await this.db.serializable(async tx=>{
      const fresh=await tx.operationalSetting.findUnique({where:{key:PREFIX+id}});
      if(!fresh)throw new BadRequestException('Integration not found.');
      // A concurrent disable takes precedence over a delayed sandbox response.
      const current=fresh.value as ExternalRecord;
      if(current.state==='DISABLED')return current;
      const result={...next,encryptedCredential:current.encryptedCredential};
      await tx.operationalSetting.update({where:{key:PREFIX+id},data:{value:result as unknown as Prisma.InputJsonValue}});
      await this.audit.record({actorId:actor,action:'EXTERNAL_INTEGRATION_SANDBOX_TESTED',resource:'ExternalIntegration',resourceId:id,
        metadata:{statusCode,passed,host:url.hostname,method:'GET',productionEnabled:false}},tx);
      return result;
    });
    return {...safe(saved),statusCode};
  }
}
@UseGuards(AccessTokenGuard,AdminGuard)
@Controller('integrations/external')
export class ExternalIntegrationController {
  constructor(private readonly registry:ExternalIntegrationRegistry){}
  @Get() list(){return this.registry.list();}
  @Post('draft') register(@Req()req:{auth:{accountId:string}},@Body()body:Record<string,unknown>){
    return this.registry.create(req.auth.accountId,body||{});
  }
  @Patch(':id/disable') disable(@Req()req:{auth:{accountId:string}},@Param('id')id:string){
    return this.registry.disable(req.auth.accountId,id);
  }
  @Post(':id/test') test(@Req()req:{auth:{accountId:string}},@Param('id')id:string){
    return this.registry.test(req.auth.accountId,id);
  }
}
