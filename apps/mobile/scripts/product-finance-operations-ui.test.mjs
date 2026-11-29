import assert from 'node:assert/strict';
import {act, deferred, productWorld, response} from './product-test-runtime.mjs';

let passed = 0;
async function check(name, run) {const w = await productWorld(); try {await run(w); passed++; console.log('PASS', name);} finally {await w.close();}}
const center = {id: 'center-a', organizationId: 'organization-a', name: 'Synthetic center', organizationName: 'Synthetic organization'};
const entitlement = {sourceType: 'STORE_ORDER', sourceId: 'source-a', title: 'Synthetic completed order', grossReadiness: 'ELIGIBLE', eligibleGrossAmountMinor: 10000, refundedMinor: 0, commissionAmountMinor: 1000, otherDeductionsMinor: 500, netPayoutAmountMinor: 8500, allocationEvidenceHash: 'a'.repeat(64), allocationFinanceAccountId: 'ledger-a', allocationApprovalEventId: 'allocation-a', collectionFinanceEntryId: 'collection-a', canPrepareSettlement: true, canPrepare: true, canAllocate: false, blockers: [], reviewReasons: [], invoice: {status: 'FINALIZED', number: 'SYNTHETIC', lines: []}};
const transfer = {id: 'transfer-a', financeEntryId: 'entry-a', bookingId: 'booking-a', bankName: 'Synthetic Bank', bankReference: 'SYNTHETIC-A', status: 'PENDING', amountMinor: 8500, currency: 'SAR', submittedBy: 'separate-owner', transferredAt: '2026-01-02T10:00:00+03:00', documentSha256: 'b'.repeat(64), canConfirm: true};
function environment(w, {owner = false} = {}) {
  if (owner) w.fixture.data.profile.roleAssignments.push({id: 'admin-role', role: 'ADMIN', status: 'ACTIVE'});
  const state = {record: structuredClone(entitlement), catalog: {canAllocate: owner, canPrepare: !owner, accounts: [{id: 'ledger-a', name: 'Existing SAR account'}], items: [structuredClone(entitlement)]}, transfers: {canSubmit: owner, candidates: owner ? [{financeEntryId: 'entry-a', sourceId: 'source-a', amountMinor: 8500, currency: 'SAR'}] : [], items: [structuredClone(transfer)]}, handler: null};
  state.record.canAllocate = owner; state.record.canPrepare = !owner;
  w.setHandler((route, init, next) => {
    const extra = state.handler?.(route, init); if (extra !== undefined) return extra;
    if (route === '/finance/mine/centers') return response(owner ? [] : [center]);
    if (route === '/finance/owner/commerce-centers') return response({centers: [center]});
    if (route === '/finance/centers/center-a/commerce-sources') return response(state.catalog);
    if (route === '/finance/centers/center-a/commerce-sources/STORE_ORDER/source-a') return response(state.record);
    if (route === '/finance/centers/center-a/service-transfers' || route === '/finance/centers/center-a/commerce-transfers') return response(state.transfers);
    return next();
  });
  return state;
}
async function open(w, tab = 'REFUNDS') {await w.login(); await w.mount('src/product-finance-operations.tsx'); await act(async () => w.context().setLocale('en')); await w.press('finance-operations-open'); if (tab !== 'REFUNDS') await w.press('finance-operations-tab-' + tab);}
async function fill(w, prefix, values) {for (const [field, value] of Object.entries(values)) await w.input(prefix + '-' + field, value);}
function pdfPicker(w, content = '%PDF-1.7\nSynthetic native boundary only\n%%EOF') {w.setPicker(async options => {assert.equal(options.type, 'application/pdf'); const uri = 'file:///private-cache/finance-original.pdf'; w.files.set(uri, new TextEncoder().encode(content)); return {canceled: false, assets: [{uri, name: 'Original synthetic evidence.pdf', mimeType: 'application/pdf'}]};});}

