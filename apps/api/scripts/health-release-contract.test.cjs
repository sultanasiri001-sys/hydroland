const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {resolve} = require('node:path');
const Module = require('node:module');
const {test, after} = require('node:test');
const ts = require('typescript');
const {Inject, Module: NestModule, ServiceUnavailableException} = require('@nestjs/common');
const {NestFactory} = require('@nestjs/core');

// Direct cases exercise the actual controller source with a query-only double,
// without Prisma generation or a database connection. Constructor metadata is
// omitted for direct injection; the explicitly labelled HTTP case below adds
// a test-only Nest DI token and starts a real local Nest server.
const filename = resolve(__dirname, '../src/health/health.controller.ts');
const compiled = ts.transpileModule(readFileSync(filename, 'utf8'), {
  fileName: filename,
  compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
    experimentalDecorators: true, emitDecoratorMetadata: false},
  reportDiagnostics: true,
});
assert.equal(compiled.diagnostics?.length || 0, 0);
const loaded = new Module(filename, module);
loaded.filename = filename;
loaded.paths = Module._nodeModulePaths(resolve(__dirname, '..'));
loaded._compile(compiled.outputText, filename);
const {HealthController} = loaded.exports;
const originalCommit = process.env.RENDER_GIT_COMMIT;
after(() => {
  if (originalCommit === undefined) delete process.env.RENDER_GIT_COMMIT;
  else process.env.RENDER_GIT_COMMIT = originalCommit;
});

function database(query) {
  return new Proxy({$queryRaw: query}, {get(target, name) {
    assert.equal(name, '$queryRaw', 'Health must only query readiness');
    return target[name];
  }});
}

function deferred() {
  let resolve, reject;
  const promise = new Promise((ok, fail) => { resolve = ok; reject = fail; });
  return {promise, resolve, reject};
}

const nextTurn = () => new Promise(resolve => setImmediate(resolve));

function assertUnavailable(error) {
  assert(error instanceof ServiceUnavailableException);
  assert.equal(error.getStatus(), 503);
  const response = error.getResponse();
  assert.equal(response.status, 'not_ready');
  assert.equal(response.database, 'unavailable');
  assert.equal(response.service, 'hydroland-api');
  assert(!JSON.stringify(response).includes('sensitive'));
  assert(!JSON.stringify(response).includes('timed out'));
  return true;
}

test('readiness awaits SELECT 1, reports exact release, and never writes', async () => {
  const commit = 'a'.repeat(40);
  process.env.RENDER_GIT_COMMIT = commit;
  let calls = 0, release;
  const pending = new Promise(resolve => { release = resolve; });
  const controller = new HealthController(database(async (strings, ...values) => {
    calls++;
    assert.deepEqual([...strings], ['SELECT 1']);
    assert.deepEqual(values, []);
    await pending;
    return [{one: 1}];
  }));
  let settled = false;
  const result = controller.getReadiness().then(value => { settled = true; return value; });
  await Promise.resolve();
  assert.equal(settled, false, 'Must not claim ready before database completes');
  release();
  const response = await result;
  assert.equal(calls, 1);
  assert.equal(response.service, 'hydroland-api');
  assert.equal(response.status, 'ready');
  assert.equal(response.database, 'ok');
  assert.equal(response.commit, commit);
  assert.equal(new Date(response.timestamp).toISOString(), response.timestamp);
});

test('database failure yields sanitized 503 for the same release', async () => {
  process.env.RENDER_GIT_COMMIT = 'b'.repeat(40);
  const controller = new HealthController(database(async () => {
    throw new Error('synthetic-sensitive-connection-detail');
  }));
  await assert.rejects(controller.getReadiness(), error => {
    assert(error instanceof ServiceUnavailableException);
    assert.equal(error.getStatus(), 503);
    const response = error.getResponse();
    assert.equal(response.status, 'not_ready');
    assert.equal(response.database, 'unavailable');
    assert.equal(response.commit, 'b'.repeat(40));
    assert.equal(response.service, 'hydroland-api');
    assert(!JSON.stringify(response).includes('synthetic-sensitive'));
    return true;
  });
});

test('liveness cannot be mistaken for database readiness', () => {
  const response = new HealthController(database(() => {
    assert.fail('Liveness must not query the database');
  })).getHealth();
  assert.equal(response.status, 'ok');
  assert.equal(response.service, 'hydroland-api');
  assert.equal(response.database, undefined);
});

test('release identity follows current environment and missing identity remains local', async () => {
  const controller = new HealthController(database(async () => []));
  // A direct controller contract, NOT proof of process/version rollback.
  for (const commit of ['1'.repeat(40), '2'.repeat(40), '1'.repeat(40)]) {
    process.env.RENDER_GIT_COMMIT = commit;
    assert.equal((await controller.getReadiness()).commit, commit);
    assert.equal(controller.getHealth().commit, commit);
  }
  delete process.env.RENDER_GIT_COMMIT;
  assert.equal((await controller.getReadiness()).commit, 'local');
  assert.equal(controller.getHealth().commit, 'local');
});

