# W07 — native commerce implementation and local verification

Source baseline: `751230beee03e00fd77141b088969c49d7a7e624`.

## Existing contracts, native screens

`/store` supplies native forms for goods, trip, course and equipment-rental offers, a mixed cart, original-source payments, customer receipts/returns, provider inventory and fulfillment, rental handover/return/damage review, and loyalty redemption. It does not create a second stock system, payment ledger or refund policy.

The mixed cart sends the original IDs, displayed minor-unit prices, quantities/seats and canonical rental dates. The actual rental catalog exposes `priceMinor` directly. Dates explicitly entered in Saudi time are converted to UTC; impossible dates, unavailable prices, invalid stock and applicable capacity constraints are rejected. Up to 50 distinct offers are supported. Unclassified service products are not converted into goods; course/trip services retain their own contracts.

A synchronous guard and retained request reference preserve one immutable mixed-cart request during double tap or an uncertain response. Recovery submits the same request and payload. A created unified order is a grouping of native sources, not a financial receipt. No creation action sends a payment request.

Payment controls allow only canonical API routes matching the original source kind and ID. Quotes must match the authenticated customer, source, amount, currency and supported policy version; goods/rentals also bind the original supplying organization. The accepted hash is sent to the original checkout endpoint with its stable source key. HTTPS provider links are opened only after another identity check. Returning to the app refreshes the server record; returning from a provider is never treated as proof of collection.

Provider product edits carry the server revision and preserve existing catalog details when those details were not edited. Inventory counts carry the exact displayed expected balance. Transfers use discovered source/destination locations and current stock. Fulfillment carries its revision. Goods receipt/return actions use original item/delivery IDs, quantity bounds, separate occurrence UUIDs, actual receipt time and the existing enumerated reasons. Return remedy review and the physical receipt remain separate.

Rental actions use the existing personal/admin contracts. Handover and return record the specific asset code and observed condition. Damage claims accept an original PDF up to 10 MB; the picker copy is checked for PDF content, scoped to the active identity and deleted after use. The server validates the complete PDF and damage provenance. Renters can accept/dispute; independent center review uses its separate API. These actions do not by themselves charge the renter.

Loyalty reservations bind the current held-point and cash quote with one request key. Pending reservations are displayed before another reservation. A cash-bearing reservation in `AWAITING_PAYMENT` remains pending financial reconciliation. Only a zero-cash held reservation exposes the customer's completion action.

## Executed verification

**20/20 native React + isolated HTTP scenarios passed**, together with mobile TypeScript. Coverage includes:

1. Guest/public versus private access.
2. Mixed four-source cart and exact rental/catalog shape.
3. Same-frame double tap and lost-response recovery.
4. Original quote mismatch and foreign action rejection.
5. Original-source checkout and provider-return refresh.
6. Server-bound inventory count/transfer and product revision.
7. Separate goods receipt/return occurrence identities.
8. Rental extension without client approval.
9. Invalid PDF and identity-change picker cleanup.
10. Loyalty cash/points quote and no premature completion.
11. Private state removal after session replacement.
12. Arabic/English product labels.
13. Correcting a definitively rejected cart while retaining the same identity after an unknown response.
14. Removing receipt/return controls once the source quantity is exhausted.
15. Repeated read-only report filtering without locking the form as a financial write.

Commands:

```sh
node apps/mobile/scripts/product-store.test.mjs
npm run typecheck --workspace=@hydroland/mobile
```

These tests run the actual React screen components against synthetic loopback contracts. They do not constitute a real customer transaction, provider settlement, physical-device acceptance, store signing or production authorization. Integration CI and Android/iOS evidence must be attached to the final source revision before technical acceptance is recorded. Existing server commerce/stock/damage/loyalty acceptance gates remain required.
