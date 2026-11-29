import assert from 'node:assert/strict';
import {act, deferred, productWorld, response} from './product-test-runtime.mjs';
import {apiDomain} from './product-admin-domain.mjs';

const domain = apiDomain('procurement-lab/procurement-lab.domain'), exchange = apiDomain('procurement-lab/procurement-api-contract'), proof = apiDomain('organizations/procurement.domain');
const constants = domain(null), contract = exchange('procurementExchangeContract');
const integration = {revision: 0, protocol: contract.protocol, state: 'NOT_CONFIGURED', authMode: 'BEARER', displayName: 'Synthetic integration', endpoint: null, credentialRef: null, credentialOptions: [{ref: 'test-ref', label: 'Synthetic registered reference', configured: true}], missing: ['ENDPOINT_REQUIRED'], configHash: null, businessExchangeEnabled: false, connectionCheckCurrent: false, lastCheck: null};
const clone = value => JSON.parse(JSON.stringify(value));
let passed = 0;
async function check(name, work) {const w = await productWorld(); try {await work(w); passed++; console.log('PASS', name);} finally {await w.close();}}
function fixture() {
  let state = domain('createLabState', 'synthetic-lab', '2026-11-28T00:00:00.000Z'), revision = 1;
  const events = [{id: 'event-1', action: 'CREATE', role: 'MAKER', revision, occurredAt: '2026-11-28T00:00:00Z'}];
  const value = () => ({id: 'synthetic-lab', synthetic: true, scope: 'PROCUREMENT_LAB', scenario: 'STANDARD_V1', revision, digest: proof('hash', {state, revision}), ...domain('labProjection', state), roles: constants.LAB_ROLES, actions: domain('labActions', state), events: clone(events), limits: constants.LAB_LIMITS, realRepresentativeAcceptance: false, realFinancialEffects: false, externalTraffic: false});
  return {value, apply: (action, role, payload) => {state = domain('applyLabAction', state, action, role, payload, {eventId: 'event-' + (revision + 1), occurredAt: '2026-11-28T01:' + String(revision).padStart(2, '0') + ':00Z'}); revision++; events.push({id: 'event-' + revision, action, role, revision, occurredAt: '2026-11-28T01:00:00Z'}); return value();}};
}
function workspace(f, settings = integration) {const item = f.value(); return {synthetic: true, scope: 'PROCUREMENT_LAB', sessions: [{id: item.id, scenario: item.scenario, revision: item.revision, digest: item.digest, status: item.status, amountMinor: item.totals.amountMinor, currency: 'SAR'}], capabilities: {create: {allowed: true}}, integration: settings, contract};}
async function start(w, f, intercept, params = {}) {
  w.fixture.data.profile.roleAssignments = [{id: 'lab-admin', role: 'ADMIN', status: 'ACTIVE'}];
  w.setHandler((path, init, next) => {const fallback = () => path === '/procurement-lab/workspace' ? response(workspace(f)) : path === '/procurement-lab/sessions/synthetic-lab' ? response(f.value()) : next(); return intercept ? intercept(path, init, fallback) : fallback();});
  await w.login(); await w.mount('app/procurement-lab.tsx', params); await w.until(() => w.has('procurement-lab-loaded'));
}
await check('client rejects business-enabled or real-acceptance claims and source role substitutions', async w => {
  const model = w.load('src/product-procurement-lab-model.ts'), f = fixture(), record = f.value();
  assert.equal(model.labSession(record).synthetic, true);
  for (const bad of [{...record, realFinancialEffects: true}, {...record, realRepresentativeAcceptance: true}, {...record, externalTraffic: true}, {...record, acceptance: {...record.acceptance, globalClosureGranted: true}}, {...record, actions: {...record.actions, RECOMMEND: {...record.actions.RECOMMEND, role: 'OWNER'}}}, {...record, lines: [{...record.lines[0], remainingQuantity: -1}]}]) assert.throws(() => model.labSession(bad));
  assert.throws(() => model.labWorkspace({...workspace(f), integration: {...integration, businessExchangeEnabled: true}}));
  assert.throws(() => model.labWorkspace({...workspace(f), contract: {...contract, boundary: {...contract.boundary, businessWrites: true}}}));
});
await check('explicit simulation line amounts follow the actual procurement source validator', async w => {
  const model = w.load('src/product-procurement-lab-model.ts');
  const values = {'line-a-description': 'Synthetic item', 'line-a-quantity': '3', 'line-a-price': '12.50', 'line-a-tax': '1.00', 'line-a-treatment': 'TAXABLE', 'line-a-reason': 'Synthetic explicit amount only'};
  const lines = model.syntheticLines(values, ['line-a']); assert.deepEqual(proof('purchaseLines', lines), clone(lines)); assert.equal(lines[0].taxMinor, 100);
  assert.throws(() => model.syntheticLines({...values, 'line-a-treatment': 'EXEMPT'}, ['line-a']));
  assert.throws(() => model.syntheticLines({...values, 'line-a-quantity': '1.5'}, ['line-a']));
});
await check('all fourteen lab actions use the real source state machine, including reversal, recovery and invalidated acceptance', async w => {
  const model = w.load('src/product-procurement-lab-model.ts'), f = fixture(), seen = new Set();
  const apply = (action, values = {}) => {const before = f.value(), payload = model.labPayload(action, values, before); seen.add(action); return f.apply(action, before.actions[action].role, clone(payload));};
  apply('RECOMMEND', {decision: 'APPROVE', note: 'Synthetic recommendation'}); apply('APPROVE', {decision: 'APPROVE', note: 'Synthetic decision'});
  apply('INVOICE', {reference: 'SIM-INVOICE'}); apply('RECEIVE', {reference: 'SIM-RECEIPT-1', quantity0: '1', quantity1: '0'});
  assert.throws(() => model.labPayload('PREPARE_SETTLEMENT', {}, f.value()));
  apply('RECEIVE', {reference: 'SIM-RECEIPT-2', quantity0: '2', quantity1: '2'}); apply('RECEIPT_ACCEPTANCE', {note: 'Synthetic receipt evidence reviewed'});
  apply('PREPARE_SETTLEMENT'); apply('APPROVE_SETTLEMENT', {decision: 'APPROVE', note: 'Synthetic settlement decision'}); apply('CONFIRM_SETTLEMENT', {reference: 'SIM-OUT'});
  const accepted = apply('ACCEPTANCE', {note: 'Simulation completion only'}); assert.equal(accepted.acceptance.valid, true); assert.equal(accepted.acceptance.globalClosureGranted, false);
  const reverse = apply('REVERSE', {reference: 'SIM-RETURN', reason: 'Synthetic reversal path'}); assert.equal(reverse.acceptance.valid, false); assert.equal(reverse.status, 'RECOVERY_REQUIRED');
  apply('PREPARE_RECOVERY'); apply('APPROVE_RECOVERY', {decision: 'APPROVE', note: 'Synthetic recovery decision'}); apply('CONFIRM_RECOVERY', {reference: 'SIM-IN'});
  const final = apply('ACCEPTANCE', {note: 'Synthetic recovery evidence reviewed'}); assert.equal(final.totals.netPaidMinor, 0); assert.equal(final.status, 'RECOVERED');
  const cancel = fixture(), record = cancel.value(); cancel.apply('CANCEL', 'OWNER', clone(model.labPayload('CANCEL', {reason: 'Synthetic cancellation'}, record))); seen.add('CANCEL'); assert.equal(cancel.value().status, 'CANCELLED');
  assert.deepEqual([...seen].sort(), Object.keys(constants.LAB_ACTION_ROLES).sort()); assert.equal(final.acceptance.realRepresentativeAcceptance, false);
});
await check('stale source digest, wrong role and mismatched invoice are not accepted by the actual action contract', async w => {
  const f = fixture(), model = w.load('src/product-procurement-lab-model.ts');
  assert.throws(() => f.apply('RECOMMEND', 'OWNER', {decision: 'APPROVE', note: 'Wrong simulated role'}));
  f.apply('RECOMMEND', 'RECOMMENDER', {decision: 'APPROVE', note: 'Synthetic'}); f.apply('APPROVE', 'OWNER', {decision: 'APPROVE', note: 'Synthetic'});
  assert.throws(() => f.apply('INVOICE', 'ACCOUNTANT', {...model.labPayload('INVOICE', {reference: 'SIM-X'}, f.value()), amountMinor: 1}));
  f.apply('RECEIVE', 'RECEIVER', {reference: 'SIM-R', quantities: [{lineId: 'LINE-TAXABLE', quantity: 3}, {lineId: 'LINE-EXEMPT', quantity: 2}]});
  assert.throws(() => f.apply('RECEIPT_ACCEPTANCE', 'ACCEPTOR', {evidenceDigest: '0'.repeat(64), note: 'Stale evidence'}));
});
await check('native role choice sends the exact current revision/digest and never grants actual authority', async w => {
  const f = fixture(); let saved;
  await start(w, f, (path, init, next) => path === '/procurement-lab/sessions/synthetic-lab/actions' ? (saved = JSON.parse(init.body), response(f.apply(saved.action, saved.role, saved.payload))) : next(), {sessionId: 'synthetic-lab'});
  await w.until(() => w.has('lab-session-loaded')); const before = f.value(); await w.press('lab-role-RECOMMENDER'); await w.press('lab-action-RECOMMEND'); await w.press('lab-action-form-decision-APPROVE'); await w.input('lab-action-form-note', 'Synthetic recommendation only'); await w.toggle('lab-action-form-confirm', true); await w.press('lab-action-form-submit'); await w.until(() => saved);
  assert.equal(saved.expectedRevision, before.revision); assert.equal(saved.expectedDigest, before.digest); assert.equal(saved.role, 'RECOMMENDER'); assert.equal(Object.hasOwn(saved, 'actorId'), false); assert.equal(Object.hasOwn(saved, 'accountId'), false); assert.equal(f.value().status, 'RECOMMENDED');
});
await check('uncertain simulation creation retains one request and exact lines across a same-frame double tap', async w => {
  const f = fixture(), gate = deferred(), writes = [];
  await start(w, f, (path, init, next) => path === '/procurement-lab/sessions' ? (writes.push(JSON.parse(init.body)), writes.length === 1 ? gate.promise : response(f.value())) : next());
  await w.press('lab-create-open'); await w.toggle('lab-create-confirm', true); await act(async () => {const tap = w.find('lab-create-save', 'Pressable').props.onPress; tap(); tap();}); await w.until(() => writes.length === 1);
  gate.resolve(response({message: 'Synthetic lost response'}, 500)); await w.until(() => !w.find('lab-create-save', 'Pressable').props.disabled); await w.press('lab-create-save'); await w.until(() => writes.length === 2);
  assert.deepEqual(writes[1], writes[0]); assert.equal(writes[0].scenario, 'STANDARD_V1'); assert.deepEqual(proof('purchaseLines', writes[0].lines), writes[0].lines); assert.match(writes[0].requestId, /^[a-f0-9-]{36}$/);
});
await check('integration uses registered credential references and pins configuration without auto-connecting', async w => {
  const f = fixture(); let saved, settings = clone(integration);
  await start(w, f, (path, init, next) => {
    if (path === '/procurement-lab/workspace') return response(workspace(f, settings));
    if (path === '/procurement-lab/integration') {saved = JSON.parse(init.body); settings = {...settings, ...saved, revision: 1, state: 'CONFIGURED', configHash: 'a'.repeat(64), missing: []}; return response(settings);}
    return next();
  }, {view: 'INTEGRATION'});
  await w.until(() => w.has('lab-integration-loaded')); await w.input('lab-integration-endpoint', 'https://procurement.example.org/api/'); await w.press('lab-integration-credential-test-ref'); await w.toggle('lab-integration-confirm', true); await w.press('lab-integration-save'); await w.until(() => saved);
  assert.equal(saved.expectedRevision, 0); assert.equal(saved.credentialRef, 'test-ref'); assert.equal(saved.protocol, contract.protocol);
  for (const field of ['secret', 'token', 'apiKey', 'actorId', 'secretEnv']) assert.equal(Object.hasOwn(saved, field), false);
  assert.equal(w.calls.some(call => call.route === '/procurement-lab/integration/check'), false);
});
await check('connection check requires the unchanged saved configuration and a separate explicit action', async w => {
  const f = fixture(), settings = {...integration, revision: 3, state: 'CONFIGURED', configHash: 'd'.repeat(64), endpoint: 'https://procurement.example.org/', authMode: 'NONE', missing: []}; let checked;
  await start(w, f, (path, init, next) => path === '/procurement-lab/workspace' ? response(workspace(f, settings)) : path === '/procurement-lab/integration/check' ? (checked = JSON.parse(init.body), response(settings)) : next(), {view: 'INTEGRATION'});
  await w.until(() => w.has('lab-integration-loaded')); assert.equal(w.find('lab-integration-check', 'Pressable').props.disabled, true); await w.input('lab-integration-name', 'Changed draft'); await w.toggle('lab-integration-confirm', true); assert.equal(w.find('lab-integration-check', 'Pressable').props.disabled, true);
  await w.input('lab-integration-name', settings.displayName); await w.toggle('lab-integration-confirm', true); await w.press('lab-integration-check'); await w.until(() => checked); assert.equal(checked.expectedConfigHash, settings.configHash); assert.equal(checked.expectedRevision, 3);
});
await check('connection freshness expires at fifteen minutes and rejects future or foreign-config receipts', async w => {
  const model = w.load('src/product-procurement-lab-model.ts'), now = Date.now(), fresh = {...integration, state: 'CONNECTION_VERIFIED', configHash: 'a'.repeat(64), connectionCheckCurrent: true, lastCheck: {status: 'SUCCEEDED', code: 'CAPABILITIES_VERIFIED', configHash: 'a'.repeat(64), checkedAt: new Date(now).toISOString(), externalRequestAttempted: true}};
  assert.equal(model.labConnectionFresh(fresh, now + 899999), true); assert.equal(model.labConnectionFresh(fresh, now + 900000), false); assert.equal(model.labConnectionFresh(fresh, now - 1), false); assert.equal(model.labConnectionFresh({...fresh, configHash: 'b'.repeat(64)}, now), false);
});
await check('message validator rejects a late result after editing and never executes exchange messages', async w => {
  const f = fixture(), gate = deferred(); let held = false, body;
  await start(w, f, (path, init, next) => path === '/procurement-lab/exchange/validate' ? (held = true, body = JSON.parse(init.body), gate.promise) : next(), {view: 'INTEGRATION'});
  await w.until(() => w.has('lab-message-validate')); await w.press('lab-message-validate'); await w.until(() => held);
  assert.equal(exchange('exchangeMessage', body.message).kind, 'PURCHASE_ORDER'); await w.input('lab-message-json', '{"changed":true}'); gate.resolve(response({valid: true, issues: [], execution: 'VALIDATION_ONLY', businessEffects: false, normalized: body.message, messageDigest: 'b'.repeat(64)})); await w.settle();
  assert.equal(w.has('lab-validation-result'), false); assert.equal(w.calls.some(call => /\/sessions|\/integration\/check/.test(call.route) && call.init.method === 'POST'), false);
});
await check('non-administrator never requests owner simulation data', async w => {
  w.fixture.data.profile.roleAssignments = [{id: 'customer-role', role: 'CUSTOMER', status: 'ACTIVE'}]; await w.login(); await w.mount('app/procurement-lab.tsx'); await w.settle(); assert.equal(w.calls.some(call => call.route.startsWith('/procurement-lab')), false);
});
console.log(`Native procurement lab: ${passed}/${passed} passed. Actual domain functions with controlled loopback fixtures; no PostgreSQL, external provider check, production financial effect, or real representative acceptance.`);
