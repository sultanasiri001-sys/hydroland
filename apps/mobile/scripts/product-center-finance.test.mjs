import assert from 'node:assert/strict';
import {act, deferred, productWorld, response} from './product-test-runtime.mjs';
let passed = 0;
async function check(name, run) {const w = await productWorld(); try {await run(w); passed++; console.log('PASS', name);} finally {await w.close();}}
const center = {id: 'center-a', name: 'Test center', organizationName: 'Synthetic organization'};
function setup(w, {operator = true, reviewer = false, period = false, workspace = {}, intercept} = {}) {
  let current = {centerOrgUnitId: center.id, shift: null, totals: null, entries: [], receivers: [], handovers: [], ...workspace};
  w.setHandler((route, init, next) => {
    const get = () => {
      if (route === '/finance/mine/centers') return response(operator ? [center] : []);
      if (route === '/finance/mine/shift-close-centers') return response(reviewer ? [center] : []);
      if (route === '/finance/mine/period-close-centers') return response(period ? [center] : []);
      if (route === '/finance/centers/center-a/workspace') return response(current);
      if (route === '/finance/centers/center-a/settlement-imports') return response([]);
      if (route === '/finance/centers/center-a/shift-close-reviews') return response([]);
      if (route === '/finance/centers/center-a/period-close-reviews') return response([]);
      return next();
    };
    return intercept ? intercept(route, init, get, value => {current = {...current, ...value};}) : get();
  });
}
await check('guest finance has no protected center discovery', async w => {
  await w.mount('app/center-finance.tsx'); assert.ok(w.has('sign-in-required'));
  assert.equal(w.calls.filter(c => c.route.startsWith('/finance/')).length, 0);
});
await check('native accountant opens exact selected center and minor-unit cash with explicit confirmation', async w => {
  let saved;
  setup(w, {intercept: (route, init, next, update) => {
    if (route === '/finance/shifts/open') {saved = JSON.parse(init.body); update({shift: {id: 'shift-a', status: 'OPEN', openingBalanceMinor: saved.openingBalanceMinor, currency: 'SAR'}, totals: {expectedCashMinor: saved.openingBalanceMinor}}); return response({id: 'shift-a', status: 'OPEN'});}
    return next();
  }}); await w.login(); await w.mount('app/center-finance.tsx'); await w.until(() => w.has('finance-shift-open-submit'));
  assert.equal(w.find('finance-shift-open-submit', 'Pressable').props.disabled, true);
  await w.input('finance-shift-open-opening', '120.50'); await w.toggle('finance-shift-open-confirm', true); await w.press('finance-shift-open-submit');
  await w.until(() => saved); assert.deepEqual(saved, {centerOrgUnitId: 'center-a', openingBalanceMinor: 12050});
  await w.until(() => w.has('finance-shift-entry-submit'));
});
await check('uncertain financial write locks its form and double tap issues one request', async w => {
  const gate = deferred(); let writes = 0;
  setup(w, {intercept: (route, init, next) => route === '/finance/shifts/open' ? (writes++, gate.promise) : next()});
  await w.login(); await w.mount('app/center-finance.tsx'); await w.until(() => w.has('finance-shift-open-submit'));
  await w.toggle('finance-shift-open-confirm', true);
  await act(async () => {const tap = w.find('finance-shift-open-submit', 'Pressable').props.onPress; tap(); tap();});
  await w.until(() => writes === 1); gate.resolve(response({message: 'Uncertain write'}, 500)); await w.until(() => w.has('finance-shift-open-reload')); await w.settle();
  assert.equal(writes, 1); assert.equal(w.has('finance-shift-open-submit'), false);
  await w.press('finance-shift-open-reload'); await w.until(() => w.has('finance-shift-open-submit')); assert.equal(writes, 1);
});
await check('cash handover uses discovered receiver, original cash and reason, not a caller actor', async w => {
  let saved;
  setup(w, {workspace: {shift: {id: 'shift-a', status: 'OPEN', currency: 'SAR', openingBalanceMinor: 10000}, totals: {expectedCashMinor: 10000}, receivers: [{accountId: 'receiver-b', name: 'Synthetic receiver'}]}, intercept: (route, init, next) => {if (route === '/finance/shifts/shift-a/handover') {saved = JSON.parse(init.body); return response({id: 'handover-a', status: 'PENDING'});} return next();}});
  await w.login(); await w.mount('app/center-finance.tsx'); await w.until(() => w.has('finance-shift-handover-submit'));
  await w.press('finance-shift-handover-receiver-receiver-b'); await w.input('finance-shift-handover-actual', '99'); await w.input('finance-shift-handover-reason', 'Documented synthetic cash variance'); await w.toggle('finance-shift-handover-confirm', true); await w.press('finance-shift-handover-submit'); await w.until(() => saved);
  assert.deepEqual(saved, {toAccountantId: 'receiver-b', actualCashMinor: 9900, varianceReason: 'Documented synthetic cash variance'});
});
await check('shift close preview must precede a separate confirmation and field edits discard it', async w => {
  let closes = 0;
  setup(w, {workspace: {shift: {id: 'shift-a', status: 'OPEN', currency: 'SAR'}, totals: {expectedCashMinor: 10000}}, intercept: (route, init, next) => {
    if (route.endsWith('/close/preview')) return response({decision: 'READY_FOR_REVIEW', expectedCashMinor: 10000, actualCashMinor: 10000, varianceMinor: 0, unresolvedPaymentCount: 0});
    if (route.endsWith('/close')) {closes++; return response({status: 'SUBMITTED'});} return next();
  }}); await w.login(); await w.mount('app/center-finance.tsx'); await w.until(() => w.has('finance-close-preview'));
  assert.equal(w.has('finance-close-submit-submit'), false); await w.input('finance-close-actual', '100'); await w.press('finance-close-preview'); await w.until(() => w.has('finance-close-submit-submit'));
  assert.equal(closes, 0); await w.input('finance-close-actual', '99'); assert.equal(w.has('finance-close-submit-submit'), false); assert.equal(closes, 0);
});
await check('review-only center does not fetch or render accountant operations', async w => {
  setup(w, {operator: false, reviewer: true}); await w.login(); await w.mount('app/center-finance.tsx'); await w.until(() => w.has('finance-report-load'));
  assert.equal(w.has('finance-shift-open-submit'), false); assert.equal(w.has('finance-workspace-tab-SHIFT'), false);
  assert.equal(w.calls.filter(c => c.route.endsWith('/workspace')).length, 0);
});
await check('settlement SUBMITTED record can be independently reviewed with original import id', async w => {
  let saved;
  setup(w, {operator: false, reviewer: true, intercept: (route, init, next) => {
    if (route === '/finance/centers/center-a/settlement-imports') return response([{id: 'import-a', status: 'SUBMITTED', importedByAccountId: 'another-author', providerSettlementId: 'external-statement', currency: 'SAR', lines: [], reviews: []}]);
    if (route === '/finance/settlement-imports/import-a/decision') {saved = JSON.parse(init.body); return response({status: 'SUBMITTED'});} return next();
  }}); await w.login(); await w.mount('app/center-finance.tsx'); await w.until(() => w.has('finance-workspace-tab-SETTLEMENT')); await w.press('finance-workspace-tab-SETTLEMENT'); await w.until(() => w.has('finance-review-settlement-import-a-submit'));
  await w.press('finance-review-settlement-import-a-decision-APPROVED'); await w.input('finance-review-settlement-import-a-note', 'Reviewed original statement and all matching lines'); await w.toggle('finance-review-settlement-import-a-confirm', true); await w.press('finance-review-settlement-import-a-submit'); await w.until(() => saved);
  assert.equal(saved.decision, 'APPROVED'); assert.equal(Object.hasOwn(saved, 'reviewerAccountId'), false);
});
await check('receivable collection uses eligible payment amount and nested pagination from native API shape', async w => {
  let saved;
  setup(w, {intercept: (route, init, next) => {
    if (route.endsWith('/receivables/workspace')) return response({items: [{id: 'ar-a', invoiceNumber: 'ORIGINAL-01', totalMinor: 5000, outstandingMinor: 3000, currency: 'SAR'}], total: 1});
    if (route.endsWith('/receivables/ar-a')) return response({receivable: {id: 'ar-a', invoiceNumber: 'ORIGINAL-01', outstandingMinor: 3000, currency: 'SAR'}, installments: [], collections: [], collectable: true, payments: {items: [{id: 'payment-a', amountMinor: 2000}], total: 30, page: 1, pageSize: 25}});
    if (route === '/finance/receivables/ar-a/collections') {saved = JSON.parse(init.body); return response({id: 'collection-a'});} return next();
  }}); await w.login(); await w.mount('app/center-finance.tsx'); await w.until(() => w.has('finance-workspace-tab-AR')); await w.press('finance-workspace-tab-AR'); await w.until(() => w.has('finance-ar-open-ar-a')); await w.press('finance-ar-open-ar-a'); await w.until(() => w.has('finance-ar-collect-submit'));
  assert.ok(w.has('finance-page-next')); await w.press('finance-ar-collect-paymentId-payment-a'); await w.input('finance-ar-collect-receiptNumber', 'ACTUAL-RECEIPT-TEST'); await w.toggle('finance-ar-collect-confirm', true); await w.press('finance-ar-collect-submit'); await w.until(() => saved);
  assert.deepEqual(saved, {paymentId: 'payment-a', amountMinor: 2000, receiptNumber: 'ACTUAL-RECEIPT-TEST'});
});
await check('late financial workspace is hidden after session replacement', async w => {
  const gate = deferred(); let held = false;
  setup(w, {intercept: (route, init, next) => {if (route.endsWith('/workspace')) {held = true; return gate.promise;} return next();}});
  await w.login(); await w.mount('app/center-finance.tsx'); await w.until(() => held); await act(async () => w.load('src/session.ts').clearSession());
  gate.resolve(response({centerOrgUnitId: center.id, shift: {id: 'private-shift', status: 'OPEN'}, totals: {}, entries: [{id: 'private-entry', description: 'PRIVATE OLD FINANCE'}], receivers: [], handovers: []})); await w.settle();
  assert.equal(w.text().includes('PRIVATE OLD FINANCE'), false); assert.ok(w.has('sign-in-required'));
});
await check('English finance native form uses English business labels', async w => {
  setup(w); await w.login(); await w.mount('app/center-finance.tsx'); await w.until(() => w.has('finance-shift-open-submit')); await act(async () => w.context().setLocale('en'));
  assert.ok(w.text().includes('Opening cash in SAR')); assert.ok(w.text().includes('Center finance'));
});
console.log(JSON.stringify({scope: 'NATIVE_CENTER_FINANCE_REACT_HTTP', passed, synthetic: true, productionWrites: 0, realDeviceAcceptance: 'NOT_RUN'}));
