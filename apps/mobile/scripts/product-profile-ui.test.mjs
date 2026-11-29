import assert from 'node:assert/strict';
import {act, deferred, productWorld, response} from './product-test-runtime.mjs';

let passed = 0;
async function check(name, run) {const w = await productWorld(); try {await run(w); passed++; console.log('PASS', name);} finally {await w.close();}}
async function tab(w, name) {await w.mount('app/account.tsx'); await w.press('account-tab-' + name);}

await check('professional evidence selects only own records and clears links explicitly without changing credential status', async w => {
  await w.login(); let saved;
  w.setHandler((route, init, next) => {
    if (route === '/me' && init.method === 'PATCH') {saved = JSON.parse(init.body); Object.assign(w.fixture.data.profile.person.professional, saved); return response(w.fixture.data.profile);}
    return next();
  });
  await tab(w, 'PROFESSIONAL'); await w.until(() => w.has('professional-save'), 'source choices');
  assert.ok(w.has('professional-qualification-native-credential'));
  await w.press('professional-license-native-credential'); await w.press('professional-qualification-');
  await w.input('professional-eligibility-reference', 'Source reviewed separately'); await w.press('professional-save');
  await w.until(() => saved, 'source update');
  assert.deepEqual(saved, {nationalLicenseCredentialId: 'native-credential', qualificationCredentialId: null, eligibilityEvidenceReference: 'Source reviewed separately'});
  assert.equal(w.fixture.data.credentials[0].verificationStatus, 'UNVERIFIED');
  assert.equal(w.calls.some(call => call.route.includes('/admin/')), false);
});

await check('unavailable saved evidence is retained until explicit unlink and language change preserves drafts', async w => {
  w.fixture.data.profile.person.professional.nationalLicenseCredentialId = 'retired-source'; await w.login();
  await tab(w, 'PROFESSIONAL'); await w.until(() => w.has('professional-save'), 'source form');
  assert.ok(w.has('professional-license-retired-source')); await w.input('professional-eligibility-reference', 'Draft reference');
  await w.press('change-language'); assert.equal(w.find('professional-eligibility-reference', 'TextInput').props.value, 'Draft reference');
  assert.equal(w.find('professional-save', 'Pressable').props.disabled, true); assert.ok(w.text().includes('Review or unlink'));
  assert.equal(w.calls.filter(call => call.route === '/me' && call.init.method === 'PATCH').length, 0);
});

await check('credential source uses fresh private access and a late account-A response cannot open after replacement', async w => {
  w.fixture.data.credentials[0].documents.push({id: 'evidence-a', originalName: 'Synthetic private evidence.pdf'}); await w.login();
  const gate = deferred(); let waiting = false;
  w.setHandler((route, init, next) => {if (route.endsWith('/documents/evidence-a/access')) {waiting = true; return gate.promise;} return next();});
  await tab(w, 'PROFESSIONAL'); await w.until(() => w.has('professional-document-evidence-a'), 'original evidence');
  await act(async () => w.find('professional-document-evidence-a', 'Pressable').props.onPress()); await w.until(() => waiting, 'access pending');
  w.fixture.data.profile.id = '10000000-0000-4000-8000-000000000002'; w.fixture.data.profile.person.professional = null; w.fixture.data.credentials.length = 0;
  await w.login(); gate.resolve(response({url: 'https://private.example.test/source-a?signature=synthetic'})); await w.settle();
  assert.equal(w.opened.length, 0); assert.equal(w.text().includes('Synthetic private evidence.pdf'), false);
});

await check('own dive log preserves original source and creates only validated self-reported draft fields', async w => {
  Object.assign(w.fixture.data.diveLogs[0], {sourceTrip: {id: 'original-trip', title: 'Original completed trip'}, sourceParticipant: {id: 'participant-a', fullName: 'Recorded participant', eligibilityStatus: 'ELIGIBLE'}});
  await w.login(); let created;
  w.setHandler((route, init, next) => {if (route === '/dive-logs' && init.method === 'POST') {created = JSON.parse(init.body); const row = {...created, id: 'created-log', accountId: w.fixture.data.profile.id, status: 'DRAFT'}; w.fixture.data.diveLogs.push(row); return response(row);} return next();});
  await tab(w, 'DIVE_LOG'); await w.until(() => w.has('dive-log-create'), 'dive records');
  assert.ok(w.text().includes('Original completed trip')); assert.ok(w.text().includes('Recorded participant')); assert.equal(w.has('dive-log-mode-REVIEW'), false);
  await w.press('dive-log-create');
  for (const [field, value] of Object.entries({siteName: 'Synthetic native dive', diveDate: '2026-02-31', maxDepthM: '12.5', durationMin: '35'})) await w.input('dive-log-new-' + field, value);
  await w.press('dive-log-new-save'); assert.equal(created, undefined);
  await w.input('dive-log-new-diveDate', '2026-11-28'); await w.press('dive-log-new-save'); await w.until(() => created, 'valid draft created');
  assert.deepEqual(created, {siteName: 'Synthetic native dive', diveDate: '2026-11-28', maxDepthM: 12.5, durationMin: 35, regionCode: '', buddyName: '', instructorName: '', notes: ''});
  await w.until(() => w.has('dive-log-created-log'), 'authoritative draft displayed');
  for (const key of ['accountId', 'sourceTripId', 'sourceParticipantId', 'status', 'verifiedAt']) assert.equal(Object.hasOwn(created, key), false);
});

