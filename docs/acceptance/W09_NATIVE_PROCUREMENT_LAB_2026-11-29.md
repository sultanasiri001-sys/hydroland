# Native procurement lab and integration preparation

Date: 2026-11-29. Route: `/procurement-lab`, optional `sessionId` and `view=SIMULATION|INTEGRATION`.

This checkpoint implements the existing isolated F08 lab in the native application. It does not execute real procurement, create a real organization, approve an invoice, post money, grant representative acceptance, or close the project.

## Existing contracts and delivered behavior

The source contracts are `apps/api/src/procurement-lab/procurement-lab.controller.ts`, `procurement-lab.domain.ts`, `procurement-lab.service.ts`, `procurement-api.service.ts`, `procurement-api-contract.ts`, `procurement-api-transport.ts` and the existing web `hydroland-procurement-lab.js`.

- The actual administrative platform owner remains the server-enforced actor. Selecting a simulated maker, recommender, owner, accountant, receiver, treasurer or acceptor only chooses a role inside the lab. No actual actor identifier or business role is supplied by the client.
- Saved sessions are loaded and checked for the original synthetic scope, revision, digest, financial/external-effect boundaries and `SIMULATION_ONLY` acceptance. A response claiming real financial effects, representative acceptance or global closure is rejected.
- New experiments use editable synthetic lines with explicit prices, tax amounts and reasons. The UI supports up to 20 lines; the existing bounded API remains authoritative. A creation with an uncertain response retains its exact request identity and body.
- All 14 action types are implemented: recommendation, owner decision, invoice, receipt, receipt acceptance, settlement preparation/decision/confirmation, cancellation, reversal, recovery preparation/decision/confirmation and final simulation acceptance. Each action pins the original revision and digest. Invoice lines, quantities, amounts and acceptance digests come from the current saved simulation, not a second independently editable source.
- Displayed quantities, simulated settlement/recovery totals, history and acceptance remain labeled as simulation. Reversal invalidates a previous completion acceptance until the new evidence is accepted.
- Integration preparation accepts an endpoint and a registered server credential reference. There is no secret-entry field. Saving an integration does not connect to a provider. A separate explicit check uses the saved revision and configuration hash, is disabled for unsaved edits or missing settings, and only reads provider capability metadata. Actual server SSRF, destination binding and credentials remain in the existing API transport.
- A current connection check expires after 15 minutes, including while the screen remains open. It does not enable business exchange.
- The exchange contract and its four examples can be shared explicitly as private JSON. Message validation is `VALIDATION_ONLY` with `businessEffects=false`; editing or backgrounding the screen invalidates a late result. Even a message specifying `LIVE` is only checked, not executed.

## Verification

`node apps/mobile/scripts/product-procurement-lab.test.mjs`: **11/11 passed**. The suite runs real React components and the repository's actual `createLabState`, `applyLabAction`, `labActions`, `labProjection`, purchase-line and exchange-message validators behind controlled loopback fixtures.

The complete domain scenario covers every action type, partial receipts, exact invoices, independent simulated roles, settlement, reversal, recovery and acceptance invalidation. Negative checks cover wrong roles, stale evidence digests, invalid taxes, unexpected business-effect claims, duplicate taps, lost responses, expired connection checks, unsaved integration changes and late validation responses.

`npm run typecheck --workspace apps/mobile`: passed. No PostgreSQL server, real provider capability call, production write, financial action or real-person acceptance was used in this verification. Final native runtime evidence must use the integrated release head.

O09/F08 owner acceptance and any real supplier integration still require their own original acceptance evidence. This technical lab checkpoint does not substitute for them.
