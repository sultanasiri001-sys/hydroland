# Native center, organization, training, participation and HR workflows

Date: 2026-11-29. This implementation extends the product routes described in `MOBILE_PRODUCT_D05_TECHNICAL_ACCEPTANCE_2026-11-27.md`.

## Implemented routes

| Route | Native operations | Authority and evidence boundary |
| --- | --- | --- |
| `/center` | Center overview; trip draft, publishing and lifecycle; bookings and customers; staff invitations, assignments and compensation; safety assessment and incidents; crew source proposals, independent approval and personal response; whole-roster return accountability. Administration adds calendar, resource reservations, current readiness and clearance, weather review, central safety review, price/location and completion. | Session and authority are revalidated; source revisions, state tokens and request IDs are included wherever the server contract supports them. No source qualification, attendance, operational decision or external distress is generated automatically. |
| `/organization` | Membership invitation response, registration, organization records, group booking and participant names, original prepayment quote and payment refresh, financial profile and mandates, procurement lifecycle and typed supplier/contract/evidence draft preparation. Reviewers can decide pending organizations with self-review excluded. | Payment binds the original organization quote; opening/returning from checkout does not imply payment. Procurement decisions use offered capabilities, current digest/revision and linked source versions. General document review and original attachments use `/documents`. |
| `/center-training` | Instructor assignment and transfer, session scheduling and lifecycle, source-based program standard editor, fixed progression requirements, certificate review, reconsideration and revocation. | Independent review and completion readiness remain server-controlled. Internal outcomes do not imply external agency certification. |
| `/participation` | Actual participant/guardian consent and withdrawal; case creation, current policy/identity replacement, guardian/medical linking and independent eligibility review. Native editors cover policy, identity, guardian authority and medical source, including mandatory original PDF and separate submit/approve/sign/revoke. | Private source access stays in participation APIs. Source administrative signatures are separate from personal consent and activity eligibility. The client binds evidence to current subject/service/identity hashes and preserves source outcome without making a clinical decision. |
| `/people` | Staffing initialization, verified-account linking or pending-account creation, appointment review/approval/rejection/cancellation, scoped employee approval delegation, HR control proposals and decisions, explicit temporary owner-review setting, versioned employment-contract drafts, original HR source checks. | Only current server capabilities expose decisions. Contract drafts retain employee, template and prior snapshot bindings; automatic source values are immutable. HR reference matches do not establish commencement, attendance, return to work or operational closure. |

## HR source integration

`/people` accepts `employmentId`, or `organizationId` + `documentId` + `templateId`. A document-only link is also supported; its actual organization/template is read under the authenticated document API. Supplied scope parameters must match before display.

`HrDocumentSource` in `apps/mobile/src/product-hr-sources.tsx` can also be embedded with `{ organizationId, template, document?, payload?, onReferences? }`. It supports `HR-APPOINTMENT-RECORD`, `HR-COMMENCEMENT`, `HR-ATTENDANCE-SUMMARY` and `HR-LEAVE-RETURN`. The optional callback copies only user-selected canonical references into a draft. It neither creates a document nor approves an employment action.

Source result checks verify the organization, template ID/code/version, saved document ID/version or unsaved-preview kind, subject references, read-only scope, and explicit negative operational-closure and commencement/return flags. Candidate selectors use the actual paged source records; leave selection is bound to the same employee as attendance.

## Local validation

The following suites use the real React/TypeScript components, API client and session code with an authenticated loopback fixture. Native operating-system boundaries are explicit test doubles. They do not contact production or providers.

| Script in `apps/mobile/scripts` | Passing cases |
| --- | ---: |
| `product-center-training-ui.test.mjs` | 13 |
| `product-organization-ui.test.mjs` | 13 |
| `product-organization-documents.test.mjs` | 6 |
| `product-center-operations-ui.test.mjs` | 13 |
| `product-center-participation-ui.test.mjs` | 10 |
| `product-center-admin-ui.test.mjs` | 11 |
| `product-organization-review-ui.test.mjs` | 3 |
| `product-hr-ui.test.mjs` | 14 |
| Total | 83 |

`tsc --noEmit -p apps/mobile/tsconfig.json` passed after the HR addition. The center-operation suite was rerun after sharing the trip editor and lifecycle controls with administration. Other completed suites were run with their corresponding changes; the root integration pipeline owns the combined final run.

Coverage includes unsupported roles, withdrawn roles and signed-out late responses; source and revision binding; original consent wording and actual signer controls; failed/partial safety items; stale forecast rejection; explicit provider-fetch intent; complete resource and return rosters; missing actual source inputs; exact backend parsers for all four participation source types, procurement contract terms and training progression; conflict retention; duplicate-submit suppression; unknown document-save recovery; explicit delegation; immutable contract source values; and rejection of false HR closure claims.

## Limits of this evidence

These are implementation and local automated-test results. They do not establish physical-device acceptance, real human decisions, clinical/regulatory acceptance, operational attendance or commencement, live provider execution, bank execution, or production deployment. Native screenshot and build integration are maintained by the shared acceptance owner.

Some existing administration APIs (organization decisions, price/location, safety review, resources and legacy administrative booking decisions) do not accept expected-state tokens. The client follows the actual contract, requires explicit action, disables resubmission until a fresh read and retains failures; current authorization and operational validation remain server responsibilities.

No production writes, provider calls, tracker status edits or changes to `OWNER_CLOSED` were performed by these implementation tests. The 77 original acceptance criteria and 90 follow-up actions remain separate denominators.
