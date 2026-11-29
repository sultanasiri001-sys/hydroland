# Native center business profile

`/center-business-profile?organizationId=<actual organization ID>` reads the
current memberships from `/organizations/mine`. Only active OWNER/ADMIN
memberships for DIVE_CENTER organizations appear. The route requires an active
DIVE_CENTER account role. An unknown or foreign `organizationId` never silently
opens another center for editing. `/center` links to the profile list, and the
native cooperation-contract workspace can link directly to the original party.

The typed form edits only the six fields in the existing web workspace
`hydroland-center-business-profile.js`: display name, legal name, registration
number, address, training membership reference and region. It uses
`PATCH /center/:id/business-profile`, with the current `expectedUpdatedAt`.
`DiveCenterPortalService.updateBusinessProfile` remains the source of authority,
normalization, membership checks, independent review state and audit recording.

The screen supports ACTIVE, PENDING_REVIEW and REJECTED source states. A saved
correction to a rejected profile returns it to pending independent review; the
owner cannot approve their own center. Suspended and archived profiles have no
edit control. Platform status is not represented as issuer licence verification.

A fresh membership and revision read precedes each update. Withdrawn membership
clears the private profile; a changed source retains entered values and requires
another read. Switching centers during the final read prevents a late write.
Responses cannot falsely promote the center to ACTIVE approval.

`node apps/mobile/scripts/product-center-business-profile-ui.test.mjs`:
**9/9 passed**. Tests use the real mobile React/API/session code and synthetic
loopback responses. They also run the actual backend update method with an
**in-memory ORM substitute**, not PostgreSQL, to verify strict fields, region
normalization and rejected-to-pending behavior. TypeScript validation passed.
There were zero production writes. These are implementation checks and do not
constitute actual owner approval, issuer verification or device acceptance.
