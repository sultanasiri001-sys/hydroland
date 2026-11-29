import assert from 'node:assert/strict';
import {createHash,randomBytes,randomUUID,scryptSync} from 'node:crypto';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {readFile,readdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {dirname,resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';

const require=createRequire(import.meta.url);
const scripts=dirname(fileURLToPath(import.meta.url)),root=resolve(scripts,'../../..');
const quote=name=>'"'+name.replaceAll('"','""')+'"';
const psql=process.env.ACADEMY_TEST_PSQL||'psql';
const sql=(url,input,env=process.env)=>execFileSync(psql,[url,'-X','-v','ON_ERROR_STOP=1'],{input,env,stdio:['pipe','pipe','pipe'],maxBuffer:8*1024*1024});
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');

export function testDatabase(){
  assert.equal(process.env.ACADEMY_COMPLETE_DB_CONFIRM,'DISPOSABLE_LOOPBACK_ONLY');
  assert.equal(process.env.CI,'true');assert.equal(process.env.NODE_ENV,'test');
  const url=new URL(process.env.DATABASE_URL||'invalid:');
  assert.equal(url.protocol,'postgresql:');
  assert.ok(['127.0.0.1','localhost','[::1]'].includes(url.hostname),'Academy test requires loopback PostgreSQL.');
  assert.match(url.pathname,/^\/participation_test_d01_academy_complete(?:_[a-z0-9_]+)?$/);
  assert.ok(!url.searchParams.has('schema'),'Pass an explicitly dedicated test database, not a preselected schema.');
  return url;
}

export async function runtimeFingerprint(){
  const files=[];
  for(const dir of [join(root,'apps/api/dist/governance'),join(root,'apps/web/dist')]){
    for(const name of (await readdir(dir)).sort())if(/^(?:academy|training).*\.js$|^hydroland-(?:academy.*|training|center-training|role-dashboards|i18n)\.js$|^governance\.module\.js$|^index\.html$/.test(name)){
      const path=join(dir,name);files.push({path:path.slice(root.length+1),sha256:sha(await readFile(path))});
    }
  }
  assert.ok(files.length>=5,'Build the API and web before academy acceptance.');
  return {files,hash:sha(JSON.stringify(files))};
}

export async function createAcademyAcceptanceFixture({serveWeb=false}={}){
  const database=testDatabase(),schema='academy_complete_'+randomUUID().replaceAll('-','');
  const originalUrl=process.env.DATABASE_URL,baseUrl=database.toString();
  const scoped=new URL(baseUrl);scoped.searchParams.set('schema',schema);
  sql(baseUrl,'CREATE SCHEMA '+quote(schema)+';');
  const env={...process.env,DATABASE_URL:scoped.toString(),D01_DB_TEST_CONFIRM:'DISPOSABLE_LOOPBACK_ONLY',TZ:'UTC',PGTZ:'UTC',PGOPTIONS:'-c search_path='+schema};
  let f,proxy,restoreEnv;
  try{
    if(process.env.ACADEMY_COMPLETE_SKIP_SCHEMA_SETUP!=='1'){
      execFileSync(process.execPath,[join(root,'node_modules/prisma/build/index.js'),'db','push','--schema',join(root,'apps/api/prisma/schema.prisma'),'--skip-generate'],{cwd:root,env,stdio:'pipe',maxBuffer:8*1024*1024});
      // Legacy bootstrap verification explicitly queries public. Execute their
      // exact migration lists inside this isolated schema, never public.
      for(const file of ['bootstrap-equipment-runtime-schema.mjs','bootstrap-trip-weather-runtime-schema.mjs','bootstrap-messaging-runtime-schema.mjs']){
        const source=await readFile(join(scripts,file),'utf8'),list=source.match(/const migrations=\[([\s\S]*?)\];/);
        assert.ok(list,'The runtime bootstrap migration list must be explicit.');
        for(const match of list[1].matchAll(/'([0-9][a-z0-9_]+)'/g))sql(baseUrl,await readFile(join(root,'apps/api/prisma/migrations',match[1],'migration.sql'),'utf8'),env);
      }
      for(const migration of ['20261121210000_private_message_review','20261127090000_yellow_private_audio','20261127091000_yellow_community_content'])sql(baseUrl,await readFile(join(root,'apps/api/prisma/migrations',migration,'migration.sql'),'utf8'),env);
      sql(baseUrl,`DO $$ DECLARE identity_type TEXT; BEGIN
        SELECT format_type(a.atttypid,a.atttypmod) INTO identity_type FROM pg_attribute a WHERE a.attrelid='"Organization"'::regclass AND a.attname='id';
        IF identity_type NOT IN ('text','uuid') THEN RAISE EXCEPTION 'Unsupported synthetic organization identity'; END IF;
        EXECUTE format('ALTER TABLE "EquipmentBarcode" ADD COLUMN "organizationId" %s REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE',identity_type);
      END $$;
      CREATE INDEX "EquipmentBarcode_organizationId_stockStatus_idx" ON "EquipmentBarcode"("organizationId","stockStatus");`,env);
      for(const migration of ['20260930080000_audit_event_append_only','20261127010000_participation_source_eligibility'])sql(baseUrl,await readFile(join(root,'apps/api/prisma/migrations',migration,'migration.sql'),'utf8'),env);
      // The schema is new and dedicated to this run. Replace only newly-created,
      // empty Academy tables to execute the real forward SQL and its constraints.
      const names=sql(baseUrl,"SELECT tablename FROM pg_tables WHERE schemaname=current_schema() AND tablename LIKE 'Academy%' ORDER BY tablename;",env).toString().split('\n').map(x=>x.trim()).filter(x=>/^Academy[A-Za-z0-9_]+$/.test(x));
      if(names.length)sql(baseUrl,'DROP TABLE '+names.map(quote).join(',')+' CASCADE;',env);
      for(const migration of (await readdir(join(root,'apps/api/prisma/migrations'))).filter(x=>/academy/i.test(x)).sort()){
        const path=join(root,'apps/api/prisma/migrations',migration,'migration.sql');
        sql(baseUrl,await readFile(path,'utf8'),env);
      }
    }
    restoreEnv=Object.fromEntries(Object.keys(env).map(key=>[key,process.env[key]]));Object.assign(process.env,env);
    f=await require('./d01-participation-fixture.cjs').participationFixture();
    const checks=[],requests=[],blockedExternal=[];
    const check=async(name,work)=>{await work();checks.push(name);console.log('PASS ACADEMY COMPLETE',name);};
    const loginActor=async(label,role)=>{
      const password='SYNTHETIC_ACADEMY_ONLY_'+randomBytes(18).toString('hex'),salt=randomBytes(16).toString('hex');
      const person=await f.db.person.create({data:{firstName:'Synthetic academy',lastName:label}});
      const account=await f.db.account.create({data:{personId:person.id,email:'academy-'+label+'-'+randomUUID()+'@example.invalid',passwordHash:salt+':'+scryptSync(password,salt,64).toString('hex'),status:'ACTIVE',emailVerifiedAt:new Date()}});
      const assignment=role?await f.db.roleAssignment.create({data:{accountId:account.id,role,status:'ACTIVE'}}):null;
      const session=f.ok(await f.call(null,'/auth/login','POST',{email:account.email,password}));
      return {...account,person,assignment,token:session.accessToken,session};
    };
    const author=await loginActor('author','ADMIN'),reviewer=await loginActor('reviewer','ADMIN'),student=await loginActor('student','DIVER');
    const secondStudent=await loginActor('second-student','DIVER');
    await f.db.diverProfile.createMany({data:[{accountId:student.id,dateOfBirth:new Date('1990-01-01')},{accountId:secondStudent.id,dateOfBirth:new Date('1990-01-01')}]});
    const clearEnrollment=async(enrollment,actor=student)=>{
      // ACTIVE is a synthetic eligibility precondition, not a real admission.
      // Original activation/qualification workflows have separate existing suites.
      await f.db.trainingEnrollment.update({where:{id:enrollment.id},data:{status:'ACTIVE'}});
      const subject={subject:enrollment,subjectType:'TRAINING_ENROLLMENT',subjectId:enrollment.id,serviceType:'TRAINING_ENROLLMENT',serviceId:enrollment.id,activityCode:enrollment.courseCode,account:actor,organizationId:enrollment.centerOrganizationId};
      const policy=await f.signedSource('POLICY',f.policyTerms(subject)),identity=await f.signedSource('IDENTITY',f.identityTerms(subject));
      let value=await f.createCase(subject,policy,identity);
      value=await f.readCase(value,actor);
      value=await f.caseAction(value,'SIGN_CONSENT',actor,{consent:true,signedName:value.signatureName,consentHash:value.consentHash});
      value=await f.caseAction(value,'REVIEW',f.reviewer,{decision:'ELIGIBLE',reviewed:true,reason:'Synthetic non-diving academy source applicability; no real admission.'});
      assert.equal(value.status,'CLEARED');return value;
    };
    let site;
    if(serveWeb){
      const {createStaticServer}=await import('../../web/scripts/serve.mjs');
      const staticServer=createStaticServer(join(root,'apps/web/dist'),{onReject:()=>{}});
      proxy=createServer(async(req,res)=>{
        if(!req.url.startsWith('/api/v1/')){staticServer.emit('request',req,res);return;}
        try{
          const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>16*1024*1024)throw Error('Test request too large');chunks.push(chunk);}
          const headers={};for(const [key,value] of Object.entries(req.headers))if(!['host','connection','content-length'].includes(key)&&value!==undefined)headers[key]=value;
          const response=await fetch(new URL(req.url,new URL(f.base).origin),{method:req.method,headers,...(!['GET','HEAD'].includes(req.method)?{body:Buffer.concat(chunks)}:{})});
          const bytes=Buffer.from(await response.arrayBuffer());
          requests.push({method:req.method,path:new URL(req.url,'http://fixture').pathname,status:response.status});
          const output=Object.fromEntries(response.headers);delete output['transfer-encoding'];delete output['content-encoding'];output['content-length']=String(bytes.length);
          res.writeHead(response.status,output).end(bytes);
        }catch(error){res.writeHead(502,{'content-type':'application/json'}).end(JSON.stringify({message:'Synthetic real-API proxy failed',detail:error.message}));}
      });
      await new Promise(resolve=>proxy.listen(0,'127.0.0.1',resolve));site='http://127.0.0.1:'+proxy.address().port;
    }
    const close=async()=>{
      if(proxy)await new Promise(resolve=>proxy.close(resolve));
      await f.close();
      for(const[key,value]of Object.entries(restoreEnv)){if(value===undefined)delete process.env[key];else process.env[key]=value;}
      process.env.DATABASE_URL=originalUrl;
      if(process.env.ACADEMY_COMPLETE_RETAIN_SCHEMA!=='1')sql(baseUrl,'DROP SCHEMA '+quote(schema)+' CASCADE;');
    };
    return {...f,schema,database:database.pathname.slice(1),check,checks,author,reviewer,student,secondStudent,loginActor,clearEnrollment,site,requests,blockedExternal,close};
  }catch(error){
    if(proxy)await new Promise(resolve=>proxy.close(resolve));if(f)await f.close();
    if(restoreEnv)for(const[key,value]of Object.entries(restoreEnv)){if(value===undefined)delete process.env[key];else process.env[key]=value;}
    process.env.DATABASE_URL=originalUrl;
    if(process.env.ACADEMY_COMPLETE_RETAIN_SCHEMA!=='1')sql(baseUrl,'DROP SCHEMA '+quote(schema)+' CASCADE;');
    throw error;
  }
}

export async function createPublishedNode(f,input){
  const endpoint='/training/academy/admin/catalog';
  let value=f.ok(await f.call(f.author,endpoint,'POST',{requestId:randomUUID(),...input}));
  value=f.ok(await f.call(f.author,endpoint+'/'+value.id+'/decision','POST',{expectedRevision:value.revision,outcome:'SUBMIT',reviewed:true,reason:'Synthetic source submitted, no real training authority.'}));
  value=f.ok(await f.call(f.reviewer,endpoint+'/'+value.id+'/decision','POST',{expectedRevision:value.revision,outcome:'PUBLISH',reviewed:true,reason:'Synthetic independent catalog review only.'}));
  return value;
}
