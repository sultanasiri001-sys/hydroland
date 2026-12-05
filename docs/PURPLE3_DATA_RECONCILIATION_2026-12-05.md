# Purple3 — data reconciliation and acceptance boundary

## Problem and observed baseline

The production migration ledger and generated Prisma model had not previously
been compared through the private database connection. Read-only inspections on
5 December 2026 used the authenticated Render API shell, pinned application
commit **4ead1d9bd7a13e6c3415a3f6c12dafaefc937557**, and PostgreSQL 18.6.
Every database inspection explicitly set SET TRANSACTION READ ONLY.

At 07:50:56.677Z, all **163 source migrations** matched an active, successful
ledger entry and its SHA-256 checksum. The ledger contained 191 historical rows:
163 active successes and 28 rolled-back attempts. There were no missing,
unexpected, duplicate-active, checksum-mismatched or unresolved entries.
The source manifest SHA-256 was
b855ff01ec45db06dd319ac085c922b3f07b6de264723ca8c75b04ebdc220820.

The schema metadata inspection found all 197 Prisma model tables, all 41
source-defined SQL-only tables and the migration ledger: **239 tables** in total.
It inspected 2,722 columns, 3,002 constraints and 757 indexes. All inspected
indexes were valid and ready; all constraints were validated; every foreign-key
column pair used matching native types. These counts describe the inspected
production baseline, not the CI restore fixture or post-change database.

Four model-to-database differences were real:

| Prisma contract | Existing migration/database contract | Reconciliation |
| --- | --- | --- |
| Invoice.paymentId required | Nullable since 20260917014500_finance_deferred_invoice | Optional scalar and Payment relation |
| FinanceShiftHandover.actualCashMinor required | Nullable in 20260917003500_finance_accountant_shifts | Optional scalar |
| FinanceShiftHandover.varianceMinor required | Nullable in the same migration | Optional scalar |
| FinanceShiftHandover.offeredAt column | Actual column is requestedAt | Preserve client name with @map("requestedAt") |

The correction changes Prisma's description of established contracts. It does
not rewrite applied SQL, replace historical rows, add a duplicate timestamp
column or tighten a live nullable field.

The metadata comparison is deliberately bounded. Valid indexes and a matching
ledger alone are not proof that every SQL-only default or constraint expression
is semantically identical. SQL extensions remain part of the canonical data
contract alongside Prisma.

A targeted inspection at 08:11:31.095Z verified 27 source-defined columns,
12 named indexes and three foreign keys across EquipmentInspection,
TripOperationalLocation and TripWeatherReview, with no differences. All 64
Prisma enum types existed. TrainingEnrollmentStatus retains the legacy ENROLLED
label and its historical ordering because the reconciliation migration adds
PENDING and SUSPENDED without removing earlier labels. A separate read-only
snapshot at 08:18:18.881Z confirmed the current default is PENDING, with one
COMPLETED enrollment and zero ENROLLED rows. This historical enum superset does
not require changing current application statuses or reordering the live type.
No broader SQL-only contract equivalence is claimed.

## Current template catalog

At 07:59:02.897Z, the existing internal organization had **192 of 192** current
reviewed administrative templates, exactly matching the source definitions after
the application's templateFields normalization. There were zero missing,
inactive, conflicting, predecessor-only or unrecognized current definitions, and
zero differences in department, Arabic title, English title, printability or
fields. The catalog revision was **2026-11-13.1**.

The database contained 310 template versions and 196 active codes. Four active
templates fall outside that 192-template catalog and are not claimed as matched
by this comparison. The older 60-template catalog is a predecessor, so comparison
with its original definitions is not a reason to overwrite the reviewed catalog.
No templates were seeded, activated, edited or deleted during this inspection.

## Additive crew foundation required by PK05

Blue3 assigns the one-time crew-registry migration and Prisma generation to PK05,
before its later domain consumers. This change extracts only the original
migration and models from PR #766 at
700b56603a3bbdaf9cd7a4f6756814513acb276b:

- Migration: **20261130203000_marine_crew_registry**.
- Original SQL SHA-256:
  6073808da1b3697ef3a4429b8aa819467a397f048ab6107e46dad385b90fe2d0.
- New models: MarineCrewMember and MarineCrewDocument, with the corresponding
  inverse relations and review enum.
- Identity types follow each actual parent independently. Inspected production
  parents are MarineAsset.id TEXT and Account.id UUID.
- Defaults are DRAFT and PENDING. No membership or approval records are created
  by the migration. Operational CrewAssignment remains separate.

The rest of PR #766 and stacked PR #767 remain outside this extraction.
Their boat-crew review, credentials, document delivery and operational activation
require their own acceptance. When integrating those branches, retain this exact
migration name and SQL bytes once; do not create a second migration for the same
tables or rewrite the already-applied file.

## Meaningful isolated acceptance

The API workflow uses its existing PostgreSQL 18 service and two explicitly
named disposable loopback databases. It creates no Render resource and does not
use production credentials.

**marine-crew-registry-migration-db-checks.mjs** checks all six combinations of
empty/populated upgrade and TEXT/TEXT, UUID/UUID and TEXT/UUID parent identities.
It applies the exact forward SQL, exercises new Prisma and raw-SQL consumers,
checks real defaults, foreign keys, uniqueness, retained data and failed
transaction rollback, then verifies removal of only its owned fixture schemas.
It also generates and binds the prior client to the exact accepted 4ead1d9b
schema and checks its explicit Account/MarineAsset reads while new crew records
remain present.

**purple3-prisma-historical-contract-db-e2e.mjs** applies three immutable
historical financial SQL files to a synthetic fixture. It tests deferred invoices
with a null optional payment relation, preserved recorded payment links, uniqueness and
foreign keys, default Prisma reads of nullable handovers, and read/write mapping
to the actual requestedAt column.

The workflow retains both receipts as **purple3-data-contracts**. A workflow exit
code or source-only syntax check does not replace reading those receipts.

## Deployment and recovery boundary

Use the existing protected-branch checks and normal db:deploy startup path.
Before additive deployment, verify that neither crew table nor a conflicting
crew enum already exists. After deployment, pin the observed release and repeat
read-only ledger, model metadata, parent-type and new-constraint checks.
The resulting ledger must contain the original 163 migrations plus this one
unchanged migration, with no unresolved application.

Application recovery keeps the additive tables and their data. Do not drop the
tables or mark a successful migration rolled back as an application rollback
step. Prior-client read compatibility is a bounded compatibility test; it is not
a full application-version switch or production PITR exercise.

Previously accepted A03/A04/A10.01/A12 recovery evidence remains accepted within
its original source and environment. Current logical restore evidence must be
kept separate from any skipped application-version-switch evidence.

## Monitoring is a separate unfinished acceptance condition

For the complete original window **[2026-12-04T07:30:00Z,
2026-12-05T07:30:00Z)**, Render logs and the read-only audit ledger agree on
**96/96** quarter-hour samples, no missing or duplicate slots, and maximum lag
9.615 seconds. GitHub's external observer produced **3/96** original scheduled
observations; the 93 absent slots are not replaced by Render samples or manual
dispatches.

The read-only notification aggregate found 37 stored SENT schedule notifications,
including three in the window, and no READ group. Delivery state is not a human
acknowledgement or recovery authorization.

This data change does not alter the approved 15-minute observation and
30-minute escalation boundary, adopt a new SLO, weaken external independence or
declare A06/Purple3 fully closed. Operational acceptance requires the existing
schedule gap to be resolved and the applicable measurement and escalation
decision to be recorded by its actual owner.
