-- Additive academy authoring, private media, assessments and virtual classes.
-- No existing enrollment, competence, certificate or financial state is backfilled.
CREATE TABLE IF NOT EXISTS "AcademyCatalogEntry" (
 "id" TEXT PRIMARY KEY, "kind" TEXT NOT NULL, "code" TEXT NOT NULL, "parentId" TEXT,
 "centerOrganizationId" TEXT, "courseCode" TEXT, "offerId" TEXT, "state" TEXT NOT NULL DEFAULT 'DRAFT',
 "revision" INTEGER NOT NULL DEFAULT 1, "latestRevisionId" TEXT, "publishedRevisionId" TEXT,
 "createdByAccountId" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "AcademyCatalogEntry_shape_check" CHECK ("kind" IN ('DOMAIN','AGENCY','TRACK','LEVEL','SPECIALTY','COURSE') AND "state" IN ('DRAFT','PUBLISHED','SUSPENDED','ARCHIVED') AND "revision">0 AND char_length("code") BETWEEN 2 AND 80 AND (("kind"='COURSE' AND "centerOrganizationId" IS NOT NULL AND "courseCode" IS NOT NULL) OR ("kind"<>'COURSE' AND "centerOrganizationId" IS NULL AND "courseCode" IS NULL)) AND ("state"<>'PUBLISHED' OR "publishedRevisionId" IS NOT NULL))
);
CREATE TABLE IF NOT EXISTS "AcademyCatalogRevision" (
 "id" TEXT PRIMARY KEY, "entryId" TEXT NOT NULL, "revision" INTEGER NOT NULL, "title" TEXT NOT NULL, "description" TEXT NOT NULL,
 "definition" JSONB NOT NULL, "contentHash" TEXT NOT NULL, "state" TEXT NOT NULL DEFAULT 'DRAFT',
 "createdByAccountId" TEXT NOT NULL, "reviewedByAccountId" TEXT, "reviewReference" TEXT, "reviewedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "AcademyCatalogRevision_shape_check" CHECK ("revision">0 AND char_length("title") BETWEEN 1 AND 200 AND char_length("description")<=4000 AND jsonb_typeof("definition")='object' AND "contentHash" ~ '^[a-f0-9]{64}$' AND "state" IN ('DRAFT','REVIEW','PUBLISHED','SUPERSEDED') AND ("state" NOT IN ('PUBLISHED','SUPERSEDED') OR ("reviewedByAccountId" IS NOT NULL AND "reviewedByAccountId"<>"createdByAccountId" AND "reviewReference" IS NOT NULL AND "reviewedAt" IS NOT NULL)))
);
ALTER TABLE "AcademyCurriculumVersion" ADD COLUMN IF NOT EXISTS "catalogCourseId" TEXT;
ALTER TABLE "AcademyCurriculumVersion" ADD COLUMN IF NOT EXISTS "catalogHash" TEXT;
ALTER TABLE "AcademyCurriculumVersion" DROP CONSTRAINT IF EXISTS "AcademyCurriculum_content_check";
ALTER TABLE "AcademyCurriculumVersion" ADD CONSTRAINT "AcademyCurriculum_content_check" CHECK (
 "version">0 AND "contentHash" ~ '^[a-f0-9]{64}$' AND char_length("title") BETWEEN 1 AND 200 AND char_length("rightsReference") BETWEEN 1 AND 1000
 AND "state" IN ('DRAFT','PUBLISHED','REVOKED','ARCHIVED') AND (("catalogCourseId" IS NULL AND "catalogHash" IS NULL) OR ("catalogCourseId" IS NOT NULL AND "catalogHash" IS NOT NULL AND "catalogHash" ~ '^[a-f0-9]{64}$'))
 AND ("state"='DRAFT' OR ("reviewedByAccountId" IS NOT NULL AND "reviewedByAccountId"<>"createdByAccountId" AND "reviewReference" IS NOT NULL AND "reviewedAt" IS NOT NULL))
 AND ("state" NOT IN ('REVOKED','ARCHIVED') OR ("revokedByAccountId" IS NOT NULL AND "revokedAt" IS NOT NULL AND "revokeReason" IS NOT NULL))
);
CREATE TABLE IF NOT EXISTS "AcademyMediaAsset" (
 "id" TEXT PRIMARY KEY, "catalogAgencyId" TEXT NOT NULL, "centerOrganizationId" TEXT NOT NULL, "title" TEXT NOT NULL, "originalName" TEXT NOT NULL, "mimeType" TEXT NOT NULL,
 "byteSize" INTEGER NOT NULL, "bytes" BYTEA NOT NULL, "contentHash" TEXT NOT NULL, "rightsReference" TEXT NOT NULL, "rightsValidUntil" TIMESTAMP(3) NOT NULL,
 "state" TEXT NOT NULL DEFAULT 'DRAFT', "revision" INTEGER NOT NULL DEFAULT 1, "createdByAccountId" TEXT NOT NULL, "reviewedByAccountId" TEXT,
 "reviewReference" TEXT, "fileSafetyReference" TEXT, "reviewedAt" TIMESTAMP(3), "revokedAt" TIMESTAMP(3), "revokeReason" TEXT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "AcademyMedia_shape_check" CHECK ("state" IN ('DRAFT','PUBLISHED','REVOKED','ARCHIVED') AND "revision">0 AND "contentHash" ~ '^[a-f0-9]{64}$' AND "byteSize">0 AND "byteSize"<=8388608 AND octet_length("bytes")="byteSize" AND "mimeType" IN ('application/pdf','video/mp4','video/webm') AND ("state" NOT IN ('PUBLISHED','REVOKED') OR ("reviewedByAccountId" IS NOT NULL AND "reviewedByAccountId"<>"createdByAccountId" AND "reviewReference" IS NOT NULL AND "fileSafetyReference" IS NOT NULL AND "reviewedAt" IS NOT NULL)) AND ("state" NOT IN ('REVOKED','ARCHIVED') OR ("revokedAt" IS NOT NULL AND "revokeReason" IS NOT NULL)))
);
ALTER TABLE "AcademyLesson" ADD COLUMN IF NOT EXISTS "mediaAssetId" TEXT;
ALTER TABLE "AcademyLesson" ADD COLUMN IF NOT EXISTS "mediaHash" TEXT;
ALTER TABLE "AcademyLesson" DROP CONSTRAINT IF EXISTS "AcademyLesson_content_check";
ALTER TABLE "AcademyLesson" ADD CONSTRAINT "AcademyLesson_content_check" CHECK (
 "sequence" BETWEEN 1 AND 20 AND char_length("title") BETWEEN 1 AND 200 AND ("text" IS NOT NULL OR "pdfBytes" IS NOT NULL OR "mediaAssetId" IS NOT NULL)
 AND ("text" IS NULL OR char_length("text") BETWEEN 1 AND 16000)
 AND (("pdfBytes" IS NULL AND "pdfHash" IS NULL) OR ("pdfBytes" IS NOT NULL AND "pdfHash" IS NOT NULL AND "pdfHash" ~ '^[a-f0-9]{64}$' AND octet_length("pdfBytes") BETWEEN 12 AND 2097152))
 AND (("mediaAssetId" IS NULL AND "mediaHash" IS NULL) OR ("mediaAssetId" IS NOT NULL AND "mediaHash" IS NOT NULL AND "mediaHash" ~ '^[a-f0-9]{64}$')) AND "contentHash" ~ '^[a-f0-9]{64}$'
);
CREATE TABLE IF NOT EXISTS "AcademyQuestionVersion" (
 "id" TEXT PRIMARY KEY, "centerOrganizationId" TEXT NOT NULL, "courseCode" TEXT NOT NULL, "bankKey" TEXT NOT NULL, "version" INTEGER NOT NULL,
 "payload" JSONB NOT NULL, "contentHash" TEXT NOT NULL, "state" TEXT NOT NULL DEFAULT 'DRAFT', "createdByAccountId" TEXT NOT NULL,
 "reviewedByAccountId" TEXT, "reviewReference" TEXT, "reviewedAt" TIMESTAMP(3), "closedByAccountId" TEXT, "closedAt" TIMESTAMP(3), "closeReason" TEXT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "AcademyQuestion_shape_check" CHECK ("version">0 AND "contentHash" ~ '^[a-f0-9]{64}$' AND "state" IN ('DRAFT','PUBLISHED','REVOKED','ARCHIVED'))
);
CREATE TABLE IF NOT EXISTS "AcademyExamVersion" (
 "id" TEXT PRIMARY KEY, "curriculumVersionId" TEXT NOT NULL, "centerOrganizationId" TEXT NOT NULL, "courseCode" TEXT NOT NULL,
 "examKey" TEXT NOT NULL, "version" INTEGER NOT NULL, "title" TEXT NOT NULL, "curriculumHash" TEXT NOT NULL, "config" JSONB NOT NULL,
 "questions" JSONB NOT NULL, "contentHash" TEXT NOT NULL, "state" TEXT NOT NULL DEFAULT 'DRAFT', "createdByAccountId" TEXT NOT NULL,
 "reviewedByAccountId" TEXT, "reviewReference" TEXT, "reviewedAt" TIMESTAMP(3), "closedByAccountId" TEXT, "closedAt" TIMESTAMP(3), "closeReason" TEXT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "AcademyExam_shape_check" CHECK ("version">0 AND "curriculumHash" ~ '^[a-f0-9]{64}$' AND "contentHash" ~ '^[a-f0-9]{64}$' AND "state" IN ('DRAFT','PUBLISHED','REVOKED','ARCHIVED'))
);
CREATE TABLE IF NOT EXISTS "AcademyExamAttempt" (
 "id" TEXT PRIMARY KEY, "enrollmentId" TEXT NOT NULL, "examVersionId" TEXT NOT NULL, "studentAccountId" TEXT NOT NULL,
 "attemptNumber" INTEGER NOT NULL, "examHash" TEXT NOT NULL, "status" TEXT NOT NULL DEFAULT 'IN_PROGRESS',
 "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "expiresAt" TIMESTAMP(3) NOT NULL, "submittedAt" TIMESTAMP(3),
 "submitRequestId" TEXT, "submissionHash" TEXT, "answers" JSONB, "scorePoints" INTEGER, "maxPoints" INTEGER, "percent" DOUBLE PRECISION, "passed" BOOLEAN,
 CONSTRAINT "AcademyAttempt_shape_check" CHECK ("attemptNumber">0 AND "examHash" ~ '^[a-f0-9]{64}$' AND "status" IN ('IN_PROGRESS','SUBMITTED','EXPIRED') AND "expiresAt">"startedAt" AND ("status"<>'SUBMITTED' OR ("submittedAt" IS NOT NULL AND "submitRequestId" IS NOT NULL AND "submissionHash" IS NOT NULL AND "submissionHash" ~ '^[a-f0-9]{64}$' AND "answers" IS NOT NULL AND "scorePoints" IS NOT NULL AND "maxPoints" IS NOT NULL AND "percent" IS NOT NULL AND "passed" IS NOT NULL)))
);
-- Suggested additions owned/applied by the schema coordinator. Drafts may be
-- archived without publication, so ARCHIVED requires closure but not review.
ALTER TABLE "AcademyQuestionVersion" DROP CONSTRAINT IF EXISTS "AcademyQuestion_review_check";
ALTER TABLE "AcademyQuestionVersion" ADD CONSTRAINT "AcademyQuestion_review_check" CHECK (
 jsonb_typeof("payload")='object' AND char_length("courseCode") BETWEEN 1 AND 100 AND char_length("bankKey") BETWEEN 1 AND 80
 AND ("state" NOT IN ('PUBLISHED','REVOKED') OR ("reviewedByAccountId" IS NOT NULL AND "reviewedByAccountId"<>"createdByAccountId" AND "reviewReference" IS NOT NULL AND "reviewedAt" IS NOT NULL))
 AND ("state" NOT IN ('REVOKED','ARCHIVED') OR ("closedByAccountId" IS NOT NULL AND "closedAt" IS NOT NULL AND "closeReason" IS NOT NULL))
);
ALTER TABLE "AcademyExamVersion" DROP CONSTRAINT IF EXISTS "AcademyExam_review_check";
ALTER TABLE "AcademyExamVersion" ADD CONSTRAINT "AcademyExam_review_check" CHECK (
 jsonb_typeof("config")='object' AND CASE WHEN jsonb_typeof("questions")='array' THEN jsonb_array_length("questions") BETWEEN 1 AND 100 ELSE FALSE END
 AND char_length("courseCode") BETWEEN 1 AND 100 AND char_length("examKey") BETWEEN 1 AND 80 AND char_length("title") BETWEEN 1 AND 200
 AND ("state" NOT IN ('PUBLISHED','REVOKED') OR ("reviewedByAccountId" IS NOT NULL AND "reviewedByAccountId"<>"createdByAccountId" AND "reviewReference" IS NOT NULL AND "reviewedAt" IS NOT NULL))
 AND ("state" NOT IN ('REVOKED','ARCHIVED') OR ("closedByAccountId" IS NOT NULL AND "closedAt" IS NOT NULL AND "closeReason" IS NOT NULL))
);
ALTER TABLE "AcademyExamAttempt" DROP CONSTRAINT IF EXISTS "AcademyAttempt_result_check";
ALTER TABLE "AcademyExamAttempt" ADD CONSTRAINT "AcademyAttempt_result_check" CHECK (
 ("answers" IS NULL OR jsonb_typeof("answers")='array')
 AND (("submitRequestId" IS NULL AND "submissionHash" IS NULL) OR ("submitRequestId" IS NOT NULL AND "submissionHash" IS NOT NULL AND "submissionHash" ~ '^[a-f0-9]{64}$'))
 AND (("status"='IN_PROGRESS' AND "submittedAt" IS NULL AND "submitRequestId" IS NULL AND "answers" IS NULL AND "scorePoints" IS NULL AND "maxPoints" IS NULL AND "percent" IS NULL AND "passed" IS NULL)
  OR ("status" IN ('SUBMITTED','EXPIRED') AND "submittedAt" IS NOT NULL AND "scorePoints" IS NOT NULL AND "maxPoints" IS NOT NULL AND "maxPoints">0 AND "scorePoints" BETWEEN 0 AND "maxPoints" AND "percent" IS NOT NULL AND "percent">=0 AND "percent"<=100 AND "passed" IS NOT NULL))
 AND ("status"<>'EXPIRED' OR ("scorePoints"=0 AND "percent"=0 AND "passed"=FALSE))
);

