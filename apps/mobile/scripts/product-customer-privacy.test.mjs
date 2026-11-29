import assert from 'node:assert/strict';
import {customerServerSource} from './product-customer-server-source.mjs';
import {act, deferred, productWorld, response} from './product-test-runtime.mjs';

const {PrivacyGrievanceService} = customerServerSource('customer-service/privacy-grievance.service');
const {parsePin} = customerServerSource('privacy/retention-source');
// Only check the real service's input phase. No test transaction or notification is executed.
const validateGrievance = new PrivacyGrievanceService({serializable: async () => ({inputValidated: true})}, {}, {});
const stamp = '2026-11-29T08:00:00.000Z', pin = {documentId: 'decision-source', version: 3, contentHash: 'a'.repeat(64), sourceHash: 'b'.repeat(64)};
const nativeModules = {'react-native-audio-api': {AudioManager: {setAudioSessionActivity: async active => {assert.equal(active, false);}}}};
const writes = w => w.calls.filter(call => call.init.method === 'POST' && !call.route.startsWith('/auth/'));
let passed = 0;
async function check(name, run) {const w = await productWorld({nativeModules}); try {await run(w); passed++; console.log('PASS', name);} finally {await w.close();}}
function fixture(w, options = {}) {
  const state = {uncertain: false, executeResponses: [], executions: [], hold: {id: 'hold-1', reason: 'Synthetic hold', releasePending: false, canConfirmRelease: false},
    row: {id: 'privacy-1', organization: {displayName: 'Synthetic dive center'}, description: 'Synthetic privacy grievance', state: 'CENTER_PENDING', dueAt: new Date(Date.now() + 86400000).toISOString(), mine: false, canCenter: false, canDepartment: false, canAppeal: false, canManageHolds: false, personalDataRequestId: 'request-1', requestKind: 'ERASURE', requestDomain: 'BOOKINGS', hasExecutionProof: false, ...options}, activation: null, dispositionBound: false};
  state.handler = async (route, init, next) => {
    const method = init.method ?? 'GET', body = init.body ? JSON.parse(init.body) : {};
    if (route === '/customer-service/cases/mine') return response([]);
    if (route === '/privacy/grievances' && method === 'GET') return response({centers: [{id: 'center-1', displayName: 'Synthetic dive center'}], topics: [{domain: 'bookings', ar: 'بيانات الحجوزات', en: 'Booking data'}], items: [state.row], page: 1, more: true, canActivateRetention: options.canActivateRetention === true});
    if (route === '/privacy/grievances' && method === 'POST') {await validateGrievance.submit('actor', body); return state.uncertain ? response({}, 503) : response({id: 'privacy-new', state: 'CENTER_PENDING'});}
    if (route === '/privacy/grievances/privacy-1/actions') {await validateGrievance.act('actor', 'privacy-1', body); state.row.state = body.action === 'CENTER_HANDLE' ? 'CENTER_HANDLING' : 'RESOLVED'; state.row.canCenter = state.row.canDepartment = false; return response({id: 'privacy-1', state: state.row.state});}
    if (route === '/privacy/grievances/privacy-1/appeal') {await validateGrievance.appeal('actor', 'privacy-1', body); state.row.canAppeal = false; state.row.state = 'DEPARTMENT_PENDING'; return response({id: 'privacy-1', state: state.row.state});}
    if (route === '/privacy/grievances/privacy-1/erasure-options') return response({enabled: options.erasureEnabled === true, requestKind: 'ERASURE', requestDomain: 'BOOKINGS', sources: [{label: 'Synthetic approved disposition v3', source: pin}], holds: [state.hold], effectiveFrom: stamp});
    if (route === '/privacy/grievances/privacy-1/erasure') {parsePin(body.source); assert.deepEqual(Object.keys(body).sort(), ['operationId', 'source']); state.executions.push(body); const kind = state.executeResponses.shift() ?? 'complete'; if (kind === 'unknown') return response({}, 503); if (kind === 'incomplete') return response({operationId: body.operationId, executed: true, externalReceiptSaved: false}); state.row.hasExecutionProof = true; return response({operationId: body.operationId, executed: true, externalReceiptSaved: true, executionAuditId: 'synthetic-execution-audit'});}
    if (route.endsWith('/retention-holds/hold-1/release')) {assert.deepEqual(Object.keys(body), ['reason']); state.hold.releasePending = true; return response({id: 'hold-1', released: false});}
    if (route.endsWith('/retention-holds')) return response({id: 'hold-new', held: true});
    if (route === '/privacy/retention-activation' && method === 'GET') return response({canActivate: true, sources: [{label: 'Synthetic reviewed activation', source: pin}], dispositionSources: [{label: 'Synthetic reviewed disposition', source: pin, authorized: state.dispositionBound}], templatesReady: true, effectiveFrom: state.activation});
    if (route === '/privacy/retention-activation' && method === 'POST') {parsePin(body.source); state.activation = stamp; return response({effectiveFrom: stamp, source: body.source, automaticDeletionAuthorized: false});}
    if (route === '/privacy/retention-dispositions') {parsePin(body.source); state.dispositionBound = true; return response({authorized: true, executed: false});}
    return next();
  };
  w.setHandler(state.handler); return state;
}
async function open(w, options) {const state = fixture(w, options); await w.login(); await w.mount('app/customer-service.tsx'); await w.until(() => w.has('support-tab-PRIVACY')); await w.press('support-tab-PRIVACY'); await w.until(() => w.has('privacy-open-privacy-1')); return state;}
async function record(w) {await w.press('privacy-open-privacy-1'); await w.until(() => w.has('privacy-case-privacy-1'));}
await check('grievance authority comes from server capabilities, never from a global role or the visible case', async w => {
  await open(w); await record(w); assert.ok(!w.has('privacy-resolve') && !w.has('privacy-center-handle') && !w.has('privacy-erasure-open') && !w.has('privacy-appeal')); assert.ok(!w.has('privacy-retention-open')); assert.equal(writes(w).length, 0);
});
await check('new grievance selects an affiliated center and current topic and freezes an uncertain request key', async w => {
  const state = await open(w); state.uncertain = true; await w.press('privacy-new'); await w.press('privacy-grievance-create-centerId-center-1'); await w.press('privacy-grievance-create-topic-bookings'); await w.input('privacy-grievance-create-description', 'Synthetic data correction grievance only'); await w.toggle('privacy-grievance-create-confirm', true); await w.press('privacy-grievance-create-submit'); const body = JSON.parse(writes(w)[0].init.body); assert.equal(body.centerId, 'center-1'); assert.equal(body.topic, 'bookings'); assert.match(body.requestKey, /^[\w-]{16,64}$/); assert.equal(w.find('privacy-grievance-create-description', 'TextInput').props.editable, false); assert.equal(writes(w).length, 1);
});
await check('linked data decision cannot claim APPLIED without evidence; center payload omits department report', async w => {
  await open(w, {canCenter: true}); await record(w); assert.ok(!w.has('privacy-resolve-disposition-APPLIED')); await w.press('privacy-resolve-disposition-DEFERRED'); await w.input('privacy-resolve-message', 'Record remains subject to retention review.'); await w.toggle('privacy-resolve-confirm', true); await w.press('privacy-resolve-submit'); assert.deepEqual(JSON.parse(writes(w)[0].init.body), {action: 'CENTER_RESOLVE', message: 'Record remains subject to retention review.', disposition: 'DEFERRED'});
});
await check('department resolution requires its internal report and may use APPLIED only with linked proof', async w => {
  await open(w, {canDepartment: true, hasExecutionProof: true, state: 'DEPARTMENT_PENDING'}); await record(w); await w.press('privacy-resolve-disposition-APPLIED'); await w.input('privacy-resolve-message', 'Synthetic linked proof is recorded.'); await w.toggle('privacy-resolve-confirm', true); await w.press('privacy-resolve-submit'); assert.equal(writes(w).length, 0); await w.input('privacy-resolve-report', 'Synthetic report for authorized management.'); await w.toggle('privacy-resolve-confirm', true); await w.press('privacy-resolve-submit'); const body = JSON.parse(writes(w)[0].init.body); assert.equal(body.action, 'DEPARTMENT_RESOLVE'); assert.equal(body.disposition, 'APPLIED'); assert.ok(body.report);
});
await check('a customer appeal uses only the exposed eligibility and leaves the decision pending', async w => {
  const state = await open(w, {canAppeal: true, mine: true, state: 'RESOLVED'}); await record(w); await w.input('privacy-appeal-reason', 'The source record needs an independent second review.'); await w.toggle('privacy-appeal-confirm', true); await w.press('privacy-appeal-submit'); await w.until(() => state.row.state === 'DEPARTMENT_PENDING'); assert.equal(writes(w)[0].route, '/privacy/grievances/privacy-1/appeal');
});
await check('erasure remains blocked when the existing backend gate is disabled despite a source being listed', async w => {
  await open(w, {canCenter: true}); await record(w); await w.press('privacy-erasure-open'); await w.until(() => w.has('privacy-erasure-loaded')); assert.ok(!w.has('privacy-erasure-command')); assert.ok(w.has('privacy-hold')); assert.equal(writes(w).length, 0);
});
await check('incomplete erasure receipt never becomes completion; explicit retry preserves operation and original source', async w => {
  const state = await open(w, {canCenter: true, erasureEnabled: true}); state.executeResponses.push('incomplete', 'complete'); await record(w); await w.press('privacy-erasure-open'); await w.until(() => w.has('privacy-erasure-source-0')); await w.press('privacy-erasure-source-0'); await w.toggle('privacy-erasure-confirm', true); await w.press('privacy-erasure-execute'); assert.ok(w.has('privacy-erasure-uncertain')); assert.ok(!w.has('privacy-erasure-confirmed')); assert.equal(state.executions.length, 1); await w.toggle('privacy-erasure-confirm', true); await w.press('privacy-erasure-execute'); await w.until(() => w.has('privacy-erasure-confirmed')); assert.deepEqual(state.executions[0], state.executions[1]); assert.deepEqual(state.executions[0].source, pin); assert.equal(w.shared.length, 0);
});
await check('first hold release remains pending another reviewer and cannot be repeated by that same UI actor', async w => {
  const state = await open(w, {state: 'RESOLVED', canManageHolds: true}); await record(w); await w.press('privacy-erasure-open'); await w.until(() => w.has('privacy-hold-release-hold-1')); await w.input('privacy-hold-release-hold-1-reason', 'Synthetic retention restriction has ended.'); await w.toggle('privacy-hold-release-hold-1-confirm', true); await w.press('privacy-hold-release-hold-1-submit'); await w.until(() => w.has('privacy-case-privacy-1')); if (!w.has('privacy-erasure-loaded')) await w.press('privacy-erasure-open'); await w.until(() => w.has('privacy-hold-pending-hold-1')); assert.ok(!w.has('privacy-hold-release-hold-1')); assert.equal(state.hold.releasePending, true);
});
await check('retention effective-date action uses the exact reviewed source and does not call erasure', async w => {
  await open(w, {canActivateRetention: true}); await w.press('privacy-retention-open'); await w.until(() => w.has('privacy-retention-activate-source-0')); await w.press('privacy-retention-activate-source-0'); await w.toggle('privacy-retention-activate-confirm', true); await w.press('privacy-retention-activate-submit'); assert.deepEqual(JSON.parse(writes(w)[0].init.body), {source: pin}); assert.equal(writes(w)[0].route, '/privacy/retention-activation'); assert.ok(!writes(w).some(call => call.route.endsWith('/erasure')));
});
await check('late grievance results are discarded after logout', async w => {
  const state = fixture(w), gate = deferred(); w.setHandler((route, init, next) => route === '/privacy/grievances' ? gate.promise : state.handler(route, init, next)); await w.login(); await w.mount('app/customer-service.tsx'); await w.press('support-tab-PRIVACY'); await act(async () => w.load('src/session.ts').clearSession()); gate.resolve(response({items: [{id: 'late', description: 'LATE PRIVATE GRIEVANCE'}], centers: [], topics: []})); await w.settle(); assert.ok(!w.text().includes('LATE PRIVATE GRIEVANCE'));
});
console.log('Native privacy grievances: ' + passed + '/' + passed + ' PASS (actual source input validators, pinned decisions and synthetic HTTP only; no real notification or erasure).');
