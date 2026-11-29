import assert from 'node:assert/strict';
import {act, deferred, productWorld, response} from './product-test-runtime.mjs';

const hash = 'a'.repeat(64), enrollmentId = 'native-enrollment', base = '/training/academy/mine/enrollments/' + enrollmentId, exams = '/training/academy/assessments/mine/enrollments/' + enrollmentId;
const lesson = {id: 'lesson-one', title: 'Synthetic private lesson', sequence: 1, contentHash: hash, hasPdf: true};
const exam = {id: 'exam-one', title: 'Synthetic current exam', contentHash: hash, passPercent: 80, maxAttempts: 2, attemptsUsed: 0, attemptsRemaining: 2, timeLimitMinutes: 10, canStart: true};
const attempt = {id: 'attempt-one', enrollmentId, examId: exam.id, examHash: hash, status: 'IN_PROGRESS', expiresAt: new Date(Date.now() + 600000).toISOString(), questions: [{id: 'question-one', type: 'SINGLE_CHOICE', prompt: 'PRIVATE CURRENT QUESTION', options: [{id: 'option-a', text: 'First option'}, {id: 'option-b', text: 'Second option'}], points: 1}]};
async function world(run) {const w = await productWorld(); try {w.fixture.data.enrollments[0].status = 'ACTIVE'; w.fixture.data.enrollments[0].record.progressPercent = 25; const state = {ack: null, writes: []};
  w.setHandler((route, init, next) => {
    if (route === base) return response({enrollmentId, curriculumVersionId: 'version-one', title: 'Synthetic private curriculum', version: 1, lessons: [{...lesson, acknowledgedAt: state.ack}]});
    if (route === base + '/lessons/lesson-one') return response({...lesson, text: '<img src=x onerror=alert(1)> native private text'});
    if (route === base + '/lessons/lesson-one/acknowledgement') {state.writes.push(JSON.parse(init.body)); state.ack = '2026-11-29T00:00:00.000Z'; return response({enrollmentId, lessonId: lesson.id, contentHash: hash, acknowledgedAt: state.ack});}
    if (route === base + '/lessons/lesson-one/pdf') return new Response('%PDF-1.4\nSynthetic private PDF', {headers: {'Content-Type': 'application/pdf'}});
    if (route === exams + '/exams') return response({enrollmentId, exams: [exam], practicals: [], lessonProgress: {acknowledged: state.ack ? 1 : 0, total: 1}});
    if (route === exams + '/exams/exam-one/attempts') {state.writes.push(JSON.parse(init.body)); return response(attempt);}
    if (route === exams + '/attempts/attempt-one/submit') {state.writes.push(JSON.parse(init.body)); return response({id: attempt.id, status: 'SUBMITTED', percent: 50, passed: false, learningOnly: true});}
    return next();
  });
  await w.login(); await w.mount('app/training.tsx', {enrollmentId}); await w.until(() => w.has('academy-lesson-lesson-one'), 'active native academy'); await run(w, state);
} finally {await w.close();}}
await world(async (w, state) => {
  await w.press('academy-lesson-lesson-one'); await w.until(() => w.has('academy-lesson-ack'), 'private lesson'); assert.ok(w.text().includes('<img src=x onerror=alert(1)> native private text'));
  assert.equal(w.find('academy-lesson-ack', 'Pressable').props.disabled, true);
  await w.press('academy-private-pdf'); await w.until(() => w.shared.length === 1, 'explicit private PDF sharing'); assert.equal(w.shared[0].options.mimeType, 'application/pdf'); assert.equal(w.files.size, 0);
  await w.toggle('academy-lesson-reviewed', true); await w.press('academy-lesson-ack'); await w.until(() => w.has('academy-lesson-lesson-one'), 'acknowledged manifest'); assert.deepEqual(state.writes, [{acknowledged: true, expectedContentHash: hash}]); assert.equal(w.fixture.data.enrollments[0].record.progressPercent, 25);
  assert.ok(!w.calls.some(call => /\/skills\/|\/certificates\/.+\/issue/.test(call.route)));
});
console.log('PASS native private lesson acknowledgement and authenticated sharing preserve canonical competence');
await world(async (w, state) => {
  await w.press('academy-tab-EXAMS'); await w.until(() => w.has('academy-exam-start-exam-one'), 'exam prerequisites'); assert.equal(w.find('academy-exam-start-exam-one', 'Pressable').props.disabled, true);
  await w.toggle('academy-exam-confirm-exam-one', true);
  await act(async () => {const start = w.find('academy-exam-start-exam-one', 'Pressable').props.onPress; start(); start();});
  await w.until(() => w.has('academy-answer-question-one-option-a'), 'accepted question snapshot'); assert.equal(state.writes.length, 1); assert.equal(state.writes[0].expectedContentHash, hash); assert.match(state.writes[0].requestId, /^[0-9a-f-]{36}$/);
  await w.press('academy-answer-question-one-option-a'); await w.toggle('academy-submit-reviewed', true); await w.press('academy-exam-submit'); await w.until(() => w.has('academy-exam-result'), 'server grade'); assert.ok(w.text().includes('50%')); assert.ok(!w.text().includes('PRIVATE CURRENT QUESTION'));
  assert.deepEqual(state.writes[1].answers, [{questionId: 'question-one', optionId: 'option-a'}]); assert.equal(state.writes[1].expectedExamHash, hash); assert.equal(w.fixture.data.enrollments[0].record.progressPercent, 25);
});
console.log('PASS native consent, duplicate suppression, accepted exam snapshot and server-only grade');
await world(async w => {
  w.setHandler((route, init, next) => {
    if (route === exams + '/exams') return response({enrollmentId, exams: [exam], practicals: []});
    if (route === exams + '/exams/exam-one/attempts') return response(attempt);
    if (route === exams + '/attempts/attempt-one/submit') return response({}, 403);
    return next();
  });
  await w.press('academy-tab-EXAMS'); await w.until(() => w.has('academy-exam-start-exam-one'), 'exam list'); await w.toggle('academy-exam-confirm-exam-one', true); await w.press('academy-exam-start-exam-one'); await w.until(() => w.has('academy-answer-question-one-option-a'), 'private question'); await w.press('academy-answer-question-one-option-a'); await w.toggle('academy-submit-reviewed', true); await w.press('academy-exam-submit'); await w.until(() => !w.text().includes('PRIVATE CURRENT QUESTION'), 'revoked question erased'); assert.ok(!w.has('academy-exam-result')); assert.equal(w.files.size, 0);
});
console.log('PASS native rights denial erases questions and never invents a result');
await world(async w => {
  const gate = deferred(); let started = false;
  w.setHandler((route, init, next) => {if (route === exams + '/exams') return response({enrollmentId, exams: [exam], practicals: []}); if (route === exams + '/exams/exam-one/attempts') {started = true; return gate.promise;} return next();});
  await w.press('academy-tab-EXAMS'); await w.until(() => w.has('academy-exam-start-exam-one'), 'exam list'); await w.toggle('academy-exam-confirm-exam-one', true); await w.press('academy-exam-start-exam-one'); await w.until(() => started, 'held exam creation'); await act(async () => w.load('src/session.ts').clearSession()); gate.resolve(response(attempt)); await w.settle(); assert.ok(!w.text().includes('PRIVATE CURRENT QUESTION')); assert.ok(!w.has('academy-exam-submit'));
});
console.log('PASS native late exam response discarded after session clearing; synthetic device boundary only');
await world(async w => {
  const gate = deferred(); let requested = false;
  w.setHandler((route, init, next) => {if (route === base + '/lessons/lesson-one') return response({...lesson, text: 'PRIVATE BEFORE BACKGROUND'}); if (route === base + '/lessons/lesson-one/pdf') {requested = true; return gate.promise;} if (route === base) return response({enrollmentId, title: 'Current curriculum', lessons: [lesson]}); return next();});
  await w.press('academy-lesson-lesson-one'); await w.until(() => w.has('academy-private-pdf'), 'private file action'); await w.press('academy-private-pdf'); await w.until(() => requested, 'binary request held'); await w.background(); assert.ok(!w.has('academy-lesson-text')); await w.resume(); gate.resolve(new Response('%PDF-1.4\nLate PDF', {headers: {'Content-Type': 'application/pdf'}})); await w.settle(20); assert.equal(w.shared.length, 0); assert.equal(w.files.size, 0); assert.ok(!w.text().includes('PRIVATE BEFORE BACKGROUND'));
});
console.log('PASS native background and foreground cycle cannot launch a delayed private file share');
await world(async w => {
  const gate = deferred(); let requested = false, holding = true;
  w.setHandler((route, init, next) => {
    if (route === '/training/academy/live/configuration') return response({configured: true, operationallyAuthorized: true});
    if (route === '/training/academy/live/enrollments/' + enrollmentId + '/sessions') return response({enrollmentId, sessions: [{id: 'class-one', trainingSessionId: 'session-one', topic: 'Current live session', startsAt: '2030-12-12T10:00:00.000Z', endsAt: '2030-12-12T11:00:00.000Z', canJoin: true, state: 'PROVISIONED'}]});
    if (route === '/training/academy/live/classes/class-one/join') {requested = true; return holding ? gate.promise : response({url: 'https://example.zoom.us/j/123', expiresAt: null, providerControlsAdmission: true, urlExpiryEnforcedByProvider: false});}
    if (route === base) return response({enrollmentId, title: 'Current curriculum', lessons: [lesson]});
    return next();
  });
  await w.press('academy-tab-LIVE'); await w.until(() => w.has('academy-live-join-session-one'), 'live join'); await w.press('academy-live-join-session-one'); await w.until(() => requested, 'private join held'); await w.blur(); assert.ok(!w.has('academy-live-join-session-one')); await w.focus(); gate.resolve(response({url: 'https://example.zoom.us/j/123', expiresAt: null, providerControlsAdmission: true, urlExpiryEnforcedByProvider: false})); await w.settle(20); assert.equal(w.opened.length, 0);
  holding = false; await w.until(() => w.has('academy-tab-LIVE'), 'fresh focused academy'); await w.press('academy-tab-LIVE'); await w.until(() => w.has('academy-live-join-session-one'), 'current focused live action'); await w.press('academy-live-join-session-one'); await w.until(() => w.opened.length === 1, 'foreground focused Zoom join'); assert.equal(w.opened[0], 'https://example.zoom.us/j/123');
});
console.log('PASS native blur and refocus discard delayed Zoom handoff; current focused join remains usable');
