# W09 — Native executive decisions and follow-up

`/executive-decisions` provides the scoped inbox, signed-source selection, native preparation of decision/follow-up document drafts, eligible employee selection and bounded assignment issue, report/escalate/close/retract actions, original source/result content and history. A direct organization/document route works. The source must be an independently signed `EXE-DECISION`; report candidates are the service's signed `EXE-FOLLOWUP` documents for the same decision.

Issue commands preserve the service's source version/hash, owner binding and selected employee binding hash. Transition commands preserve the current revision and include a result document only for `REPORT`. Available actions come directly from the server. Expired/changed authority cannot gain local closure; a conflict causes a fresh read and discards the old confirmation. Preparing a document creates a draft and directs its actual independent review/signature through `/documents`.

Validation: TypeScript PASS; `node scripts/product-executive.test.mjs` **6/6 PASS**. Tests use actual native React trees and the repository's bounded-note/expiry validators, with controlled feature HTTP responses. They verify source/binding pins, independent reporting, owner-only closure, changed-authority restrictions, conflict recovery, cursor pagination and late-session cleanup. No real signature, staffing authority, independent reviewer decision or external execution was produced. Closing one follow-up does not certify department closure or other operational acceptance.

Integration: depends on the native document checkpoint and shared domain test loader. Root owns menu integration and combined CI/device evidence.