await check('dive review excludes self-approval and requires a reason plus fresh confirmation before rejection', async w => {
  w.fixture.data.profile.roleAssignments.push({id: 'reviewer-role', role: 'REVIEWER', status: 'ACTIVE'}); await w.login();
  const queue = [{...w.fixture.data.diveLogs[0]}, {id: 'other-log', accountId: 'other-account', siteName: 'Another diver draft', status: 'DRAFT', diveDate: '2026-11-28T00:00:00Z', maxDepthM: 10, durationMin: 30}]; let decision;
  w.setHandler((route, init, next) => {
    if (route === '/dive-logs/review') return response(queue);
    if (route === '/dive-logs/review/other-log') {decision = JSON.parse(init.body); queue.pop(); return response({id: 'other-log', ...decision});}
    return next();
  });
  await tab(w, 'DIVE_LOG'); await w.press('dive-log-mode-REVIEW'); await w.until(() => w.has('dive-review-save-other-log'), 'scoped review queue');
  assert.equal(w.has('dive-review-save-native-dive'), false);
  await w.press('dive-review-status-other-log-REJECTED'); await w.toggle('dive-review-confirm-other-log', true);
  assert.equal(w.find('dive-review-save-other-log', 'Pressable').props.disabled, true);
  await w.input('dive-review-reason-other-log', 'Synthetic source discrepancy'); assert.equal(w.find('dive-review-confirm-other-log', 'Switch').props.value, false);
  await w.toggle('dive-review-confirm-other-log', true); await w.press('dive-review-save-other-log'); await w.until(() => decision, 'scoped decision');
  assert.deepEqual(decision, {status: 'REJECTED', reason: 'Synthetic source discrepancy'});
});

await check('role revocation discards a held review queue and exports refetch only current own logs', async w => {
  w.fixture.data.profile.roleAssignments.push({id: 'reviewer-role', role: 'REVIEWER', status: 'ACTIVE'}); await w.login();
  const gate = deferred(); let held = false;
  w.setHandler((route, init, next) => {if (route === '/dive-logs/review') {held = true; return gate.promise;} return next();});
  await tab(w, 'DIVE_LOG'); await w.press('dive-log-mode-REVIEW'); await w.until(() => held, 'review pending');
  w.fixture.data.profile.roleAssignments[1].status = 'SUSPENDED'; await act(async () => {await w.context().refreshProfile();});
  gate.resolve(response([{id: 'secret-log', accountId: 'other-account', siteName: 'PRIVATE REVOKED REVIEW', status: 'DRAFT'}])); await w.settle();
  assert.equal(w.text().includes('PRIVATE REVOKED REVIEW'), false); assert.equal(w.has('dive-log-mode-REVIEW'), false);
  await w.press('account-tab-DIVE_LOG'); await w.until(() => w.has('dive-log-export'), 'own logs');
  w.fixture.data.diveLogs[0].notes = 'Fresh export value'; const before = w.calls.filter(call => call.route === '/dive-logs').length;
  await w.press('dive-log-export'); await w.until(() => w.shared.length, 'native share');
  assert.equal(w.calls.filter(call => call.route === '/dive-logs').length, before + 1);
  const exported = JSON.parse(new TextDecoder().decode(w.shared[0].bytes)); assert.equal(exported.scope, 'MY_DIVE_LOGS'); assert.equal(exported.records[0].notes, 'Fresh export value');
  assert.equal(w.files.size, 0, 'Private share copy removed');
});
console.log(`PASS ${passed} professional profile/dive-log React + HTTP groups; native boundaries synthetic.`);
