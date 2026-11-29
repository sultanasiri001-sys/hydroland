# W09 — native cooperation contracts

## Delivered

`/cooperation-contracts` implements the existing party-specific contract lifecycle with native fields, choices, private image preview, original PDF sharing and recorded signature/approval history. `documentId` and `organizationId` survive sign-in and route parameter changes.

The current center workspace supplies actual eligible centers. Draft creation uses the professional's registered email and the approved library source. An unknown creation response blocks repeat creation for the authenticated workspace lifetime, including closing and reopening the creation form. The server currently supplies no creation idempotency key, so none is invented.

Center/professional source fields are read-only. Only the documented `terms` object is saved with `expectedVersion` and `expectedContentHash`; invalid dates and unsaved terms prevent issuance. Source sync is explicit. Profile corrections link to `/account` and the coordinated `/center-business-profile?organizationId=...` native source route.

Each party signs with the server-provided account name. A center signature requires the actual selected PNG/JPEG bytes and a separate seal-authority acknowledgement. A professional sends no center-seal fields. The selected image is private memory only; the picker cache copy is removed, and backgrounding clears the image and both acknowledgements. Late picker results after logout are discarded and their cache copy erased.

Issue/sync/sign/decision requests retain the documented exact revision pins. A preflight compares current capabilities, signatures and source state as well as content hash; changed decisions are not replayed silently. Owner approval, return, reject and comments are offered only through the current server capabilities. Returning a contract explicitly states that its previous version needs new party signatures.

Original logo/seal images use authenticated bytes and in-memory data URIs. Original PDF sharing checks the current version before and after fetching and removes the temporary native shared file. Recorded center seals remain separate from Hydroland administrative approval.

## Validation

- `node apps/mobile/scripts/product-cooperation.test.mjs`: **10/10 PASS**.
- Mobile TypeScript: **PASS**.
- Tests mount actual native routes/components and execute the repository's contract key, revision and value input domains with controlled service responses.
- Cases: uncertain creation; read-only party sources and terms-only revisions; invalid dates and unsaved issuance; source sync; real selected PNG bytes and independent seal consent; professional-only signature; background clearing; unchanged-hash stale signatures; return action; authenticated original seal/PDF cleanup; English field names and late picker/logout isolation.
- Test runtime uses the `Image` host component provided by shared harness commit `285c9ae`. It does not replace React, transport, identity or storage boundaries.

## Measurement boundary

All parties, documents and bytes in the feature test are synthetic. No real counterparty notification, signature, review, approval, publication, legal licence or operating acceptance was performed. Device rendering and integrated native builds are measured separately. The API authority and signing policies are unchanged.

## Source contracts

- `apps/api/src/document-forms/cooperation-contract.controller.ts`
- `apps/api/src/document-forms/cooperation-contract.service.ts`
- `apps/api/src/document-forms/cooperation-contract.domain.ts`
- `apps/api/src/document-forms/cooperation-center-seal.ts`
- `apps/web/src/hydroland-contracts.js`
