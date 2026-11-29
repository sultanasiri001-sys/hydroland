import assert from 'node:assert/strict';
import {act, deferred, productWorld, response} from './product-test-runtime.mjs';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import ts from 'typescript';

const instructor = '21000000-0000-4000-8000-000000000001';
const enrollment = '31000000-0000-4000-8000-000000000001';
const session = '41000000-0000-4000-8000-000000000001';
const revision = '2026-11-29T08:00:00.000Z';
const assignment = () => ({center: {displayName: 'Synthetic training center'}, instructors: [{accountId: instructor, displayName: 'Synthetic instructor'}], enrollments: [{id: enrollment, updatedAt: revision, courseCode: 'SYNTHETIC-COURSE', student: {displayName: 'Synthetic learner'}, status: 'ACTIVE', canAssign: true, canCreateSession: true, record: {sessions: [{id: session, updatedAt: revision, status: 'SCHEDULED', startsAt: '2026-12-01T06:00:00Z', endsAt: '2026-12-01T07:00:00Z', instructor: {displayName: 'Synthetic instructor'}, canAssign: true, canReschedule: true, actions: ['OPEN'], attendance: {instructorCheckedIn: false, studentCheckedIn: false}}]}}], nextCursor: null});
const certificate = () => ({id: 'certificate-fixture', updatedAt: revision, courseCode: 'SYNTHETIC-CERTIFICATE', status: 'RECOMMENDED', canReview: true, canApprove: true, completionReadiness: {ready: true}, student: {displayName: 'Synthetic learner'}, instructor: {displayName: 'Synthetic instructor'}, record: {stages: [{stageType: 'POOL', skills: [{skillCode: 'SYNTHETIC-SKILL', name: 'Reviewed synthetic skill', status: 'COMPETENT', signed: true}]}], sessions: [{id: session, status: 'COMPLETED', startsAt: revision}]}});
let passed = 0;
async function check(name, work) {const w = await productWorld(); try {await work(w); passed++; console.log('PASS', name);} finally {await w.close();}}
function role(w, name) {w.fixture.data.profile.roleAssignments.push({id: 'synthetic-role-' + name, role: name, status: 'ACTIVE', updatedAt: revision});}
function fixture(w, handler) {w.setHandler((route, init, next) => {
  const custom = handler?.(route, init); if (custom !== undefined) return custom;
  if (route === '/center/me/training') return response(assignment());
  if (route === '/training/certificates') return response({items: [certificate()], nextCursor: null});
  if (route === '/training/standards') return response({profiles: []});
  return next();
});}
async function openEnrollment(w) {await w.mount('app/center-training.tsx'); await w.until(() => w.has('center-enrollment-open-' + enrollment)); await w.press('center-enrollment-open-' + enrollment);}

