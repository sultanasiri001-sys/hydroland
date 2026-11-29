import assert from 'node:assert/strict';
import {customerServerSource} from './product-customer-server-source.mjs';
import {act, deferred, productWorld, response} from './product-test-runtime.mjs';

const reviewSource = customerServerSource('customer-service/customer-case-review');
const {CustomerServiceFoundationService} = customerServerSource('customer-service/customer-service-foundation.service');
const {CustomerServiceWorkflowService} = customerServerSource('customer-service/customer-service-workflow.service');
const workflow = new CustomerServiceWorkflowService(new CustomerServiceFoundationService());
const stamp = '2026-11-29T08:00:00.000Z';
const nativeModules = {'react-native-audio-api': {AudioManager: {setAudioSessionActivity: async active => {assert.equal(active, false);}}}};
let passed = 0;
async function check(name, run) {const w = await productWorld({nativeModules}); try {await run(w); passed++; console.log('PASS', name);} finally {await w.close();}}
const writes = w => w.calls.filter(call => call.init.method === 'POST' && !call.route.startsWith('/auth/'));
const contextFor = (row, actor) => ({actorId: actor, sessionId: 'synthetic-native-session', caseId: row.id, authorityDigest: 'synthetic-native-authority', sourceDigest: reviewSource.customerCaseDigest(row)});
function fixture(w, {admin = false, status = 'OPEN', organizationRole = 'OWNER', canRespond = true, referenceType = null} = {}) {
  if (admin) w.fixture.data.profile.roleAssignments.push({id: 'qa-admin', role: 'ADMIN', status: 'ACTIVE'});
  const actor = w.fixture.data.profile.id;
  const state = {uncertain: false, denied: false, reads: 0, row: {id: 'case-1', organizationId: null, customerId: actor, type: 'SUPPORT', status, priority: 'NORMAL', subject: 'Synthetic private customer case', description: 'Synthetic description, no real support request', referenceType, referenceId: referenceType ? 'message-1' : null, assignedAccountId: status === 'OPEN' ? null : actor, dueAt: null, createdAt: stamp, updatedAt: stamp, interactions: []}, orgRow: {id: 'org-case', status: 'RESOLVED', type: 'SUPPORT', subject: 'Synthetic organization case', description: 'Organization request', priority: 'NORMAL', updatedAt: stamp, canRespondToResolution: canRespond, interactions: []}};
  state.handler = (route, init, next) => {
    const method = init.method ?? 'GET', body = init.body ? JSON.parse(init.body) : {};
    if (route === '/organizations/mine') return response([{id: 'membership', role: organizationRole, status: 'ACTIVE', organization: {id: 'org-1', status: 'ACTIVE', displayName: 'Synthetic organization'}}]);
    if (route === '/organizations/org-1/requests' && method === 'GET') return response({items: [state.orgRow], page: 1, totalPages: 2, pageSize: 20, total: 21});
    if (route.startsWith('/organizations/org-1/requests') && method === 'POST') return response({id: 'org-case', status: body.decision === 'ACCEPT' ? 'CLOSED' : 'ASSIGNED'});
    if (!route.startsWith('/customer-service/')) return next();
    if (state.denied) return response({}, 403);
    if (method === 'GET') {
      if (route.endsWith('/mine')) return response([state.row]);
      if (route.endsWith('/assignees')) return response([{id: actor, displayName: 'Synthetic reviewer'}, {id: 'reviewer-2', displayName: 'Other synthetic reviewer'}]);
      if (route === '/customer-service/admin/cases') return response({items: [state.row], total: 21, page: 1, pageSize: 20});
      if (route.endsWith('/message-evidence')) return response({kind: 'TEXT', body: 'AUTHENTICATED SYNTHETIC EVIDENCE', privateAudio: false});
      if (route === '/customer-service/admin/cases/case-1') {state.reads++; return response({...state.row, history: [], review: {...reviewSource.issueCustomerCaseReview(contextFor(state.row, actor)), sourceUpdatedAt: state.row.updatedAt}});}
    }
    if (state.uncertain) return response({}, 503);
    if (route === '/customer-service/cases') {assert(!('customerId' in body) && !('status' in body)); return response({id: 'created', status: 'OPEN'});}
    if (route.endsWith('/replies')) {state.row.interactions.push({id: 'reply-1', actorType: 'CUSTOMER', message: body.message, createdAt: stamp}); return response({id: 'reply-1'});}
    if (route.endsWith('/resolution-response')) {state.row = body.decision === 'ACCEPT' ? workflow.close(state.row) : workflow.objectToResolution(state.row, actor); return response(state.row);}
    if (route.endsWith('/release-message-hold')) return response({released: false});
    if (route.startsWith('/customer-service/admin/cases/case-1/')) {
      reviewSource.verifyCustomerCaseReview(body.reviewToken, contextFor(state.row, actor));
      if (route.endsWith('/assign') || route.endsWith('/escalate')) state.row = workflow.assign(state.row, body.assignedAccountId);
      else if (route.endsWith('/wait')) state.row = workflow.waitForCustomer(state.row);
      else if (route.endsWith('/resolve')) state.row = workflow.resolve(state.row, actor);
      else return response({}, 404);
      state.row.updatedAt = new Date(Date.now()).toISOString();
      if (body.message) state.row.interactions.push({id: 'staff-1', actorType: 'STAFF', message: body.message, createdAt: stamp});
      return response(state.row);
    }
    return response({}, 404);
  }; w.setHandler(state.handler); return state;
}
async function open(w, options = {}) {const state = fixture(w, options); await w.login(); await w.mount('app/customer-service.tsx', {caseId: 'case-1'}); await w.until(() => w.has(options.admin ? 'support-review-loaded' : 'support-case-case-1')); return state;}
await check('personal deep link reads only mine and never probes another customer or administrator path', async w => {
  fixture(w); await w.login(); await w.mount('app/customer-service.tsx', {caseId: 'foreign-case'}); await w.until(() => w.has('support-mine-loaded')); assert.ok(!w.has('support-case-case-1')); assert.ok(!w.has('support-tab-STAFF')); assert.ok(w.calls.some(call => call.route === '/customer-service/cases/mine')); assert.ok(!w.calls.some(call => call.route.includes('foreign-case') || call.route.includes('/admin/')));
});
await check('create sends contract fields only, rejects dedicated report references and freezes an uncertain write', async w => {
  const state = fixture(w); state.uncertain = true; await w.login(); await w.mount('app/customer-service.tsx'); await w.until(() => w.has('support-new')); await w.press('support-new'); await w.input('support-create-subject', 'Synthetic support only'); await w.input('support-create-description', 'Do not create a production request.'); await w.input('support-create-referenceType', 'PRIVATE_MESSAGE_ABUSE'); await w.input('support-create-referenceId', 'message-1'); await w.toggle('support-create-confirm', true); await w.press('support-create-submit'); assert.equal(writes(w).length, 0);
  await w.input('support-create-referenceType', 'STORE_ORDER'); await w.input('support-create-referenceId', 'own-order-1'); assert.equal(w.find('support-create-submit', 'Pressable').props.disabled, true); await w.toggle('support-create-confirm', true); await w.press('support-create-submit'); const body = JSON.parse(writes(w)[0].init.body); assert.deepEqual(Object.keys(body).sort(), ['description', 'priority', 'referenceId', 'referenceType', 'requestId', 'subject', 'type']); assert.match(body.requestId, /^[0-9a-f-]{36}$/); assert.equal(w.find('support-create-description', 'TextInput').props.editable, false); assert.ok(w.has('support-create-reload')); assert.equal(writes(w).length, 1);
});
await check('customer acceptance reaches CLOSED through the real source workflow, and a closed case has no reply', async w => {
  const state = await open(w, {status: 'RESOLVED'}); await w.press('support-resolution-decision-ACCEPT'); await w.input('support-resolution-message', 'I accept this synthetic resolution.'); await w.toggle('support-resolution-confirm', true); await w.press('support-resolution-submit'); await w.until(() => state.row.status === 'CLOSED' && !w.has('support-reply')); assert.equal(JSON.parse(writes(w)[0].init.body).decision, 'ACCEPT');
});
await check('customer objection reopens assigned work instead of marking the complaint complete', async w => {
  const state = await open(w, {status: 'RESOLVED'}); await w.press('support-resolution-decision-OBJECT'); await w.input('support-resolution-message', 'The proposed resolution needs more work.'); await w.toggle('support-resolution-confirm', true); await w.press('support-resolution-submit'); await w.until(() => state.row.status === 'ASSIGNED' && w.has('support-reply')); assert.equal(state.row.status, 'ASSIGNED');
});
await check('organization membership and server canRespondToResolution independently gate native writes', async w => {
  fixture(w, {organizationRole: 'MEMBER', canRespond: false}); await w.login(); await w.mount('app/customer-service.tsx'); await w.press('support-tab-ORGANIZATION'); await w.until(() => w.has('support-organization-org-1')); await w.press('support-organization-org-1'); await w.until(() => w.has('support-organization-open-org-case')); await w.press('support-organization-open-org-case'); assert.ok(!w.has('support-organization-new') && !w.has('support-reply') && !w.has('support-resolution'));
});
await check('organization requester acceptance uses its scoped endpoint and server eligibility', async w => {
  fixture(w); await w.login(); await w.mount('app/customer-service.tsx'); await w.press('support-tab-ORGANIZATION'); await w.until(() => w.has('support-organization-org-1')); await w.press('support-organization-org-1'); await w.until(() => w.has('support-organization-open-org-case')); await w.press('support-organization-open-org-case'); await w.press('support-resolution-decision-ACCEPT'); await w.input('support-resolution-message', 'Synthetic organization requester acceptance'); await w.toggle('support-resolution-confirm', true); await w.press('support-resolution-submit'); assert.ok(writes(w).some(call => call.route === '/organizations/org-1/requests/org-case/resolution-response'));
});
await check('staff assignment requires a real future timezone deadline and forwards the original signed review receipt', async w => {
  await open(w, {admin: true}); await w.press('support-staff-action-ASSIGN'); await w.press('support-staff-command-assignedAccountId-reviewer-2'); await w.input('support-staff-command-dueAt', '2027-02-30T10:00:00+03:00'); await w.toggle('support-staff-command-confirm', true); await w.press('support-staff-command-submit'); assert.equal(writes(w).length, 0); await w.input('support-staff-command-dueAt', new Date(Date.now() + 86400000).toISOString()); await w.toggle('support-staff-command-confirm', true); await w.press('support-staff-command-submit'); const body = JSON.parse(writes(w)[0].init.body); assert.deepEqual(Object.keys(body).sort(), ['assignedAccountId', 'dueAt', 'reviewToken']); assert.ok(body.reviewToken.includes('.'));
});
await check('staff resolution stays RESOLVED and exposes no staff close command', async w => {
  const state = await open(w, {admin: true, status: 'ASSIGNED'}); await w.press('support-staff-action-RESOLVE'); await w.input('support-staff-command-message', 'Synthetic explanation for the customer'); await w.toggle('support-staff-command-confirm', true); await w.press('support-staff-command-submit'); await w.until(() => state.row.status === 'RESOLVED'); await w.until(() => !w.has('support-staff-action-RESOLVE')); assert.equal(state.row.status, 'RESOLVED'); assert.ok(!w.has('support-staff-action-CLOSE'));
});
await check('backgrounding pauses staff commands until a new source read; pause is not an authorization bypass', async w => {
  const state = await open(w, {admin: true}); await w.press('support-staff-action-ASSIGN'); await w.background(); await w.resume(); assert.ok(!w.has('support-staff-command')); await w.press('support-review-refresh'); await w.until(() => w.has('support-staff-action-ASSIGN')); assert.ok(state.reads >= 2); await w.press('support-review-pause'); assert.ok(!w.has('support-staff-action-ASSIGN')); assert.equal(writes(w).length, 0);
});
await check('private evidence is fetched only on explicit access and disappears when the app backgrounds', async w => {
  await open(w, {admin: true, referenceType: 'PRIVATE_MESSAGE_ABUSE'}); assert.ok(!w.calls.some(call => call.route.endsWith('/message-evidence'))); await w.press('support-evidence-read'); assert.ok(w.text().includes('AUTHENTICATED SYNTHETIC EVIDENCE')); await w.background(); await w.resume(); assert.ok(!w.text().includes('AUTHENTICATED SYNTHETIC EVIDENCE')); assert.equal(w.opened.length, 0); assert.equal(w.shared.length, 0);
});
await check('first evidence hold confirmation is pending, never falsely reported as released', async w => {
  await open(w, {admin: true, referenceType: 'PRIVATE_MESSAGE_ABUSE', status: 'CLOSED'}); await w.input('support-evidence-release-reason', 'Synthetic case retention is no longer necessary.'); await w.toggle('support-evidence-release-confirm', true); await w.press('support-evidence-release-submit'); await w.until(() => w.has('support-evidence-release-result')); assert.ok(w.text().includes('ينتظر مراجعًا') || w.text().includes('another authorized reviewer')); assert.equal(writes(w).length, 1); assert.equal(w.find('support-evidence-release-submit', 'Pressable').props.disabled, true);
});
await check('a late evidence response after background cannot restore private content on resume', async w => {
  const state = await open(w, {admin: true, referenceType: 'PRIVATE_MESSAGE_ABUSE'}), gate = deferred(); w.setHandler((route, init, next) => route.endsWith('/message-evidence') ? gate.promise : state.handler(route, init, next)); await w.press('support-evidence-read'); await w.background(); gate.resolve(response({kind: 'TEXT', body: 'LATE PRIVATE EVIDENCE', privateAudio: false})); await w.settle(); await w.resume(); assert.ok(!w.text().includes('LATE PRIVATE EVIDENCE')); assert.equal(w.opened.length, 0);
});
await check('background during authorization cancels a staff write before sending its review token', async w => {
  const state = await open(w, {admin: true, status: 'ASSIGNED'}); await w.press('support-staff-action-WAIT'); await w.input('support-staff-command-message', 'Synthetic follow-up question'); await w.toggle('support-staff-command-confirm', true); const gate = deferred(); let pending = false; w.setHandler((route, init, next) => {if (route === '/me') {pending = true; return gate.promise;} return state.handler(route, init, next);}); await w.press('support-staff-command-submit'); await w.until(() => pending); await w.background(); gate.resolve(response(w.fixture.data.profile)); await w.settle(); await w.resume(); assert.equal(writes(w).length, 0); assert.ok(!w.has('support-staff-command'));
});
await check('an expired or mismatched server review receipt exposes read-only case details', async w => {
  const state = fixture(w, {admin: true, status: 'ASSIGNED'}); w.setHandler((route, init, next) => route === '/customer-service/admin/cases/case-1' ? response({...state.row, review: {token: 'synthetic-expired-token', actorAccountId: w.fixture.data.profile.id, sourceUpdatedAt: state.row.updatedAt, observedAt: stamp, expiresAt: stamp}}) : state.handler(route, init, next)); await w.login(); await w.mount('app/customer-service.tsx', {caseId: 'case-1'}); await w.until(() => w.has('support-review-loaded')); assert.ok(!w.has('support-staff-action-RESOLVE')); assert.ok(w.has('support-case-case-1')); assert.equal(writes(w).length, 0);
});
await check('late private case results cannot reappear after logout', async w => {
  fixture(w, {admin: true}); const gate = deferred(); w.setHandler((route, init, next) => route.startsWith('/customer-service/') ? gate.promise : next()); await w.login(); await w.mount('app/customer-service.tsx', {caseId: 'case-1'}); await act(async () => w.load('src/session.ts').clearSession()); gate.resolve(response({items: [{subject: 'LATE PRIVATE CUSTOMER RECORD'}]})); await w.settle(); assert.ok(!w.text().includes('LATE PRIVATE CUSTOMER RECORD')); assert.ok(w.has('sign-in-required'));
});
console.log('Native customer service: ' + passed + '/' + passed + ' PASS (React + authenticated loopback HTTP + actual server review/workflow; no production cases or messages).');
