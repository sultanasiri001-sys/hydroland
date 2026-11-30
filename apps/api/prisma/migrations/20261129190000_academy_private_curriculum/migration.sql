-- Additive private curriculum persistence. No historic training records change.
CREATE TABLE IF NOT EXISTS "AcademyCurriculumVersion" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "offerId" TEXT NOT NULL, "centerOrganizationId" TEXT NOT NULL, "courseCode" TEXT NOT NULL,
  "version" INTEGER NOT NULL, "title" TEXT NOT NULL, "rightsReference" TEXT NOT NULL,
  "rightsValidUntil" TIMESTAMP(3) NOT NULL, "contentHash" TEXT NOT NULL,
  "state" TEXT NOT NULL DEFAULT 'DRAFT', "createdByAccountId" TEXT NOT NULL,
  "reviewedByAccountId" TEXT, "reviewReference" TEXT, "fileSafetyReference" TEXT, "reviewedAt" TIMESTAMP(3),
  "revokedByAccountId" TEXT, "revokedAt" TIMESTAMP(3), "revokeReason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AcademyCurriculum_content_check" CHECK (
    "version">0 AND "contentHash" ~ '^[a-f0-9]{64}$'
    AND char_length("title") BETWEEN 1 AND 200 AND char_length("rightsReference") BETWEEN 1 AND 1000
    AND "state" IN ('DRAFT','PUBLISHED','REVOKED')
    AND ("state"='DRAFT' OR ("reviewedByAccountId" IS NOT NULL AND "reviewedByAccountId"<>"createdByAccountId" AND "reviewReference" IS NOT NULL AND "reviewedAt" IS NOT NULL))
    AND ("state"<>'REVOKED' OR ("revokedByAccountId" IS NOT NULL AND "revokedAt" IS NOT NULL AND "revokeReason" IS NOT NULL))
  )
);
CREATE TABLE IF NOT EXISTS "AcademyLesson" (
  "id" TEXT NOT NULL PRIMARY KEY, "curriculumVersionId" TEXT NOT NULL,
  "sequence" INTEGER NOT NULL, "title" TEXT NOT NULL, "text" TEXT, "pdfBytes" BYTEA, "pdfHash" TEXT, "contentHash" TEXT NOT NULL,
  CONSTRAINT "AcademyLesson_content_check" CHECK (
    "sequence" BETWEEN 1 AND 20 AND char_length("title") BETWEEN 1 AND 200
    AND ("text" IS NOT NULL OR "pdfBytes" IS NOT NULL)
    AND ("text" IS NULL OR char_length("text") BETWEEN 1 AND 16000)
    AND (("pdfBytes" IS NULL AND "pdfHash" IS NULL) OR ("pdfBytes" IS NOT NULL AND "pdfHash" IS NOT NULL AND "pdfHash" ~ '^[a-f0-9]{64}$' AND octet_length("pdfBytes") BETWEEN 12 AND 2097152))
    AND "contentHash" ~ '^[a-f0-9]{64}$'
  )
);
CREATE TABLE IF NOT EXISTS "AcademyEnrollmentBinding" (
  "enrollmentId" TEXT NOT NULL PRIMARY KEY, "curriculumVersionId" TEXT NOT NULL, "boundByAccountId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS "AcademyLessonAcknowledgement" (
  "id" TEXT NOT NULL PRIMARY KEY, "enrollmentId" TEXT NOT NULL, "lessonId" TEXT NOT NULL, "studentAccountId" TEXT NOT NULL,
  "contentHash" TEXT NOT NULL, "acknowledgedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AcademyLessonAcknowledgement_hash_check" CHECK ("contentHash" ~ '^[a-f0-9]{64}$')
);

-- Adopt the new foreign-key column type to match historical TEXT or UUID
-- identities without rewriting any existing StoreCourseOffer or TrainingEnrollment.
DO $$
DECLARE r RECORD; target_type TEXT; actual_type TEXT; fk_name TEXT;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    (1,'AcademyCurriculumVersion','offerId','StoreCourseOffer','id'),
    (2,'AcademyLesson','curriculumVersionId','AcademyCurriculumVersion','id'),
    (3,'AcademyEnrollmentBinding','enrollmentId','TrainingEnrollment','id'),
    (4,'AcademyEnrollmentBinding','curriculumVersionId','AcademyCurriculumVersion','id'),
    (5,'AcademyLessonAcknowledgement','enrollmentId','AcademyEnrollmentBinding','enrollmentId'),
    (6,'AcademyLessonAcknowledgement','lessonId','AcademyLesson','id')
  ) AS refs(ordinal,table_name,column_name,target_name,target_column) ORDER BY ordinal LOOP
    SELECT format_type(atttypid,atttypmod) INTO target_type FROM pg_attribute
      WHERE attrelid=format('%I',r.target_name)::regclass AND attname=r.target_column AND NOT attisdropped;
    SELECT format_type(atttypid,atttypmod) INTO actual_type FROM pg_attribute
      WHERE attrelid=format('%I',r.table_name)::regclass AND attname=r.column_name AND NOT attisdropped;
    IF target_type IS NULL OR target_type NOT IN ('text','uuid') THEN RAISE EXCEPTION 'Unsupported academy identity type'; END IF;
    fk_name:=r.table_name||'_'||r.column_name||'_fkey';
    IF actual_type IS DISTINCT FROM target_type THEN
      EXECUTE format('ALTER TABLE %I DROP CONSTRAINT IF EXISTS %I',r.table_name,fk_name);
      EXECUTE format('ALTER TABLE %I ALTER COLUMN %I TYPE %s USING %I::%s',r.table_name,r.column_name,target_type,r.column_name,target_type);
    END IF;
    IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid=format('%I',r.table_name)::regclass AND conname=fk_name) THEN
      EXECUTE format('ALTER TABLE %I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES %I(%I) ON DELETE RESTRICT ON UPDATE CASCADE',r.table_name,fk_name,r.column_name,r.target_name,r.target_column);
    END IF;
  END LOOP;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS "AcademyCurriculumVersion_offerId_version_key" ON "AcademyCurriculumVersion"("offerId","version");
CREATE INDEX IF NOT EXISTS "AcademyCurriculum_center_state_created_idx" ON "AcademyCurriculumVersion"("centerOrganizationId","state","createdAt");
CREATE UNIQUE INDEX IF NOT EXISTS "AcademyLesson_curriculumVersionId_sequence_key" ON "AcademyLesson"("curriculumVersionId","sequence");
CREATE INDEX IF NOT EXISTS "AcademyEnrollmentBinding_curriculumVersionId_idx" ON "AcademyEnrollmentBinding"("curriculumVersionId");
CREATE UNIQUE INDEX IF NOT EXISTS "AcademyLessonAcknowledgement_enrollmentId_lessonId_key" ON "AcademyLessonAcknowledgement"("enrollmentId","lessonId");
