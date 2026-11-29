# B10 / Q03 — same-source native acceptance

## Scope and decision boundary

The integrated entry point is `node apps/api/scripts/b10-q03-acceptance.cjs`.
It runs the full, unchanged B08 assertion sequence once, passes those exact
original order and finance identifiers into B10, and then performs Q03 recovery
of that same disposable database. The original B08 standalone entry point remains
available. No application behavior or historical migration is changed by this
runner.

This is technical acceptance with synthetic users, organizations, provider
responses, money and documents. The local signal uses Node 24 / PostgreSQL 17.
Canonical CI must use Node 22 and the PostgreSQL 18 service. Q01 retains human and
operational acceptance; no budget, provider authorization, real bank execution,
production restore approval or `REQUESTED_NOT_GRANTED` decision is changed.

## Evidence path

| Stage | Native source and assertion |
| --- | --- |
| B08 — complete order | One original grouped order contains goods, trip, course and rental sources, with immutable original contracts, correct identities and source-level collection. Existing negative, concurrency, retry, consent and rollback assertions all remain in force. |
| B08 — execution and finance | Original delivery, equipment handover/return, trip completion and course completion precede entitlement. Four native finalized invoices and independently reviewed transfer receipts preserve the original ledger. Partial goods refund, stale evidence, tampered tax, duplicate references and audit failures are exercised. |
| B08 — cancellation | A second original grouped order keeps its source identifiers through course, rental and trip cancellation and exact provider refund execution. Retained money for unperformed sources is blocked from supplier entitlement. |
| B10 — support | A native `STORE_ORDER` support request binds to the original goods source. Foreign access is denied, repeated creation is idempotent, and altered replay conflicts. Every administrative action consumes a fresh same-session review receipt. Missing and stale receipts fail. Assignment, wait, customer response, finance escalation, resolution, customer objection, second resolution and customer acceptance retain one audit history. |
| B10 — document | A native legal-department acknowledgment records original source IDs only. Its author, approver and signer are independent. Signing gives no global administrator role or finance grant; a signed-document finance request remains denied. It is a reference acknowledgment, not a replacement source contract or copied ledger. |
| B10 — invariants | All original finance entries and approvals, collection evidence, finalized invoices and transfer receipts compare exactly before and after support/document handling. Roles, organization memberships and finance grants also compare exactly. |
| Q03 — original in-flight rental | A third native grouped order contains one rental. Actual original checkout, collection, payment confirmation and handover leave it `ACTIVE` before backup. |
| Q03 — native recovery | The source application is stopped. Native `pg_dump` custom format is restored by `pg_restore` into a newly created, random disposable database. Every public table's count and sorted row fingerprint, including binary content, and the covered schema catalogs compare exactly. Required commerce, rental, support and document tables must each exist and be populated. |
| Q03 — forward replay and negative control | Original grouped-order and finance migrations replay without any change. An intentionally altered rental state is detected by the fingerprint comparison and rolled back. This negative control is not counted as operational completion. |
| Q03 — application recovery | A fresh instance of the real application connects to the restored database, proves its database identity and readiness, and reads the same completed/refunded orders and closed support case. Foreign and unauthenticated access remain denied. |
| Q03 — resume and concurrency | The same original rental is returned through its native HTTP route. An injected audit failure must roll back. Three concurrent retries produce one return audit. Original grouped-order replay preserves the same rental and collection identities. Finance rows remain exact and no additional provider POST is made. The stopped source database remains unchanged. |

All amounts below are synthetic integer minor units in SAR. The completed order
collects 12,600, refunds 1,200, earns 11,400 and independently confirms 11,000 after
400 commission. The cancellation order collects 12,600, refunds 9,350 and retains
3,250 for unperformed sources with zero supplier settlement. The in-flight
recovery rental's collection remains its original ledger reference.

## Runtime and CI

Keep the existing B08 disposable database bootstrap, runtime-schema bootstrap,
TEXT/UUID migration checks and original forward-migration application. Replace
only the final B08 runner invocation with the integrated entry point, so the
base suite is not run twice.

Required step/job environment:

```yaml
CI: true
NODE_ENV: test
TZ: UTC
PGTZ: UTC
D01_DB_TEST_CONFIRM: DISPOSABLE_LOOPBACK_ONLY
COMMERCE_DB_TEST_CONFIRM: DISPOSABLE_LOOPBACK_ONLY
B08_DB_TEST_CONFIRM: DISPOSABLE_LOOPBACK_ONLY
Q03_DB_TEST_CONFIRM: DISPOSABLE_LOOPBACK_ONLY
DATABASE_URL: postgresql://hydroland:hydroland@localhost:5433/commerce_test_b08_acceptance
Q03_POSTGRES_CONTAINER: ${{ job.services.postgres18.id }}
B10_Q03_EVIDENCE_FILE: artifacts/b10-q03-acceptance.json
```

`CI` and `D01_DB_TEST_CONFIRM` may remain inherited from the existing job.
GitHub supplies `GITHUB_ACTIONS=true`. The canonical guard requires Node 22,
PostgreSQL 18 and the named service container. Do not set
`Q03_ALLOW_LOCAL_PG17`, `B08_ACCEPTANCE_STAGE` or `B08_TEST_DIST` in this step.
The integrated runner rejects partial-suite and alternate-built-runtime inputs.
Upload the JSON artifact from the configured evidence path.

Local compatibility is explicit: `Q03_ALLOW_LOCAL_PG17=1` and
`Q03_POSTGRES_BIN=/path/to/postgresql/17/bin`, with no container override.
Its receipt is labelled `LOCAL_PG17_SIGNAL_ONLY` and cannot satisfy the canonical
GitHub runtime guard. PostgreSQL and the test process must share the same network
namespace; the local harness starts them together and removes its disposable
cluster afterward.

## Receipt and reproducibility

The JSON receipt includes all 27 B08 assertions, four B10 handoff assertions and
eight Q03 recovery assertions. It records UTC execution times, Node/PostgreSQL
versions, archive SHA-256, complete before/after snapshot SHA-256, per-table
counts and fingerprints, a catalog digest, and original synthetic order,
rental, document, support and finance reference IDs. It also records hashes of
application source, migrations, scripts, the built runtime and package inputs;
those files must stay unchanged during the run. The Git head and dirty-worktree
flag describe the checkout used rather than claiming a clean revision.

Authentication tokens, passwords, review tokens, provider keys and raw database
rows are not included in the receipt. The native archive is held in memory for
the isolated restore and is not published.

The covered schema catalogs are tables and RLS flags, columns, constraints,
indexes, enums, non-internal triggers, functions/procedures, views, row-security
policies and sequences. PostgreSQL roles, ownership and ACL restoration are
outside this fixture: the archive deliberately uses `--no-owner --no-privileges`.
This stopped-source recovery is not a production PITR/WAL, cloud failover,
RPO/RTO or external-provider recovery drill. Application IAM rows and access
boundaries are retained and exercised separately as described above.

## Local result

The integrated local run passed all 39 named assertions on Node 24.22.3 and
PostgreSQL 17.12. The native comparison covered 199 public tables, including 73
populated tables, and the covered catalogs. Source and restored snapshots were
identical; the original rental resumed from `ACTIVE` to `RETURNED` with no new
provider POST, duplicate return audit or finance entry. Canonical CI evidence
must be read from its uploaded JSON and checked run on the final revision.
