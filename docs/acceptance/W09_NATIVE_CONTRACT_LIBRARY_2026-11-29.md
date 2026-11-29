# W09 — native contract library

## Delivered

`/contract-library` now uses the existing `/contracts/library` contracts with native React Native fields, clause editors, choices, acknowledgements and authenticated reads. It preserves `templateId` through sign-in and reloads selection when deep-link parameters change.

The workspace covers category/state/search filters, starter draft initialization, individual content and field provenance, version and decision history, new revisions/copies, all server-advertised review and publication decisions, and the existing owner department responsibility contract. Employee templates link to the HR workspace; cooperation templates link to the dedicated party workflow. A copied cooperation template remains subject to the API's reference-only workflow.

Every revision/decision pins the current version and content hash. The preflight also compares review state and current capabilities, because content hashes alone do not bind approvals. Owner responsibility requires its exact scope/revision plus two explicit acknowledgements. An internal wording approval or approval for draft preparation is never presented as independent legal review or employment/operating authority. No API authority policy was changed.

An unknown revision/copy response blocks another write from the pending editor and directs the actor to the list/history. The API does not provide a creation/copy request key; the client does not invent one or silently repeat the write.

## Validation

- `node apps/mobile/scripts/product-contract-library.test.mjs`: **7/7 PASS**.
- `node node_modules/typescript/bin/tsc -p apps/mobile/tsconfig.json --noEmit`: **PASS**.
- Tests mount actual React Native route/components, execute the real API contract key/version and library editing domains, and use controlled HTTP responses for library service operations.
- Scenarios: clause editing/new version; capabilities and required review references; stale authority even with unchanged hash; unknown copy response; owner assignment with both acknowledgements; filtered read-only reader; deep-link record and late-result logout isolation.

## Measurement boundary

These are source and native-component contract checks. They do not publish an actual template, assign actual owner authority, create a contract for real parties, perform independent human review, or establish legal, employment or operational acceptance. The test fixture's records and people are synthetic. Device-level rendering and integrated builds are collected separately by the native acceptance workflow.

## Source contracts

- `apps/api/src/document-forms/contract-library.controller.ts`
- `apps/api/src/document-forms/contract-library.service.ts`
- `apps/api/src/document-forms/contract-library.domain.ts`
- `apps/api/src/document-forms/cooperation-contract.domain.ts`
- `apps/web/src/hydroland-contract-library.js`
