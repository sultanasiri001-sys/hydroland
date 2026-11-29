import assert from 'node:assert/strict';
import {act, deferred, productWorld, response} from './product-test-runtime.mjs';

let passed = 0;
async function check(name, run, options) {const w = await productWorld(options); try {await run(w); passed++; console.log('PASS', name);} finally {await w.close();}}
async function rolesTab(w) {await w.mount('app/account.tsx'); await w.press('account-tab-ROLES');}

await check('activation is an explicit role request, preserves pending state and prevents duplicate UI requests', async w => {
  await w.login(); const requests = []; let submitted;
  w.setHandler((route, init, next) => {
    if (route === '/activation-requests/mine') return response(requests);
    if (route === '/activation-requests') {submitted = JSON.parse(init.body); const row = {id: 'native-activation', status: 'SUBMITTED', roleAssignment: {role: submitted.role}, decisions: []}; requests.push(row); return response(row);}
    return next();
  });
  await rolesTab(w); await w.until(() => w.has('activation-request-submit'), 'request form');
  assert.equal(w.find('activation-request-submit', 'Pressable').props.disabled, true);
  await w.press('activation-role-STAFF'); await w.toggle('activation-request-confirm', true); await w.press('activation-request-submit');
  await w.until(() => w.has('activation-request-native-activation'), 'server request shown'); assert.deepEqual(submitted, {role: 'STAFF'});
  assert.equal(w.find('activation-request-submit', 'Pressable').props.disabled, true);
  assert.equal(w.fixture.data.profile.roleAssignments.some(role => role.role === 'STAFF' && role.status === 'ACTIVE'), false);
  assert.equal(w.has('identity-view-REVIEW'), false); assert.equal(w.has('identity-view-ACCOUNTS'), false);
});
await check('more-information resubmission preserves request identity and needs confirmation of updated evidence', async w => {
  await w.login(); const row = {id: 'needs-info', status: 'MORE_INFORMATION_REQUIRED', roleAssignment: {role: 'INSTRUCTOR'}, decisions: [{outcome: 'MORE_INFORMATION_REQUIRED', reason: 'Attach the current qualification source'}]}; let submitted = 0;
  w.setHandler((route, init, next) => {if (route === '/activation-requests/mine') return response([row]); if (route === '/activation-requests/needs-info/resubmit') {submitted++; row.status = 'RESUBMITTED'; return response(row);} return next();});
  await rolesTab(w); await w.until(() => w.has('activation-resubmit-needs-info'), 'resubmission offered');
  assert.equal(w.find('activation-resubmit-needs-info', 'Pressable').props.disabled, true); assert.ok(w.text().includes('Attach the current qualification source'));
  await w.toggle('activation-resubmit-confirm-needs-info', true); await w.press('activation-resubmit-needs-info');
  await w.until(() => !w.has('activation-resubmit-needs-info'), 'resubmission state refreshed'); assert.equal(submitted, 1);
});
await check('reviewer cannot decide own activation and changed reason invalidates approval confirmation', async w => {
  w.fixture.data.profile.roleAssignments.push({id: 'reviewer', role: 'REVIEWER', status: 'ACTIVE'}); await w.login(); let decision;
  const own = {id: 'own-request', applicantId: w.fixture.data.profile.id, roleAssignment: {role: 'STAFF'}, status: 'SUBMITTED'};
  const other = {id: 'other-request', applicantId: 'other', applicant: {id: 'other', email: 'synthetic-other@example.test', person: {firstName: 'Other'}}, roleAssignment: {role: 'INSTRUCTOR'}, status: 'SUBMITTED'};
  w.setHandler((route, init, next) => {if (route === '/activation-requests/review-queue') return response([own, ...(decision ? [] : [other])]); if (route === '/activation-requests/other-request/decision') {decision = JSON.parse(init.body); return response({id: other.id, status: decision.outcome});} return next();});
  await rolesTab(w); await w.press('identity-view-REVIEW'); await w.until(() => w.has('activation-decide-other-request'), 'review queue');
  assert.equal(w.has('activation-decide-own-request'), false); assert.equal(w.has('identity-view-ACCOUNTS'), false);
  await w.toggle('activation-confirm-other-request', true); assert.equal(w.find('activation-decide-other-request', 'Pressable').props.disabled, true);
  await w.input('activation-reason-other-request', 'Current source still missing'); assert.equal(w.find('activation-confirm-other-request', 'Switch').props.value, false);
  await w.toggle('activation-confirm-other-request', true); await w.press('activation-decide-other-request'); await w.until(() => decision, 'decision submitted');
  assert.deepEqual(decision, {outcome: 'MORE_INFORMATION_REQUIRED', reason: 'Current source still missing'});
});
await check('account status uses exact server revision and reason, excludes self/unverified and supports scoped paging', async w => {
  w.fixture.data.profile.roleAssignments.push({id: 'admin', role: 'ADMIN', status: 'ACTIVE'}); await w.login(); let changed;
  const stamp = '2026-11-29T00:00:00.000Z', row = {id: 'managed-other', status: 'ACTIVE', emailVerifiedAt: stamp, updatedAt: stamp, person: {firstName: 'Synthetic other'}, roleAssignments: []};
  w.setHandler((route, init, next) => {
    if (route === '/admin/accounts') return response({items: [row, {...row, id: w.fixture.data.profile.id, isCurrentAccount: true}, {...row, id: 'unverified', emailVerifiedAt: null}], nextCursor: 'cursor-a'});
    if (route === '/admin/accounts/managed-other/status') {changed = JSON.parse(init.body); row.status = changed.status; row.updatedAt = '2026-11-29T00:01:00.000Z'; return response({...row, sessionsRevoked: true});}
    return next();
  });
  await rolesTab(w); await w.press('identity-view-ACCOUNTS'); await w.until(() => w.has('account-status-save-managed-other'), 'managed account');
  assert.equal(w.has('account-status-save-' + w.fixture.data.profile.id), false); assert.equal(w.has('account-status-save-unverified'), false);
  await w.input('account-status-reason-managed-other', 'Synthetic authorized suspension'); await w.toggle('account-status-confirm-managed-other', true); await w.press('account-status-save-managed-other');
  await w.until(() => changed, 'status write'); assert.deepEqual(changed, {status: 'SUSPENDED', reason: 'Synthetic authorized suspension', expectedUpdatedAt: stamp, reviewed: true});
  await w.until(() => w.has('accounts-next'), 'page cursor'); await w.press('accounts-next');
  assert.ok(w.calls.some(call => call.route === '/admin/accounts' && new URLSearchParams(call.query).get('cursor') === 'cursor-a'));
});
await check('a role revoked while the activation queue is loading removes its data and controls', async w => {
  w.fixture.data.profile.roleAssignments.push({id: 'reviewer', role: 'REVIEWER', status: 'ACTIVE'}); await w.login(); const gate = deferred(); let held = false;
  w.setHandler((route, init, next) => {if (route === '/activation-requests/review-queue') {held = true; return gate.promise;} return next();});
  await rolesTab(w); await w.press('identity-view-REVIEW'); await w.until(() => held, 'queue pending');
  w.fixture.data.profile.roleAssignments[1].status = 'SUSPENDED'; await act(async () => {await w.context().refreshProfile();});
  gate.resolve(response([{id: 'private-request', applicantId: 'other', applicant: {email: 'PRIVATE_REVOKED_REQUEST'}, status: 'SUBMITTED'}])); await w.settle();
  assert.equal(w.text().includes('PRIVATE_REVOKED_REQUEST'), false); assert.equal(w.has('identity-view-REVIEW'), false);
});

