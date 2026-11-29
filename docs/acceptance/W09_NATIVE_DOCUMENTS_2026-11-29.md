# W09 — Native document workspace checkpoint

## Delivered scope

`/documents` accepts a document ID alone or an organization/document pair, including procurement and HR links. It renders typed fields and tables, fixed template statements, source bindings, version history, original PDFs and attachments. It implements draft creation and revision, previewed catalog updates, template versions and PDF previews, organization branding, independent reviewer assignments and decisions, and explicitly separate owner administrative receipts. HR documents link to `/people` with their actual organization/document/template identifiers.

Original document/attachment bytes remain authenticated and temporary share/picker copies are deleted. A pending response cannot silently create a duplicate: creation recovery requires one matching organization/template/creator/draft/payload and source fingerprint. Ordinary revision sends the optional expected version; the API checks that pin inside the locked document transaction (commit `f67e34b`). Existing submit/approve/sign/archive bodies remain unchanged and only server-permitted actions are offered. Template and review plan changes invalidate previous confirmations. No template count or administrative receipt claims independent signature or operational closure.

## Verification

- Mobile TypeScript check: PASS.
- `node scripts/product-documents.test.mjs`: **15/15 PASS**.
- Tests mount actual native React trees, use the actual API payload validators, and isolate file picker/sharing and feature HTTP transport at controlled boundaries. Coverage includes scalar/table/boolean/date validation; source locks and provenance recovery; version conflicts; independent review and administrative-only confirmation; authenticated original PDF bytes; picker/session cleanup; and binary POST template previews.
- Real Postgres CAS verification is documented in the separate API revision checkpoint and CI's `document-http-db-e2e` runner.

## Evidence limits and integration

This checkpoint proves native screen behavior and documented request contracts. It does not certify device behavior, a human signature, real employee authority, production evidence or completed operational acceptance. Tests send no external communication.

Integration prerequisites: shared W02/W01 product test harness and the authorized binary POST helper from commit `9f759e1`. The borrowed helper and harness are not included in this commit. Root owns native navigation and package test script integration. HR, research, marketing, executive decisions and customer service have separate checkpoints; this document does not claim all W09 spaces are complete.
