# W09 — Native campaign preparation and attributed facts

The `/marketing` administrative workspace implements campaign drafts, edits, archive/restore and history; source template installation; native content/data-rights and budget document forms; preparation, owner decision and revocation; publication/measurement evidence drafts, recording and archive; evidence linking; and per-window measures. It does not connect or execute external publishing or spending.

## Contracts and safeguards

- Source forms use the actual API template definitions read from the service. Campaign ID, revision, digest and channel scope are fixed from the current source binding. Budget account/currency come from actual eligible accounts. UTC validity and tax/no-spend rules are checked before saving. Document saves remain drafts and proceed through the existing independent document review workflow.
- Preparation commands pin lifecycle revision/digest, draft revision/digest and both original source versions/hashes. Decisions pin the displayed readiness hash. Identical requests retain their UUID; uncertain creation retries freeze their original input/body/key. Inconsistent parallel reads block actions until refreshed.
- Evidence uses real selectable proof documents and publication references scoped to the campaign. A separate explicit action changes a fact from DRAFT to RECORDED. It does not establish external provider verification. Analytics needs explicit integer counts and a valid window; a missing number is never silently converted to zero. Linking an analytics record requires its publication record in the same set.
- Metrics remain per-window, overlapping windows are not summed, and missing execution/revenue sources do not turn into invented spend or ROI. Expiry, authority, document review, source integrity and approval gates remain on the server.

## Verification

- Mobile TypeScript: PASS.
- `node scripts/product-marketing.test.mjs`: **13/13 PASS**.
- Existing native documents suite after adding optional fixed source values/validation: **15/15 PASS**.

The marketing tests mount actual native React trees and execute the repository's campaign draft, lifecycle, source, document and operational-evidence validators. Feature HTTP/file boundaries are controlled. Tests cover identical replay, pinned provenance, tax/no-spend validation, confirmed template installation, all preparation pins, readiness decisions, mixed-read rejection, separate evidence recording, analytics scope/counts, evidence link prerequisites, unavailable aggregate/ROI, role restriction and logout isolation. They do not produce real permission documents, a human approval, provider publication, external spend or independent verification.

Root owns shared navigation and combined CI/device evidence. This checkpoint does not claim the remaining W09 administrative/legal workspaces are complete.