await check('guest center training does not fetch private operational data', async w => {
  await w.mount('app/center-training.tsx'); assert.ok(w.has('sign-in-required')); assert.equal(w.calls.filter(call => call.route.startsWith('/center/') || call.route.startsWith('/training/')).length, 0);
});
await check('center assignment uses the server instructor and exact source revision', async w => {
  role(w, 'DIVE_CENTER'); let saved; fixture(w, (route, init) => route.endsWith('/instructor') && init.method === 'PATCH' ? (saved = JSON.parse(init.body), response({id: enrollment})) : undefined);
  await w.login(); await openEnrollment(w);
  assert.ok(!w.has('center-training-view-CERTIFICATES'));
  const prefix = 'assign-enrollment-' + enrollment;
  await w.press(prefix + '-instructor-' + instructor); await w.input(prefix + '-reason', 'Assigned after reviewing current qualification'); await w.toggle(prefix + '-transfer', true); await w.press(prefix + '-save');
  await w.until(() => saved); assert.deepEqual(saved, {instructorAccountId: instructor, reason: 'Assigned after reviewing current qualification', expectedUpdatedAt: revision, transferUpcomingSessions: true});
});
await check('new native session sends zoned dates, environmental limits and stable request identity', async w => {
  role(w, 'DIVE_CENTER'); let saved; fixture(w, (route, init) => route.endsWith('/sessions') && init.method === 'POST' ? (saved = JSON.parse(init.body), response({id: session})) : undefined);
  await w.login(); await openEnrollment(w); const p = 'create-session-' + enrollment;
  await w.press(p + '-instructor-' + instructor); await w.input(p + '-start', '2026-12-01T09:00:00+03:00'); await w.input(p + '-end', '2026-12-01T10:00:00+03:00'); await w.press(p + '-environment-OPEN_WATER'); await w.input(p + '-depth', '8.5'); await w.press(p + '-dive-kind-QUALIFYING'); await w.input(p + '-dive-number', '2'); await w.input(p + '-reason', 'Scheduled against the approved source'); await w.press(p + '-save');
  await w.until(() => saved); assert.equal(saved.startsAt, '2026-12-01T06:00:00.000Z'); assert.equal(saved.endsAt, '2026-12-01T07:00:00.000Z'); assert.equal(saved.expectedUpdatedAt, revision); assert.equal(saved.plannedMaximumDepthMetres, 8.5); assert.equal(saved.qualifyingNumber, 2); assert.equal(saved.diveKind, 'QUALIFYING'); assert.match(saved.requestId, /^[a-f\d-]{36}$/i); assert.ok(!Object.hasOwn(saved, 'actorId'));
});
await check('session action requires explicit confirmation and preserves backend allowed actions', async w => {
  role(w, 'DIVE_CENTER'); let saved; fixture(w, (route, init) => route.endsWith('/actions') && init.method === 'PATCH' ? (saved = JSON.parse(init.body), response({id: session})) : undefined);
  await w.login(); await openEnrollment(w); const p = 'session-' + session;
  assert.equal(w.find(p + '-OPEN', 'Pressable').props.disabled, true); assert.equal(w.has(p + '-COMPLETE'), false);
  await w.input(p + '-reason', 'Opened after current operational review'); await w.toggle(p + '-confirm', true); await w.press(p + '-OPEN'); await w.until(() => saved);
  assert.deepEqual(saved, {action: 'OPEN', reason: 'Opened after current operational review', expectedUpdatedAt: revision});
});
await check('stale command keeps draft visible and blocks resend until an authoritative reread', async w => {
  role(w, 'DIVE_CENTER'); let writes = 0; fixture(w, (route, init) => route.endsWith('/instructor') && init.method === 'PATCH' ? (++writes, response({message: 'Stale assignment'}, 409)) : undefined);
  await w.login(); await openEnrollment(w); const p = 'assign-enrollment-' + enrollment;
  await w.press(p + '-instructor-' + instructor); await w.input(p + '-reason', 'Preserve this reason after conflict'); await w.press(p + '-save'); await w.until(() => w.has(p + '-reread'));
  assert.equal(w.find(p + '-save', 'Pressable').props.disabled, true); assert.ok(w.text().includes('Preserve this reason after conflict')); await w.settle(); assert.equal(writes, 1);
});
await check('review readiness suppresses approval while permitting the server offered rejection', async w => {
  role(w, 'REVIEWER'); fixture(w, route => route === '/training/certificates' ? response({items: [{...certificate(), canApprove: false, completionReadiness: {ready: false}, reviewReasons: ['Synthetic incomplete source']}], nextCursor: null}) : undefined);
  await w.login(); await w.mount('app/center-training.tsx'); await w.press('center-training-view-CERTIFICATES'); await w.until(() => w.has('certificate-review-certificate-fixture'));
  assert.equal(w.has('certificate-review-certificate-fixture-outcome-APPROVED'), false); assert.ok(w.has('certificate-review-certificate-fixture-outcome-REJECTED')); assert.ok(w.text().includes('Synthetic incomplete source'));
});
await check('independent certificate decision sends exact server revision and explicit reviewed flag', async w => {
  role(w, 'REVIEWER'); let saved; fixture(w, (route, init) => route.endsWith('/decision') && init.method === 'POST' ? (saved = JSON.parse(init.body), response({id: 'certificate-fixture', status: 'APPROVED'})) : undefined);
  await w.login(); await w.mount('app/center-training.tsx'); await w.press('center-training-view-CERTIFICATES'); const p = 'certificate-review-certificate-fixture'; await w.until(() => w.has(p));
  await w.press(p + '-outcome-APPROVED'); await w.input(p + '-reason', 'Independent synthetic review completed'); await w.toggle(p + '-reviewed', true); await w.press(p + '-save'); await w.until(() => saved);
  assert.deepEqual(saved, {outcome: 'APPROVED', reason: 'Independent synthetic review completed', reviewed: true, expectedUpdatedAt: revision});
});
await check('same-session role revocation hides held center records and unmounts draft controls', async w => {
  role(w, 'DIVE_CENTER'); const gate = deferred(); let held = false; fixture(w, route => route === '/center/me/training' ? (held = true, gate.promise) : undefined);
  await w.login(); await w.mount('app/center-training.tsx'); await w.until(() => held); w.fixture.data.profile.roleAssignments.find(row => row.role === 'DIVE_CENTER').status = 'SUSPENDED';
  await act(async () => {await w.context().refreshProfile();}); gate.resolve(response(assignment())); await w.settle(); assert.ok(!w.has('center-enrollment-' + enrollment)); assert.ok(!w.text().includes('Synthetic learner'));
});
await check('language switch preserves a center scheduling draft', async w => {
  role(w, 'DIVE_CENTER'); fixture(w); await w.login(); await openEnrollment(w); const p = 'create-session-' + enrollment;
  await w.input(p + '-reason', 'Keep my scheduling draft'); await act(async () => w.context().setLocale('en')); assert.equal(w.find(p + '-reason', 'TextInput').props.value, 'Keep my scheduling draft'); assert.ok(w.text().includes('Save session schedule'));
});
await check('native source editor creates a reviewed-schema draft without inventing approval', async w => {
  role(w, 'REVIEWER'); let saved; fixture(w, (route, init) => route === '/training/standards' && init.method === 'POST' ? (saved = JSON.parse(init.body), response({id: 'synthetic-draft', state: 'REVIEW'})) : undefined);
  await w.login(); await w.mount('app/center-training.tsx'); await w.until(() => w.has('standard-draft-open')); await w.press('standard-draft-open');
  for (const [key, value] of Object.entries({agencyCode: 'QA', programCode: 'SYNTHETIC-POOL', level: 'Synthetic', edition: 'Fixture-1', minimumAge: '12', minimumCompletedSessions: '1', instructorCredentialTitles: 'Synthetic Instructor', requiredSkillCodes: 'QA-SKILL', requiredFormCodes: 'QA-CONSENT'})) await w.input('standard-draft-' + key, value);
  await w.press('standard-sources-0-authority-AGENCY'); for (const [key, value] of Object.entries({reference: 'Synthetic authorized source', edition: 'Fixture-1', locator: 'fixture://source'})) await w.input('standard-sources-0-' + key, value);
  await w.press('standard-supervision-0-environment-POOL'); for (const [key, value] of Object.entries({minimumAge: '12', maximumAge: '120', studentsPerInstructor: '1', maximumDepthMetres: '2'})) await w.input('standard-supervision-0-' + key, value);
  await w.input('standard-draft-reason', 'Synthetic schema integration review'); await w.press('standard-draft-save'); await w.until(() => saved);
  assert.equal(saved.profile.requirements.minimumOpenWaterDives, 0); assert.equal(saved.profile.requirements.supervision[0].studentsPerInstructor, 1); assert.equal(saved.profile.sources[0].authority, 'AGENCY'); assert.equal(Object.hasOwn(saved, 'reviewed'), false); assert.equal(Object.hasOwn(saved.profile, 'approval'), false);
});
await check('native dive-program editor output is accepted by the actual server policy parser', async w => {
  const compile = w.load('src/product-center-standard-editor.tsx').compileStandardDraft;
  const body = compile({basic: {agencyCode: 'QA', programCode: 'SYNTHETIC-DIVE', level: 'Fixture', edition: '1', minimumAge: '12', minimumCompletedSessions: '1', instructorCredentialTitles: 'Synthetic Instructor', requiredSkillCodes: 'QA-SKILL', requiredFormCodes: ''}, sourceRows: [{authority: 'AGENCY', reference: 'Synthetic source', edition: '1', locator: 'fixture://source'}], prerequisiteRows: [], supervisionRows: [{environment: 'OPEN_WATER', minimumAge: '12', maximumAge: '120', studentsPerInstructor: '1', maximumDepthMetres: '6'}], diving: true, progression: {timeZone: 'Asia/Riyadh', minimumDepthMetres: '2', minimumPercentAtDepth: '50', depthFractionComparison: 'AT_LEAST', maximumDives: '2', afterConfinedWaterMaximumDives: '1'}, qualifyingRows: [{maximumDepthMetres: '6', requiredSkillCodesBeforeDive: 'QA-SKILL'}], experienceRows: [], dailyRows: [{diveOfDay: '1', maximumDepthMetres: '6'}], alternativeRows: [{metric: 'SUBMERGED_SECONDS', minimum: '60'}]});
  const context = vm.createContext({console, payload: JSON.stringify(body)}), modules = new Map();
  function load(name) {
    if (modules.has(name)) return modules.get(name).exports;
    const file = new URL('../../api/src/governance/' + name + '.ts', import.meta.url), module = {exports: {}}; modules.set(name, module);
    const output = ts.transpileModule(fs.readFileSync(file, 'utf8'), {compilerOptions: {target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS}}).outputText;
    const require = dep => dep === 'node:crypto' ? crypto : dep === './training-dive-progression' ? load('training-dive-progression') : assert.fail('Unexpected server dependency ' + dep);
    vm.runInContext('(function(exports,require,module){' + output + '\n})', context)(module.exports, require, module); return module.exports;
  }
  const parser = load('training-standard-profile'), parsed = parser.parseTrainingStandard(vm.runInContext('JSON.parse(payload)', context));
  assert.equal(parsed.diveProgression.schemaVersion, 2); assert.equal(parsed.requirements.minimumOpenWaterDives, 1); assert.equal(parsed.diveProgression.qualifyingDives[0].number, 1); assert.equal(parsed.diveProgression.qualification.alternatives[0].minimum, 60);
});
for (const [kind, capabilities, outcome] of [['reconsideration-decision', {canDecideReconsideration: true, canRevoke: false}, 'REOPEN'], ['revoke', {canDecideReconsideration: false, canRevoke: true}, null]]) {
  await check('certificate ' + kind + ' follows current independent-review capabilities', async w => {
    role(w, 'REVIEWER'); let saved; fixture(w, (route, init) => {
      if (route === '/training/certificates') return response({items: [{...certificate(), canReview: false, ...capabilities}], nextCursor: null});
      if (route.endsWith('/' + kind) && init.method === 'POST') {saved = JSON.parse(init.body); return response({id: 'certificate-fixture'});}
    });
    await w.login(); await w.mount('app/center-training.tsx'); await w.press('center-training-view-CERTIFICATES'); const p = 'certificate-lifecycle-certificate-fixture'; await w.until(() => w.has(p + '-reason'));
    if (outcome) await w.press(p + '-outcome-' + outcome); await w.input(p + '-reason', 'Independent review of the original evidence'); await w.toggle(p + '-reviewed', true); await w.press(p + (outcome ? '-reconsider' : '-revoke')); await w.until(() => saved);
    assert.equal(saved.expectedUpdatedAt, revision); assert.equal(saved.reviewed, true); assert.match(saved.requestId, /^[a-f\d-]{36}$/i); assert.equal(saved.outcome, outcome ?? undefined);
  });
}
console.log(JSON.stringify({suite: 'center-training-native-ui',passed,productionWrites: 0,providerCalls: 0,physicalDevices: false,actualHumanAcceptance: false}));
