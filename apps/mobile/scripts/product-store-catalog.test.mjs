import assert from 'node:assert/strict';
import {act, deferred, productWorld, response} from './product-test-runtime.mjs';
import {apiDomain} from './product-admin-domain.mjs';

let passed = 0;
const clone = value => JSON.parse(JSON.stringify(value));
const source = {id: 'catalog-product', sku: 'REG-M', nameAr: 'Synthetic regulator', description: 'Synthetic catalog only', kind: 'GOODS', currency: 'SAR', priceMinor: 10000, stockQuantity: 5, status: 'ACTIVE', updatedAt: '2026-11-29T00:00:01.000Z', catalogDetails: {family: 'REG', size: 'M', color: 'Black', barcode: '000123', category: 'Diving', brand: 'Synthetic', salePriceMinor: 9000, startsAt: '2030-01-01T06:00:30.125Z', endsAt: '2030-01-02T06:00:40.250Z'}};
const csv = 'sku,nameAr,price,stock,kind,status,currency\r\nNEW-1,"Synthetic, product",12.50,3,GOODS,ACTIVE,SAR';
async function check(name, work) {const w = await productWorld(); try {await work(w); passed++; console.log('PASS', name);} finally {await w.close();}}
async function start(w, role = 'ADMIN', handler) {
  w.fixture.data.profile.roleAssignments = [{id: 'catalog-role', role, status: 'ACTIVE'}];
  w.setHandler((path, init, next) => {
    const fallback = () => path === '/store/products' || path === '/store/admin/products' ? response([source]) : path === '/store/provider/catalog' ? response({organization: {id: 'synthetic-center', displayName: 'Synthetic center'}, products: [source]}) : next();
    return handler ? handler(path, init, fallback) : fallback();
  });
  await w.login(); await w.mount('app/store.tsx'); await w.until(() => w.has('store-add-catalog-product'));
}
const domain = apiDomain('store/product-catalog');
await check('CSV import accepts quoted Unicode data and defaults publication to drafts', async w => {
  const model = w.load('src/product-store-catalog-model.ts');
  const rows = model.parseCatalogCsv(csv.replace('Synthetic, product', 'منتج، مع ""اقتباس""\nثانٍ'));
  assert.equal(rows[0].nameAr, 'منتج، مع "اقتباس"\nثانٍ'); assert.equal(rows[0].status, 'DRAFT'); assert.equal(rows[0].priceMinor, 1250);
  assert.equal(model.parseCatalogCsv(csv, true)[0].status, 'ACTIVE');
  assert.deepEqual(domain('catalogDetails', rows[0].catalogDetails, rows[0].priceMinor), clone(rows[0].catalogDetails));
});
await check('CSV parser rejects excess rows, malformed quotes, duplicate SKUs, extra fields and provider currency changes', async w => {
  const parse = w.load('src/product-store-catalog-model.ts').parseCatalogCsv;
  const header = 'sku,nameAr,price,stock,kind\n';
  for (const invalid of ['sku,nameAr,price,stock,kind,actorId\na,b,1,1,GOODS,owner', header + 'a,"b"x,1,1,GOODS', header + 'a,b,1,1,GOODS\na,c,2,1,GOODS', header + Array.from({length: 201}, (_, i) => `p${i},b,1,1,GOODS`).join('\n'), csv + ',extra', header + 'a,b,1.001,1,GOODS', 'x'.repeat(2 * 1024 * 1024 + 1)]) assert.throws(() => parse(invalid));
  assert.throws(() => parse(csv.replace('SAR', 'USD'), false, true));
  assert.equal(parse(header + Array.from({length: 200}, (_, i) => `p${i},b,1,1,GOODS`).join('\n')).length, 200);
});
await check('catalog round trips currency precision and full original discount timestamps', async w => {
  const model = w.load('src/product-store-catalog-model.ts');
  for (const [currency, minor, decimal] of [['BHD', 1234, '1.234'], ['JPY', 1234, '1234'], ['SAR', 1234, '12.34']]) {
    assert.equal(model.decimalMinor(minor, currency), decimal);
    const row = {...source, currency, priceMinor: minor, catalogDetails: {...source.catalogDetails, salePriceMinor: minor - 1}};
    const restored = model.parseCatalogCsv(model.catalogCsv([row]), true)[0];
    assert.equal(restored.priceMinor, minor); assert.equal(restored.catalogDetails.salePriceMinor, minor - 1);
    assert.equal(restored.catalogDetails.startsAt, source.catalogDetails.startsAt); assert.equal(restored.catalogDetails.endsAt, source.catalogDetails.endsAt);
    assert.deepEqual(domain('catalogDetails', restored.catalogDetails, minor), clone(restored.catalogDetails));
  }
  assert.throws(() => model.catalogInput({sale: '100.00'}, 10000));
  assert.throws(() => model.catalogInput({startsAt: '2030-02-30T09:00', sale: '1.00'}, 10000));
});
await check('spreadsheet exports escape formulas without treating uncollected orders as revenue', async w => {
  const model = w.load('src/product-store-catalog-model.ts');
  const exported = model.catalogCsv([{...source, sku: '=HYPERLINK("https://synthetic.invalid")', nameAr: '@SUM(1,2)'}]);
  assert.ok(exported.includes('"\'=HYPERLINK')); assert.ok(exported.includes('"\'@SUM'));
  const orders = model.orderCsv([{id: 'order1', status: 'CREATED', totalMinor: 12550, currency: 'SAR', createdAt: '2030-01-01T00:00:00Z'}]);
  assert.ok(orders.includes('"orderValue"')); assert.ok(orders.includes('"CREATED"')); assert.ok(orders.includes('"125.50"')); assert.ok(!orders.toLowerCase().includes('revenue'));
});
await check('non-administrator never exposes or reads platform catalog administration', async w => {
  await start(w, 'CUSTOMER'); await w.settle(); assert.equal(w.has('store-tab-ADMIN'), false); assert.equal(w.calls.some(call => call.route.startsWith('/store/admin/')), false);
});
await check('provider editor retains original metadata and timestamp precision and pins the server revision', async w => {
  let saved;
  await start(w, 'DIVE_CENTER', (path, init, next) => path === '/store/provider/products/catalog-product' ? (saved = JSON.parse(init.body), response(source)) : next());
  await w.press('store-tab-PROVIDER'); await w.until(() => w.has('provider-product-edit-catalog-product')); await w.press('provider-product-edit-catalog-product');
  await w.input('provider-product-description', 'Updated synthetic description'); await w.toggle('provider-product-confirm', true); await w.press('provider-product-submit'); await w.until(() => saved);
  assert.equal(saved.expectedUpdatedAt, source.updatedAt); assert.deepEqual(saved.catalogDetails, source.catalogDetails); assert.equal(saved.description, 'Updated synthetic description');
  assert.equal(Object.hasOwn(saved, 'organizationId'), false); assert.deepEqual(domain('catalogDetails', saved.catalogDetails, saved.priceMinor), saved.catalogDetails);
});
await check('independent provider variant uses a unique SKU and stable source group without inventing stock', async w => {
  let saved;
  await start(w, 'DIVE_CENTER', (path, init, next) => path === '/store/provider/products' ? (saved = JSON.parse(init.body), response({...source, id: saved.requestId})) : next());
  await w.press('store-tab-PROVIDER'); await w.until(() => w.has('provider-product-variant-catalog-product')); await w.press('provider-product-variant-catalog-product');
  await w.input('provider-product-sku', 'REG-L'); await w.input('provider-product-size', 'L'); await w.toggle('provider-product-confirm', true); await w.press('provider-product-submit'); await w.until(() => saved);
  assert.equal(saved.stockQuantity, 0); assert.equal(saved.status, 'DRAFT'); assert.equal(saved.catalogDetails.family, 'REG'); assert.equal(saved.catalogDetails.size, 'L'); assert.equal(saved.catalogDetails.barcode, ''); assert.match(saved.requestId, /^[0-9a-f-]{36}$/); assert.equal(Object.hasOwn(saved, 'variantOf'), false);
});
await check('platform variant binds the original product and a conflicted edit requires rereading', async w => {
  const writes = [];
  await start(w, 'ADMIN', (path, init, next) => path === '/store/admin/products' && init.method === 'POST' ? (writes.push(JSON.parse(init.body)), response({message: 'Synthetic conflict'}, 409)) : next());
  await w.press('store-tab-ADMIN'); await w.until(() => w.has('admin-product-variant-catalog-product')); await w.press('admin-product-variant-catalog-product');
  await w.input('admin-product-sku', 'REG-L'); await w.toggle('admin-product-confirm', true); await w.press('admin-product-submit'); await w.until(() => writes.length === 1); await w.settle();
  assert.equal(writes[0].variantOf, source.id); assert.equal(Object.hasOwn(writes[0], 'requestId'), false); assert.equal(w.has('admin-product-submit'), false); assert.ok(w.has('admin-product-reload'));
});
await check('import preview defaults to drafts and same-frame/lost-response retries reuse the exact original body', async w => {
  const gate = deferred(), writes = [];
  await start(w, 'ADMIN', (path, init, next) => path === '/store/admin/catalog/import' ? (writes.push(JSON.parse(init.body)), writes.length === 1 ? gate.promise : response({message: 'Synthetic response still lost'}, 500)) : next());
  const path = 'file:///private-cache/catalog.csv'; w.files.set(path, new TextEncoder().encode(csv)); w.setPicker(async () => ({canceled: false, assets: [{uri: path, name: 'catalog.csv', mimeType: 'text/csv'}]}));
  await w.press('store-tab-ADMIN'); await w.until(() => w.has('admin-catalog-import-open')); await w.press('admin-catalog-import-open'); await w.press('catalog-file'); await w.until(() => w.text().includes('Synthetic, product'));
  assert.equal(w.files.has(path), false); await w.toggle('catalog-import-confirm', true);
  await act(async () => {const tap = w.find('catalog-import-save', 'Pressable').props.onPress; tap(); tap();}); await w.until(() => writes.length === 1);
  gate.resolve(response({message: 'Lost response'}, 500)); await w.until(() => !w.find('catalog-import-save', 'Pressable').props.disabled); await w.press('catalog-import-save'); await w.until(() => writes.length === 2);
  assert.deepEqual(writes[1], writes[0]); assert.equal(writes[0].rows[0].status, 'DRAFT'); assert.equal(w.find('catalog-file', 'Pressable').props.disabled, true); assert.equal(Object.hasOwn(writes[0], 'actorId'), false);
});
await check('native CSV export is explicit, authenticated and removes its private cache file', async w => {
  await start(w); await w.press('store-tab-ADMIN'); await w.until(() => w.has('admin-catalog-export')); assert.equal(w.shared.length, 0); await w.press('admin-catalog-export'); await w.until(() => w.shared.length === 1); await w.settle();
  assert.equal(w.shared[0].options.mimeType, 'text/csv'); assert.ok(new TextDecoder().decode(w.shared[0].bytes).includes(source.sku)); assert.equal(w.files.has(w.shared[0].file), false);
});
await check('CSV picker never exposes bytes after an account replacement', async w => {
  const path = 'file:///private-cache/catalog.csv'; let active = true; w.files.set(path, new TextEncoder().encode(csv)); w.setPicker(async () => {active = false; return {canceled: false, assets: [{uri: path, name: 'catalog.csv', mimeType: 'text/csv'}]};});
  await assert.rejects(w.load('src/product-store-files.ts').pickCatalogCsv(() => active)); assert.equal(w.files.has(path), false);
});
await check('activity sale keeps course base immutable and preserves current revision and exact sale period', async w => {
  let saved; const row = {id: 'course-a', type: 'course', title: 'Synthetic course', baseMinor: 10000, currency: 'SAR', revision: source.updatedAt, sale: {...source.catalogDetails, baseMinor: 10000}};
  await start(w, 'ADMIN', (path, init, next) => path === '/store/admin/activity-promotions' ? response([row]) : path === '/store/admin/activity-promotions/course/course-a' ? (saved = JSON.parse(init.body), response({id: row.id})) : next());
  await w.press('store-tab-ADMIN'); await w.press('store-admin-tab-PROMOTIONS'); await w.until(() => w.has('activity-promotion-course-a')); await w.press('activity-promotion-course-a'); assert.equal(w.has('activity-promotion-save-base'), false);
  await w.input('activity-promotion-save-sale', '85.00'); await w.toggle('activity-promotion-save-confirm', true); await w.press('activity-promotion-save-submit'); await w.until(() => saved);
  assert.deepEqual(saved, {baseMinor: 10000, revision: source.updatedAt, sale: {salePriceMinor: 8500, startsAt: source.catalogDetails.startsAt, endsAt: source.catalogDetails.endsAt}});
  assert.equal(apiDomain('store/activity-promotions')('normalizeSale', saved.sale, 10000).salePriceMinor, 8500);
});
await check('order administration sends only the reviewed transition and keeps collected values separate', async w => {
  let saved; const order = {id: 'order-a', status: 'CREATED', currency: 'SAR', totalMinor: 12550, createdAt: '2030-01-01T00:00:00Z', items: [], account: {email: 'synthetic@example.invalid'}};
  await start(w, 'ADMIN', (path, init, next) => path === '/store/admin/orders' ? response([order]) : path === '/store/admin/orders/order-a/status' ? (saved = JSON.parse(init.body), response({...order, status: saved.status})) : next());
  await w.press('store-tab-ADMIN'); await w.press('store-admin-tab-ORDERS'); await w.until(() => w.has('admin-order-open-order-a')); await w.press('admin-order-open-order-a'); await w.press('admin-order-transition-status-CONFIRMED'); await w.toggle('admin-order-transition-confirm', true); await w.press('admin-order-transition-submit'); await w.until(() => saved); assert.deepEqual(saved, {status: 'CONFIRMED'});
  assert.equal(w.calls.some(call => /checkout|payment|refund/.test(call.route)), false);
});
await check('late administrator catalog data is discarded after a role replacement', async w => {
  const gate = deferred(); let held = false;
  await start(w, 'ADMIN', (path, init, next) => path === '/store/admin/products' ? (held = true, gate.promise) : next());
  await w.press('store-tab-ADMIN'); await w.until(() => held);
  w.fixture.data.profile.roleAssignments = [{id: 'replacement-role', role: 'CUSTOMER', status: 'ACTIVE'}]; await w.login(); gate.resolve(response([{...source, nameAr: 'PRIVATE OLD CATALOG'}])); await w.settle();
  assert.equal(w.text().includes('PRIVATE OLD CATALOG'), false); assert.equal(w.has('store-tab-ADMIN'), false);
});
console.log(`Native store catalog: ${passed}/${passed} passed; loopback data only, no production catalog or provider action.`);
