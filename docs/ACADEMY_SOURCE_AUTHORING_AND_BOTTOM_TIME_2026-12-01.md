# Academy source authoring and additional bottom time

Date: 1 December 2026
Status: implemented for review; connected acceptance and publication pending
Base: `0f306b4746e8c4de7ba42de957b2d211133df270`

## Problem and resulting behavior

The academy could copy an existing dive progression policy, but its structured source form could not author a new one. The native V2 profile also required `minimumOpenWaterMinutes: 0`, so a programme with an additional total bottom-time requirement could not be represented. Completion supplied zero aggregate minutes.

The source form now authors and edits the complete existing V2 contract: qualification depth and percentage, explicit time/gas alternatives, ordered qualifying dives and prerequisite skills, experience limits, daily limits and timezone. Values come from the reviewed programme source. New forms supply no agency-specific defaults. Non-diving sources retain zero dive totals and omit the progression policy.

An additional total uses the existing `requirements.minimumOpenWaterMinutes` field. Each qualifying dive must then carry explicit signed `bottomSeconds`, validated independently of its qualification measurements. The server credits only qualifying dives after all source-bound progression checks pass and compares total seconds with the required minutes multiplied by60. It does not infer bottom time from elapsed/submerged time, gas or experience dives, and does not divide the total into a per-dive quota.

## Review and compatibility

Every source change creates a new version and content hash. The existing independent author/reviewer decisions, enrollment/catalog pin, instructor credentials, attendance, document approvals and certificate evidence digest remain mandatory. A zero-total legacy source retains its normalized shape and hash; omitted bottom measurements remain compatible. Supplied malformed measurements are rejected even when no additional total is configured.

A new reviewed pinned document template version may include the optional scalar `bottomSeconds` column. Applied templates and signed records are not rewritten. The authorized source owner must define the measurement method and which training evidence qualifies for credit.

The generic form and evidence support do not adopt SSI standards, authorize a center/instructor, license content or issue an external certificate. The first requested course is SSI Open Water Diver; its existing library material, current edition, measurement definitions and operational authority still require matching and independent review.

## Validation and evidence limits

- API: focused core33, profile/adapter140 and progression/planner179 pass. Core/profile groups overlap and must not be added as distinct acceptance cases. API typecheck, lint and build pass; zero-total source hash compatibility is pinned.
- Structured source UI:12 Chromium cases pass with actual module CSS, Arabic/English value preservation, fresh authoring, copying/editing, explicit alternatives and390px overflow checks. These focused browser cases use isolated mocked API responses.
- Connected acceptance: a third academy browser journey creates a synthetic diving source through actual Nest/HTTP/PostgreSQL, obtains an independent decision, clones/edits it, and checks old-source immutability and unchanged native training/finance records. It is added and syntax checked; execution is pending CI.
- Native PostgreSQL evidence checks add seven source-total cases through the original template/create/submit/approve/sign workflow. Certificate HTTP checks add one-second-short recommendation and approval refusals with no certificate/audit writes. Actual execution is pending CI.

All fixtures and authority references are explicitly synthetic. No production learner, enrollment, attendance, skill, source approval, content right, meeting or certificate was created by this change.

## Release validation compatibility fix

A fresh API browser check exposed an existing feedback race in the admin agent console: routine background loading replaced the successful-save confirmation. Background reads now keep action feedback while still refreshing results and authorization. Fresh errors and explicit refresh remain visible. The deterministic Chromium regression reproduced the failure before the change and passed afterward; no fixture acceptance assertion or timeout was weakened.

Publication remains separate from implementation. Main750 was approved and merged; this new change requires its own review and explicit merge approval under the canonical architecture rule. The native iOS bootstrap investigation and physical-device/Zoom/operational acceptance retain their own evidence and status.

