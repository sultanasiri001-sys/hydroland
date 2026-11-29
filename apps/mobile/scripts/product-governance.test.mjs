import assert from 'node:assert/strict';
import {apiDomain} from './product-admin-domain.mjs';
import {act, deferred, productWorld, response} from './product-test-runtime.mjs';

const assessmentDomain = apiDomain('legal-governance/department-closure-assessment.domain');
const linkDomain = apiDomain('legal-governance/operational-source-link.domain');
const ids = ['REFERENCE_APPLICABILITY', 'DOCUMENT_COVERAGE', 'SCOPED_AUTHORIZATION', 'PERSISTED_EXECUTION', 'VERIFICATION_AND_EXCEPTIONS', 'REVISION_PRINT_RETENTION', 'END_TO_END_ACCEPTANCE'];
const planHash = 'a'.repeat(64), stamp = '2026-11-29T08:00:00.000Z', policy = 'DEPARTMENT_CLOSURE_ASSESSMENT_V1';
const baseGates = () => ids.map(id => ({id, labelAr: id, verificationStatus: 'NOT_ASSESSED', note: '', evidence: []}));
const blankDetail = () => ({schemaVersion: 1, policy, organizationId: 'org-a', department: 'FINANCE', specificationVersion: '2026-10-26.v2', expectedRevision: 0, current: null, history: [], canRecord: true, departmentClosed: false, closureDecisionReference: null, notice: 'PRIVATE OWNER GAP ASSESSMENT'});
const control = {id: 'TRIP.TEST', labelAr: 'ضابط اصطناعي', group: 'Synthetic controls', description: 'Synthetic optional test control', state: 'ENABLED', revision: 'c'.repeat(64), canDisable: true, mandatoryBindingStatus: 'OPTIONAL'};
let passed = 0;
async function check(name, run) {const w = await productWorld(); try {await run(w); passed++; console.log('PASS', name);} finally {await w.close();}}
const writes = w => w.calls.filter(call => call.route.startsWith('/admin/') && ['POST', 'PATCH'].includes(call.init.method));
function fixture(w, {admin = true, intercept} = {}) {
  if (admin) w.fixture.data.profile.roleAssignments.push({id: 'governance-admin', role: 'ADMIN', status: 'ACTIVE'});
  const state = {assessment: blankDetail(), control: {...control}, sourceVersion: 2};
  w.setHandler((route, init, normal) => {
    const method = init.method ?? 'GET', body = init.body ? JSON.parse(init.body) : {};
    const next = () => {
      if (route === '/admin/department-references') return response({referenceOnly: true, canActivate: false, observedAt: stamp, recordedDepartmentCount: 1, canonicalSourceTemplateCount: 1, authorities: [], legalReferences: [], marineArchives: [], hrSources: [], isoReferences: [], departments: [{code: 'FINANCE', nameAr: 'المالية', unitRecorded: true, unitActive: true, operatingCycle: {departmentClosed: false, closureDecisionReference: null, closureGates: baseGates(), closureAssessment: 'NOT_ASSESSED', cycles: [], templates: [], documentCounts: []}}]});
      if (route === '/admin/department-references/FINANCE/assessment/documents') return response({organizationId: 'org-a', department: 'FINANCE', documents: [{id: 'evidence-a', referenceNumber: 'SYNTHETIC-FIN-1', version: 2, titleAr: 'دليل صناعي', pdfAttachmentCount: 1}], nextCursor: null});
      if (route === '/admin/department-references/FINANCE/assessment' && method === 'GET') return response(state.assessment);
      if (route.endsWith('/assessment/preview')) {assessmentDomain('assessmentInput', body); return response({...state.assessment, ...body, gates: body.gates.map(g => ({...g, evidence: g.evidence.map(e => ({...e, referenceNumber: 'SYNTHETIC-FIN-1', contentHash: 'content-original'}))})), expectedPlanHash: planHash});}
      if (route.endsWith('/assessment') && method === 'POST') {
        assessmentDomain('assessmentInput', body, true); assert.equal(body.expectedPlanHash, planHash); state.assessment = {...state.assessment, expectedRevision: 1, current: {id: 'saved-a', revision: 1, state: body.gates.some(g => g.verificationStatus === 'BLOCKED') ? 'BLOCKED' : 'NOT_ASSESSED', gates: body.gates, assessmentCurrent: true, assessmentReference: 'DCA-QA', recordedAt: stamp}}; return response(state.assessment);
      }
      if (route === '/admin/operational-source-links' && method === 'GET') return response({schemaVersion: 1, policy: 'OPERATIONAL_SOURCE_REVIEW_LINK_V1', organizationId: 'org-a', canActivate: false, canRecord: true, notice: 'REVIEW LINKS ONLY', documents: [{id: 'matrix-a', version: state.sourceVersion, referenceNumber: 'MATRIX-QA'}], controls: [{controlId: control.id, labelAr: control.labelAr, policyRecordExists: true, sourceReviewStatus: 'UNLINKED'}]});
      if (route === '/admin/operational-source-links/preview') {linkDomain('sourceLinkInput', body); return response({schemaVersion: 1, policy: 'OPERATIONAL_SOURCE_REVIEW_LINK_V1', organizationId: 'org-a', canActivate: false, expectedPlanHash: planHash, source: {documentId: body.documentId, version: body.expectedDocumentVersion}, rows: [{controlId: control.id, requirement: 'Original source', applicability: 'Review only', responsibility: 'Owner', inspection: 'Synthetic', acceptance: 'Not recorded'}]});}
      if (route === '/admin/operational-source-links' && method === 'POST') {linkDomain('sourceLinkInput', body, true); return response({policy: 'OPERATIONAL_SOURCE_REVIEW_LINK_V1', canActivate: false, reference: 'SRL-QA', source: {documentId: body.documentId, version: body.expectedDocumentVersion}});}
      if (route === '/admin/operational-controls') return response([state.control]);
      if (route === '/admin/operational-controls/TRIP.TEST') {assert.equal(body.expectedRevision, state.control.revision); state.control = {...state.control, state: body.state, revision: 'd'.repeat(64)}; return response(state.control);}
      if (route === '/admin/d12/organizations') return response([{id: 'org-a', displayName: 'Synthetic organization'}]);
      if (route === '/admin/d12/organizations/org-a/summary') return response({version: 'D12.dashboard.v2', organization: {id: 'org-a', displayName: 'Synthetic organization'}, from: '2026-11-01', to: '2026-11-29', timeZone: 'Asia/Riyadh', readAt: stamp, audit: [{category: 'booking', events: 5, subjects: 3}], offers: 2, payments: 3, revenue: [{currency: 'SAR', minor: '90071992547409931234'}], receivables: [{currency: 'BHD', minor: '1234'}], settlements: {schemaVersion: 'D12.settlement-records.v1', records: {recorded: 2, distinctSettlements: 2, approved: 1, rejected: 0}, reviews: {approved: 1, rejected: 1}}, publicSearch: {applicable: false}, unmeasured: ['confirmedPayout']});
      return normal();
    };
    return intercept ? intercept(route, init, next, state) : next();
  }); return state;
}
async function open(w, tab = 'REFERENCES') {await w.login(); await w.mount('app/governance.tsx'); await w.until(() => w.has('reference-department-FINANCE')); if (tab !== 'REFERENCES') await w.press('governance-tab-' + tab);}
async function assessment(w) {await open(w); await w.press('reference-department-FINANCE'); await w.press('assessment-open'); await w.until(() => w.has('assessment-editor'));}
await check('guest and non-admin governance screens make no private administrative reads', async w => {
  await w.mount('app/governance.tsx'); assert.ok(w.has('sign-in-required')); fixture(w, {admin: false}); await w.login(); await w.mount('app/governance.tsx'); assert.ok(!w.has('governance-tab-REFERENCES')); assert.equal(w.calls.some(call => call.route.startsWith('/admin/')), false);
});
await check('assessment uses all seven actual API criteria with selected original versions and a separate confirmation', async w => {
  fixture(w); await assessment(w); await w.press('assessment-status-REFERENCE_APPLICABILITY-BLOCKED'); await w.input('assessment-note-REFERENCE_APPLICABILITY', 'Need original qualified source');
  await w.press('assessment-evidence-open-REFERENCE_APPLICABILITY'); await w.until(() => w.has('assessment-evidence-add-REFERENCE_APPLICABILITY-evidence-a')); await w.press('assessment-evidence-add-REFERENCE_APPLICABILITY-evidence-a');
  await w.press('assessment-preview'); await w.until(() => w.has('assessment-plan')); assert.equal(w.find('assessment-save', 'Pressable').props.disabled, true); assert.equal(writes(w).filter(c => c.route.endsWith('/assessment')).length, 0);
  await w.toggle('assessment-confirm', true); await w.press('assessment-save'); await w.until(() => writes(w).some(c => c.route.endsWith('/assessment'))); const saved = JSON.parse(writes(w).find(c => c.route.endsWith('/assessment')).init.body);
  assert.equal(saved.gates.length, 7); assert.deepEqual(saved.gates[0].evidence, [{documentId: 'evidence-a', version: 2}]); assert.equal(saved.confirmed, true); assert.equal(Object.hasOwn(saved, 'actorId'), false); assert.equal(Object.hasOwn(saved, 'departmentClosed'), false); assessmentDomain('assessmentInput', saved, true);
});
await check('editing a criterion invalidates both an existing and a delayed preview', async w => {
  const gate = deferred(); let draft;
  fixture(w, {intercept: (route, init, next, state) => {if (route.endsWith('/assessment/preview')) {draft = JSON.parse(init.body); return gate.promise;} return next();}}); await assessment(w); await w.press('assessment-preview'); await w.until(() => draft); await w.input('assessment-note-DOCUMENT_COVERAGE', 'Changed after requesting preview'); gate.resolve(response({...blankDetail(), ...draft, expectedPlanHash: planHash})); await w.settle(); assert.equal(w.has('assessment-save'), false); assert.equal(writes(w).filter(c => c.route.endsWith('/assessment')).length, 0);
});
await check('an uncertain assessment write is never replayed by duplicate taps and requires a fresh read', async w => {
  const gate = deferred(); let saves = 0;
  fixture(w, {intercept: (route, init, next) => route.endsWith('/assessment') && init.method === 'POST' ? (saves++, gate.promise) : next()}); await assessment(w); await w.press('assessment-preview'); await w.until(() => w.has('assessment-save')); await w.toggle('assessment-confirm', true);
  await act(async () => {const tap = w.find('assessment-save', 'Pressable').props.onPress; tap(); tap();}); await w.until(() => saves === 1); gate.resolve(response({message: 'Unknown result'}, 503)); await w.until(() => w.has('assessment-reload')); await w.settle(); assert.equal(saves, 1); assert.equal(w.has('assessment-save'), false); await w.press('assessment-reload'); await w.until(() => w.has('assessment-preview')); assert.equal(saves, 1);
});
await check('stale evidence and malformed closure claims cannot become current assessment acceptance', async w => {
  const state = fixture(w); state.assessment = {...blankDetail(), expectedRevision: 1, current: {revision: 1, assessmentCurrent: false, gates: baseGates().map(g => ({...g, verificationStatus: 'BLOCKED', note: 'Old private blocker', evidence: [{documentId: 'old-evidence', version: 1}]}))}};
  await assessment(w); assert.ok(w.has('assessment-stale')); assert.equal(w.find('assessment-note-REFERENCE_APPLICABILITY', 'TextInput').props.value, ''); assert.equal(w.has('assessment-view-REFERENCE_APPLICABILITY-old-evidence'), false);
  const native = w.load('src/product-governance-client.ts'); assert.throws(() => native.checkedAssessment({...blankDetail(), departmentClosed: true}, 'FINANCE'));
  assert.throws(() => native.assessmentInput(blankDetail(), baseGates().map(g => ({...g, verificationStatus: 'PASSED'}))));
  assert.throws(() => assessmentDomain('assessmentInput', {expectedRevision: 0, specificationVersion: '2026-10-26.v2', gates: baseGates().map(({labelAr, ...g}) => ({...g, verificationStatus: 'PASSED'}))}));
});
await check('foreign evidence discovery is rejected before it can enter an assessment', async w => {
  fixture(w, {intercept: (route, init, next) => route.endsWith('/assessment/documents') ? response({organizationId: 'foreign-org', department: 'FINANCE', documents: [{id: 'secret', version: 1, titleAr: 'FOREIGN PRIVATE DOCUMENT'}]}) : next()}); await assessment(w); await w.press('assessment-evidence-open-REFERENCE_APPLICABILITY'); await w.settle(); assert.ok(!w.text().includes('FOREIGN PRIVATE DOCUMENT')); assert.equal(w.has('assessment-evidence-add-REFERENCE_APPLICABILITY-secret'), false);
});
await check('matrix review links bind actual source version and never activate policy', async w => {
  fixture(w); await open(w, 'LINKS'); await w.until(() => w.has('source-link-document-matrix-a')); await w.press('source-link-document-matrix-a'); await w.input('source-link-reason', 'Link original matrix for review'); await w.press('source-link-preview'); await w.until(() => w.has('source-link-plan')); await w.toggle('source-link-confirm', true); await w.press('source-link-save'); await w.until(() => writes(w).some(c => c.route === '/admin/operational-source-links'));
  const body = JSON.parse(writes(w).find(c => c.route === '/admin/operational-source-links').init.body); linkDomain('sourceLinkInput', body, true); assert.equal(body.expectedDocumentVersion, 2); assert.equal(body.expectedPlanHash, planHash); assert.equal(Object.hasOwn(body, 'canActivate'), false); assert.equal(writes(w).some(c => c.route.includes('operational-controls')), false);
});
await check('a source-link conflict locks confirmation until rereading and input edits discard previews', async w => {
  fixture(w, {intercept: (route, init, next) => route === '/admin/operational-source-links' && init.method === 'POST' ? response({message: 'Source revision changed'}, 409) : next()}); await open(w, 'LINKS'); await w.until(() => w.has('source-link-document-matrix-a')); await w.press('source-link-document-matrix-a'); await w.input('source-link-reason', 'Original matrix review'); await w.press('source-link-preview'); await w.until(() => w.has('source-link-save')); await w.input('source-link-reason', 'Changed review reason'); assert.equal(w.has('source-link-save'), false); await w.press('source-link-preview'); await w.until(() => w.has('source-link-save')); await w.toggle('source-link-confirm', true); await w.press('source-link-save'); await w.until(() => w.has('source-link-reload')); assert.equal(w.has('source-link-save'), false); assert.equal(writes(w).filter(c => c.route === '/admin/operational-source-links').length, 1);
});
await check('optional control change and reversal use the latest server revision and an explicit reason', async w => {
  fixture(w); await open(w, 'CONTROLS'); await w.until(() => w.has('control-TRIP.TEST-state-DISABLED')); await w.press('control-TRIP.TEST-state-DISABLED'); await w.input('control-TRIP.TEST-reason', 'Synthetic reversible owner scenario'); await w.toggle('control-TRIP.TEST-confirm', true); await w.press('control-TRIP.TEST-submit'); await w.until(() => w.has('control-TRIP.TEST-state-ENABLED')); await w.press('control-TRIP.TEST-state-ENABLED'); await w.input('control-TRIP.TEST-reason', 'Restore original control in isolated test'); await w.toggle('control-TRIP.TEST-confirm', true); await w.press('control-TRIP.TEST-submit'); await w.until(() => writes(w).length === 2);
  const bodies = writes(w).map(c => JSON.parse(c.init.body)); assert.equal(bodies[0].expectedRevision, 'c'.repeat(64)); assert.equal(bodies[1].expectedRevision, 'd'.repeat(64)); assert.deepEqual(bodies.map(b => b.state), ['DISABLED', 'ENABLED']); assert.ok(bodies.every(b => !Object.hasOwn(b, 'actorId')));
});
await check('mandatory controls cannot expose a disable action and a conflict does not replay a change', async w => {
  const state = fixture(w, {intercept: (route, init, next) => route === '/admin/operational-controls/TRIP.TEST' && init.method === 'PATCH' ? response({message: 'Control revision changed'}, 409) : next()}); state.control = {...control, state: 'DISABLED', canDisable: false, mandatoryBindingStatus: 'REVIEW_REQUIRED'};
  await open(w, 'CONTROLS'); await w.until(() => w.has('control-TRIP.TEST-state-ENABLED')); assert.equal(w.has('control-TRIP.TEST-state-DISABLED'), false); await w.press('control-TRIP.TEST-state-ENABLED'); await w.input('control-TRIP.TEST-reason', 'Enable after actual authorized source review'); await w.toggle('control-TRIP.TEST-confirm', true); await w.press('control-TRIP.TEST-submit'); await w.until(() => w.has('control-TRIP.TEST-reload')); assert.equal(writes(w).length, 1); assert.equal(w.has('control-TRIP.TEST-submit'), false);
});
await check('D12 preserves exact monetary units and separate settlement denominators without claiming payout', async w => {
  fixture(w); await open(w, 'SUMMARY'); await w.until(() => w.has('dashboard-organization-org-a')); await w.press('dashboard-organization-org-a'); await w.until(() => w.has('dashboard-loaded'));
  assert.ok(w.text().includes('900719925474099312.34 SAR')); assert.ok(w.text().includes('1.234 BHD')); assert.ok(w.text().includes('غير مقاس')); assert.equal(writes(w).length, 0);
  const amount = w.load('src/product-governance-controls.tsx').dashboardAmount; assert.equal(amount({currency: 'JPY', minor: '123456789012345678'}), '123456789012345678 JPY'); assert.throws(() => amount({currency: 'SAR', minor: 'NaN'}));
});
await check('private assessment disappears on logout and ignores a late response', async w => {
  const gate = deferred(); fixture(w, {intercept: (route, init, next) => route.endsWith('/assessment') && !init.method ? gate.promise : next()}); await open(w); await w.press('reference-department-FINANCE'); await w.press('assessment-open'); await act(async () => w.load('src/session.ts').clearSession()); gate.resolve(response(blankDetail())); await w.settle(); assert.ok(w.has('sign-in-required')); assert.ok(!w.text().includes('PRIVATE OWNER GAP ASSESSMENT'));
});
console.log(JSON.stringify({scope: 'NATIVE_GOVERNANCE_REACT_HTTP', passed, apiValidators: 'actual assessment and source-link domain functions', productionWrites: 0, humanAcceptance: 'NOT_RECORDED'}));
