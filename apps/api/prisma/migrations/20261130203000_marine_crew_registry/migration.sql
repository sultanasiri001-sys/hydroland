-- F02: additive, inactive-by-default boat-bound crew registry.
-- Operational CrewAssignment stays separate. This migration does not grant approval.
-- Respect historical TEXT/UUID account and marine-asset identity migrations.
DO $$
DECLARE asset_id_type TEXT; account_id_type TEXT;
BEGIN
  SELECT format_type(a.atttypid,a.atttypmod) INTO asset_id_type
  FROM pg_attribute a WHERE a.attrelid='"MarineAsset"'::regclass AND a.attname='id' AND NOT a.attisdropped;
  SELECT format_type(a.atttypid,a.atttypmod) INTO account_id_type
  FROM pg_attribute a WHERE a.attrelid='"Account"'::regclass AND a.attname='id' AND NOT a.attisdropped;
  IF asset_id_type IS NULL OR account_id_type IS NULL THEN
    RAISE EXCEPTION 'F02 source identity types not available';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname='MarineCrewReviewStatus') THEN
    CREATE TYPE "MarineCrewReviewStatus" AS ENUM
    ('DRAFT','CENTER_PENDING','OPERATIONS_PENDING','PLATFORM_PENDING','APPROVED','RETURNED','REJECTED','SUSPENDED','REMOVED');
  END IF;
  EXECUTE format('CREATE TABLE "MarineCrewMember" (
    "id" TEXT NOT NULL,
    "marineAssetId" %s NOT NULL,
    "accountId" %s NOT NULL,
    "duty" TEXT NOT NULL,
    "status" "MarineCrewReviewStatus" NOT NULL DEFAULT ''DRAFT'',
    "revision" INTEGER NOT NULL DEFAULT 1,
    "reviewNote" TEXT,
    "centerReviewedBy" TEXT,
    "operationsReviewedBy" TEXT,
    "platformReviewedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "removedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "MarineCrewMember_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "MarineCrewMember_marineAssetId_fkey" FOREIGN KEY ("marineAssetId") REFERENCES "MarineAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "MarineCrewMember_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE
  )',asset_id_type,account_id_type);
END $$;
CREATE UNIQUE INDEX "MarineCrewMember_marineAssetId_accountId_key" ON "MarineCrewMember"("marineAssetId","accountId");
CREATE INDEX "MarineCrewMember_marineAssetId_status_idx" ON "MarineCrewMember"("marineAssetId","status");
CREATE INDEX "MarineCrewMember_accountId_status_idx" ON "MarineCrewMember"("accountId","status");

CREATE TABLE "MarineCrewDocument" (
  "id" TEXT NOT NULL,
  "marineCrewMemberId" TEXT NOT NULL,
  "documentType" TEXT NOT NULL,
  "referenceNumber" TEXT,
  "expiresAt" TIMESTAMP(3),
  "storageKey" TEXT,
  "originalName" TEXT,
  "mimeType" TEXT,
  "byteSize" INTEGER,
  "sha256" TEXT,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MarineCrewDocument_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "MarineCrewDocument_marineCrewMemberId_fkey"
  FOREIGN KEY ("marineCrewMemberId") REFERENCES "MarineCrewMember"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MarineCrewDocument_storageKey_key" ON "MarineCrewDocument"("storageKey");
CREATE INDEX "MarineCrewDocument_marineCrewMemberId_documentType_status_idx"
 ON "MarineCrewDocument"("marineCrewMemberId","documentType","status");
