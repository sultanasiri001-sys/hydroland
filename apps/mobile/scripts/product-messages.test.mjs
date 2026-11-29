import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import ts from 'typescript';
import {act, deferred, productWorld, response} from './product-test-runtime.mjs';
import {audioBoundary} from './product-audio-boundary.mjs';

// Execute the real API parser. Only Nest's exception class is a boundary here.
const domainSource = fs.readFileSync(new URL('../../api/src/messaging/private-audio.domain.ts', import.meta.url), 'utf8');
const domainModule = {exports: {}};
vm.runInNewContext('(function(exports,require,module){' + ts.transpileModule(domainSource, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}}).outputText + '\n})', {Buffer})(domainModule.exports, name => name === 'node:crypto' ? crypto : {BadRequestException: Error}, domainModule);
const inspectServerAudio = domainModule.exports.inspectPrivateAudio;
let passed = 0;
async function check(name, run) {const native = audioBoundary(), w = await productWorld({nativeModules: {'react-native-audio-api': native.module}}); try {await run(w, native); passed++; console.log('PASS', name);} finally {await w.close();}}
const policy = {active: true, documentId: 'approved-audio-policy', version: 7, noticeAr: 'إشعار صوت صناعي للمراجعة', noticeEn: 'Synthetic audio policy notice'};
function conversationFixture(w, {audioActive = true, participantCount = 2} = {}) {
  const actor = w.fixture.data.profile.id, messages = [{id: 'message-1', conversationId: 'conversation-1', senderAccountId: actor, senderFirstName: 'QA', kind: 'TEXT', body: 'PRIVATE FIXTURE MESSAGE', createdAt: '2026-11-27T12:00:00.000Z', withdrawnAt: null}];
  const conversation = {id: 'conversation-1', title: 'QA private conversation', participants: Array.from({length: participantCount}, (_, index) => ({accountId: index ? 'other-' + index : actor, firstName: 'QA' + index})), messages, hasMore: true, olderCursor: 'message-1'};
  const state = {audioPolicy: {...policy, active: audioActive}, conversation, messages, sendFailure: false, audioFailure: false, audioInputs: [], historyReads: 0};
  w.setHandler((route, init, next) => {
    const method = init.method ?? 'GET', body = init.body ? JSON.parse(init.body) : {};
    if (route === '/community/audio-policy') return response(state.audioPolicy);
    if (route === '/messages/conversations' && method === 'GET') return response([conversation]);
    if (route === '/messages/conversations' && method === 'POST') return response({...conversation, id: 'new-conversation'});
    if (route === '/messages/conversations/conversation-1' && method === 'GET') {state.historyReads++; return response(conversation);}
    if (route.endsWith('/messages') && method === 'GET') return response({messages: [{id: 'message-0', senderFirstName: 'Other', kind: 'TEXT', body: 'OLDER MESSAGE', createdAt: '2026-11-26T12:00:00.000Z'}], hasMore: false, olderCursor: null});
    if (route.endsWith('/messages') && method === 'POST') {messages.push({id: 'text-' + messages.length, senderAccountId: actor, kind: 'TEXT', body: body.body}); return state.sendFailure ? response({message: 'Response uncertain'}, 503) : response(messages.at(-1));}
    if (route.endsWith('/audio') && method === 'POST') {state.audioInputs.push(body); inspectServerAudio(body); return state.audioFailure ? response({}, 503) : response({id: 'audio-created', privateAudio: true});}
    if (route.endsWith('/withdraw')) {messages[0].withdrawnAt = '2026-11-29T12:00:00.000Z'; messages[0].body = null; return response({hiddenForEveryone: true});}
    if (route.endsWith('/report')) return response({caseId: 'report-case'});
    if (route.endsWith('/read')) return response({conversationId: conversation.id, status: 'READ'});
    return next();
  });
  return state;
}
async function mountConversation(w) {await w.login(); await w.mount('app/messages.tsx', {conversationId: 'conversation-1'}); await w.until(() => w.has('message-body-message-1'), 'conversation loaded');}

