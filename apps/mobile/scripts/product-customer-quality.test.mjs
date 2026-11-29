import assert from 'node:assert/strict';
import {customerServerSource} from './product-customer-server-source.mjs';
import {productWorld, response} from './product-test-runtime.mjs';
const {ProviderAppealRehearsalController} = customerServerSource('customer-service/provider-appeal-rehearsal.controller');
const nativeModules = {'react-native-audio-api': {AudioManager: {setAudioSessionActivity: async active => assert.equal(active, false)}}};
const writes = w => w.calls.filter(call => call.init.method === 'POST' && !call.route.startsWith('/auth/'));
const validator = new ProviderAppealRehearsalController({serializable: async () => ({inputValidated: true})}, {});
let passed = 0;
async function check(name, run) {const w = await productWorld({nativeModules}); try {await run(w); passed++; console.log('PASS', name);} finally {await w.close();}}
function fixture(w, {member = false, observer = false, role = 'REVIEWER', status = 'OPEN'} = {}) {
  if (role) w.fixture.data.profile.roleAssignments.push({id: 'quality-reviewer', role, status: 'ACTIVE'});
  const actor = w.fixture.data.profile.id, state = {status, outcome: null, observer: observer ? actor : 'independent-observer'};
  w.setHandler(async (route, init, next) => {
    const method = init.method ?? 'GET', body = init.body ? JSON.parse(init.body) : {};
    if (route === '/customer-service/cases/mine') return response([]);
    if (route === '/organizations/mine') return response(member ? [{role: 'OWNER', status: 'ACTIVE', organization: {id: 'org-1', status: 'ACTIVE', displayName: 'Synthetic provider'}}] : []);
    if (route === '/organizations/org-1/requests') return response({items: [{id: 'quality-1', referenceType: 'PROVIDER_QUALITY_TRIP_REHEARSAL_V1', status: state.status, subject: 'Synthetic provider observation'}], page: 1, totalPages: 1});
    if (!route.startsWith('/organizations/org-1/provider-quality')) return next();
    if (method === 'GET') return response({observation: {id: 'quality-1', organizationId: 'org-1', customerId: state.observer, referenceId: 'trip-1', status: state.status, subject: 'Synthetic quality observation', description: 'Original synthetic observation'}, effectiveOutcome: state.outcome, history: [], replies: []});
    if (route.endsWith('/observations')) {await validator.observe({auth: {accountId: actor}}, 'org-1', body); state.observer = actor; return response({id: 'quality-1', status: 'OPEN'});}
    if (route.endsWith('/appeals')) {await validator.appeal({auth: {accountId: actor}}, 'org-1', 'quality-1', body); state.status = 'ASSIGNED'; return response({id: 'quality-1', status: 'UNDER_REVIEW'});}
    if (route.endsWith('/decision')) {await validator.decide({auth: {accountId: actor}}, 'org-1', 'quality-1', body); state.status = 'RESOLVED'; state.outcome = body.outcome; return response({id: 'quality-1', outcome: body.outcome, reason: body.reason});}
    return response({}, 404);
  }); return state;
}
async function open(w, options = {}) {const state = fixture(w, options); await w.login(); await w.mount('app/customer-service.tsx'); await w.press('support-tab-QUALITY'); await w.until(() => w.has('quality-workspace-loaded')); return state;}
async function detail(w) {await w.input('quality-organization-id', 'org-1'); await w.input('quality-case-id', 'quality-1'); await w.press('quality-read'); await w.until(() => w.has('quality-record-loaded'));}
await check('organization observation opens its dedicated quality workflow and offers only provider appeal', async w => {
  fixture(w, {member: true, role: null}); await w.login(); await w.mount('app/customer-service.tsx'); await w.press('support-tab-ORGANIZATION'); await w.until(() => w.has('support-organization-org-1')); await w.press('support-organization-org-1'); await w.until(() => w.has('support-organization-open-quality-1')); await w.press('support-organization-open-quality-1'); assert.ok(!w.has('support-reply') && !w.has('support-resolution')); await w.press('support-quality-open'); await w.until(() => w.has('quality-appeal')); assert.ok(!w.has('quality-decision') && !w.has('quality-observe-open')); await w.input('quality-appeal-reason', 'Synthetic provider requests an independent reconsideration.'); await w.toggle('quality-appeal-confirm', true); await w.press('quality-appeal-submit'); assert.equal(writes(w)[0].route, '/organizations/org-1/provider-quality/quality-1/appeals');
});
await check('independent reviewer records a source trip observation without accepting or resolving it', async w => {
  const state = await open(w); await w.input('quality-organization-id', 'org-1'); await w.press('quality-observe-open'); await w.input('quality-observe-tripId', 'trip-1'); await w.input('quality-observe-reason', 'Synthetic trip evidence requiring provider review.'); await w.toggle('quality-observe-confirm', true); await w.press('quality-observe-submit'); await w.until(() => w.has('quality-record-loaded')); assert.equal(state.status, 'OPEN'); assert.ok(!w.has('quality-decision')); assert.deepEqual(JSON.parse(writes(w)[0].init.body), {tripId: 'trip-1', reason: 'Synthetic trip evidence requiring provider review.'});
});
await check('observer cannot decide their own pending quality appeal', async w => {
  await open(w, {observer: true, status: 'ASSIGNED'}); await detail(w); assert.ok(!w.has('quality-decision')); assert.equal(writes(w).length, 0);
});
await check('different independent reviewer records RETRACT through the original decision endpoint', async w => {
  const state = await open(w, {status: 'ASSIGNED'}); await detail(w); await w.press('quality-decision-outcome-RETRACT'); await w.input('quality-decision-reason', 'Synthetic independent review retracts the observation.'); await w.toggle('quality-decision-confirm', true); await w.press('quality-decision-submit'); await w.until(() => state.status === 'RESOLVED'); assert.equal(state.outcome, 'RETRACT'); assert.equal(writes(w)[0].route, '/organizations/org-1/provider-quality/quality-1/decision');
});
await check('changing organization reference removes prior private observation before another read', async w => {
  await open(w); await detail(w); assert.ok(w.text().includes('Original synthetic observation')); await w.input('quality-organization-id', 'another-org'); assert.ok(!w.has('quality-record-loaded')); assert.ok(!w.text().includes('Original synthetic observation'));
});
console.log('Native provider quality: ' + passed + '/' + passed + ' PASS (original controller inputs and isolated React HTTP; no real provider observation or decision).');
