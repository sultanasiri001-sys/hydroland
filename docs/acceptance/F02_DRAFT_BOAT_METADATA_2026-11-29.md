# F02 — owner correction of draft boat metadata

This increment addresses the 29 November HYD-35 request to edit an existing boat inside the existing owner workspace. It does not close F02 or implement the separately requested boat-bound crew roster and its center → Marine Operations → executive approval cycle.

## Shipped behavior in this change

- `PATCH /marine-operations/assets/:assetId` changes only the name, asset type and passenger capacity of an unlinked `DRAFT` boat. The request requires an exact asset/document revision, a reason and explicit acknowledgement that prior document reviews will be invalidated. Unknown fields, registration/hull identifiers, organization, status and resource identifiers are rejected.
- The server rechecks and locks the active verified BOAT_OWNER account, active OWNER membership and the canonical marine-operator owner. Operators, unrelated owners and administrators cannot use this owner-only correction route. An active, suspended, out-of-service or calendar-linked boat requires its existing operational review path.
- Existing verified/in-progress/held reviews return to `PENDING`, with previous approval fields cleared. Original documents and their files remain; existing audit history is retained. A new `NOT_READY` snapshot and a reasoned audit event with the original and corrected values commit in the same serializable transaction as the edit. Nothing is activated.
- The status activation command now locks the same asset and evaluates readiness inside its transaction. It cannot read old document approvals, wait for a correction, then activate the changed boat using those earlier approvals.
- The Arabic/English edit form lives in **الوثائق والتراخيص البحرية**. It appears only for a draft with a current edit revision in the boat-owner workspace. A stale form asks the user to refresh and review; it does not automatically resubmit. Existing registration and hull values remain read-only here.

## Local verification

On 29 November 2026, the new native Nest HTTP/PostgreSQL suite passed **8/8 groups** on Node 22.23.5 and PostgreSQL 17.12 in its own disposable loopback schema. It used actual sessions, guards and database transactions. The groups cover owner isolation; current role and membership revocation with the same session; document-version staleness; preserved original identity and review invalidation; injected fields and active/calendar-linked rejection; audit-failure rollback of every write; exactly one winner for concurrent edits; and the correction/activation race.

The race test pauses the real correction before audit/commit, starts activation through the actual administrator endpoint, observes its PostgreSQL lock wait, then completes the correction. Activation is rejected and the asset remains a draft with no valid document approvals. The rollback test injects an audit service failure and verifies unchanged native asset, documents, readiness count and audit count.

Six additional domain/service contract cases passed. The three focused browser scenarios passed in Chromium at 390px: Arabic mobile editing/acknowledgement, English stale-version handling and logout during an in-flight response. These deterministic browser responses do not substitute for the native database suite.

The existing API validation workflow includes both the contracts and the native test, using a dedicated disposable `marine_test` database. To repeat the native suite after building the API:

```sh
NODE_ENV=test MARINE_EDIT_DB_CONFIRM=DISPOSABLE_LOOPBACK_ONLY \
DATABASE_URL=postgresql://<test-user>@127.0.0.1:<test-port>/marine_test \
node apps/api/scripts/marine-asset-edit-http-db-e2e.mjs
```

The harness creates and removes a unique schema and refuses non-loopback destinations or a database outside the dedicated test name. No production record, real review, real credential, compensation, payment, provider call or deployment is created by these tests.

## Remaining scope

Boat-bound crew onboarding, its distinct review/recommendation/final-decision records, unlinking crew safely against active assignments, and real operator qualifications still require their own implementation and operational evidence. This increment preserves the existing source-backed trip crew lifecycle and does not reinterpret it as that broader roster workflow.