await check('refund sends the exact approved references once, retains its key across remount, and distinguishes uncertain from confirmed outcomes', async w => {
  const state = environment(w), sent = []; let reconciliations = 0;
  state.handler = (route, init) => {
    if (route === '/payments/refund-operations') {sent.push(JSON.parse(init.body)); return response({id: 'refund-a', status: 'RECONCILIATION_REQUIRED', financialActionExecuted: null, financialOutcome: 'UNKNOWN', amountMinor: 8500, currency: 'SAR', automaticResendAllowed: false});}
    if (route === '/payments/refund-operations/refund-a/reconcile') {reconciliations++; return response({id: 'refund-a', status: 'SUCCEEDED', financialActionExecuted: true, financialOutcome: 'CONFIRMED', amountMinor: 8500, currency: 'SAR'});}
  };
  await open(w); await fill(w, 'finance-refund', {source: 'payment-a', request: 'request-a', entry: 'entry-a'});
  assert.equal(w.find('finance-refund-submit', 'Pressable').props.disabled, true);
  await w.toggle('finance-refund-confirm', true); await w.press('finance-refund-submit'); await w.until(() => w.has('finance-refund-result'));
  assert.equal(sent.length, 1); assert.deepEqual(Object.keys(sent[0]).sort(), ['financeEntryId', 'idempotencyKey', 'paymentId', 'requestAuditEventId'].sort());
  assert.equal(sent[0].paymentId, 'payment-a'); assert.match(sent[0].idempotencyKey, /^native-refund:[a-f0-9]{64}$/);
  assert.equal(w.has('finance-refund-submit'), false); assert.ok(w.text().includes('Refund execution is not confirmed'));
  await w.press('finance-refund-reconcile'); await w.until(() => w.text().includes('Refund confirmed')); assert.equal(sent.length, 1); assert.equal(reconciliations, 1);
  await w.unmount(); await w.mount('src/product-finance-operations.tsx'); await w.press('finance-operations-open'); await fill(w, 'finance-refund', {source: 'payment-a', request: 'request-a', entry: 'entry-a'}); await w.toggle('finance-refund-confirm', true); await w.press('finance-refund-submit'); await w.until(() => sent.length === 2);
  assert.equal(sent[1].idempotencyKey, sent[0].idempotencyKey);
});

await check('rental, course and goods refunds preserve their original API shapes and do not manufacture the amount', async w => {
  const state = environment(w), sent = [];
  state.handler = (route, init) => {if (route.startsWith('/payments/') && init.method === 'POST') {sent.push({route, body: JSON.parse(init.body)}); return response({id: 'operation-a', status: 'RESERVED', financialActionExecuted: false});}};
  await open(w);
  for (const kind of ['RENTAL', 'COURSE', 'GOODS']) {
    await w.press('finance-refund-kind-' + kind); await fill(w, 'finance-refund', {...(kind === 'RENTAL' ? {source: 'rental-a'} : {}), request: 'claim-a', entry: 'entry-a'}); await w.toggle('finance-refund-confirm', true); await w.press('finance-refund-submit'); await w.until(() => sent.length === ['RENTAL', 'COURSE', 'GOODS'].indexOf(kind) + 1);
  }
  assert.equal(sent[0].route, '/payments/rentals/rental-a/refund-operations'); assert.equal(sent[0].body.requestId, 'claim-a'); assert.equal(Object.hasOwn(sent[0].body, 'amountMinor'), false);
  assert.deepEqual(sent[1], {route: '/payments/courses/cancellations/claim-a/refund', body: {financeEntryId: 'entry-a'}});
  assert.deepEqual(sent[2], {route: '/payments/goods/returns/claim-a/refund', body: {financeEntryId: 'entry-a'}});
});

await check('a failed refund attempt is frozen, never replayed automatically, and current owner verification gates mandate forms', async w => {
  const state = environment(w, {owner: true}); let calls = 0;
  state.handler = (route, init) => {if (route === '/payments/refund-operations') {calls++; return response({message: 'Policy review required'}, 409);} if (route === '/finance/owner/commerce-centers') return response({message: 'Forbidden'}, 403);};
  await open(w); await fill(w, 'finance-refund', {source: 'payment-a', request: 'request-a', entry: 'entry-a'}); await w.toggle('finance-refund-confirm', true); await w.press('finance-refund-submit'); await w.until(() => w.has('finance-refund-attempted')); await w.settle();
  assert.equal(calls, 1); assert.equal(w.has('finance-refund-result'), false); assert.equal(w.has('finance-refund-submit'), false);
  await w.press('finance-operations-tab-MANDATES'); await w.until(() => w.text().includes('did not confirm platform finance owner')); assert.equal(w.has('finance-mandate-submit'), false);
});

