# W07 native catalog and platform administration

Date: 2026-11-29. Scope: the existing platform/provider commerce contracts. This checkpoint is not full HYD-82 acceptance, production publication, physical-device acceptance, or authority to execute a real financial transaction.

## Delivered

- `/store` exposes platform administration only for the currently active `ADMIN` role. Each private read and write rechecks the current account; server guards remain the authority. Provider catalogs retain their own server-resolved organization scope.
- Platform and provider product editors support descriptions, unique SKUs, variant families, sizes, colors, barcodes, categories, brands, scheduled sale prices, publication states and stock. Updates pin the original `updatedAt`. A provider variant gets its own request identity; a platform variant binds `variantOf`. Each new variant starts with zero stock and draft publication.
- Editing unrelated product content preserves the full precision of existing discount timestamps. Prices use the currency's decimal exponent. Client catalog payloads are checked against the actual API `catalogDetails`/`normalizeSale` functions in the isolated regression suite.
- CSV imports use a native private file picker, UTF-8 validation, a 2 MiB limit, strict quoted-field parsing, a 200-product limit, duplicate-column/SKU rejection, explicit publication opt-in, and a full product preview. Provider imports retain SAR scope. A pending import keeps the original request identity and exact body; same-frame taps and uncertain-response retries cannot silently create a new attempt. The existing backend transaction remains all-or-nothing.
- CSV exports use an explicit native share action, preserve price precision, escape spreadsheet formulas, and remove the temporary private copy. Catalog files, order reports and a blank template are available. Provider reports identify the center's own line values and the latest-200-row bound. Order value is not described as money collected.
- Platform orders support customer/reference/status/date filtering, original item details, CSV export and the existing reviewed state transitions. The server still requires verified collection for fulfillment and checkout reconciliation for cancellation/stock release.
- Platform feedback moderation pins its current revision. Trip/course/rental promotion forms bind the current source revision; course/trip base prices remain at their original sources. Rental publication and its base price are explicit fields.

## Source contracts

Web references: `apps/web/src/hydroland-store-admin.js`, `hydroland-store-provider.js`, `hydroland-product-catalog.js`, `hydroland-catalog-import.js`, `hydroland-activity-promotions.js`.

API references: `apps/api/src/store/store.controller.ts`, `store.service.ts`, `store-offerings.controller.ts`, `store-offerings.service.ts`, `product-catalog.ts`, `activity-promotions.controller.ts`, `activity-promotions.ts`, and `store-feedback.controller.ts`.

Native implementation: `apps/mobile/src/product-store-admin.tsx`, `product-store-catalog.tsx`, `product-store-catalog-model.ts`, `product-store-client.ts`, `product-store-files.ts`, `product-store-provider.tsx`, and the existing authenticated file helper.

## Verification

- `node apps/mobile/scripts/product-store-catalog.test.mjs`: **14/14 passed**. Real React components, an isolated loopback transport, controlled native file boundaries, and the repository's actual API input validators. Includes source precision, cross-role privacy, source revision pins, same-frame import double taps, lost responses, malformed files, exact currency handling and cache cleanup.
- `node apps/mobile/scripts/product-store.test.mjs`: **20/20 passed** after the provider editor extension. Includes the existing unified cart, checkout-source binding, stock/receipt/return handling, provider reports and account replacement.
- `npm run typecheck --workspace apps/mobile`: passed.
- No production catalog writes, payment operations, external communication or real-device acceptance occurred in these checks. Native simulator runs and release checks must reference the final integrated source, not this intermediate checkpoint alone.

## Remaining scope boundaries

Course-offer authoring, physical-asset/warehouse/procurement operations and full HYD-82 comparison acceptance have their own work items. Native parity with these existing store endpoints does not establish digital fulfillment, subscriptions, external sales-channel integrations, carrier contracts, financing terms, guest checkout or ambassador financial agreements.
