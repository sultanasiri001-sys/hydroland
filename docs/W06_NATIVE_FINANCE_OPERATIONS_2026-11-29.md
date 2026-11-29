# W06 — Native financial operations

## Integration

`FinanceOperations` is exported from
`apps/mobile/src/product-finance-operations.tsx`. Embed it inside the existing
`/center-finance` screen, outside the condition that requires an assigned shift
center: a financial delegate may have a refund mandate without a shift.
The component owns its current-account boundary and reads center access from
the existing server routes. It creates no alternative ledger or authority model.

These files complement the center shift, receivables, period close, payment
settlement import/review and general-ledger UI developed separately. They do
not replace that UI or its tests.

## Implemented behavior

| Workflow | Existing contract and native behavior |
| --- | --- |
| Trip refunds | `/payments/refund-operations`: original payment, original customer audit request, independently approved refund entry. No client amount or policy override. |
| Equipment rental refunds | Existing rental refund execution, reconciliation and cancellation of an undispatched reservation. |
| Course and goods refunds | Existing cancellation/return claim and approved entry routes. The UI never substitutes a receipt for the seller's remedy verification. |
| Financial mandates | Existing verified-owner grant/revoke routes with explicit delegate, organization, operation, SAR limit and validity window. Admin role alone does not unlock the form: owner authority must be read successfully. |
| Service and commerce transfers | Both existing transfer registers, approved candidate selection, original PDF submission and independent confirmation/rejection. Original amount and currency come from the selected server candidate. |
| Entitlements | Existing source collection/completion/refund readiness, explicit owner allocation and revocation, and preparation in the original financial ledger. Both unified source routes and legacy organization-booking service-entitlement routes remain distinct. |
| Original invoices | Authenticated original document viewing/attachment, explicit issue timestamp and tax for every original source line; current evidence hash accompanies finalization. No tax rate is guessed. |
| Payee bank details | Scoped list contains the last four digits. Explicit reveal uses the audited server endpoint; details can be hidden and are cleared when the app enters the background. |

Refund execution preserves a deterministic key derived from the current actor
and original references across remounts. A failed or uncertain attempt is not
automatically retried. A result is labelled confirmed only when the server
reports `SUCCEEDED`/`POSTED` together with `financialActionExecuted: true`.
Trip/rental reconciliation calls the existing reconciliation endpoint and does
not send another refund. Course/goods contracts do not provide a dedicated
reconciliation endpoint; their uncertain outcome stays visibly unconfirmed.

Every mutation requires explicit confirmation, which resets when the form or
selected document changes. After an attempt, the form locks until the current
record is read again. Server-side policy, original source binding, financial
mandate, independent actors, revision/evidence locks and cumulative refund caps
remain authoritative. No server guards or financial policy code were changed.

Transfer evidence accepts a native-picked original PDF up to 5 MiB, validates
its signature locally, and deletes the private picker copy after reading. The
server retains complete PDF parsing, hash comparison and original evidence
validation. Confirmation requires a separate receipt PDF and explicit receipt
time. Rejection sends neither receipt time nor receipt document. Native document
sharing refetches authenticated bytes and deletes its temporary share copy.

All timestamps require a real Gregorian date, explicit seconds and time zone;
past events cannot be supplied with future times. Original amounts stay in
integer minor units. The UI never assumes that preparing a ledger entry or
recording an external transfer actually sends funds from Hydroland.

## Verification performed

- **12/12 native React/loopback HTTP groups passed** in
  `product-finance-operations-ui.test.mjs`: all four refund request shapes,
  stable idempotency, no automatic replay, uncertainty/confirmation distinction,
  missing owner authority, candidate-bound transfer amounts, PDF rejection and
  cleanup, independent receipt confirmation/rejection, explicit allocation and
  evidence hash, ledger preparation, tax/date validation, legacy trip scope,
  and late document/bank/PDF responses after account replacement.
- **24/24 actual Nest/PostgreSQL contract groups passed** in the expanded
  `product-api-http-db.mjs`. The two new groups use existing database centers,
  a captured payment and a synthetic approved financial entry. They prove that
  an unassigned account cannot read/mutate center finance and that an approved
  refund entry cannot execute without the independently verified mandate. No
  provider dispatch or financial posting occurs in those denied cases.
- Mobile TypeScript checking and the full mobile test suite passed, including
  the existing security, identity and professional-record regressions.

All accounts, documents, approvals and provider observations in these tests are
synthetic and confined to disposable loopback tests. React tests control the
native picker/sharing boundary and HTTP replies; they do not certify an actual
bank transfer, refund provider response or real human financial approval.
The real API groups verify guards and contract compatibility, not a newly
performed production refund.

## Acceptance limits

This commit implements and locally verifies native source flows. The root
integration owns `/center-finance` wiring and its final combined native build.
Native emulator/simulator screenshots, signed production builds, real device
acceptance, provider credentials and separately authorized real transactions
must be recorded as their own evidence. Q01 physical-device acceptance is not
inferred from any test above. No financial mandate was granted in production.