CREATE TABLE IF NOT EXISTS "AcademyLiveClass" (
 "id" TEXT PRIMARY KEY, "trainingSessionId" TEXT NOT NULL, "enrollmentId" TEXT NOT NULL, "topic" TEXT NOT NULL, "timezone" TEXT NOT NULL,
 "state" TEXT NOT NULL DEFAULT 'PLANNED', "revision" INTEGER NOT NULL DEFAULT 1, "sourceHash" TEXT NOT NULL,
 "meetingId" TEXT, "meetingUuid" TEXT, "joinUrl" TEXT, "providerState" TEXT NOT NULL DEFAULT 'NOT_CONNECTED', "createdByAccountId" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "AcademyLiveClass_shape_check" CHECK ("revision">0 AND "sourceHash" ~ '^[a-f0-9]{64}$')
);
CREATE TABLE IF NOT EXISTS "AcademyLiveOperation" (
 "id" TEXT PRIMARY KEY, "liveClassId" TEXT NOT NULL, "kind" TEXT NOT NULL, "digest" TEXT NOT NULL, "state" TEXT NOT NULL DEFAULT 'RESERVED',
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "completedAt" TIMESTAMP(3),
 CONSTRAINT "AcademyLiveOperation_shape_check" CHECK ("digest" ~ '^[a-f0-9]{64}$')
);
CREATE TABLE IF NOT EXISTS "AcademyLiveAttendance" (
 "id" TEXT PRIMARY KEY, "liveClassId" TEXT NOT NULL, "eventKey" TEXT NOT NULL, "accountId" TEXT NOT NULL,
 "eventType" TEXT NOT NULL, "occurredAt" TIMESTAMP(3) NOT NULL, "meetingUuid" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
DO $$
DECLARE r RECORD; target_type TEXT; actual_type TEXT; fk_name TEXT;
BEGIN
 FOR r IN SELECT * FROM (VALUES
  ('AcademyCatalogEntry','parentId','AcademyCatalogEntry','id'),
  ('AcademyCatalogEntry','centerOrganizationId','Organization','id'),
  ('AcademyCatalogEntry','offerId','StoreCourseOffer','id'),
  ('AcademyCatalogEntry','latestRevisionId','AcademyCatalogRevision','id'),
  ('AcademyCatalogEntry','publishedRevisionId','AcademyCatalogRevision','id'),
  ('AcademyCatalogRevision','entryId','AcademyCatalogEntry','id'),
  ('AcademyCurriculumVersion','catalogCourseId','AcademyCatalogEntry','id'),
  ('AcademyMediaAsset','centerOrganizationId','Organization','id'),
  ('AcademyMediaAsset','catalogAgencyId','AcademyCatalogEntry','id'),
  ('AcademyLesson','mediaAssetId','AcademyMediaAsset','id'),
  ('AcademyQuestionVersion','centerOrganizationId','Organization','id'),
  ('AcademyExamVersion','centerOrganizationId','Organization','id'),
  ('AcademyExamVersion','curriculumVersionId','AcademyCurriculumVersion','id'),
  ('AcademyExamAttempt','enrollmentId','TrainingEnrollment','id'),
  ('AcademyExamAttempt','examVersionId','AcademyExamVersion','id'),
  ('AcademyLiveClass','trainingSessionId','TrainingSession','id'),
  ('AcademyLiveClass','enrollmentId','TrainingEnrollment','id'),
  ('AcademyLiveOperation','liveClassId','AcademyLiveClass','id'),
  ('AcademyLiveAttendance','liveClassId','AcademyLiveClass','id')
 ) AS refs(table_name,column_name,target_name,target_column) LOOP
  SELECT format_type(atttypid,atttypmod) INTO target_type FROM pg_attribute WHERE attrelid=format('%I',r.target_name)::regclass AND attname=r.target_column AND NOT attisdropped;
  SELECT format_type(atttypid,atttypmod) INTO actual_type FROM pg_attribute WHERE attrelid=format('%I',r.table_name)::regclass AND attname=r.column_name AND NOT attisdropped;
  IF target_type IS NULL OR target_type NOT IN ('text','uuid') THEN RAISE EXCEPTION 'Unsupported academy identity type'; END IF;
  fk_name:=left(r.table_name||'_'||r.column_name||'_fkey',63);
  IF actual_type IS DISTINCT FROM target_type THEN
   EXECUTE format('ALTER TABLE %I DROP CONSTRAINT IF EXISTS %I',r.table_name,fk_name);
   EXECUTE format('ALTER TABLE %I ALTER COLUMN %I TYPE %s USING %I::%s',r.table_name,r.column_name,target_type,r.column_name,target_type);
  END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid=format('%I',r.table_name)::regclass AND conname=fk_name) THEN
   EXECUTE format('ALTER TABLE %I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES %I(%I) ON DELETE RESTRICT ON UPDATE CASCADE',r.table_name,fk_name,r.column_name,r.target_name,r.target_column);
  END IF;
 END LOOP;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS "AcademyCatalogEntry_code_key" ON "AcademyCatalogEntry"("code");
