# Native operational capability audit — 29 November 2026

Source examined: `089d5a21ca1b192500ac2ca9cf7507a1804707b0`, rechecked against `c6a8d00` before implementation. This is a source inventory, not a claim of device, production, or physical stock acceptance.

## What exists, and what still requires native implementation

| Area | Actual existing contract | Existing native coverage | Remaining capability and assignment |
|---|---|---|---|
| Asset passports | `/asset-passports/sources/:kind/:id`, issue/update/revoke; `/asset-passports/verify/:token` | No client for the namespace at the audited head | Scoped source reading, current version/digest issuance and update, reasoned revocation, token verification. `closure_inventory` owns `/asset-passports`. |
| Marine documents / readiness | `/marine-operations`: owned assets/trips, documents and access, review center, center/operations/platform decisions, maintenance, readiness, registration/status | W03 chooses an eligible vessel and displays trip readiness, but does not register or approve the source records | Owned marine assets and their documents, staged decisions and delegation, readiness, maintenance records and admin registration correction. `closure_inventory` owns these files. |
| Center equipment | `/center/me/equipment`: create, lookup, history, move, inspection | W07 handles rental handover/return and damage claims; it does not register a center asset or submit its inspection | Registration, current-row movements, REVIEW/FAIL inspection, history, passport link. `mobile_completion` owns `/center-equipment`. A center does not award PASS. |
| Central equipment / serialized stocktake | `/trips/admin/equipment`, `/trips/admin/inventory-stocktakes` | No namespace client at the audited head | Central registration/code/tag/movements, reviewer inspection, stocktake start/scan/summary/complete and explicit sharing. Separate ADMIN/reviewer modes under equipment. |
| Maintenance work orders | `/maintenance/organizations`, `/organizations/:org/maintenance/workspace`, orders and plans | W03 consumes readiness. W07 repair costs and claims are financial records, not this maintenance lifecycle | Request, independent approval, schedule with independent technician/inspector, parts and return reconciliation, execution, inspection, close/reopen, preventive plans; original source evidence and current revision. `mobile_completion` owns `/maintenance`. |
| Warehouse location register | `/admin/warehouse-locations`: list/detail/create/edit/archive/restore | No native client | Owner-only register, cursor list, immutable code, expected revision and confirmed transitions. Registration is not operational clearance or stock evidence. `mobile_completion` owns a warehouse tab. |
| Warehouse decisions / custody | `/warehouse/workspace`, request detail, purchase/count/issue/transfer/return, review/recommend/finalize, receiving, posting and custody acknowledgement | W07 has **store-provider** locations/counts/transfers/shipment; that is a different ledger | Original warehouse requests, distinct current department authorities, digest-bound decisions, approved purchase receipts, stock lots, issue posting, custodian acknowledgement, movement receipts. `mobile_completion` owns `/warehouse`. |
| Real organization procurement F08 | `/organizations/:org/procurement`: workspace, orders, source drafts, fourteen action routes | W04 already implements supplier/contract/source documents, creation and the recommendation/approval/invoice/receipt/settlement/recovery/final acceptance flows | Keep this existing route. Do not implement a second procurement ledger. |
| Procurement laboratory | `/procurement-lab`: workspace/contract, exchange validation, integration profile/check, simulation sessions/actions | No native client | Actual laboratory/integration capability, explicitly simulated financial records. Profile/check does not prove real settlement. Root owns this separate route. |
| Legacy logistics and procurement pages | `hydroland-logistics.js`, `hydroland-procurement.js` contain pending-connection text and disabled actions, with no API calls | No native copy | These shells are not implemented capabilities. Real store fulfillment and warehouse/procurement contracts above are the operational sources; do not copy disabled UI and count it as completion. |

## Source boundaries

Center equipment: `organizations/center-equipment-management.service.ts`, `organizations/dive-center-portal.service.ts`; central equipment/stocktake: `trips/equipment-inventory.controller.ts`, `equipment-inspection.controller.ts`, `inventory-stocktake.controller.ts` and their services.

Maintenance: `facilities-maintenance/maintenance-work-order.controller.ts`, `.service.ts`, `.domain.ts`, `.sources.ts`. The server returns action capabilities and rechecks membership, original parts, source documents, independent people, calendar conflicts, and current revision in the mutation transaction.

Warehouse: `inventory/warehouse-decisions.controller.ts`, `.service.ts`, `warehouse-receiving.service.ts`, `warehouse-movements.ts`, `inventory-issue-ledger.service.ts`, `warehouse-custody.controller.ts`; location register: `warehouse-location.controller.ts`, `.service.ts`, `.domain.ts`. The warehouse workspace returns role flags and per-request action capabilities; a generic ADMIN role is not a replacement for current department appointments.

Existing native overlap: `product-center-operations-client.ts`, `product-center-trips.tsx`, `product-center-admin-calendar.tsx`, `product-store-provider.tsx`, `product-store-rentals.tsx`, `product-organization-procurement.tsx`, `product-organization-documents.tsx`. W07 provider inventory is under `/store/provider/inventory`, never `/warehouse`.

## Verification requirements for the new native paths

Use React rendering with isolated HTTP contracts plus checked-in API parsers/services for high-impact rejection paths. Verify current account scope, hidden unauthorized actions, independent reviewer restrictions, revision/digest pinning, strict typed source selections, foreground confirmation, and a locked uncertain write. No fixtures may create a real case, movement, delivery, receipt, supplier transaction, maintenance approval, or outgoing share.

Simulator screenshots establish native presentation only. Physical assets, inspected condition, actual stock counts, real delivery, physical-device testing, store signing, and live provider acceptance remain separate evidence requirements.
