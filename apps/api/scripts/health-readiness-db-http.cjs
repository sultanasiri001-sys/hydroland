// Actual Nest HTTP + Prisma + disposable PostgreSQL transport-fault acceptance.
// Only SELECT 1 is issued. The database server is never stopped or changed.
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {readFileSync} = require('node:fs');
const http = require('node:http');
const Module = require('node:module');
const net = require('node:net');
const {resolve} = require('node:path');
const {performance} = require('node:perf_hooks');

class HarnessError extends Error {
  constructor(code) { super(code); this.code = code; }
}

function disposableTarget(env) {
  if (env.HYDROLAND_READINESS_DISPOSABLE_LOOPBACK_DB !== '1') {
    throw new HarnessError('DISPOSABLE_LOOPBACK_CONFIRMATION_REQUIRED');
  }
  let url;
  try { url = new URL(env.DATABASE_URL || ''); }
  catch { throw new HarnessError('VALID_DATABASE_URL_REQUIRED'); }
  if (!['postgresql:', 'postgres:'].includes(url.protocol)
      || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
      || !/^\/[A-Za-z0-9_-]+$/.test(url.pathname) || url.hash) {
    throw new HarnessError('ONLY_EXPLICIT_LOOPBACK_POSTGRES_TARGET_ALLOWED');
  }
  const port = Number(url.port || 5432);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new HarnessError('INVALID_DATABASE_PORT');
  // Reject host/hostaddr/socket/service overrides and all other driver options.
  // Even a loopback authority must not conceal a different connection target.
  for (const [key, value] of url.searchParams) {
    if (key !== 'schema' || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(value)) {
      throw new HarnessError('DATABASE_CONNECTION_OPTION_NOT_ALLOWED');
    }
  }
  if (url.searchParams.getAll('schema').length > 1) throw new HarnessError('DUPLICATE_DATABASE_SCHEMA');
  return {url, host: url.hostname === '[::1]' ? '::1' : '127.0.0.1', port};
}

async function until(predicate, milliseconds, code) {
  const start = performance.now();
  while (!predicate()) {
    if (performance.now() - start >= milliseconds) throw new HarnessError(code);
    await new Promise(resolve => setTimeout(resolve, 20));
  }
}

function transportProxy(target) {
  const sockets = new Set();
  let paused = false;
  const server = net.createServer(client => {
    const upstream = net.connect({host: target.host, port: target.port});
    for (const socket of [client, upstream]) {
      sockets.add(socket);
      socket.on('close', () => sockets.delete(socket));
    }
    client.on('error', () => upstream.destroy());
    upstream.on('error', () => client.destroy());
    client.on('close', () => upstream.destroy());
    upstream.on('close', () => client.destroy());
    client.pipe(upstream);
    upstream.pipe(client);
    if (paused) { client.pause(); upstream.pause(); }
  });
  return {
    server,
    start: () => new Promise((ok, fail) => {
      server.once('error', fail);
      server.listen(0, '127.0.0.1', () => { server.removeListener('error', fail); ok(); });
    }),
    pause() { paused = true; for (const socket of sockets) socket.pause(); },
    resume() { paused = false; for (const socket of sockets) socket.resume(); },
    async close() {
      for (const socket of sockets) socket.destroy();
      if (server.listening) await new Promise((ok, fail) => server.close(error => error ? fail(error) : ok()));
    },
  };
}

