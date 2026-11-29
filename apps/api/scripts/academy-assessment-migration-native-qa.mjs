// Execute the actual forward SQL against disposable historical TEXT and UUID
// identities. This creates unique schemas only and never rewrites source tables.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {testDatabase} from './academy-complete-test-support.mjs';

const q=name=>'"'+name.replaceAll('"','""')+'"';
const literal=value=>"'"+String(value).replaceAll("'","''")+"'";
const migrations=resolve(fileURLToPath(new URL('../prisma/migrations/',import.meta.url)));
const psql=process.env.ACADEMY_TEST_PSQL||'psql';

export async function runAcademyMigrationIdentityAcceptance(){
  const url=testDatabase().toString(),checks=[];
  const raw=input=>execFileSync(psql,[url,'-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],{input,encoding:'utf8',stdio:['pipe','pipe','pipe'],maxBuffer:8*1024*1024});
  const prior=await readFile(resolve(migrations,'20261129190000_academy_private_curriculum/migration.sql'),'utf8');
  const forward=await readFile(resolve(migrations,'20261129210000_academy_full_learning/migration.sql'),'utf8');
  const hash='a'.repeat(64),record=(name)=>{checks.push(name);console.log('PASS ACADEMY MIGRATION',name);};
  for(const type of ['text','uuid']){
    const schema='academy_migration_'+type+'_'+randomUUID().replaceAll('-',''),prefix='SET search_path TO '+q(schema)+',pg_catalog;\n';
    const sql=input=>raw(prefix+input).trim();
    const reject=(statement,code)=>{
      let failure;
      try{raw('BEGIN;\n'+prefix+statement+';\nROLLBACK;');}catch(error){failure=String(error.stderr);}
      assert.ok(failure,'Database accepted a malformed or unscoped source');
      const actual=failure.match(/ERROR:\s+([0-9A-Z]{5}):/)?.[1];
      assert.ok((Array.isArray(code)?code:[code]).includes(actual),failure);
    };
    const ids=Object.fromEntries(['center','offer','enrollment','session'].map(name=>[name,type==='uuid'?randomUUID():'historical-'+name+'-not-a-uuid']));
    const legacy={curriculum:randomUUID(),lesson:randomUUID(),ack:randomUUID()};
    raw('CREATE SCHEMA '+q(schema)+';');
    try{
      for(const [table,key]of [['Organization','center'],['StoreCourseOffer','offer'],['TrainingEnrollment','enrollment'],['TrainingSession','session']]){
        sql('CREATE TABLE '+q(table)+' (id '+type+' PRIMARY KEY, "retainedPayload" JSONB NOT NULL); INSERT INTO '+q(table)+' VALUES ('+literal(ids[key])+',\'{"syntheticHistorical":true,"untouched":42}\');');
      }
      sql(prior);
      sql(`INSERT INTO "AcademyCurriculumVersion" (id,"offerId","centerOrganizationId","courseCode",version,title,"rightsReference","rightsValidUntil","contentHash",state,"createdByAccountId","reviewedByAccountId","reviewReference","reviewedAt","updatedAt") VALUES (${literal(legacy.curriculum)},${literal(ids.offer)},${literal(ids.center)},'SYNTHETIC-HISTORICAL',1,'Retained synthetic curriculum','Synthetic rights only','2099-01-01',${literal(hash)},'PUBLISHED','author','reviewer','synthetic independent review',NOW(),NOW());
      INSERT INTO "AcademyLesson" (id,"curriculumVersionId",sequence,title,text,"contentHash") VALUES (${literal(legacy.lesson)},${literal(legacy.curriculum)},1,'Retained synthetic lesson','Historical private bytes',${literal(hash)});
      INSERT INTO "AcademyEnrollmentBinding" ("enrollmentId","curriculumVersionId","boundByAccountId") VALUES (${literal(ids.enrollment)},${literal(legacy.curriculum)},'author');
      INSERT INTO "AcademyLessonAcknowledgement" (id,"enrollmentId","lessonId","studentAccountId","contentHash") VALUES (${literal(legacy.ack)},${literal(ids.enrollment)},${literal(legacy.lesson)},'student',${literal(hash)});`);
      const retained=()=>sql(`SELECT jsonb_build_object(
        'organizations',(SELECT jsonb_agg(to_jsonb(t) ORDER BY id) FROM "Organization" t),
        'offers',(SELECT jsonb_agg(to_jsonb(t) ORDER BY id) FROM "StoreCourseOffer" t),
        'enrollments',(SELECT jsonb_agg(to_jsonb(t) ORDER BY id) FROM "TrainingEnrollment" t),
        'sessions',(SELECT jsonb_agg(to_jsonb(t) ORDER BY id) FROM "TrainingSession" t),
        'curricula',(SELECT jsonb_agg(to_jsonb(t)-'catalogCourseId'-'catalogHash' ORDER BY id) FROM "AcademyCurriculumVersion" t),
        'lessons',(SELECT jsonb_agg(to_jsonb(t)-'mediaAssetId'-'mediaHash' ORDER BY id) FROM "AcademyLesson" t),
        'bindings',(SELECT jsonb_agg(to_jsonb(t) ORDER BY "enrollmentId") FROM "AcademyEnrollmentBinding" t),
        'acknowledgements',(SELECT jsonb_agg(to_jsonb(t) ORDER BY id) FROM "AcademyLessonAcknowledgement" t));`);
      const before=retained();sql(forward);assert.equal(retained(),before);
      record(type+': historical original sources, curriculum, lesson, binding and acknowledgement remain unchanged');

      const foreignKeys=JSON.parse(sql(`SELECT jsonb_agg(jsonb_build_object('table',source.relname,'column',sa.attname,'sourceType',format_type(sa.atttypid,sa.atttypmod),'target',target.relname,'targetType',format_type(ta.atttypid,ta.atttypmod)) ORDER BY source.relname,sa.attname)
        FROM pg_constraint c JOIN pg_class source ON source.oid=c.conrelid JOIN pg_namespace n ON n.oid=source.relnamespace
        JOIN pg_class target ON target.oid=c.confrelid JOIN pg_attribute sa ON sa.attrelid=c.conrelid AND sa.attnum=c.conkey[1]
        JOIN pg_attribute ta ON ta.attrelid=c.confrelid AND ta.attnum=c.confkey[1]
        WHERE c.contype='f' AND n.nspname=current_schema() AND source.relname LIKE 'Academy%';`));
      assert.equal(foreignKeys.length,25);
      for(const fk of foreignKeys){assert.equal(fk.sourceType,fk.targetType,JSON.stringify(fk));assert.equal(fk.targetType,['Organization','StoreCourseOffer','TrainingEnrollment','TrainingSession','AcademyEnrollmentBinding'].includes(fk.target)?type:'text',JSON.stringify(fk));}
      const originalTypes=sql(`SELECT string_agg(format_type(a.atttypid,a.atttypmod),',' ORDER BY t.relname) FROM pg_class t JOIN pg_attribute a ON a.attrelid=t.oid AND a.attname='id' WHERE t.relnamespace=current_schema()::regnamespace AND t.relname IN ('Organization','StoreCourseOffer','TrainingEnrollment','TrainingSession');`);
      assert.equal(originalTypes,[type,type,type,type].join(','));record(type+': all 25 academy foreign keys match native target identities without changing source column types');

      const domain=randomUUID(),agency=randomUUID(),course=randomUUID(),media=randomUUID(),question=randomUUID(),exam=randomUUID(),attempt=randomUUID(),live=randomUUID();
      for(const [id,kind,parent]of [[domain,'DOMAIN',null],[agency,'AGENCY',domain],[course,'COURSE',agency]]){
        const revision=randomUUID();
        sql(`INSERT INTO "AcademyCatalogEntry" (id,kind,code,"parentId","centerOrganizationId","courseCode","offerId","createdByAccountId","updatedAt") VALUES (${literal(id)},${literal(kind)},${literal('QA_'+kind)},${parent?literal(parent):'NULL'},${kind==='COURSE'?literal(ids.center):'NULL'},${kind==='COURSE'?"'SYNTHETIC-HISTORICAL'":'NULL'},${kind==='COURSE'?literal(ids.offer):'NULL'},'author',NOW());
          INSERT INTO "AcademyCatalogRevision" (id,"entryId",revision,title,description,definition,"contentHash",state,"createdByAccountId","reviewedByAccountId","reviewReference","reviewedAt") VALUES (${literal(revision)},${literal(id)},1,'Synthetic revision','Synthetic sources only','{}',${literal(hash)},'PUBLISHED','author','reviewer','synthetic review',NOW());
          UPDATE "AcademyCatalogEntry" SET state='PUBLISHED',"latestRevisionId"=${literal(revision)},"publishedRevisionId"=${literal(revision)} WHERE id=${literal(id)};`);
      }
      sql(`INSERT INTO "AcademyMediaAsset" (id,"catalogAgencyId","centerOrganizationId",title,"originalName","mimeType","byteSize",bytes,"contentHash","rightsReference","rightsValidUntil","createdByAccountId","updatedAt") VALUES (${literal(media)},${literal(agency)},${literal(ids.center)},'Synthetic media','synthetic.pdf','application/pdf',12,decode(repeat('61',12),'hex'),${literal(hash)},'Synthetic rights only','2099-01-01','author',NOW());
        UPDATE "AcademyCurriculumVersion" SET "catalogCourseId"=${literal(course)},"catalogHash"=${literal(hash)} WHERE id=${literal(legacy.curriculum)};
        INSERT INTO "AcademyQuestionVersion" (id,"centerOrganizationId","courseCode","bankKey",version,payload,"contentHash",state,"createdByAccountId","reviewedByAccountId","reviewReference","reviewedAt","updatedAt") VALUES (${literal(question)},${literal(ids.center)},'SYNTHETIC-HISTORICAL','SYNTHETIC_QA',1,'{}',${literal(hash)},'PUBLISHED','author','reviewer','synthetic review',NOW(),NOW());
        INSERT INTO "AcademyExamVersion" (id,"curriculumVersionId","centerOrganizationId","courseCode","examKey",version,title,"curriculumHash",config,questions,"contentHash",state,"createdByAccountId","reviewedByAccountId","reviewReference","reviewedAt","updatedAt") VALUES (${literal(exam)},${literal(legacy.curriculum)},${literal(ids.center)},'SYNTHETIC-HISTORICAL','SYNTHETIC_QA',1,'Synthetic exam',${literal(hash)},'{}','[{}]',${literal(hash)},'PUBLISHED','author','reviewer','synthetic review',NOW(),NOW());
        INSERT INTO "AcademyExamAttempt" (id,"enrollmentId","examVersionId","studentAccountId","attemptNumber","examHash","startedAt","expiresAt") VALUES (${literal(attempt)},${literal(ids.enrollment)},${literal(exam)},'student',1,${literal(hash)},NOW(),NOW()+interval '10 minutes');
        INSERT INTO "AcademyLiveClass" (id,"trainingSessionId","enrollmentId",topic,timezone,"sourceHash","createdByAccountId","updatedAt") VALUES (${literal(live)},${literal(ids.session)},${literal(ids.enrollment)},'Synthetic class','UTC',${literal(hash)},'author',NOW());
        INSERT INTO "AcademyLiveOperation" (id,"liveClassId",kind,digest) VALUES (${literal(randomUUID())},${literal(live)},'CREATE',${literal(hash)});
        INSERT INTO "AcademyLiveAttendance" (id,"liveClassId","eventKey","accountId","eventType","occurredAt","meetingUuid") VALUES (${literal(randomUUID())},${literal(live)},'SYNTHETIC_EVENT','student','JOIN',NOW(),'synthetic-meeting');`);
      record(type+': original retained curriculum accepts the new catalog, media, exam and live-session graph');

      reject(`UPDATE "AcademyExamAttempt" SET "enrollmentId"=${literal(type==='uuid'?randomUUID():'missing-native-enrollment')} WHERE id=${literal(attempt)}`,'23503');
      // PostgreSQL 18 reports RESTRICT as restrict_violation; earlier versions
      // report foreign_key_violation. Both must block the exact original delete.
      reject(`DELETE FROM "StoreCourseOffer" WHERE id=${literal(ids.offer)}`,['23503','23001']);
      reject(`DELETE FROM "TrainingSession" WHERE id=${literal(ids.session)}`,['23503','23001']);
      reject(`UPDATE "AcademyQuestionVersion" SET "reviewedByAccountId"="createdByAccountId" WHERE id=${literal(question)}`,'23514');
      reject(`UPDATE "AcademyQuestionVersion" SET state='REVOKED' WHERE id=${literal(question)}`,'23514');
      reject(`UPDATE "AcademyExamVersion" SET questions='{}' WHERE id=${literal(exam)}`,'23514');
      reject(`UPDATE "AcademyExamVersion" SET "reviewedAt"=NULL WHERE id=${literal(exam)}`,'23514');
      reject(`UPDATE "AcademyExamAttempt" SET "scorePoints"=1 WHERE id=${literal(attempt)}`,'23514');
      reject(`UPDATE "AcademyExamAttempt" SET status='SUBMITTED',"submittedAt"=NOW(),"submissionHash"=${literal(hash)},answers='[]',"scorePoints"=1,"maxPoints"=1,percent=100,passed=TRUE WHERE id=${literal(attempt)}`,'23514');
      reject(`UPDATE "AcademyExamAttempt" SET status='EXPIRED',"submittedAt"=NOW(),"scorePoints"=1,"maxPoints"=1,percent=100,passed=TRUE WHERE id=${literal(attempt)}`,'23514');
      sql(`UPDATE "AcademyExamAttempt" SET status='EXPIRED',"submittedAt"=NOW(),"scorePoints"=0,"maxPoints"=1,percent=0,passed=FALSE WHERE id=${literal(attempt)};`);
      assert.equal(sql(`SELECT status||':'||COALESCE("submitRequestId",'none') FROM "AcademyExamAttempt" WHERE id=${literal(attempt)};`),'EXPIRED:none');
      record(type+': stray references, missing independent reviews and malformed/forged grades fail native constraints; server expiry without submission IDs succeeds');

      // Forward SQL is intentionally safe to reapply. It must preserve both
      // retained and newly-linked evidence, not merely recreate empty tables.
      const countBefore=sql(`SELECT (SELECT count(*) FROM "AcademyExamAttempt")||':'||(SELECT count(*) FROM "AcademyCatalogEntry");`);
      sql(prior);sql(forward);assert.equal(sql(`SELECT (SELECT count(*) FROM "AcademyExamAttempt")||':'||(SELECT count(*) FROM "AcademyCatalogEntry");`),countBefore);
      record(type+': both actual migrations reapply without deleting evidence or rewriting historical source identities');
    }finally{raw('DROP SCHEMA '+q(schema)+' CASCADE;');}
  }
  const evidence={suite:'ACADEMY_ADDITIVE_MIGRATION_NATIVE_IDENTITIES',synthetic:true,variants:['text','uuid'],passed:checks.length,failed:0,checks};
  if(process.env.ACADEMY_MIGRATION_EVIDENCE_FILE)await writeFile(process.env.ACADEMY_MIGRATION_EVIDENCE_FILE,JSON.stringify(evidence,null,2));
  console.log(JSON.stringify(evidence));return evidence;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)runAcademyMigrationIdentityAcceptance().catch(error=>{console.error(error);process.exitCode=1;});