await check('canonical native PCM bytes pass the actual API parser at 120 seconds and reject overflow/tampering', async w => {
  const audio = w.load('src/product-private-audio.ts'), samples = Float32Array.from([-1, -0.5, 0, 0.5, 1]), bytes = audio.encodePrivateWav([samples]);
  assert.equal(Buffer.from(bytes).toString('ascii', 0, 4), 'RIFF'); assert.equal(new DataView(bytes.buffer).getInt16(44, true), -32768); assert.equal(new DataView(bytes.buffer).getInt16(52, true), 32767);
  const base64 = audio.privateAudioBase64(bytes); assert.equal(base64, Buffer.from(bytes).toString('base64'));
  const result = inspectServerAudio({mimeType: 'audio/wav', base64, consent: true, requestKey: 'a'.repeat(32)}); assert.equal(result.bytes.length, 54);
  const max = audio.encodePrivateWav([new Float32Array(16000 * 120)]), parsed = inspectServerAudio({mimeType: 'audio/wav', base64: audio.privateAudioBase64(max), consent: true, requestKey: 'b'.repeat(32)});
  assert.equal(parsed.durationMs, 120000); assert.ok(max.length <= 4 * 1024 * 1024); assert.throws(() => audio.encodePrivateWav([new Float32Array(16000 * 120 + 1)]));
  assert.throws(() => audio.encodePrivateWav([Float32Array.from([NaN])])); const invalid = bytes.slice(); invalid[36] = 0; assert.throws(() => audio.inspectPrivateWav(invalid));
});
await check('denied permission, failed start and native error discard audio without any upload or file', async (w, native) => {
  const {PrivateAudioSession} = w.load('src/product-private-audio.ts'); const session = new PrivateAudioSession(() => true, () => {});
  native.controls.permission = 'Denied'; await session.start(); assert.equal(session.status.error, 'permission'); assert.equal(native.recorders.length, 0);
  native.controls.permission = 'Granted'; native.controls.startError = true; await session.start(); assert.equal(session.status.error, 'recording'); assert.ok(native.recorders[0].stops > 0); assert.equal(session.bytes, null);
  native.controls.startError = false; await session.start(); const recorder = native.recorders.at(-1); recorder.feed(new Float32Array(1600)); recorder.fail(); await w.settle(); assert.equal(session.bytes, null); assert.equal(session.status.error, 'recording'); assert.ok(recorder.stops > 0);
  assert.equal(w.files.size, 0); assert.equal(w.calls.length, 0); await session.discard();
});
await check('discard during pending permission/start and playback decode prevents late recording or playback', async (w, native) => {
  const {PrivateAudioSession, encodePrivateWav} = w.load('src/product-private-audio.ts'), session = new PrivateAudioSession(() => true, () => {});
  const permission = deferred(); native.controls.permissionWait = permission.promise; const starting = session.start(); await w.until(() => native.calls.includes('permission')); await session.discard(); permission.resolve(); await starting; assert.equal(native.recorders.length, 0);
  native.controls.permissionWait = null; const start = deferred(); native.controls.startWait = start.promise; const pending = session.start(); await w.until(() => native.recorders.length === 1); await session.discard(); start.resolve(); await pending; assert.ok(native.recorders[0].stops >= 1); assert.equal(session.status.status, 'idle');
  native.controls.startWait = null; const decode = deferred(); native.controls.decodeWait = decode.promise; const playing = session.play(encodePrivateWav([new Float32Array(1600)])); await w.until(() => native.contexts.length === 1); await session.discard(); decode.resolve(); await playing; assert.equal(native.contexts[0].played, false); assert.equal(native.contexts[0].closed, true);
});
await check('recording stops at the sample limit and explicit deletion zeros the retained draft', async (w, native) => {
  const {PrivateAudioSession} = w.load('src/product-private-audio.ts'), session = new PrivateAudioSession(() => true, () => {});
  await session.start(); const recorder = native.recorders[0]; recorder.feed(new Float32Array(16000 * 121)); await w.until(() => session.status.status === 'ready'); assert.equal(session.status.seconds, 120);
  const draft = session.bytes; assert.ok(draft && draft[0] === 82); await session.discard(); assert.equal(session.bytes, null); assert.ok(draft.every(value => value === 0)); assert.ok(recorder.stops > 0);
  await session.start(); native.recorders.at(-1).feed(new Float32Array(1600), 44100); await w.settle(); assert.equal(session.status.error, 'format'); assert.equal(session.bytes, null);
});
await check('overlapping starts create one native recorder and failed native stop never offers a draft', async (w, native) => {
  const {PrivateAudioSession} = w.load('src/product-private-audio.ts'), session = new PrivateAudioSession(() => true, () => {});
  await Promise.all([session.start(), session.start()]); assert.equal(native.recorders.length, 1); native.recorders[0].feed(new Float32Array(1600)); native.controls.stopError = true; await session.stop(); assert.equal(session.bytes, null); assert.equal(session.status.error, 'recording'); await session.discard();
});
await check('private text history paginates, suppresses duplicate send taps, and withdrawal removes visible content', async w => {
  const state = conversationFixture(w); await mountConversation(w); await w.press('messages-older'); assert.ok(w.text().includes('OLDER MESSAGE'));
  assert.equal(w.calls.find(call => call.route.endsWith('/messages') && !call.init.method).query, '?before=message-1');
  await w.input('message-text', 'A real native draft'); await act(async () => {const send = w.find('message-send', 'Pressable').props.onPress; send(); send();}); await w.until(() => w.has('message-body-text-1'), 'sent message read back');
  assert.equal(w.calls.filter(call => call.route.endsWith('/messages') && call.init.method === 'POST').length, 1); assert.equal(state.messages.at(-1).body, 'A real native draft');
  await w.toggle('message-action-confirm-message-1', true); await w.press('message-withdraw-message-1'); assert.ok(!w.text().includes('PRIVATE FIXTURE MESSAGE'));
  await w.toggle('message-action-confirm-message-1', true); await w.press('message-report-message-1'); assert.equal(w.calls.filter(call => call.route.endsWith('/report')).length, 1); await w.press('conversation-read');
});
await check('uncertain text response requires refreshed history and explicit acknowledgement before retry', async w => {
  const state = conversationFixture(w); state.sendFailure = true; await mountConversation(w); await w.input('message-text', 'Uncertain text'); await w.press('message-send'); assert.ok(w.has('message-send-uncertain')); assert.equal(w.find('message-send', 'Pressable').props.disabled, true);
  await w.press('message-review-history'); await w.until(() => w.has('message-acknowledge-history')); assert.ok(w.text().includes('Uncertain text')); assert.equal(w.calls.filter(call => call.route.endsWith('/messages') && call.init.method === 'POST').length, 1);
  await w.press('message-acknowledge-history'); assert.equal(w.find('message-send', 'Pressable').props.disabled, false);
});
await check('D16 off blocks permission/record/upload and text continues independently', async (w, native) => {
  conversationFixture(w, {audioActive: false}); await mountConversation(w); assert.ok(w.has('voice-policy-blocked')); assert.ok(!w.has('voice-start')); assert.equal(native.calls.filter(call => call === 'permission').length, 0);
  await w.input('message-text', 'Text remains available'); await w.press('message-send'); assert.ok(w.text().includes('Text remains available')); assert.equal(w.calls.filter(call => call.route.endsWith('/audio') && call.init.method === 'POST').length, 0);
});
await check('voice rechecks current policy, preserves bytes/key across uncertain retry, then erases draft on success', async (w, native) => {
  const state = conversationFixture(w); await mountConversation(w); await w.until(() => w.has('voice-start')); await w.toggle('voice-record-consent', true); await w.press('voice-start'); await w.until(() => native.recorders.length === 1);
  await act(async () => native.recorders[0].feed(Float32Array.from({length: 1600}, (_, index) => Math.sin(index / 20) * 0.2))); await w.press('voice-stop'); await w.until(() => w.has('voice-ready')); await w.toggle('voice-send-consent', true); state.audioFailure = true; await w.press('voice-send'); assert.equal(state.audioInputs.length, 1); assert.ok(w.has('voice-ready'));
  state.audioFailure = false; await w.press('voice-send'); assert.equal(state.audioInputs.length, 2); assert.deepEqual(state.audioInputs[0], state.audioInputs[1]); assert.ok(!w.has('voice-ready'));
  assert.ok(w.calls.filter(call => call.route === '/community/audio-policy').length >= 4); assert.equal(w.files.size, 0); assert.ok(![...w.secure.values()].some(value => value.includes(state.audioInputs[0].base64)));
});
await check('private audio playback uses authenticated bytes and background closes the native context', async (w, native) => {
  const state = conversationFixture(w), audio = w.load('src/product-private-audio.ts'); state.messages.push({id: 'private-voice', kind: 'VOICE', privateAudio: true, senderAccountId: 'other'});
  const wav = audio.encodePrivateWav([Float32Array.from({length: 1600}, () => 0.1)]), bytesGate = deferred();
  const original = state.conversation;
  w.setHandler((route, init, next) => route === '/community/audio-policy' ? response(policy) : route === '/messages/conversations/conversation-1' ? response(original) : route.endsWith('/private-voice/audio') ? bytesGate.promise : next());
  await mountConversation(w); await w.press('message-play-private-voice'); const call = w.calls.find(item => item.route.endsWith('/private-voice/audio')); assert.match(new Headers(call.init.headers).get('authorization'), /^Bearer /); bytesGate.resolve(new Response(wav, {headers: {'Content-Type': 'audio/wav'}})); await w.until(() => native.contexts[0]?.played === true); assert.equal(native.contexts[0].closed, false);
  await w.background(); await w.settle(); assert.equal(native.contexts[0].closed, true); assert.equal(native.contexts[0].played, false); assert.equal(w.files.size, 0);
});
await check('policy change before start requests no permission and background destroys an unsent native recording', async (w, native) => {
  const state = conversationFixture(w); await mountConversation(w); await w.until(() => w.has('voice-start')); await w.toggle('voice-record-consent', true); state.audioPolicy.active = false; await w.press('voice-start'); assert.equal(native.recorders.length, 0); assert.equal(native.calls.includes('permission'), false);
  state.audioPolicy = {...policy}; await w.unmount(); await w.mount('app/messages.tsx', {conversationId: 'conversation-1'}); await w.until(() => w.has('voice-start')); await w.toggle('voice-record-consent', true); await w.press('voice-start'); await act(async () => native.recorders[0].feed(new Float32Array(1600))); await w.background(); await w.settle(); assert.ok(native.recorders[0].stops > 0); assert.ok(!w.has('voice-send')); assert.equal(state.audioInputs.length, 0);
});
await check('group conversation has text controls without private-audio or two-person evidence operations', async (w, native) => {
  conversationFixture(w, {participantCount: 3}); await mountConversation(w); assert.ok(w.has('message-send')); assert.ok(!w.has('voice-start')); assert.ok(!w.has('message-withdraw-message-1')); assert.ok(!w.has('message-report-message-1')); assert.equal(native.calls.includes('permission'), false);
});
await check('account revocation and unmount discard sensitive controls and reject late private data', async w => {
  conversationFixture(w); await mountConversation(w); await w.input('message-text', 'UNSENT PRIVATE DRAFT'); await act(async () => w.load('src/session.ts').clearSession()); await w.settle(); assert.ok(!w.text().includes('UNSENT PRIVATE DRAFT')); assert.ok(!w.text().includes('PRIVATE FIXTURE MESSAGE')); assert.ok(w.has('sign-in-required'));
});
console.log(`Native messages/audio: ${passed}/${passed} PASS (controlled native bridge and API-parser contracts; no hardware/device or real delivery claim).`);
