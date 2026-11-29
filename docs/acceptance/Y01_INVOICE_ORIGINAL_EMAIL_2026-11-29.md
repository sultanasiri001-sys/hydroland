# Y01 — original invoice PDF in customer email

## Delivered behavior

An invoice email now attaches the existing seller PDF from
`AccountInvoiceDocument` as `invoice.pdf`. The worker rechecks the current buyer,
seller, buyer organization, source and invoice number, PDF signature, 5,000,000
byte limit and SHA-256 digest. It reads the same original used by the native
invoice download. It never generates a substitute invoice or exposes a public
document URL. The existing authenticated invoice link remains in the message.

For an organizational trip invoice, the seller number and document digest come
from the original finalization record. The platform-unique native invoice number
is intentionally different and does not replace the seller's number. The worker
holds the existing account, buyer-authority, source, invoice and original locks,
and the finalization record lock, through the checked transport request.

| Queue state | Meaning and next step |
| --- | --- |
| `INVOICE_PENDING` | Eligible for the attachment-aware worker; all existing consent, recipient, budget and source checks still apply. |
| `WAITING_DOCUMENT` | The original has not been supplied. Recheck after one minute; no transport request or budget reservation. |
| `WAITING_INVOICE` | A native draft or unissued organizational invoice remains pending issuance. No transport request or budget reservation. |
| `REVIEW_REQUIRED` | Original/identity integrity changed, a prior link-only attempt has no frozen digest, the recipient changed, or the provider retry window expired. No automatic new key or replacement send. |
| `SUPPRESSED` | The source or current buyer is no longer eligible, or email consent was withdrawn. |
| `PROVIDER_ACCEPTED` | The provider accepted the existing notice identity. This alone does not prove inbox delivery. |

The immutable document digest is bound to the existing queue record and durable
budget reservation before transport. Retry uses the same PDF bytes, recipient,
message body and `hydroland-customer/<notice-id>` key. The existing 23-hour retry
limit, finite monthly budget, verified email, trial restriction, consent/quiet
hours and delivery reconciliation remain in force. Booking emails do not accept
an invoice attachment.

## Upgrade behavior

Migration `20261129073000_customer_invoice_email_original` adds one nullable
digest column. Its trigger routes invoice `PENDING` states to `INVOICE_PENDING`,
including existing pending invoices, so older link-only workers cannot claim
them during a rolling deployment. Booking states, previous recipients, attempt
history, provider IDs, accepted/delivered records and budgets are preserved.
The migration sends no messages and does not create new queue identities.

A pending invoice with a pre-upgrade transport attempt and no stored document
digest moves to `REVIEW_REQUIRED`. Reusing its old key with a new attachment
would change the provider payload, so it is not automatically retried. An older
worker deployed after this migration leaves invoice work pending; it cannot
resume link-only sends. Restore an attachment-aware worker to process it.

## Verification

Local verification used Node 24.22.3, TypeScript 5.9.3, Prisma 6.19.3 and isolated
PostgreSQL 16.16. These are working-tree support results based on
`751230beee03e00fd77141b088969c49d7a7e624`; the required GitHub validation on
Node 22 remains a separate release gate.

| Executed check | Observed result |
| --- | --- |
| API TypeScript compile and changed-source ESLint | PASS; no errors or warnings. |
| `customer-invoice-original-email-db-e2e.mjs` | 12/12 native PostgreSQL and loopback-HTTP groups PASS: missing/late original, exact bytes and digest, concurrent retry, changed original, six integrity failures, foreign buyer, void/draft/issued lifecycle, legacy attempt, expiry, changed recipient, native-source locking and transport rejection. |
| Existing `customer-notice-email-db-e2e.mjs` | PASS; booking behavior, original PDF, authenticated link, recipient isolation, trial restriction, concurrent workers, finite budget and replay. |
| Existing `organization-invoice-notice-db.cjs` | PASS; draft deferral, accountant finalization, exact organizational original, original-less legacy invoice wait/resume, immutable notice identity and replay. |
| Existing `customer-email-delivery-db-e2e.mjs` | PASS; a matched recipient/provider receipt records one delivery audit despite concurrent reconciliation. |
| Existing `customer-channels-http-db-e2e.mjs` | 16/16 native HTTP/PostgreSQL groups PASS; consent, quiet hours, source locking, account/device withdrawal and channel boundaries remain valid. |
| Migration against synthetic pending records in three isolated databases | PASS; invoice routing changed while booking state, attempt time/count and absent legacy digest were preserved. |

These suites overlap and their counts are not an independent total. All people,
PDFs, accounts and transactions were synthetic, and all email requests went to a
loopback HTTP fixture. No real messages, provider charges or production writes
were made. Inbox receipt and operational acceptance still require an authorized
real recipient and independently observed delivery.

The existing API workflow now runs the new attachment test and applies the
migration in its customer-email and organization-invoice databases. The local
checks can be replayed after generating the Prisma client, compiling the API,
and preparing those disposable databases with the same workflow migrations.

## Provider contract

The existing Resend transport sends a base64 `content`, `filename` and
`content_type` in the attachment object. Its fixed invoice limit is below the
provider's documented encoded-email limit. The unchanged idempotency key and
retry window follow the provider's 24-hour deduplication behavior:

- [Resend attachment request shape](https://github.com/resend/resend-node/blob/canary/src/emails/interfaces/create-email-options.interface.ts)
- [Resend idempotency keys](https://resend.com/docs/dashboard/emails/idempotency-keys)
