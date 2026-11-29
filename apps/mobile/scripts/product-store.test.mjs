import assert from 'node:assert/strict';
import {act, deferred, productWorld, response} from './product-test-runtime.mjs';

let passed = 0;
async function check(name, run) {const w = await productWorld(); try {await run(w); passed++; console.log('PASS', name);} finally {await w.close();}}
const product = {id: 'goods-a', kind: 'GOODS', nameAr: 'Synthetic regulator', currency: 'SAR', priceMinor: 8500, stockQuantity: 6, status: 'ACTIVE', sku: 'QA-A', updatedAt: '2026-11-29T00:00:00.000Z', organization: {displayName: 'Synthetic center'}};
const trip = {id: 'trip-a', title: 'Synthetic trip', price: {pricePerSeatMinor: 24000}, remainingSeats: 2, bookingPolicy: {capacityLimit: 'ENFORCED'}};
const course = {id: 'course-a', title: 'Synthetic course', priceMinor: 90000, currency: 'SAR', remainingSeats: 4};
const rental = {id: 'rental-asset', title: 'Synthetic rental', priceMinor: 4500, currency: 'SAR', available: true};
const clone = value => JSON.parse(JSON.stringify(value));
function defaults(w, intercept) {
  w.setHandler((route, init, next) => {
    const fallback = () => {
      if (route === '/store/products') return response([product]);
      if (route === '/trips') return response([trip]);
      if (route === '/store/courses') return response([course]);
      if (route === '/store/rental-offers') return response([rental]);
      if (route === '/store/unified-orders' && !init.method) return response([]);
      if (route === '/store/orders/mine') return response([]);
      if (route === '/store/orders/original-a/fulfillment') return response([]);
      return next();
    };
    return intercept ? intercept(route, init, fallback) : fallback();
  });
}
async function start(w, intercept, role) {defaults(w, intercept); if (role) w.fixture.data.profile.roleAssignments = [{id: 'synthetic-role', role, status: 'ACTIVE'}]; await w.login(); await w.mount('app/store.tsx'); await w.until(() => w.has('store-add-goods-a'));}
async function openOrder(w) {await w.press('store-tab-ORDERS'); await w.until(() => w.has('store-order-unified-a')); await w.press('store-order-unified-a'); await w.until(() => w.has('store-line-line-a')); await w.press('store-line-line-a');}
function source(w, overrides = {}) {
  const line = {id: 'line-a', kind: 'GOODS', sourceType: 'STORE_ORDER', sourceId: 'original-a', organizationId: 'center-a', title: 'Synthetic original', amountMinor: 8500, currency: 'SAR', paymentStatus: 'NOT_STARTED', status: 'CREATED', sourceReviewRequired: false, actions: {quote: '/store/orders/original-a/quote', checkout: '/store/orders/original-a/checkout', refresh: '/store/orders/original-a/refresh'}, ...overrides};
  const quote = {quoteHash: 'c'.repeat(64), policyVersion: '2026-11-21.1', snapshot: {version: '2026-11-21.1', sourceType: 'STORE_ORDER', sourceId: 'original-a', customerAccountId: w.fixture.data.profile.id, organizationId: 'center-a', amountMinor: 8500, currency: 'SAR', issuer: {legalName: 'Synthetic seller', registrationNumber: 'SYNTHETIC'}, lines: [{id: 'item-a', title: 'Synthetic regulator', quantity: 1, amountMinor: 8500}]}};
  const order = {id: 'unified-a', totalMinor: 8500, currency: 'SAR', lines: [line]};
  return {line, quote, order};
}
await check('guest sees public offers and never requests private order records', async w => {
  defaults(w); await w.mount('app/store.tsx'); await w.until(() => w.has('sign-in-required')); assert.equal(w.has('store-add-goods-a'), false);
  assert.equal(w.calls.some(c => c.route === '/store/unified-orders' || c.route.startsWith('/rewards/')), false);
});
await check('native mixed cart uses exact four source contracts and stable recovery after a lost response', async w => {
  const writes = []; let saved;
  await start(w, (route, init, next) => {
    if (route === '/store/unified-orders' && init.method === 'POST') {writes.push(JSON.parse(init.body)); if (writes.length === 1) return response({message: 'Response lost'}, 500); saved = {id: 'mixed-order', requestId: writes[0].requestId, lines: [], currency: 'SAR', totalMinor: 123000}; return response(saved);}
    if (route === '/store/unified-orders/mixed-order') return response(saved);
    return next();
  });
  await w.input('store-quantity-goods-a', '2'); await w.press('store-add-goods-a');
  await w.press('store-kind-TRIP'); await w.until(() => w.has('store-add-trip-a')); await w.press('store-add-trip-a');
  await w.press('store-kind-COURSE'); await w.until(() => w.has('store-add-course-a')); await w.press('store-add-course-a');
  await w.press('store-kind-RENTAL'); await w.until(() => w.has('store-add-rental-asset')); await w.input('store-start-rental-asset', '2030-04-03T09:00'); await w.input('store-end-rental-asset', '2030-04-03T18:00'); await w.press('store-add-rental-asset');
  await w.press('store-tab-CART'); await w.toggle('store-cart-confirm', true); await w.press('store-cart-submit'); await w.until(() => writes.length === 1); await w.press('store-cart-submit'); await w.until(() => writes.length === 2);
  assert.deepEqual(writes[1], writes[0]); assert.match(writes[0].requestId, /^[0-9a-f-]{36}$/);
  assert.deepEqual(writes[0].items, [{kind: 'GOODS', productId: 'goods-a', quantity: 2, expectedUnitPriceMinor: 8500}, {kind: 'TRIP', tripId: 'trip-a', seats: 1, expectedUnitPriceMinor: 24000}, {kind: 'COURSE', courseId: 'course-a', expectedUnitPriceMinor: 90000}, {kind: 'RENTAL', resourceId: 'rental-asset', expectedUnitPriceMinor: 4500, scheduledHandoverAt: '2030-04-03T06:00:00.000Z', dueAt: '2030-04-03T15:00:00.000Z'}]);
  assert.equal(w.calls.some(c => c.route.includes('checkout') || c.route === '/payments'), false);
});
await check('cart validates actual rental shape, dates, stock and capacity policy without inventing a price', async w => {
  const {cartLine, saudiDateTime} = w.load('src/product-store-contract.ts');
  assert.equal(cartLine('RENTAL', rental, '1', '2030-04-03T09:00', '2030-04-03T18:00').amountMinor, 4500);
  assert.throws(() => saudiDateTime('2030-02-30T09:00')); assert.throws(() => cartLine('GOODS', product, '7', '', ''));
  assert.throws(() => cartLine('TRIP', trip, '3', '', '')); assert.equal(cartLine('TRIP', {...trip, bookingPolicy: {capacityLimit: 'DISABLED'}}, '3', '', '').item.seats, 3);
  assert.throws(() => cartLine('RENTAL', {...rental, priceMinor: undefined}, '1', '2030-04-03T09:00', '2030-04-03T18:00'));
  assert.throws(() => cartLine('GOODS', {...product, kind: 'SERVICE'}, '1', '', ''));
});
await check('same-frame double tap retains the first order identity through uncertain recovery', async w => {
  const gate = deferred(), writes = [];
  await start(w, (route, init, next) => {if (route === '/store/unified-orders' && init.method === 'POST') {writes.push(JSON.parse(init.body)); return writes.length === 1 ? gate.promise : response({message: 'Still unknown'}, 500);} return next();});
  await w.press('store-add-goods-a'); await w.press('store-tab-CART'); await w.toggle('store-cart-confirm', true);
  await act(async () => {const tap = w.find('store-cart-submit', 'Pressable').props.onPress; tap(); tap();}); await w.until(() => writes.length === 1);
  gate.resolve(response({message: 'Lost response'}, 500)); await w.until(() => !w.find('store-cart-submit', 'Pressable').props.disabled); await w.press('store-cart-submit'); await w.until(() => writes.length === 2);
  assert.deepEqual(writes[1], writes[0]);
});
await check('source actions reject foreign endpoints and review-required sources', async w => {
  const {sourceActions} = w.load('src/product-store-client.ts'), {line} = source(w);
  assert.deepEqual(clone(sourceActions({...line, actions: {...line.actions, checkout: 'https://foreign.invalid/pay', quote: '/store/orders/another/quote'}})), {refresh: '/store/orders/original-a/refresh'});
  assert.deepEqual(clone(sourceActions({...line, sourceReviewRequired: true})), {});
});
await check('a definite rejected cart can be corrected without replaying an unknown order', async w => {
  const writes = [];
  await start(w, (route, init, next) => {
    if (route === '/store/unified-orders' && init.method === 'POST') {writes.push(JSON.parse(init.body)); return response({message: 'Price changed; no order was created'}, 409);}
    return next();
  });
  await w.press('store-add-goods-a'); await w.press('store-tab-CART'); await w.toggle('store-cart-confirm', true); await w.press('store-cart-submit');
  await w.until(() => writes.length === 1 && !w.find('store-remove-GOODS:goods-a', 'Pressable').props.disabled);
  await w.press('store-remove-GOODS:goods-a'); await w.press('store-tab-CATALOG'); await w.until(() => w.has('store-add-goods-a'));
  await w.input('store-quantity-goods-a', '2'); await w.press('store-add-goods-a'); await w.press('store-tab-CART'); await w.toggle('store-cart-confirm', true); await w.press('store-cart-submit'); await w.until(() => writes.length === 2);
  assert.notEqual(writes[0].requestId, writes[1].requestId); assert.equal(writes[1].items[0].quantity, 2);
});
await check('a rejection after an unknown response keeps the original cart recovery identity', async w => {
  const writes = [];
  await start(w, (route, init, next) => {
    if (route === '/store/unified-orders' && init.method === 'POST') {writes.push(JSON.parse(init.body)); return response({message: 'Synthetic uncertain or conflicted result'}, writes.length === 1 ? 500 : 409);}
    return next();
  });
  await w.press('store-add-goods-a'); await w.press('store-tab-CART'); await w.toggle('store-cart-confirm', true); await w.press('store-cart-submit'); await w.until(() => writes.length === 1 && !w.find('store-cart-submit', 'Pressable').props.disabled);
  await w.press('store-cart-submit'); await w.until(() => writes.length === 2); await w.settle();
  assert.deepEqual(writes[0], writes[1]); assert.equal(w.find('store-remove-GOODS:goods-a', 'Pressable').props.disabled, true);
});
await check('mismatched original quote cannot be accepted or paid in the actual native screen', async w => {
  const {order, quote} = source(w); quote.snapshot.customerAccountId = 'another-customer';
  await start(w, (route, init, next) => route === '/store/unified-orders' ? response([order]) : route === '/store/unified-orders/unified-a' ? response(order) : route.endsWith('/quote') ? response(quote) : next());
  await openOrder(w); await w.settle(); assert.equal(w.has('store-source-pay'), false); assert.equal(w.calls.some(c => c.route.endsWith('/checkout')), false);
});
await check('goods checkout accepts original hash once and rechecks server on provider return', async w => {
  const {order, quote} = source(w); let paid, refreshed = 0;
  await start(w, (route, init, next) => {
    if (route === '/store/unified-orders') return response([order]); if (route === '/store/unified-orders/unified-a') return response(order); if (route.endsWith('/quote')) return response(quote);
    if (route.endsWith('/checkout')) {paid = JSON.parse(init.body); return response({status: 'PENDING', checkoutUrl: 'https://provider.example.invalid/session'});}
    if (route.endsWith('/refresh')) {refreshed++; return response({status: 'PENDING'});} return next();
  }); await openOrder(w); await w.until(() => w.has('store-source-accept')); assert.equal(w.find('store-source-pay', 'Pressable').props.disabled, true);
  await w.toggle('store-source-accept', true); await w.press('store-source-pay'); assert.deepEqual(paid, {quoteHash: 'c'.repeat(64), acceptedPolicyVersion: '2026-11-21.1', idempotencyKey: 'store:original-a'});
  assert.equal(w.opened.length, 1); await w.background(); await w.resume(); await w.until(() => refreshed === 1);
});
await check('inventory count binds the server balance and transfer uses selected locations with no actor fields', async w => {
  let count, transfer;
  await start(w, (route, init, next) => {
    if (route === '/store/provider/catalog') return response({organization: {id: 'center-a'}, products: [product]});
    if (route === '/store/provider/inventory') return response({products: [{...product, locationStock: []}], locations: [{id: 'warehouse-a', title: 'Warehouse A'}], units: [], movements: []});
    if (route.endsWith('/inventory/counts')) {count = JSON.parse(init.body); return response({id: count.requestId});}
    if (route.endsWith('/inventory/transfers')) {transfer = JSON.parse(init.body); return response({id: transfer.requestId});} return next();
  }, 'DIVE_CENTER'); await w.press('store-tab-PROVIDER'); await w.press('provider-tab-INVENTORY'); await w.until(() => w.has('inventory-product-goods-a')); await w.press('inventory-product-goods-a');
  await w.input('inventory-count-count', '5'); await w.input('inventory-count-reason', 'Synthetic damaged stock reconciliation'); await w.toggle('inventory-count-confirm', true); await w.press('inventory-count-submit'); await w.until(() => count);
  assert.equal(count.expectedQuantity, 6); assert.equal(count.countedQuantity, 5); assert.equal(count.locationKey, 'ONLINE'); assert.equal(Object.hasOwn(count, 'accountId'), false);
  await w.until(() => w.has('inventory-transfer-submit')); await w.press('inventory-transfer-destination-warehouse-a'); await w.input('inventory-transfer-quantity', '2'); await w.toggle('inventory-transfer-confirm', true); await w.press('inventory-transfer-submit'); await w.until(() => transfer);
  assert.equal(transfer.sourceKey, 'ONLINE'); assert.equal(transfer.destinationKey, 'warehouse-a'); assert.equal(transfer.quantity, 2); assert.notEqual(transfer.requestId, count.requestId);
});
await check('provider product edit preserves server revision and sends exact native business fields', async w => {
  let saved;
  await start(w, (route, init, next) => route === '/store/provider/catalog' ? response({organization: {id: 'center-a'}, products: [product]}) : route === '/store/provider/products/goods-a' ? (saved = JSON.parse(init.body), response(product)) : next(), 'DIVE_CENTER');
  await w.press('store-tab-PROVIDER'); await w.until(() => w.has('provider-product-edit-goods-a')); await w.press('provider-product-edit-goods-a'); await w.input('provider-product-price', '84.25'); await w.toggle('provider-product-confirm', true); await w.press('provider-product-submit'); await w.until(() => saved);
  assert.equal(saved.expectedUpdatedAt, product.updatedAt); assert.equal(saved.priceMinor, 8425); assert.equal(Object.hasOwn(saved, 'organizationId'), false); assert.deepEqual(saved.catalogDetails, {family: '', size: '', color: '', barcode: '', category: '', brand: '', salePriceMinor: null, startsAt: null, endsAt: null});
});
await check('goods return uses original delivery, allowed reason and its own request identity', async w => {
  const {order, quote} = source(w); let delivery, returned;
  const item = {id: 'goods-item-a', quantity: 3, product, contractSnapshot: {kind: 'PHYSICAL_GOOD'}, deliveries: [{id: 'delivered-a', quantity: 1, receivedAt: '2026-11-28T09:00:00.000Z', returns: []}]};
  await start(w, (route, init, next) => {
    if (route === '/store/unified-orders') return response([order]); if (route === '/store/unified-orders/unified-a') return response(order); if (route.endsWith('/quote')) return response(quote);
    if (route === '/store/orders/mine') return response([{id: 'original-a', items: [item]}]);
    if (route.endsWith('/goods-item-a/deliveries')) {delivery = JSON.parse(init.body); return response({id: delivery.requestId});}
    if (route === '/store/deliveries/delivered-a/returns') {returned = JSON.parse(init.body); return response({id: returned.requestId});} return next();
  }); await openOrder(w); await w.until(() => w.has('store-receive-goods-item-a-submit'));
  await w.input('store-receive-goods-item-a-quantity', '1'); await w.input('store-receive-goods-item-a-receivedAt', '2026-11-29T09:00'); await w.toggle('store-receive-goods-item-a-confirm', true); await w.press('store-receive-goods-item-a-submit'); await w.until(() => delivery);
  await w.until(() => w.has('store-return-delivered-a-submit')); await w.input('store-return-delivered-a-quantity', '1'); await w.press('store-return-delivered-a-reason-DEFECT'); await w.toggle('store-return-delivered-a-confirm', true); await w.press('store-return-delivered-a-submit'); await w.until(() => returned);
  assert.equal(delivery.receivedAt, '2026-11-29T06:00:00.000Z'); assert.equal(returned.reason, 'DEFECT'); assert.notEqual(returned.requestId, delivery.requestId);
});
await check('rental extension sends canonical Saudi deadline without granting approval', async w => {
  let saved; const row = {id: 'rental-a', status: 'ACTIVE', invoiceNumber: 'SYNTHETIC-RNT', items: []};
  await start(w, (route, init, next) => route === '/trips/equipment-rentals/mine' ? response([row]) : route === '/trips/equipment-rentals/rental-a/mine' ? response(row) : route.endsWith('/extension-request') ? (saved = JSON.parse(init.body), response({status: 'PENDING'})) : next());
  await w.press('store-tab-RENTALS'); await w.until(() => w.has('rental-open-rental-a')); await w.press('rental-open-rental-a'); await w.until(() => w.has('rental-extension-submit')); await w.input('rental-extension-until', '2030-04-04T18:00'); await w.toggle('rental-extension-confirm', true); await w.press('rental-extension-submit'); await w.until(() => saved);
  assert.deepEqual(saved, {requestedUntil: '2030-04-04T15:00:00.000Z'}); assert.equal(w.has('rental-handover-submit'), false); assert.equal(w.calls.some(c => c.route.startsWith('/trips/admin/')), false);
});
await check('completed goods quantities cannot show another receipt or return action', async w => {
  const {order, quote} = source(w), item = {id: 'goods-item-a', quantity: 1, product, deliveries: [{id: 'delivered-a', quantity: 1, receivedAt: '2026-11-28T09:00:00.000Z', returns: [{quantity: 1}]}]};
  await start(w, (route, init, next) => route === '/store/unified-orders' ? response([order]) : route === '/store/unified-orders/unified-a' ? response(order) : route.endsWith('/quote') ? response(quote) : route === '/store/orders/mine' ? response([{id: 'original-a', items: [item]}]) : next());
  await openOrder(w); await w.until(() => w.text().includes('اكتمل توثيق استلام الكمية'));
  assert.equal(w.has('store-receive-goods-item-a-submit'), false); assert.equal(w.has('store-return-delivered-a-submit'), false);
  assert.equal(w.calls.some(c => c.route.startsWith('/store/') && c.init.method === 'POST'), false);
});
await check('provider report filters are repeatable reads and invalid ranges never reach the server', async w => {
  const reports = [];
  await start(w, (route, init, next) => {if (route.startsWith('/store/provider/reports/orders')) {reports.push(route); assert.equal(init.method, undefined); return response([]);} return next();}, 'DIVE_CENTER');
  await w.press('store-tab-PROVIDER'); await w.press('provider-tab-REPORTS'); await w.until(() => reports.length === 1);
  await w.input('provider-report-from', '2026-11-01'); await w.input('provider-report-to', '2026-11-10'); await w.press('provider-report-filter'); await w.until(() => reports.length === 2);
  await w.input('provider-report-to', '2026-11-20'); await w.press('provider-report-filter'); await w.until(() => reports.length === 3);
  const queries = w.calls.filter(call => call.route === '/store/provider/reports/orders').map(call => call.query);
  assert.equal(queries[1], '?from=2026-11-01&to=2026-11-10'); assert.equal(queries[2], '?from=2026-11-01&to=2026-11-20');
  await w.input('provider-report-from', '2026-11-30'); await w.press('provider-report-filter'); await w.settle(); assert.equal(reports.length, 3);
});
await check('repair document rejects non-PDF bytes and deletes its private picker copy', async w => {
  const path = 'file:///private-cache/repair.pdf'; w.files.set(path, new TextEncoder().encode('NOT A PDF'));
  w.setPicker(async () => ({canceled: false, assets: [{uri: path, name: 'repair.pdf', mimeType: 'application/pdf'}]})); let uploads = 0;
  await assert.rejects(w.load('src/product-store-files.ts').withDamagePdf(10000, 'ESTIMATE', () => true, async () => {uploads++;}), /not PDF/);
  assert.equal(uploads, 0); assert.equal(w.files.has(path), false);
});
await check('repair document does not upload after account authority changes during picking', async w => {
  const path = 'file:///private-cache/repair.pdf'; w.files.set(path, new TextEncoder().encode('%PDF-synthetic')); let active = true, uploads = 0;
  w.setPicker(async () => {active = false; return {canceled: false, assets: [{uri: path, name: 'repair.pdf', mimeType: 'application/pdf'}]};});
  await assert.rejects(w.load('src/product-store-files.ts').withDamagePdf(10000, 'ESTIMATE', () => active, async () => {uploads++;})); assert.equal(uploads, 0); assert.equal(w.files.has(path), false);
});
await check('loyalty reservation binds held points and cash quote and never treats awaiting payment as collection', async w => {
  let saved; const pending = [];
  await start(w, (route, init, next) => {
    if (route === '/rewards/mine') return response({points: 750}); if (route === '/rewards/mine/entries') return response([]);
    if (route === '/rewards/centers/center-a/offers') return response([{id: 'offer-a', title: 'Synthetic reward', priceMinor: 2000, pointsCost: 1000}]);
    if (route === '/rewards/offers/offer-a/quote') return response({heldPoints: 750, cashDueMinor: 250});
    if (route === '/rewards/offers/offer-a/pending') return response(pending);
    if (route === '/rewards/offers/offer-a/reservations') {saved = JSON.parse(init.body); pending.push({id: 'reservation-a', status: 'AWAITING_PAYMENT', heldPoints: 750, topUpMinor: 250}); return response(pending[0]);} return next();
  }); await w.press('store-tab-REWARDS'); await w.input('rewards-center', 'center-a'); await w.press('rewards-load'); await w.until(() => w.has('reward-offer-offer-a')); await w.press('reward-offer-offer-a'); await w.until(() => w.has('reward-reserve-submit')); await w.toggle('reward-reserve-confirm', true); await w.press('reward-reserve-submit'); await w.until(() => saved); await w.settle();
  assert.equal(saved.points, 750); assert.equal(saved.cashDueMinor, 250); assert.equal(w.has('reward-complete-reservation-a-submit'), false); assert.equal(w.calls.some(c => c.route.endsWith('/complete')), false);
});
await check('private cart and pending orders disappear after account replacement', async w => {
  const gate = deferred(); let started = false;
  await start(w, (route, init, next) => {if (route === '/store/unified-orders' && init.method === 'POST') {started = true; return gate.promise;} return next();});
  await w.press('store-add-goods-a'); await w.press('store-tab-CART'); await w.toggle('store-cart-confirm', true); await w.press('store-cart-submit'); await w.until(() => started); await act(async () => w.load('src/session.ts').clearSession());
  gate.resolve(response({id: 'PRIVATE-OLD-ORDER', lines: []})); await w.settle(); assert.equal(w.text().includes('PRIVATE-OLD-ORDER'), false); assert.ok(w.has('sign-in-required'));
});
await check('native store English labels remain readable across catalog and cart', async w => {
  await start(w); await act(async () => w.context().setLocale('en')); assert.ok(w.text().includes('Store and services')); await w.press('store-add-goods-a'); await w.press('store-tab-CART'); assert.ok(w.text().includes('Review your cart'));
});
console.log(JSON.stringify({scope: 'NATIVE_STORE_REACT_HTTP', passed, synthetic: true, externalPayments: 0, productionWrites: 0, realDeviceAcceptance: 'NOT_RUN'}));