await check('external transfer takes the selected approved amount and original PDF, clears the picker copy and never calls a bank route', async w => {
  const state = environment(w, {owner: true}); let sent;
  state.handler = (route, init) => {if (route === '/finance/centers/center-a/service-transfers' && init.method === 'POST') {sent = JSON.parse(init.body); state.transfers.candidates = []; return response({...transfer, id: sent.requestId, canConfirm: false});}};
  await open(w, 'TRANSFERS'); await w.until(() => w.has('finance-transfer-new')); await w.press('finance-transfer-new-entry-entry-a');
  await fill(w, 'finance-transfer-new', {bank: 'Synthetic Bank', reference: 'EXTERNAL-ONLY', time: '2026-01-02T12:30:00+03:00'});
  pdfPicker(w, 'This is not PDF'); await w.press('finance-transfer-new-document'); assert.equal(w.files.size, 0); await w.toggle('finance-transfer-new-confirm', true); assert.equal(w.find('finance-transfer-new-submit', 'Pressable').props.disabled, true);
  pdfPicker(w); await w.press('finance-transfer-new-document'); assert.equal(w.find('finance-transfer-new-confirm', 'Switch').props.value, false); assert.equal(w.files.size, 0);
  await w.toggle('finance-transfer-new-confirm', true); await w.press('finance-transfer-new-submit'); await w.until(() => sent);
  assert.match(sent.requestId, /^[a-f0-9-]{36}$/); assert.equal(sent.amountMinor, 8500); assert.equal(sent.currency, 'SAR'); assert.equal(sent.financeEntryId, 'entry-a'); assert.ok(Buffer.from(sent.documentBase64, 'base64').toString().startsWith('%PDF-'));
  assert.equal(w.calls.some(call => /\/bank|provider|moyasar/.test(call.route)), false);
});

await check('independent receipt review requires separate PDF and current confirmation; rejection excludes receipt data', async w => {
  const state = environment(w); let sent;
  state.handler = (route, init) => {if (route.endsWith('/service-transfers/transfer-a/review')) {sent = JSON.parse(init.body); state.transfers.items[0] = {...transfer, status: sent.decision, canConfirm: false}; return response(state.transfers.items[0]);}};
  await open(w, 'TRANSFERS'); await w.until(() => w.has('finance-transfer-review-transfer-a'));
  assert.equal(w.has('finance-transfer-new'), false); await w.press('finance-transfer-review-transfer-a-decision-CONFIRMED'); await fill(w, 'finance-transfer-review-transfer-a', {note: 'Independent bank evidence checked', received: '2026-01-02T13:00:00+03:00'}); await w.toggle('finance-transfer-review-transfer-a-confirm', true);
  assert.equal(w.find('finance-transfer-review-transfer-a-submit', 'Pressable').props.disabled, true);
  await w.press('finance-transfer-review-transfer-a-decision-REJECTED'); assert.equal(w.find('finance-transfer-review-transfer-a-confirm', 'Switch').props.value, false);
  await w.toggle('finance-transfer-review-transfer-a-confirm', true); await w.press('finance-transfer-review-transfer-a-submit'); await w.until(() => sent);
  assert.deepEqual(sent, {decision: 'REJECTED', note: 'Independent bank evidence checked'}); await w.until(() => !w.has('finance-transfer-review-transfer-a'));
});

await check('confirmed transfer includes original receipt time and bytes; self-review and server-denied review remain hidden', async w => {
  const state = environment(w); let sent;
  state.transfers.items.push({...transfer, id: 'self-transfer', submittedBy: w.fixture.data.profile.id}, {...transfer, id: 'no-authority', canConfirm: false});
  state.handler = (route, init) => {if (route.endsWith('/service-transfers/transfer-a/review')) {sent = JSON.parse(init.body); state.transfers.items[0].canConfirm = false; return response({...transfer, status: 'CONFIRMED'});}};
  await open(w, 'TRANSFERS'); await w.until(() => w.has('finance-transfer-review-transfer-a'));
  assert.equal(w.has('finance-transfer-review-self-transfer'), false); assert.equal(w.has('finance-transfer-review-no-authority'), false);
  await w.press('finance-transfer-review-transfer-a-decision-CONFIRMED'); await fill(w, 'finance-transfer-review-transfer-a', {note: 'Original incoming bank receipt checked', received: '2026-01-01T12:00:00+03:00'}); pdfPicker(w); await w.press('finance-transfer-review-transfer-a-document'); await w.toggle('finance-transfer-review-transfer-a-confirm', true); await w.press('finance-transfer-review-transfer-a-submit'); assert.equal(sent, undefined);
  await w.input('finance-transfer-review-transfer-a-received', '2026-01-02T13:00:00+03:00'); await w.toggle('finance-transfer-review-transfer-a-confirm', true); await w.press('finance-transfer-review-transfer-a-submit'); await w.until(() => sent);
  assert.equal(sent.decision, 'CONFIRMED'); assert.equal(sent.receivedAt, '2026-01-02T13:00:00+03:00'); assert.ok(sent.documentBase64); assert.equal(w.files.size, 0);
});

