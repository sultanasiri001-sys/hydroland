'use strict';

const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const status = code => error => error.getStatus?.() === code;

// Called by the disposable PostgreSQL B12 suite with its synthetic, independently
// approved source. No provider, bank receipt or invoice issuance is performed here.
module.exports = async ({ db, entitlements, f, requester, foreign, unit, otherUnit, center, otherCenter, financeAccount }) => {
  const statement = { transferReference:'SYNTHETIC-STATEMENT', beneficiaryOrganizationId:center.id,
    settlementEntryId:f.settlement.id, invoiceNumber:f.finalization.number, amountMinor:9000, currency:'SAR' };
  const compare = (fields = {}, actor = requester.id, centerId = unit.id) =>
    entitlements.compareTransfer(actor, centerId, f.booking.id, { ...statement, ...fields });
  const counts = () => Promise.all([db.financeEntry.count(), db.financeApproval.count(), db.auditEvent.count(),
    db.centerServiceTransferReceipt.count(), db.organizationBookingInvoiceFinalization.count(), db.accountInvoiceDocument.count(),
    db.invoice.count(), db.customerNoticeEmail.count()]);
  const before = await counts();
  assert.notEqual(f.invoice.number, f.finalization.number, 'Platform-internal and original seller numbers must differ in this fixture');
  const matched = await compare();
  assert.equal(matched.comparison, 'DETAILS_MATCH');
  assert.equal(matched.expected.invoiceNumber, f.finalization.number);
  assert.deepEqual(matched.differences, []);
  assert.equal(matched.transferReferenceVerified, false);
  assert.equal(matched.bankReceiptVerified, false);
  assert.equal(matched.financialActionExecuted, false);
  const anotherReference = await compare({transferReference:'UNVERIFIED-DIFFERENT-REFERENCE'});
  assert.equal(anotherReference.comparison,'DETAILS_MATCH');
  assert.equal(anotherReference.transferReference,'UNVERIFIED-DIFFERENT-REFERENCE');
  assert.equal(anotherReference.transferReferenceVerified,false);
  assert.equal(anotherReference.bankReceiptVerified,false);
  for (const [key, value] of Object.entries({ invoiceNumber:f.invoice.number, amountMinor:10000, currency:'USD',
    beneficiaryOrganizationId:otherCenter.id, settlementEntryId:randomUUID() })) {
    const changed = await compare({ [key]:value });
    assert.equal(changed.comparison, 'MISMATCH'); assert.deepEqual(changed.differences, [key]);
  }
  await assert.rejects(compare({}, foreign.id));
  await assert.rejects(compare({}, foreign.id, otherUnit.id), status(404));
  await assert.rejects(compare({ amountMinor:0 }), status(400));
  await assert.rejects(compare({ bankReceiptVerified:true }), status(400));
  assert.deepEqual(await counts(), before, 'Read-only comparisons may not create ledger, invoice, notice or receipt records');
  console.log('PASS comparison uses finalized seller number, selected center and approved net without writes');

  const approval = await db.financeApproval.findFirstOrThrow({where:{financeEntryId:f.settlement.id}});
  const prepared = await db.auditEvent.findFirstOrThrow({where:{resourceId:f.settlement.id,action:'CENTER_SERVICE_SETTLEMENT_PREPARED'}});
  const probes = [
    ['invoice', f.invoice, { status:'DRAFT' }], ['invoice', f.invoice, { status:'VOID' }],
    ['invoice', f.invoice, { contractSnapshot:{ stale:true } }],
    ['accountInvoiceDocument', f.invoiceDocument, { sellerId:otherCenter.id }],
    ['accountInvoiceDocument', f.invoiceDocument, { buyerOrganizationId:null }],
    ['accountInvoiceDocument', f.invoiceDocument, { content:Buffer.from('%PDF-corrupt-original') }],
    ['organizationBookingInvoiceFinalization', f.finalization, { number:'OTHER-SELLER-NUMBER' }],
    ['organizationBookingInvoiceFinalization', f.finalization, { buyerOrganizationId:otherCenter.id }],
    ['organizationBookingInvoiceFinalization', f.finalization, { documentSha256:'0'.repeat(64) }],
    ['organizationBookingInvoiceFinalization', f.finalization, { contractHash:'0'.repeat(64) }],
    ['commerceCollectionEvidence', f.collectionEvidence, { sourceType:'STORE_ORDER' }],
    ['commerceCollectionEvidence', f.collectionEvidence, { sourceId:randomUUID() }],
    ['commerceCollectionEvidence', f.collectionEvidence, { financeEntryId:f.settlement.id }],
    ['commerceCollectionEvidence', f.collectionEvidence, { providerRefundedMinor:1 }],
    ['payment', f.payment, { refundedAmountMinor:1 }],
    ['financeEntry', f.collection, { status:'APPROVED' }],
    ['financeEntry', f.settlement, { postedAt:new Date() }],
    ['financeEntry', f.settlement, { approvedByAccountId:f.settlement.requestedByAccountId }],
    ['financeApproval', approval, { status:'REQUESTED' }],
    ['financeAccount', financeAccount, { active:false }],
    ['financeAccount', financeAccount, { organizationId:otherCenter.id }],
    ['auditEvent', prepared, { metadata:{ ...prepared.metadata, paymentId:randomUUID() } }],
  ];
  for (const [model, row, changes] of probes) {
    const restore = Object.fromEntries(Object.keys(changes).map(key => [key, row[key]]));
    const where = model === 'accountInvoiceDocument' ? {sourceType_sourceId:{sourceType:row.sourceType,sourceId:row.sourceId}} : {id:row.id};
    await db[model].update({where,data:changes});
    try { await assert.rejects(compare(), status(409), model + ':' + Object.keys(changes)); }
    finally { await db[model].update({where,data:restore}); }
  }
  await db.organizationBookingInvoiceFinalization.delete({where:{id:f.finalization.id}});
  try { await assert.rejects(compare(), status(409)); }
  finally { await db.organizationBookingInvoiceFinalization.create({data:f.finalization}); }
  assert.equal((await compare()).comparison, 'DETAILS_MATCH');
  assert.deepEqual(await counts(), before);
  console.log('PASS comparison rejects 23 altered or missing invoice, collection, refund and settlement sources');

  const refund = await db.financeEntry.create({data:{organizationId:center.id,financeAccountId:financeAccount.id,type:'REFUND',
    status:'APPROVED',amountMinor:1,currency:'SAR',referenceType:'PAYMENT_REFUND',referenceId:f.payment.id,requestedByAccountId:requester.id}});
  const operation = await db.commerceRefundOperation.create({data:{paymentId:f.payment.id,financeEntryId:refund.id,
    requestAuditEventId:randomUUID(),idempotencyKey:randomUUID(),requestFingerprint:'synthetic-comparison-refund',organizationId:center.id,
    requestedByAccountId:requester.id,approvedByAccountId:f.settlement.approvedByAccountId,executedByAccountId:foreign.id,
    amountMinor:1,currency:'SAR',baselineRefundedMinor:0,status:'RESERVED',providerPaymentId:f.payment.moyasarPaymentId,
    providerInvoiceId:f.payment.providerReference,policyDecision:{}}});
  try {
    for (const state of ['RESERVED','DISPATCHED','RECONCILIATION_REQUIRED']) {
      await db.commerceRefundOperation.update({where:{id:operation.id},data:{status:state}});
      await assert.rejects(compare(), status(409));
    }
  } finally {
    await db.commerceRefundOperation.delete({where:{id:operation.id}});
    await db.financeEntry.delete({where:{id:refund.id}});
  }
  assert.equal((await compare()).comparison, 'DETAILS_MATCH');
  assert.deepEqual(await counts(), before);
  assert.equal((await db.financeEntry.findUniqueOrThrow({where:{id:f.settlement.id}})).status, 'APPROVED');
  console.log('PASS pending refund states remain blocked and comparison never posts a settlement');
};
