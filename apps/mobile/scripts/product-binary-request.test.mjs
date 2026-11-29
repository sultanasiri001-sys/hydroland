import assert from 'node:assert/strict';
import {act, deferred, productWorld, response} from './product-test-runtime.mjs';

let passed = 0;
async function check(name, run) {const w = await productWorld(); try {await run(w); passed++; console.log('PASS', name);} finally {await w.close();}}
await check('authenticated binary POST preserves exact body and binary bytes while owning authorization', async w => {
  await w.login(); let seen; const bytes = Uint8Array.from([37, 80, 68, 70, 45, 0, 255, 128]);
  w.setHandler((route, init, next) => route === '/synthetic-preview' ? (seen = init, new Response(bytes)) : next());
  const body = JSON.stringify({payload: {title: 'synthetic original'}}), actual = await w.load('src/api.ts').authorizedBinaryRequest('/synthetic-preview', {method: 'POST', body, headers: {Authorization: 'caller-must-not-win'}});
  assert.equal(seen.method, 'POST'); assert.equal(seen.body, body); assert.equal(seen.headers.get('Content-Type'), 'application/json'); assert.equal(seen.headers.get('Accept'), 'application/octet-stream'); assert.notEqual(seen.headers.get('Authorization'), 'caller-must-not-win'); assert.deepEqual(new Uint8Array(actual), bytes);
});
await check('binary request retains body through one authorized 401 refresh and legacy GET still works', async w => {
  await w.login(); const posts = [];
  w.setHandler((route, init, next) => {if (route === '/synthetic-preview') {posts.push(init); return posts.length === 1 ? response({message: 'Expired'}, 401) : new Response('original-pdf');} if (route === '/synthetic-existing') return new Response('legacy-get'); return next();});
  const api = w.load('src/api.ts'), body = '{"payload":{"version":7}}';
  assert.equal(new TextDecoder().decode(await api.authorizedBinaryRequest('/synthetic-preview', {method: 'POST', body})), 'original-pdf'); assert.equal(posts.length, 2); assert.equal(posts[0].body, posts[1].body); assert.notEqual(posts[0].headers.get('Authorization'), posts[1].headers.get('Authorization'));
  assert.equal(new TextDecoder().decode(await api.authorizedBinaryFetch('/synthetic-existing')), 'legacy-get');
});
await check('late binary response is discarded after identity generation changes', async w => {
  await w.login(); const gate = deferred(); let started = false;
  w.setHandler((route, init, next) => route === '/synthetic-preview' ? (started = true, gate.promise) : next());
  const pending = w.load('src/api.ts').authorizedBinaryRequest('/synthetic-preview', {method: 'POST', body: '{}'}), rejected = assert.rejects(pending);
  await w.until(() => started); await act(async () => w.load('src/session.ts').clearSession()); gate.resolve(new Response('PRIVATE-OLD-PDF')); await rejected;
});
console.log(JSON.stringify({scope: 'PRIVATE_BINARY_REQUEST', passed, synthetic: true, productionWrites: 0}));