function sourceController() {
  const ts = require('typescript');
  const filename = resolve(__dirname, '../src/health/health.controller.ts');
  const source = readFileSync(filename, 'utf8');
  const compiled = ts.transpileModule(source, {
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
  return {Controller: loaded.exports.HealthController,
    sha256: createHash('sha256').update(source).digest('hex')};
}

async function run() {
  // This guard runs before loading Prisma/Nest or opening ANY network socket.
  // The caller must confirm the existing database is disposable, not a tunnel
  // to production. CI supplies its dedicated PostgreSQL service container.
  const target = disposableTarget(process.env);
  const report = {suite: 'readiness-real-postgres-http', status: 'RUNNING',
    observed_at_utc: new Date().toISOString(), node: process.version, cases: [],
    scope: 'Actual source controller, Nest HTTP, Prisma and disposable PostgreSQL through a loopback TCP fault proxy; no production or database writes.'};
  let stage = 'initialize';
  const watchdog = setTimeout(() => {
    console.error(JSON.stringify({suite: report.suite, status: 'FAIL', stage, code: 'TOTAL_TIME_BUDGET_EXCEEDED'}));
    process.exit(1);
  }, 30_000);
  watchdog.unref();
  let app, prisma, proxy;
  const requests = new Set();
  const requestPromises = new Set();
  const queries = new Set();
  let calls = 0, completed = 0, rejected = 0;
  try {
    require('reflect-metadata');
    const {Inject, Module: NestModule} = require('@nestjs/common');
    const {NestFactory} = require('@nestjs/core');
    const {PrismaClient} = require('@prisma/client');
    const source = sourceController();
    report.source_sha256 = source.sha256;
    report.harness_sha256 = createHash('sha256').update(readFileSync(__filename)).digest('hex');
    const release = process.env.RENDER_GIT_COMMIT || 'local';
    if (release !== 'local' && !/^[a-f0-9]{40}$/.test(release)) throw new HarnessError('INVALID_RELEASE_IDENTITY');
    report.release_identity = release;
    stage = 'connect-disposable-database';
    proxy = transportProxy(target);
    await proxy.start();
    const proxyUrl = new URL(target.url);
    proxyUrl.hostname = '127.0.0.1';
    proxyUrl.port = String(proxy.server.address().port);
    proxyUrl.searchParams.set('connection_limit', '1');
    proxyUrl.searchParams.set('connect_timeout', '3');
    proxyUrl.searchParams.set('pool_timeout', '3');
    proxyUrl.searchParams.set('sslmode', 'disable');
    prisma = new PrismaClient({datasources: {db: {url: proxyUrl.href}}, log: []});
    await prisma.$connect();

    // Instrument and forward every query to the real Prisma engine; no database
    // response is fabricated. The source controller may issue SELECT 1 only.
    const database = {$queryRaw: (strings, ...values) => {
      assert.deepEqual([...strings], ['SELECT 1']);
      assert.deepEqual(values, []);
      calls++;
      const query = Promise.resolve(prisma.$queryRaw(strings, ...values));
      queries.add(query);
      query.then(() => { completed++; queries.delete(query); }, () => { rejected++; queries.delete(query); });
      return query;
    }};
    const token = Symbol('real-loopback-readiness-database');
    Inject(token)(source.Controller, undefined, 0);
    class ReadinessDatabaseModule {}
    NestModule({controllers: [source.Controller], providers: [{provide: token, useValue: database}]})(ReadinessDatabaseModule);
    app = await NestFactory.create(ReadinessDatabaseModule, {logger: false, abortOnError: false});
    app.setGlobalPrefix('api/v1');
    await app.listen(0, '127.0.0.1');
    const port = app.getHttpServer().address().port;
    const get = route => {
      const started = performance.now();
      const result = new Promise((ok, fail) => {
        const request = http.get({hostname: '127.0.0.1', port, path: `/api/v1/${route}`, agent: false}, response => {
          let body = '';
          response.setEncoding('utf8');
          response.on('data', chunk => {
            body += chunk;
            if (body.length > 8_192) request.destroy(new HarnessError('HTTP_BODY_TOO_LARGE'));
          });
          response.on('error', () => fail(new HarnessError('HTTP_RESPONSE_FAILED')));
          response.on('end', () => {
            try { ok({status: response.statusCode, body: JSON.parse(body), duration_ms: performance.now() - started}); }
            catch { fail(new HarnessError('HTTP_RESPONSE_INVALID')); }
          });
        });
        requests.add(request);
        const timeout = setTimeout(() => request.destroy(new HarnessError('HTTP_REQUEST_TIMEOUT')), 7_000);
        request.on('error', () => fail(new HarnessError('HTTP_REQUEST_FAILED')));
        request.on('close', () => { clearTimeout(timeout); requests.delete(request); });
      });
      requestPromises.add(result);
      result.then(() => requestPromises.delete(result), () => requestPromises.delete(result));
      return result;
    };
    const assertReady = response => {
      assert.equal(response.status, 200);
      assert.equal(response.body.status, 'ready');
      assert.equal(response.body.database, 'ok');
      assert.equal(response.body.commit, release);
    };
    const assertNotReady = response => {
      assert.equal(response.status, 503);
      assert.equal(response.body.status, 'not_ready');
      assert.equal(response.body.database, 'unavailable');
      assert.equal(response.body.commit, release);
      assert(!JSON.stringify(response.body).includes('timed out'));
    };
    const passed = (id, observations) => report.cases.push({id, status: 'PASS', ...observations});

    stage = 'healthy-baseline';
    const baseline = await get('health/ready');
    assertReady(baseline);
    assert.equal(calls, 1);
    assert.equal(completed, 1);
    passed('real_database_healthy_readiness', {http_status: 200, duration_ms: baseline.duration_ms});

    stage = 'paused-database-transport';
    proxy.pause();
    const parallel = Array.from({length: 10}, () => get('health/ready'));
    await until(() => calls === 2, 2_000, 'BLOCKED_QUERY_DID_NOT_START');
    const live = await get('health');
    assert.equal(live.status, 200);
    assert.equal(live.body.status, 'ok');
    assert.equal(live.body.commit, release);
    assert.equal(completed, 1, 'The blocked real query must still be in flight');
    passed('liveness_while_real_transport_paused', {http_status: 200, duration_ms: live.duration_ms});
    const unavailable = await Promise.all(parallel);
    for (const response of unavailable) {
      assertNotReady(response);
      assert(response.duration_ms < 5_000, 'Readiness must respond within Render HTTP health budget');
    }
    assert(unavailable[0].duration_ms >= 3_500, 'Exercise the controller deadline, not an early connection failure');
    assert.equal(calls, 2, 'All parallel readiness requests must share one real query');
    assert.equal(completed, 1);
    assert.equal(rejected, 0);
    passed('parallel_deadline_503_without_query_fanout', {requests: 10, database_queries: 1,
      max_duration_ms: Math.max(...unavailable.map(response => response.duration_ms)), http_budget_ms: 5_000});

    const repeated = await get('health/ready');
    assertNotReady(repeated);
    assert.equal(calls, 2);
    passed('expired_probe_reuses_blocked_query', {http_status: 503, additional_database_queries: 0,
      duration_ms: repeated.duration_ms});

    stage = 'resume-real-database-transport';
    proxy.resume();
    await until(() => queries.size === 0, 3_000, 'OLD_DATABASE_QUERY_DID_NOT_SETTLE');
    assert.equal(completed, 2);
    assert.equal(rejected, 0);
    passed('real_database_query_settles_after_resume', {completed_database_queries: completed});
    const recovered = await get('health/ready');
    assertReady(recovered);
    assert.equal(calls, 3);
    assert.equal(completed, 3);
    passed('first_fresh_readiness_after_recovery', {http_status: 200, duration_ms: recovered.duration_ms});
    const normal = await get('health/ready');
    assertReady(normal);
    assert.equal(calls, 4);
    assert.equal(completed, 4);
    passed('subsequent_normal_readiness', {http_status: 200, duration_ms: normal.duration_ms});
    report.database_queries = {started: calls, completed, rejected};
    report.status = 'PASS';
  } catch (error) {
    report.status = 'FAIL';
    report.failed_stage = stage;
    // Prisma/Nest errors can contain connection details. Never print messages,
    // URLs, credentials, stack traces, or raw PostgreSQL protocol bytes.
    const code = error?.code || error?.errorCode;
    report.error_code = error instanceof HarnessError ? error.code
      : typeof code === 'string' && /^[A-Za-z0-9_]{1,40}$/.test(code) ? code : 'HARNESS_CHECK_FAILED';
  } finally {
    stage = 'cleanup';
    for (const request of requests) request.destroy();
    app?.getHttpServer()?.closeAllConnections?.();
    let cleanupTimer;
    const cleanup = await Promise.race([
      Promise.allSettled([
        proxy?.close(), app?.close(), prisma?.$disconnect(), Promise.allSettled([...requestPromises]),
      ]).then(results => results.every(result => result.status === 'fulfilled')),
      new Promise(resolve => { cleanupTimer = setTimeout(() => resolve(false), 5_000); cleanupTimer.unref(); }),
    ]);
    clearTimeout(cleanupTimer);
    report.cleanup_passed = cleanup;
    if (!cleanup) { report.status = 'FAIL'; report.error_code ||= 'CLEANUP_FAILED'; }
    if (cleanup) clearTimeout(watchdog);
  }
  report.database_queries = {started: calls, completed, rejected};
  report.passed_cases = report.cases.length;
  report.planned_cases = 7;
  console.log(JSON.stringify(report, null, 2));
  if (report.status !== 'PASS') process.exitCode = 1;
  return report;
}

if (require.main === module) run().catch(error => {
  console.error(JSON.stringify({suite: 'readiness-real-postgres-http', status: 'REFUSED',
    code: error instanceof HarnessError ? error.code : 'SAFE_INITIALIZATION_FAILED'}));
  process.exitCode = 1;
});

module.exports = {disposableTarget};
