# Native provider course offers

`/provider-courses` completes the course-offer part of the existing provider
store workspace. Optional `courseId` opens an offer in the current provider's
catalog. `/center-training` links to it. The source selects the active center
from the authenticated account's active DIVE_CENTER role and OWNER/ADMIN
membership; the mobile screen does not submit a provider identity or switch
to an arbitrary organization from a URL.

The implementation reads `GET /store/provider/catalog` and uses the existing
`StoreOfferingsController` and `StoreOfferingsService` contracts for course
creation, revision-bound editing, state changes and deletion. The native form
contains the program code, title, description, location, zoned start/end,
capacity, SAR price, publication state and optional sale price/period. It sends
the actual strict source fields with either `requestId` or `expectedUpdatedAt`.
Sale normalization is the source's `activity-promotions.ts` contract.

Important source behavior remains visible:

- Publishing makes enrollment available under the current booking policy;
  training completion and certificate approval retain their separate records.
- Catalog enrollment counts include cancelled records. The server separately
  checks non-cancelled enrollments before allowing schedule/program/location
  changes or reducing capacity. The screen does not mislabel the catalog count
  as active enrollment or infer those permissions from it.
- Offers whose start time passed cannot be republished or edited through the
  store. Their state can still be managed under the existing contract.
- Deletion requires a separate explicit confirmation, an unpublished offer
  and no enrollment history. State changes preserve earlier enrollments.
- Sale prices retain their base-price relationship and time bounds. A sale tied
  to an old base price is shown as inactive and requires explicit review before
  saving. Disabling a saved sale sends the explicit null sale fields.
- A fresh catalog read and current session check precede a command; source
  organization and revision must match. Changed authority or an editor closed
  during the read prevents a late write. Conflicts preserve input and require
  another read; commands are not automatically replayed.

Files: `product-provider-courses-client.ts`, `product-provider-courses.tsx`,
`app/provider-courses.tsx`, and the training link.

`node apps/mobile/scripts/product-provider-courses-ui.test.mjs`: **13/13 passed**.
The real mobile React/API/session suite covers source scope, numeric and zoned
date validation, explicit sales, strict source parsing through the actual
`StoreOfferingsService.saveCourse` with an in-memory transaction, publication,
preserved enrollments, deletion limits, concurrent updates, closed-editor
preflights, withdrawn roles and logout. TypeScript validation passed.

Tests used synthetic loopback data with **zero production writes or external
provider calls**. They establish implementation behavior, not physical-device,
actual seller/owner or complete W05/W07 operational acceptance. Shared store
product catalog, variants, imports and platform administration are maintained
separately by the integration branch.