await check('owner allocation carries explicit deductions and the current evidence hash; exceeding earned gross never writes', async w => {
  const state = environment(w, {owner: true}); let sent;
  state.handler = (route, init) => {if (route.endsWith('/commerce-sources/STORE_ORDER/source-a/allocation')) {sent = JSON.parse(init.body); return response(state.record);}};
  await open(w, 'ENTITLEMENTS'); await w.until(() => w.has('finance-source-source-a')); await w.press('finance-source-source-a'); await w.until(() => w.has('finance-allocation'));
  assert.equal(w.has('finance-entitlement-prepare'), false); await w.press('finance-allocation-account-ledger-a'); await fill(w, 'finance-allocation', {commission: '100.00', deductions: '0.01'}); await w.toggle('finance-allocation-confirm', true); await w.press('finance-allocation-submit'); assert.equal(sent, undefined);
  await fill(w, 'finance-allocation', {commission: '10.00', deductions: '5.00'}); assert.equal(w.find('finance-allocation-confirm', 'Switch').props.value, false); await w.toggle('finance-allocation-confirm', true); await w.press('finance-allocation-submit'); await w.until(() => sent);
  assert.deepEqual(sent, {financeAccountId: 'ledger-a', commissionAmountMinor: 1000, otherDeductionsMinor: 500, expectedEvidenceHash: 'a'.repeat(64)});
});

await check('accountant preparation uses the approved original allocation in the existing ledger and blocks unavailable readiness', async w => {
  const state = environment(w); let sent;
  state.handler = (route, init) => {if (route.endsWith('/commerce-sources/STORE_ORDER/source-a/prepare')) {sent = JSON.parse(init.body); state.record.settlementFinanceEntryId = 'new-existing-ledger-entry'; state.record.settlementLedgerStatus = 'PENDING_APPROVAL'; state.record.canPrepareSettlement = false; return response(state.record);}};
  await open(w, 'ENTITLEMENTS'); await w.until(() => w.has('finance-source-source-a')); await w.press('finance-source-source-a'); await w.until(() => w.has('finance-entitlement-prepare'));
  assert.equal(w.has('finance-allocation'), false); await w.toggle('finance-entitlement-prepare-confirm', true); await w.press('finance-entitlement-prepare-submit'); await w.until(() => sent);
  assert.deepEqual(sent, {financeAccountId: 'ledger-a', allocationApprovalEventId: 'allocation-a'}); await w.until(() => w.text().includes('new-existing-ledger-entry')); assert.equal(w.has('finance-entitlement-prepare'), false);
  assert.equal(w.calls.some(call => call.route === '/finance/admin/accounts'), false);
});

await check('invoice finalization requires explicit per-line tax, validates Gregorian time and preserves original evidence hash', async w => {
  const state = environment(w); let sent;
  state.record.canPrepareSettlement = false; state.record.invoice = {status: 'DRAFT', canFinalize: true, expectedEvidenceHash: 'c'.repeat(64), sellerFinancialProfile: {taxStatus: 'EXEMPT'}, lines: [{lineId: 'line-a', title: 'Original source line', amountMinor: 10000}]};
  state.handler = (route, init) => {if (route.endsWith('/invoice-finalization')) {sent = JSON.parse(init.body); state.record.invoice.status = 'FINALIZED'; return response({id: 'finalized-a', status: 'FINALIZED', taxAuthorityVerified: false});}};
  await open(w, 'ENTITLEMENTS'); await w.until(() => w.has('finance-source-source-a')); await w.press('finance-source-source-a'); await w.until(() => w.has('finance-invoice-finalize'));
  await fill(w, 'finance-invoice-finalize', {time: '2026-02-31T12:00:00+03:00', tax0: '0'}); await w.toggle('finance-invoice-finalize-confirm', true); await w.press('finance-invoice-finalize-submit'); assert.equal(sent, undefined);
  await fill(w, 'finance-invoice-finalize', {time: '2026-02-28T12:00:00+03:00', tax0: '1'}); await w.toggle('finance-invoice-finalize-confirm', true); await w.press('finance-invoice-finalize-submit'); assert.equal(sent, undefined);
  await w.input('finance-invoice-finalize-tax0', '0'); await w.toggle('finance-invoice-finalize-confirm', true); await w.press('finance-invoice-finalize-submit'); await w.until(() => sent);
  assert.deepEqual(sent, {issuedAt: '2026-02-28T12:00:00+03:00', expectedEvidenceHash: 'c'.repeat(64), taxLines: [{lineId: 'line-a', taxMinor: 0}]});
});

