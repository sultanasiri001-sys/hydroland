import { Prisma } from '@prisma/client';
import { createHash } from 'node:crypto';
import { InvoiceRow } from '../payments/account-invoice-register';

export type InvoiceEmailDocument = { bytes: Buffer; sha256: string };
type DocumentReadiness = { state: 'WAITING_DOCUMENT' | 'REVIEW_REQUIRED' }
  | { state: 'READY'; document: InvoiceEmailDocument };
type NativeInvoiceNumber = { number: string; documentSha256?: string | null; sellerId?: string | null; buyerOrganizationId?: string | null };

/** Read the seller's immutable original; the caller rechecks buyer access and holds the native invoice locks. */
export async function customerInvoiceDocument(tx: Prisma.TransactionClient, invoice: InvoiceRow): Promise<DocumentReadiness> {
  const [original] = await tx.$queryRaw<Array<{
    sellerId: string; buyerOrganizationId: string | null; number: string; sha256: string;
    content: Uint8Array | null; byteSize: number;
  }>>`SELECT "sellerId", "buyerOrganizationId", number, sha256, octet_length(content) AS "byteSize",
    CASE WHEN octet_length(content) BETWEEN 5 AND 5000000 THEN content ELSE NULL END AS content
    FROM "AccountInvoiceDocument" WHERE "sourceType"=${invoice.sourceType} AND "sourceId"=${invoice.sourceId}`;
  if (!original) return { state: 'WAITING_DOCUMENT' };
  if (!invoice.isPurchase || !invoice.hasDocument || !invoice.sellerId || original.sellerId !== invoice.sellerId
    || original.buyerOrganizationId !== invoice.buyerOrganizationId || original.number !== invoice.number
    || !original.content || !/^[a-f0-9]{64}$/.test(original.sha256)) return { state: 'REVIEW_REQUIRED' };

  // The register intentionally prefers the original's number. Also compare the
  // issued native number so a corrupted original cannot hide a source mismatch.
  if (invoice.sourceType === 'TRIP_PAYMENT') {
    await tx.$queryRaw`SELECT id FROM "OrganizationBookingInvoiceFinalization" WHERE "paymentId"=${invoice.sourceId} FOR SHARE`;
  }
  const native = invoice.sourceType === 'TRIP_PAYMENT'
    ? await tx.$queryRaw<NativeInvoiceNumber[]>`
        SELECT COALESCE(f.number,i.number) AS number, f."documentSha256", f."sellerId", f."buyerOrganizationId"
        FROM "Invoice" i LEFT JOIN "OrganizationBookingInvoiceFinalization" f
          ON f."paymentId"=i."paymentId"::text AND f."invoiceId"=i.id::text WHERE i."paymentId"::text=${invoice.sourceId}`
    : invoice.sourceType === 'STORE_ORDER'
      ? await tx.$queryRaw<NativeInvoiceNumber[]>`SELECT i.number FROM "StoreInvoice" i
          JOIN "StorePayment" p ON p.id=i."paymentId" WHERE p."orderId"::text=${invoice.sourceId}`
      : [];
  if (native.length > 1 || native.length === 1 && native[0].number !== original.number) return { state: 'REVIEW_REQUIRED' };
  // A finalized organization invoice deliberately retains a platform-unique
  // native number; its seller number and PDF digest come from the finalization.
  const finalized = native[0];
  if (finalized?.documentSha256 != null
    && (finalized.documentSha256 !== original.sha256 || finalized.sellerId !== original.sellerId
      || finalized.buyerOrganizationId !== original.buyerOrganizationId)) return { state: 'REVIEW_REQUIRED' };
  const bytes = Buffer.from(original.content);
  if (bytes.length !== original.byteSize || bytes.subarray(0, 5).toString('ascii') !== '%PDF-'
    || createHash('sha256').update(bytes).digest('hex') !== original.sha256) return { state: 'REVIEW_REQUIRED' };
  return { state: 'READY', document: { bytes, sha256: original.sha256 } };
}
