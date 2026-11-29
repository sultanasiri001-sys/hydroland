# W09 native customer service — source implementation and evidence

Date: 2026-11-29. Scope: native `/customer-service?caseId=` and the existing customer-service, privacy and provider-quality contracts. No production case, message, decision, hold or erasure was executed during this work.

## Implemented native journeys

| Journey | Existing authoritative source | Native behavior |
| --- | --- | --- |
| Personal support | `customer-case.controller.ts`, `customer-case.service.ts` | Read the signed-in customer's `cases/mine`; open an allowed case; create, reply, accept or object. A supplied case ID never triggers a fabricated customer-detail endpoint or a foreign-account lookup. |
| Organization requests | `organization-customer-case.controller.ts` | Select a current active membership, page organization requests, create/reply where the membership permits writing, and respond to a proposed resolution only when the server returns `canRespondToResolution`. |
| Staff handling | `customer-case-management.service.ts`, `customer-case-review.ts` | ADMIN inbox and current assignees; source review; assign, wait, escalate and resolve. The exact server review token accompanies the appropriate action fields. A new assignment deadline must be a real future timestamp with timezone. |
| Customer closure | `customer-service-workflow.service.ts` | Staff resolution remains `RESOLVED`; the requesting customer's `ACCEPT` reaches `CLOSED`. `OBJECT` reopens assigned work. Closed cases have no reply or staff workflow controls. |
| Private-message evidence | `private-message-review.service.ts` | Explicit audited evidence read, private audio through the existing in-memory authenticated player, hide/stop, and reasoned hold-release confirmation for a closed case. The first confirmation is displayed as pending another authorized person. No private media URL is opened externally. |
| Privacy grievances | `privacy-grievance.service.ts` | Affiliated center/current topic submission, pagination, center handling, department report, recorded disposition and eligible customer appeal. UI actions use the server's per-record capabilities, not a general role assumption. |
| Retention decisions | `privacy-administration.service.ts`, `retention-source.ts` | Owner capability gates original reviewed source selection, template preparation, effective-date binding and disposition binding. These actions do not imply general deletion or an executed erasure. |
| Erasure and holds | `privacy-erasure.service.ts` | Original source pins, existing activation/recovery gate, explicit erasure confirmation, record/domain hold and independent hold release. Completion requires `executed`, `externalReceiptSaved`, the same operation ID and an execution audit reference. |
| Provider quality | `provider-appeal-rehearsal.controller.ts` | Original observation read; independent reviewer trip observation; provider appeal; different independent reviewer `RETRACT`/`UPHOLD` decision. Organization observations link to this dedicated workflow. Ordinary support actions cannot substitute for it. |

Personal correction/erasure request creation and account profile correction already exist under Account → Data and privacy; the grievance workspace links to that native journey. It does not create a second personal-data request workflow.

## Authority, freshness and uncertain results

The authenticated resource/action hooks recheck the account before private reads and writes, fence stale session generations and clear old resource views. Workspace state is scoped to the account and selected case. No new backend authorization policy was introduced.

Staff receipts remain bound to the server's actor, session, authority revision and source digest. The native screen counts the receipt lifetime from the start of its source request, including network time, and never extends the server's two-minute technical window into a service SLA. Explicit pause, expiry or backgrounding requires another source read. A background event during an authorization request also prevents a later staff submission. Private evidence arriving after background or a hide action cannot reappear on resume.

Ordinary workflow forms lock after a submitted or uncertain write and require reading the current record before retrying. The create contract has no invented idempotency key: only `STORE_ORDER` support uses its existing UUID `requestId`. Grievance submission uses its documented stable `requestKey`.

An uncertain erasure keeps the original operation ID and original source in memory. It can only be retried explicitly with a fresh account/options check, the existing enabled gate and the exact same operation body. It never generates a second erasure operation to conceal an incomplete external receipt. The screen reports completion only from the matching server receipt; a proposed disposition or `executed: true` without a saved external receipt is insufficient.

Provider-quality observations keep their original independent appeal lifecycle. The frontend suppresses own-observation decisions and member reviews where the returned membership/identity shows that conflict; the original controller remains the authority for owner/member/observer/appellant independence.

## Verification

Commands, run from the repository root:

```sh
node apps/mobile/scripts/product-customer-service.test.mjs
node apps/mobile/scripts/product-customer-privacy.test.mjs
node apps/mobile/scripts/product-customer-quality.test.mjs
node apps/mobile/scripts/product-customer-source.test.mjs
node apps/mobile/node_modules/typescript/bin/tsc --noEmit -p apps/mobile/tsconfig.json
```

The first three suites mount real React native components against the existing loopback HTTP harness. They cover 15 ordinary/staff/evidence cases, 10 privacy/retention cases and 5 provider-quality cases. Source review receipts and ordinary state transitions use the checked-in server implementations; privacy/provider input checks use the real service/controller input phases. The fixture does not execute those tests' database transactions or external notifications.

Eight additional source checks execute checked-in validators and guard logic with explicit isolated ORM/transaction boundaries. They verify injected authority rejection, action-specific fields, real date parsing, token actor/session/source/expiry binding, missing correction proof, disabled erasure/provider gates, malformed source pins, provider reviewer independence and same-person hold-release rejection. These are source-level guard checks, not a PostgreSQL integration claim.

All four suites are discovered automatically by the existing `product-suite.mjs`. No shared test discovery or navigation was changed in this branch. The combined native acceptance fixture and Maestro screenshots are a separate integration checkpoint, to be added against the parent agent's fixed final source head.

## Evidence limits

This is source implementation and synthetic automated behavior evidence. It does not establish a real customer resolution, independent human approval, provider decision, deployed production action, physical-device microphone test, store signing or store publication. Existing Q01 real-device/provider requirements remain distinct.

## Files

- `apps/mobile/app/customer-service.tsx`
- `apps/mobile/src/product-customer-service.tsx`
- `apps/mobile/src/product-customer-service-client.ts`
- `apps/mobile/src/product-customer-service-model.ts`
- `apps/mobile/src/product-customer-case-record.tsx`
- `apps/mobile/src/product-customer-case-admin.tsx`
- `apps/mobile/src/product-customer-case-evidence.tsx`
- `apps/mobile/src/product-customer-privacy.tsx`
- `apps/mobile/src/product-customer-retention.tsx`
- `apps/mobile/src/product-customer-quality.tsx`
- `apps/mobile/scripts/product-customer-{service,privacy,quality,source}.test.mjs`
- `apps/mobile/scripts/product-customer-server-source.mjs`
