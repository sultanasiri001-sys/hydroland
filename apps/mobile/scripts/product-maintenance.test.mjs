import assert from 'node:assert/strict';
import {customerServerSource} from './product-customer-server-source.mjs';
import {act, deferred, productWorld, response} from './product-test-runtime.mjs';

const {MaintenanceWorkOrderService} = customerServerSource('facilities-maintenance/maintenance-work-order.service');
const domain = customerServerSource('facilities-maintenance/maintenance-work-order.domain');
const sources = customerServerSource('facilities-maintenance/maintenance-work-order.sources');
const stamp = '2026-11-29T08:00:00.000Z', digest = 'a'.repeat(64), asJSON = value => JSON.parse(JSON.stringify(value));
const service = new MaintenanceWorkOrderService({}, {});
const writes = w => w.calls.filter(call => call.init.method === 'POST' && !call.route.startsWith('/auth/'));
let passed = 0;
async function check(name, run) {const w = await productWorld(); try {await run(w); passed++; console.log('PASS', name);} finally {await w.close();}}
function fixture(w, {status = 'REQUESTED', manager = true, actorRole = 'manager', changed = false} = {}) {
  const accountId = w.fixture.data.profile.id, actor = {accountId, personId: 'person-' + actorRole, manager};
  const row = {id: 'order-1', organizationId: 'org-1', equipmentResourceId: 'asset-1', marineAssetId: null, status, revision: 3, startsAt: stamp, endsAt: new Date(Date.now() + 86400000).toISOString(), metadata: {description: 'Synthetic maintenance work', requester: {accountId: 'requester', personId: 'person-requester'}, technician: {accountId: actorRole === 'technician' ? accountId : 'technician', personId: 'person-technician'}, inspector: {accountId: actorRole === 'inspector' ? accountId : 'inspector', personId: 'person-inspector'}}, parts: {items: [{issueRequestId: 'issue-previous', itemId: 'Synthetic part', quantity: 2, returnedQuantity: 0, unitCostMinor: 100, totalCostMinor: 200, currency: 'SAR', sourceCurrent: true}], sourceCurrent: true, totalCostMinor: 200}, totalCostMinor: 200, currency: 'SAR', asset: {id: 'asset-1', kind: 'EQUIPMENT', name: 'Synthetic equipment'}, history: []};
  const workspace = {organizationId: 'org-1', actor, assets: [{id: 'asset-1', kind: 'EQUIPMENT', name: 'Synthetic equipment', status: 'AVAILABLE'}], participants: [actor, {accountId: 'technician', personId: 'person-technician', name: 'Technician'}, {accountId: 'same-technician', personId: 'person-technician', name: 'Same person, other account'}, {accountId: 'inspector', personId: 'person-inspector', name: 'Inspector'}, {accountId: 'requester', personId: 'person-requester', name: 'Requester'}], plans: [{id: 'plan-1', equipmentResourceId: 'asset-1', marineAssetId: null, intervalDays: 30, nextDueAt: stamp, active: true, revision: 2, metadata: {instructions: 'Synthetic preventive plan', sourceReference: 'Original manufacturer reference'}}], documents: [{id: 'doc-1', referenceNumber: 'QA-MAINT-1', version: 4, contentHash: digest}], stockIssues: [{requestId: 'issue-1', lotId: 'lot-1', quantity: 2}], orders: [row]};
  const state = {row, workspace, changed, uncertain: false};
  state.handler = (route, init, next) => {
    if (route === '/maintenance/organizations') return response([{id: 'org-1', displayName: 'Synthetic maintenance organization'}]);
    if (!route.startsWith('/organizations/org-1/maintenance/')) return next();
    row.capabilities = service.capabilities(row, actor);
    const method = init.method ?? 'GET';
    if (method === 'GET') return response(route.endsWith('/workspace') ? workspace : row);
    if (state.uncertain) return response({}, 503);
    const body = JSON.parse(init.body);
    if (state.changed) return response({message: 'Changed current revision'}, 409);
    const action = route.split('/').at(-1);
    if (['approve', 'reject', 'start', 'close', 'reopen'].includes(action)) {domain.object(body, ['requestId', 'expectedRevision', 'note']); domain.envelope(body); domain.note(body.note);}
    if (action === 'schedule') {domain.object(body, ['requestId', 'expectedRevision', 'technicianId', 'inspectorId', 'startsAt', 'endsAt', 'note']); domain.date(body.startsAt); domain.date(body.endsAt);}
    if (action === 'complete') {domain.object(body, ['requestId', 'expectedRevision', 'workPerformed', 'evidenceReference', 'laborCostMinor', 'documentId', 'documentVersion', 'documentHash']); domain.note(body.workPerformed, 10); domain.integer(body.laborCostMinor);}
    if (action === 'inspect') domain.object(body, ['requestId', 'expectedRevision', 'result', 'inspectionNotes', 'evidenceReference', 'documentId', 'documentVersion', 'documentHash']);
    if (action === 'parts' || action === 'reconcile-parts') domain.object(body, ['requestId', 'expectedRevision', 'issueRequestId', 'note']);
    row.revision++; return response(row);
  }; w.setHandler(state.handler); return state;
}
async function open(w, options) {const state = fixture(w, options); await w.login(); await w.mount('app/maintenance.tsx', {organizationId: 'org-1', orderId: 'order-1'}); await w.until(() => w.has('maintenance-order-loaded')); return state;}
async function submit(w, name) {await w.toggle(name + '-confirm', true); await w.press(name + '-submit');}

