// Guards the exact read-only synthetic views used by the expanded native Maestro flow.
// Recording/playback are forbidden in these read-only flows; only session cleanup may deactivate audio.
import assert from 'node:assert/strict';
import {act, productWorld} from './product-test-runtime.mjs';
import {createNativeProductFixture} from './product-native-fixture.mjs';
let passed = 0;
async function check(name, run) {
  const w = await productWorld({fixtureOptions: {extendedRoles: true}, nativeModules: {'react-native-audio-api': {AudioManager: {setAudioSessionActivity: async active => {assert.equal(active, false, 'Read-only fixture must not activate the audio session'); return true;}}}}});
  try {await w.login(); await run(w); assert.equal(w.calls.some(call => !['GET', undefined].includes(call.init.method) && !call.route.startsWith('/auth/')), false, 'Expanded screenshot journeys perform no operational POST'); passed++; console.log('PASS', name);}
  finally {await w.close();}
}
async function view(w, route, loaded) {await w.mount('app/' + route + '.tsx'); await w.until(() => w.has(loaded), route + ' fixture rendered'); await act(async () => w.context().setLocale('en')); await w.until(() => w.has(loaded), route + ' English fixture rendered');}

assert.deepEqual(createNativeProductFixture().data.profile.roleAssignments.map(row => row.role), ['DIVER']);
await check('expanded center and training records render in both languages without operational authority mutations', async w => {
  await view(w, 'center', 'center-overview-loaded'); await view(w, 'center-training', 'center-enrollment-native-center-enrollment');
  assert.equal(w.has('assign-enrollment-native-center-enrollment-save'), false);
});
await check('organization membership and participation workspace render their scoped read data', async w => {
  await view(w, 'organization', 'organization-native-organization'); await view(w, 'participation', 'participation-workspace-loaded');
  assert.equal(w.has('participation-create-save'), false);
});
await check('native store cart is local, explicitly unconfirmed and never checks out during screenshots', async w => {
  await view(w, 'store', 'store-add-native-goods'); await w.press('store-add-native-goods'); await w.press('store-tab-CART');
  assert.equal(w.find('store-cart-confirm', 'Switch').props.value, false); assert.equal(w.find('store-cart-submit', 'Pressable').props.disabled, true);
  assert.ok(w.text().includes('85.00')); assert.equal(w.calls.some(call => call.route === '/store/unified-orders'), false);
});
await check('native center finance loads actual view contracts while refund execution remains unconfirmed', async w => {
  await view(w, 'center-finance', 'finance-shift-entry-amount'); await w.press('finance-operations-open'); await w.until(() => w.has('finance-refund-source'));
  assert.equal(w.find('finance-refund-submit', 'Pressable').props.disabled, true);
});
await check('community uses an explicitly synthetic published policy and post without sending reports', async w => {
  await view(w, 'community', 'post-report-native-post'); assert.ok(w.text().includes('Synthetic acceptance policy only'));
});
await check('private thread reads synthetic text while private-audio policy blocks recording and upload', async w => {
  await view(w, 'messages', 'conversation-open-native-conversation'); await w.press('conversation-open-native-conversation'); await w.until(() => w.has('message-body-native-message')); await w.until(() => w.has('voice-policy-blocked'));
  assert.equal(w.has('voice-record-start'), false); assert.equal(w.calls.some(call => /\/audio(?:\/|$)/.test(call.route)), false);
});
await check('document workspace reads synthetic draft records without signing or sharing a document', async w => {
  await view(w, 'documents', 'document-organization-native-document-org'); await w.press('document-organization-native-document-org'); await w.until(() => w.has('document-open-native-document')); assert.ok(w.text().includes('QA-DOC-1'));
});
await check('private operator and conversation fixture reads still require the isolated session and mutations remain unavailable', async w => {
  for (const route of ['/center/me/overview', '/organizations/mine', '/center/me/training', '/participation/workspace', '/messages/conversations', '/finance/mine/centers']) {
    const reply = await fetch(w.origin + '/api/v1' + route); assert.equal(reply.status, 401, route);
  }
  const session = await w.load('src/session.ts').getAccessToken();
  const reply = await fetch(w.origin + '/api/v1/payments/refund-operations', {method: 'POST', headers: {Authorization: 'Bearer ' + session, 'Content-Type': 'application/json'}, body: '{}'});
  assert.equal(reply.status, 404);
});
console.log(`PASS ${passed} expanded native fixture render groups; no real provider, financial or messaging action.`);