CREATE UNIQUE INDEX IF NOT EXISTS "AcademyCatalogEntry_offerId_key" ON "AcademyCatalogEntry"("offerId");
CREATE INDEX IF NOT EXISTS "AcademyCatalog_kind_state_created_idx" ON "AcademyCatalogEntry"("kind","state","createdAt");
CREATE UNIQUE INDEX IF NOT EXISTS "AcademyCatalog_entry_revision_key" ON "AcademyCatalogRevision"("entryId","revision");
CREATE INDEX IF NOT EXISTS "AcademyMedia_center_state_created_idx" ON "AcademyMediaAsset"("centerOrganizationId","state","createdAt");
CREATE UNIQUE INDEX IF NOT EXISTS "AcademyQuestion_center_bank_version_key" ON "AcademyQuestionVersion"("centerOrganizationId","bankKey","version");
CREATE INDEX IF NOT EXISTS "AcademyQuestion_center_course_state_idx" ON "AcademyQuestionVersion"("centerOrganizationId","courseCode","state");
CREATE UNIQUE INDEX IF NOT EXISTS "AcademyExam_curriculum_key_version_key" ON "AcademyExamVersion"("curriculumVersionId","examKey","version");
CREATE INDEX IF NOT EXISTS "AcademyExam_center_state_idx" ON "AcademyExamVersion"("centerOrganizationId","state");
CREATE UNIQUE INDEX IF NOT EXISTS "AcademyAttempt_submitRequest_key" ON "AcademyExamAttempt"("submitRequestId");
CREATE UNIQUE INDEX IF NOT EXISTS "AcademyAttempt_enrollment_exam_number_key" ON "AcademyExamAttempt"("enrollmentId","examVersionId","attemptNumber");
CREATE INDEX IF NOT EXISTS "AcademyAttempt_student_enrollment_idx" ON "AcademyExamAttempt"("studentAccountId","enrollmentId");
CREATE UNIQUE INDEX IF NOT EXISTS "AcademyLiveClass_trainingSessionId_key" ON "AcademyLiveClass"("trainingSessionId");
CREATE UNIQUE INDEX IF NOT EXISTS "AcademyLiveClass_meetingId_key" ON "AcademyLiveClass"("meetingId");
CREATE UNIQUE INDEX IF NOT EXISTS "AcademyLiveAttendance_eventKey_key" ON "AcademyLiveAttendance"("eventKey");