await check('legacy organization trip entitlement retains owner organization and current allocation contract', async w => {
  const state = environment(w, {owner: true}); let sent;
  state.handler = (route, init) => {if (route === '/finance/owner/organizations/organization-a/service-entitlements/trips/legacy-booking') return response(state.record); if (route === '/finance/owner/organizations/organization-a/service-entitlements/trips/legacy-booking/allocation') {sent = JSON.parse(init.body); return response(state.record);}};
  await open(w, 'ENTITLEMENTS'); await w.until(() => w.has('finance-entitlement-kind-BOOKING')); await w.press('finance-entitlement-kind-BOOKING'); await w.input('finance-booking-reference', 'legacy-booking'); await w.press('finance-booking-load'); await w.until(() => w.has('finance-allocation'));
  await w.press('finance-allocation-account-ledger-a'); await fill(w, 'finance-allocation', {commission: '0', deductions: '0'}); await w.toggle('finance-allocation-confirm', true); await w.press('finance-allocation-submit'); await w.until(() => sent);
  assert.equal(sent.financeAccountId, 'ledger-a'); assert.equal(sent.expectedEvidenceHash, state.record.allocationEvidenceHash);
});

await check('late private transfer documents and bank reveal cannot cross a changed account; temporary files remain empty', async w => {
  const state = environment(w), gate = deferred(); let downloading = false;
  state.handler = (route, init) => {if (route.endsWith('/service-transfers/transfer-a/document')) {downloading = true; return gate.promise;}};
  await open(w, 'TRANSFERS'); await w.until(() => w.has('finance-transfer-transfer-a-transfer')); await act(async () => w.find('finance-transfer-transfer-a-transfer', 'Pressable').props.onPress()); await w.until(() => downloading);
  w.fixture.data.profile.id = '20000000-0000-4000-8000-000000000002'; await w.login(); gate.resolve(new Response('%PDF-1.7\nPRIVATE PRIOR ACCOUNT')); await w.settle(); assert.equal(w.shared.length, 0); assert.equal(w.files.size, 0);
  const bankGate = deferred(); let revealing = false;
  state.handler = (route, init) => {if (route === '/finance/centers/center-a/payees') return response([{id: 'payee-a', name: 'Scoped instructor', lastFour: '1234'}]); if (route.endsWith('/payees/payee-a/bank')) {revealing = true; return bankGate.promise;}};
  await w.press('finance-operations-open'); await w.press('finance-operations-tab-PAYEES'); await w.until(() => w.has('finance-payee-reveal-payee-a')); await act(async () => w.find('finance-payee-reveal-payee-a', 'Pressable').props.onPress()); await w.until(() => revealing);
  w.fixture.data.profile.id = '30000000-0000-4000-8000-000000000003'; await w.login(); bankGate.resolve(response({holder: 'PRIVATE PRIOR PAYEE', iban: 'SYNTHETIC-IBAN-NOT-REAL'})); await w.settle(); assert.equal(w.text().includes('PRIVATE PRIOR PAYEE'), false);
});

await check('late native PDF selection after account replacement is deleted without posting transfer evidence', async w => {
  environment(w, {owner: true}); const gate = deferred(); let selecting = false;
  await open(w, 'TRANSFERS'); await w.until(() => w.has('finance-transfer-new'));
  w.setPicker(async () => {selecting = true; return gate.promise;}); await act(async () => w.find('finance-transfer-new-document', 'Pressable').props.onPress()); await w.until(() => selecting);
  w.fixture.data.profile.id = '40000000-0000-4000-8000-000000000004'; await w.login(); const uri = 'file:///private-cache/old-owner.pdf'; w.files.set(uri, new TextEncoder().encode('%PDF-1.7\nOld owner evidence')); gate.resolve({canceled: false, assets: [{uri, name: 'Old owner evidence.pdf', mimeType: 'application/pdf'}]}); await w.settle();
  assert.equal(w.files.size, 0); assert.equal(w.text().includes('Old owner evidence.pdf'), false); assert.equal(w.calls.filter(call => /-transfers$/.test(call.route) && call.init.method === 'POST').length, 0);
});
console.log(`PASS ${passed} native finance operations React/HTTP groups; providers, roles and PDF selections are controlled synthetic boundaries.`);