test('concurrent hung probes return sanitized 503 at four seconds without multiplying queries', async (t) => {
  t.mock.timers.enable({apis: ['setTimeout']});
  const schedule = t.mock.method(global, 'setTimeout');
  const cancel = t.mock.method(global, 'clearTimeout');
  const pending = deferred();
  let calls = 0;
  const controller = new HealthController(database(() => { calls++; return pending.promise; }));
  let settled = 0;
  const responses = Array.from({length: 20}, () => assert.rejects(controller.getReadiness(), assertUnavailable)
    .then(() => { settled++; }));
  await nextTurn();
  assert.equal(calls, 1, 'Concurrent health checks must share one database query');
  assert.equal(schedule.mock.callCount(), 1, 'Concurrent health checks must share one deadline timer');
  t.mock.timers.tick(3_999);
  await nextTurn();
  assert.equal(settled, 0, 'The database still has its configured readiness budget');
  t.mock.timers.tick(1);
  await Promise.all(responses);
  assert.equal(settled, 20);
  assert.equal(controller.getHealth().status, 'ok', 'Liveness remains independent of the blocked database');

  // A timeout cannot cancel a Prisma query. Further probes fail promptly until
  // that query settles, rather than creating an unbounded queue in its pool.
  for (let i = 0; i < 20; i++) await assert.rejects(controller.getReadiness(), assertUnavailable);
  assert.equal(calls, 1);
  assert.equal(schedule.mock.callCount(), 1);
  pending.resolve([{one: 1}]);
  await nextTurn();
  assert.equal(cancel.mock.callCount(), 1);
  assert.equal(cancel.mock.calls[0].arguments[0], schedule.mock.calls[0].result);
  assert.equal(settled, 20, 'Late success must not rewrite earlier 503 responses');
  assert.equal((await controller.getReadiness()).status, 'ready', 'A fresh query can verify recovery');
  assert.equal(calls, 2);
});

test('late database rejection after a deadline is handled and a fresh probe can recover', async (t) => {
  t.mock.timers.enable({apis: ['setTimeout']});
  const pending = deferred();
  let calls = 0;
  const controller = new HealthController(database(() => ++calls === 1 ? pending.promise : Promise.resolve([])));
  const response = assert.rejects(controller.getReadiness(), assertUnavailable);
  await nextTurn();
  t.mock.timers.tick(4_000);
  await response;
  pending.reject(new Error('sensitive late connection failure'));
  await nextTurn();
  assert.equal((await controller.getReadiness()).status, 'ready');
  assert.equal(calls, 2);
});

test('successful and rejected queries release their timers and permit a fresh readiness check', async (t) => {
  t.mock.timers.enable({apis: ['setTimeout']});
  const schedule = t.mock.method(global, 'setTimeout');
  const cancel = t.mock.method(global, 'clearTimeout');
  let calls = 0;
  const controller = new HealthController(database(() => {
    if (++calls === 1) throw new Error('sensitive synchronous query failure');
    return Promise.resolve([]);
  }));
  await assert.rejects(controller.getReadiness(), assertUnavailable);
  assert.equal((await controller.getReadiness()).status, 'ready');
  assert.equal(calls, 2);
  assert.equal(schedule.mock.callCount(), 2);
  assert.equal(cancel.mock.callCount(), 2);
  for (let i = 0; i < 2; i++) {
    assert.equal(cancel.mock.calls[i].arguments[0], schedule.mock.calls[i].result);
  }
  t.mock.timers.tick(10_000);
  await nextTurn();
  assert.equal((await controller.getReadiness()).status, 'ready');
  assert.equal(calls, 3);
});

test('actual Nest HTTP returns deadline 503, keeps liveness, and recovers with an injected database double', {timeout: 15_000}, async (t) => {
  // This exercises Nest routing, DI, exception serialization and real HTTP.
  // The injected query-only double does not establish actual PostgreSQL fault
  // recovery; the separate native runtime CI supplies healthy-database evidence.
  const token = Symbol('health-contract-database');
  const pending = deferred();
  const started = deferred();
  let calls = 0;
  const db = {$queryRaw: async (strings, ...values) => {
    calls++;
    assert.deepEqual([...strings], ['SELECT 1']);
    assert.deepEqual(values, []);
    if (calls === 1) {
      started.resolve();
      await pending.promise;
    }
    return [{one: 1}];
  }};
  Inject(token)(HealthController, undefined, 0);
  class HealthContractModule {}
  NestModule({controllers: [HealthController], providers: [{provide: token, useValue: db}]})(HealthContractModule);
  const app = await NestFactory.create(HealthContractModule, {logger: false, abortOnError: false});
  t.after(async () => { pending.resolve(); await app.close(); });
  app.setGlobalPrefix('api/v1');
  await app.listen(0, '127.0.0.1');
  const origin = await app.getUrl();
  const get = async path => {
    const response = await fetch(`${origin}/api/v1/${path}`, {signal: AbortSignal.timeout(6_500)});
    return {status: response.status, body: await response.json()};
  };
  process.env.RENDER_GIT_COMMIT = 'c'.repeat(40);
  const first = get('health/ready');
  const second = get('health/ready');
  await started.promise;
  const live = await get('health');
  assert.equal(live.status, 200);
  assert.equal(live.body.status, 'ok');
  assert.equal(live.body.commit, 'c'.repeat(40));
  for (const response of await Promise.all([first, second])) {
    assert.equal(response.status, 503);
    assert.equal(response.body.status, 'not_ready');
    assert.equal(response.body.database, 'unavailable');
    assert.equal(response.body.commit, 'c'.repeat(40));
    assert(!JSON.stringify(response.body).includes('timed out'));
  }
  assert.equal(calls, 1);
  assert.equal((await get('health/ready')).status, 503);
  assert.equal(calls, 1);
  pending.resolve();
  await nextTurn();
  const recovered = await get('health/ready');
  assert.equal(recovered.status, 200);
  assert.equal(recovered.body.status, 'ready');
  assert.equal(recovered.body.database, 'ok');
  assert.equal(recovered.body.commit, 'c'.repeat(40));
  assert.equal(calls, 2);
});