const googleCredential = 'synthetic-google-id-token-'.repeat(8);
function googleBoundary(signIn) {
  const calls = [];
  return {calls, module: {GoogleSignin: {configure: value => calls.push({kind: 'configure', value}), hasPlayServices: async value => {calls.push({kind: 'play-services', value}); return true;}, signIn: async () => {calls.push({kind: 'sign-in'}); return signIn();}, signOut: async () => {calls.push({kind: 'sign-out'}); return null;}}, isSuccessResponse: result => result.type === 'success', statusCodes: {SIGN_IN_CANCELLED: 'CANCELLED'}}};
}
const googleConfig = {enabled: true, clientId: '1234567890-native_fixture.apps.googleusercontent.com'};
function configureGoogleHttp(w, exchange) {w.setHandler((route, init, next) => route === '/auth/google/config' ? response(googleConfig) : route === '/auth/google' ? exchange(JSON.parse(init.body)) : next());}

{
  const native = googleBoundary(async () => ({type: 'success', data: {idToken: googleCredential}}));
  await check('native Google sends only its ID token through the existing server and adopts a verified durable app session', async w => {
    let received; configureGoogleHttp(w, body => {received = body; return response(w.fixture.tokens());});
    await w.mount('app/login.tsx', {returnTo: '/account'}); await w.until(() => w.has('login-google'), 'configured Google action');
    await act(async () => {const press = w.find('login-google', 'Pressable').props.onPress; press(); press();});
    await w.until(() => w.navigations.length, 'native server session');
    assert.deepEqual(received, {credential: googleCredential}); assert.equal(w.navigations[0].target, '/account');
    assert.equal(native.calls.filter(call => call.kind === 'sign-in').length, 1); assert.equal(native.calls.filter(call => call.kind === 'sign-out').length, 1);
    assert.deepEqual(JSON.parse(JSON.stringify(native.calls.find(call => call.kind === 'configure').value)), {webClientId: googleConfig.clientId, offlineAccess: false});
    assert.ok(w.secure.has('hydroland.session.v2')); assert.equal([...w.secure.values()].some(value => value.includes(googleCredential)), false);
  }, {nativeModules: {'@react-native-google-signin/google-signin': native.module}});
}
{
  const gate = deferred(), native = googleBoundary(() => gate.promise);
  await check('cancelling the native page while Google is open prevents a late provider credential reaching the API', async w => {
    let exchanged = false; configureGoogleHttp(w, () => {exchanged = true; return response(w.fixture.tokens());});
    await w.mount('app/login.tsx'); await w.until(() => w.has('login-google'), 'Google action');
    await act(async () => w.find('login-google', 'Pressable').props.onPress()); await w.until(() => native.calls.some(call => call.kind === 'sign-in'), 'Google open');
    await w.unmount(); gate.resolve({type: 'success', data: {idToken: googleCredential}}); await w.settle();
    assert.equal(exchanged, false); assert.equal(w.secure.has('hydroland.session.v2'), false); assert.equal(w.navigations.length, 0);
  }, {nativeModules: {'@react-native-google-signin/google-signin': native.module}});
}
{
  const native = googleBoundary(async () => ({type: 'cancelled', data: null}));
  await check('native Google cancellation creates no server session or token persistence', async w => {
    let exchanged = false; configureGoogleHttp(w, () => {exchanged = true; return response(w.fixture.tokens());});
    await w.mount('app/login.tsx'); await w.until(() => w.has('login-google'), 'Google action'); await w.press('login-google');
    assert.equal(exchanged, false); assert.equal(w.navigations.length, 0); assert.equal(w.secure.size, 0);
  }, {nativeModules: {'@react-native-google-signin/google-signin': native.module}});
}
{
  const native = googleBoundary(async () => ({type: 'success', data: {idToken: googleCredential}}));
  await check('Google MFA remains the existing ephemeral challenge and cancellation cannot create an app session', async w => {
    configureGoogleHttp(w, () => response({mfaRequired: true, challengeToken: 'm'.repeat(64), expiresAt: new Date(Date.now() + 300000).toISOString()}));
    await w.mount('app/login.tsx'); await w.until(() => w.has('login-google'), 'Google action'); await w.press('login-google');
    await w.until(() => w.has('login-mfa-code'), 'Google requires MFA'); assert.equal(w.navigations.length, 0); assert.equal(w.secure.size, 0); assert.equal(w.has('login-google'), false);
    await w.press('login-mfa-cancel'); assert.equal(w.has('login-mfa-code'), false); assert.equal(w.secure.size, 0);
  }, {nativeModules: {'@react-native-google-signin/google-signin': native.module}});
}
{
  const native = googleBoundary(async () => ({type: 'success', data: {idToken: googleCredential}}));
  await check('a Google provider identity rejected by the server never becomes an application session', async w => {
    configureGoogleHttp(w, () => response({message: 'Synthetic rejected Google audience'}, 401));
    await w.mount('app/login.tsx'); await w.until(() => w.has('login-google'), 'Google action'); await w.press('login-google');
    await w.until(() => w.has('login-error'), 'server refusal displayed');
    assert.equal(w.navigations.length, 0); assert.equal(w.secure.has('hydroland.session.v2'), false);
    assert.equal(native.calls.filter(call => call.kind === 'sign-out').length, 1);
  }, {nativeModules: {'@react-native-google-signin/google-signin': native.module}});
}
console.log(`PASS ${passed} native identity/Google React + HTTP groups; provider and device boundaries synthetic.`);
