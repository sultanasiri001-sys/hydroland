// Exercise the new migration against both historical identity representations.
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {resolve}=require('node:path');
assert.equal(process.env.CI,'true');
assert.equal(process.env.D02_ACADEMY_DB_TEST_CONFIRM,'DISPOSABLE_LOOPBACK_ONLY');
const url=new URL(process.env.DATABASE_URL||'invalid:');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(url.hostname));
assert.match(url.pathname,/^\/participation_test_d01_[a-z0-9_]+$/);
const migration=resolve(__dirname,'../prisma/migrations/20261129190000_academy_private_curriculum/migration.sql');
const id='00000000-0000-4000-8000-000000000001';
for(const kind of ['text','uuid']){
  const name='academy_migration_'+kind;
  const input=`BEGIN;
CREATE SCHEMA ${name};
SET LOCAL search_path TO ${name};
CREATE TABLE "StoreCourseOffer" ("id" ${kind} PRIMARY KEY);
CREATE TABLE "TrainingEnrollment" ("id" ${kind} PRIMARY KEY);
INSERT INTO "StoreCourseOffer" VALUES ('${id}');
INSERT INTO "TrainingEnrollment" VALUES ('${id}');
\\i '${migration}'
\\i '${migration}'
DO $$
BEGIN
  IF (SELECT format_type(atttypid,atttypmod) FROM pg_attribute WHERE attrelid='"StoreCourseOffer"'::regclass AND attname='id') <> '${kind}'
   OR (SELECT format_type(atttypid,atttypmod) FROM pg_attribute WHERE attrelid='"TrainingEnrollment"'::regclass AND attname='id') <> '${kind}'
   OR (SELECT format_type(atttypid,atttypmod) FROM pg_attribute WHERE attrelid='"AcademyCurriculumVersion"'::regclass AND attname='offerId') <> '${kind}'
   OR (SELECT format_type(atttypid,atttypmod) FROM pg_attribute WHERE attrelid='"AcademyEnrollmentBinding"'::regclass AND attname='enrollmentId') <> '${kind}'
   OR (SELECT format_type(atttypid,atttypmod) FROM pg_attribute WHERE attrelid='"AcademyLessonAcknowledgement"'::regclass AND attname='enrollmentId') <> '${kind}'
  THEN RAISE EXCEPTION 'Academy identity type mismatch'; END IF;
  IF (SELECT count(*) FROM "StoreCourseOffer")<>1 OR (SELECT count(*) FROM "TrainingEnrollment")<>1 THEN RAISE EXCEPTION 'Historical data changed'; END IF;
  IF (SELECT count(*) FROM pg_constraint WHERE conrelid IN ('"AcademyCurriculumVersion"'::regclass,'"AcademyLesson"'::regclass,'"AcademyEnrollmentBinding"'::regclass,'"AcademyLessonAcknowledgement"'::regclass) AND contype='f')<>6 THEN RAISE EXCEPTION 'Academy FK count mismatch'; END IF;
END $$;
INSERT INTO "AcademyCurriculumVersion" ("id","offerId","centerOrganizationId","courseCode","version","title","rightsReference","rightsValidUntil","contentHash","createdByAccountId","updatedAt")
VALUES ('curriculum','${id}','synthetic-center','synthetic-course',1,'Synthetic','Synthetic',NOW()+INTERVAL '1 day',repeat('a',64),'synthetic-author',NOW());
INSERT INTO "AcademyLesson" ("id","curriculumVersionId","sequence","title","text","contentHash") VALUES ('lesson','curriculum',1,'Synthetic','Synthetic',repeat('b',64));
INSERT INTO "AcademyEnrollmentBinding" ("enrollmentId","curriculumVersionId","boundByAccountId") VALUES ('${id}','curriculum','synthetic-center');
INSERT INTO "AcademyLessonAcknowledgement" ("id","enrollmentId","lessonId","studentAccountId","contentHash") VALUES ('receipt','${id}','lesson','synthetic-student',repeat('b',64));
DO $$ BEGIN
  BEGIN
    INSERT INTO "AcademyLessonAcknowledgement" ("id","enrollmentId","lessonId","studentAccountId","contentHash") VALUES ('duplicate','${id}','lesson','synthetic-student',repeat('b',64));
    RAISE EXCEPTION 'Duplicate lesson acknowledgement allowed';
  EXCEPTION WHEN unique_violation THEN NULL; END;
  BEGIN
    INSERT INTO "AcademyLesson" ("id","curriculumVersionId","sequence","title","text","contentHash") VALUES ('bad','missing',1,'Synthetic','Synthetic',repeat('b',64));
    RAISE EXCEPTION 'Foreign lesson allowed';
  EXCEPTION WHEN foreign_key_violation THEN NULL; END;
END $$;
ROLLBACK;
`;
  execFileSync('psql',[url.toString(),'-X','-v','ON_ERROR_STOP=1'],{input,stdio:['pipe','inherit','inherit']});
  console.log('PASS academy migration '+kind+' and replay');
}