await check('foreign organization deep link never probes a workspace outside the authorized list', async w => {
  fixture(w); await w.login(); await w.mount('app/maintenance.tsx', {organizationId: 'foreign', orderId: 'secret'}); await w.until(() => w.has('maintenance-organization-org-1')); assert.ok(!w.calls.some(call => call.route.includes('foreign') || call.route.includes('secret')));
});
await check('native action visibility follows actual source capabilities, including independent approval', async w => {
  const state = await open(w, {manager: true, actorRole: 'requester'}); assert.equal(state.row.capabilities.approve, false); assert.ok(!w.has('maintenance-action-approve')); assert.ok(w.has('maintenance-action-reject')); assert.ok(!w.has('maintenance-action-close'));
});
await check('maintenance creation uses a current asset and matching preventive plan, without granting status', async w => {
  fixture(w); await w.login(); await w.mount('app/maintenance.tsx', {organizationId: 'org-1'}); await w.until(() => w.has('maintenance-workspace-loaded')); await w.press('maintenance-view-NEW'); await w.press('maintenance-create-asset-EQUIPMENT:asset-1'); await w.press('maintenance-create-planId-plan-1'); await w.input('maintenance-create-description', 'Synthetic inspection and service'); await submit(w, 'maintenance-create'); const body = JSON.parse(writes(w)[0].init.body); assert.deepEqual(Object.keys(body).sort(), ['assetId', 'assetKind', 'description', 'planId', 'requestId']); assert.equal(body.assetId, 'asset-1'); assert.equal(body.planId, 'plan-1');
});
await check('schedule rejects two accounts of the same person and malformed dates before posting', async w => {
  await open(w, {status: 'APPROVED'}); await w.press('maintenance-action-schedule-technicianId-technician'); await w.press('maintenance-action-schedule-inspectorId-same-technician'); await w.input('maintenance-action-schedule-startsAt', new Date(Date.now() + 3600000).toISOString()); await w.input('maintenance-action-schedule-endsAt', new Date(Date.now() + 7200000).toISOString()); await w.input('maintenance-action-schedule-note', 'Synthetic scheduled service'); await submit(w, 'maintenance-action-schedule'); assert.equal(writes(w).length, 0); await w.press('maintenance-action-schedule-inspectorId-inspector'); await w.input('maintenance-action-schedule-startsAt', '2027-02-30T10:00:00Z'); await submit(w, 'maintenance-action-schedule'); assert.equal(writes(w).length, 0); await w.input('maintenance-action-schedule-startsAt', new Date(Date.now() + 3600000).toISOString()); await submit(w, 'maintenance-action-schedule'); const body = JSON.parse(writes(w)[0].init.body); assert.equal(body.expectedRevision, 3); assert.equal(body.inspectorId, 'inspector'); assert.ok(!('capabilities' in body));
});
await check('technician attaches original received stock and reconciles existing references only', async w => {
  await open(w, {status: 'IN_PROGRESS', manager: false, actorRole: 'technician'}); await w.press('maintenance-action-parts-issueRequestId-issue-1'); await w.input('maintenance-action-parts-note', 'Original issued parts for this service'); await submit(w, 'maintenance-action-parts'); await w.until(() => w.has('maintenance-action-reconcile-parts')); await w.press('maintenance-action-reconcile-parts-issueRequestId-issue-previous'); await w.input('maintenance-action-reconcile-parts-note', 'Original partial return was recorded'); await submit(w, 'maintenance-action-reconcile-parts'); assert.deepEqual(writes(w).map(call => JSON.parse(call.init.body).issueRequestId), ['issue-1', 'issue-previous']);
});
await check('completion pins an original approved document and records work without closing the order', async w => {
  await open(w, {status: 'IN_PROGRESS', manager: false, actorRole: 'technician'}); await w.input('maintenance-action-complete-workPerformed', 'Synthetic actual service description'); await w.input('maintenance-action-complete-evidenceReference', 'QA-EXECUTION-ONLY'); await w.input('maintenance-action-complete-laborCostMinor', '1500'); await w.press('maintenance-action-complete-documentId-doc-1'); await submit(w, 'maintenance-action-complete'); const call = writes(w)[0], body = JSON.parse(call.init.body); assert.ok(call.route.endsWith('/complete')); assert.deepEqual([body.documentId, body.documentVersion, body.documentHash], ['doc-1', 4, digest]); assert.equal(body.laborCostMinor, 1500); assert.ok(!('status' in body) && !('totalCostMinor' in body)); assert.ok(!w.has('maintenance-action-close'));
});
await check('independent inspector can return work to the technician using the current revision', async w => {
  await open(w, {status: 'AWAITING_INSPECTION', actorRole: 'inspector', manager: false}); await w.press('maintenance-action-inspect-result-FAIL'); await w.input('maintenance-action-inspect-inspectionNotes', 'Synthetic defect still requires correction'); await w.input('maintenance-action-inspect-evidenceReference', 'QA-INSPECTION'); await submit(w, 'maintenance-action-inspect'); const body = JSON.parse(writes(w)[0].init.body); assert.equal(body.result, 'FAIL'); assert.equal(body.expectedRevision, 3); assert.ok(!w.has('maintenance-action-complete'));
});
await check('approve, reject, start, close and reopen use separate server actions', async w => {
  for (const [action, status, actorRole, manager] of [['approve', 'REQUESTED', 'manager', true], ['reject', 'APPROVED', 'manager', true], ['start', 'SCHEDULED', 'technician', false], ['close', 'INSPECTED', 'manager', true], ['reopen', 'CLOSED', 'manager', true]]) {
    await w.unmount(); fixture(w, {status, actorRole, manager}); if (!w.calls.length) await w.login(); await w.mount('app/maintenance.tsx', {organizationId: 'org-1', orderId: 'order-1'}); await w.until(() => w.has('maintenance-action-' + action), action); await w.input('maintenance-action-' + action + '-note', 'Synthetic authorized reason'); await submit(w, 'maintenance-action-' + action); assert.ok(writes(w).at(-1).route.endsWith('/' + action));
  }
});
await check('preventive plans use exact intervals and revisioned state', async w => {
  fixture(w); await w.login(); await w.mount('app/maintenance.tsx', {organizationId: 'org-1'}); await w.until(() => w.has('maintenance-workspace-loaded')); await w.press('maintenance-view-PLANS'); await w.press('maintenance-plan-create-asset-EQUIPMENT:asset-1'); await w.input('maintenance-plan-create-intervalDays', '30'); await w.input('maintenance-plan-create-nextDueAt', new Date(Date.now() + 86400000).toISOString()); await w.input('maintenance-plan-create-instructions', 'Synthetic manufacturer service'); await w.input('maintenance-plan-create-sourceReference', 'QA-MANUAL-1'); await submit(w, 'maintenance-plan-create'); assert.equal(JSON.parse(writes(w)[0].init.body).intervalDays, 30); await w.until(() => w.has('maintenance-plan-state-plan-1')); await w.input('maintenance-plan-state-plan-1-note', 'Synthetic suspension reason'); await submit(w, 'maintenance-plan-state-plan-1'); assert.deepEqual([JSON.parse(writes(w)[1].init.body).expectedRevision, JSON.parse(writes(w)[1].init.body).active], [2, false]);
});
await check('stale revision and uncertain writes remain locked with no automatic replay', async w => {
  const state = await open(w); state.changed = true; await w.input('maintenance-action-approve-note', 'Synthetic approval reason'); await submit(w, 'maintenance-action-approve'); assert.ok(w.has('maintenance-action-approve-reload')); assert.equal(writes(w).length, 1); assert.equal(w.find('maintenance-action-approve-note', 'TextInput').props.editable, false); await w.settle(); assert.equal(writes(w).length, 1);
});
await check('backgrounding during the authorization read cancels the operational write', async w => {
  const state = await open(w), gate = deferred(); await w.input('maintenance-action-approve-note', 'Synthetic authorized approval'); await w.toggle('maintenance-action-approve-confirm', true); let pending = false; w.setHandler((route, init, next) => {if (route === '/me') {pending = true; return gate.promise;} return state.handler(route, init, next);}); await w.press('maintenance-action-approve-submit'); await w.until(() => pending); await w.background(); gate.resolve(response(w.fixture.data.profile)); await w.settle(); w.setHandler(state.handler); await w.resume(); await w.until(() => w.has('maintenance-action-approve-submit')); assert.equal(writes(w).length, 0); assert.equal(w.find('maintenance-action-approve-submit', 'Pressable').props.disabled, true);
});
await check('late private maintenance data cannot survive an account logout', async w => {
  const state = fixture(w), gate = deferred(); w.setHandler((route, init, next) => route.endsWith('/workspace') ? gate.promise : state.handler(route, init, next)); await w.login(); await w.mount('app/maintenance.tsx', {organizationId: 'org-1'}); await act(async () => w.load('src/session.ts').clearSession()); state.workspace.assets[0].name = 'LATE PRIVATE MAINTENANCE'; gate.resolve(response(state.workspace)); await w.settle(); assert.ok(!w.text().includes('LATE PRIVATE MAINTENANCE')); assert.ok(w.has('sign-in-required'));
});
await check('actual source rejects stale approved document pins and unavailable inventory evidence', async () => {
  const tx = {managedDocument: {findFirst: async () => ({id: 'doc-1', version: 5, contentHash: digest})}, warehouseIssuePosting: {findUnique: async () => ({acknowledgedAt: null, quantity: 2, returned: 0})}};
  await assert.rejects(sources.optionalDocument(tx, 'org-1', {documentId: 'doc-1', documentVersion: 4, documentHash: digest}), /تغير المستند/); await assert.rejects(sources.partSource(tx, {organizationId: 'org-1'}, 'issue-1'), /صرف مخزون أصلي/); assert.throws(() => domain.object({requestId: 'id', status: 'CLOSED'}, ['requestId']), /./);
  const capabilities = asJSON(service.capabilities({status: 'INSPECTED', metadata: {requester: {personId: 'r'}, technician: {accountId: 'a', personId: 'same'}, inspector: {accountId: 'i', personId: 'i'}}}, {accountId: 'a', personId: 'same', manager: true})); assert.equal(capabilities.close, false);
});
console.log('Native maintenance: ' + passed + '/' + passed + ' PASS (React + isolated HTTP + checked-in source contracts; no production asset or maintenance operation).');
