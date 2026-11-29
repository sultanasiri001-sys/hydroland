// Restore the same synthetic commerce database, then finish its in-flight
// rental through the actual HTTP application. No production host or credentials.
const assert = require('node:assert/strict');
const {createHash, randomUUID} = require('node:crypto');
const {spawnSync} = require('node:child_process');
const {request} = require('node:http');
const {readFile} = require('node:fs/promises');
const {resolve} = require('node:path');
const {PrismaClient} = require('@prisma/client');

const digest = value => createHash('sha256').update(typeof value === 'string' || Buffer.isBuffer(value) ? value : JSON.stringify(value)).digest('hex');
const identifier = value => '"' + value.replaceAll('"', '""') + '"';

async function snapshot(db) {
  const tables = await db.$queryRaw`SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename`;
  const contents = [];
  for (const {tablename} of tables) {
    const [row] = await db.$queryRawUnsafe(`SELECT count(*)::text AS count,
      md5(coalesce(string_agg(md5(to_jsonb(r)::text),'' ORDER BY md5(to_jsonb(r)::text)),'')) AS fingerprint
      FROM public.${identifier(tablename)} r`);
    contents.push({table: tablename, ...row});
  }
  const queries = {
    tables: `SELECT relname,relkind,relrowsecurity,relforcerowsecurity,relreplident FROM pg_class JOIN pg_namespace n ON n.oid=relnamespace WHERE n.nspname='public' AND relkind IN ('r','p','v','m') ORDER BY relname`,
    columns: `SELECT table_name,column_name,ordinal_position,is_nullable,data_type,udt_name,column_default,is_identity,is_generated,generation_expression FROM information_schema.columns WHERE table_schema='public' ORDER BY table_name,ordinal_position`,
    constraints: `SELECT r.relname AS table_name,c.conname,c.contype,c.convalidated,pg_get_constraintdef(c.oid,true) AS definition FROM pg_constraint c JOIN pg_class r ON r.oid=c.conrelid JOIN pg_namespace n ON n.oid=r.relnamespace WHERE n.nspname='public' ORDER BY r.relname,c.conname`,
    indexes: `SELECT tablename,indexname,indexdef FROM pg_indexes WHERE schemaname='public' ORDER BY tablename,indexname`,
    enums: `SELECT t.typname,e.enumlabel,e.enumsortorder FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid JOIN pg_namespace n ON n.oid=t.typnamespace WHERE n.nspname='public' ORDER BY t.typname,e.enumsortorder`,
    triggers: `SELECT r.relname,t.tgname,pg_get_triggerdef(t.oid,true) AS definition FROM pg_trigger t JOIN pg_class r ON r.oid=t.tgrelid JOIN pg_namespace n ON n.oid=r.relnamespace WHERE n.nspname='public' AND NOT t.tgisinternal ORDER BY r.relname,t.tgname`,
    functions: `SELECT p.proname,pg_get_function_identity_arguments(p.oid) AS arguments,pg_get_functiondef(p.oid) AS definition FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.prokind IN ('f','p') ORDER BY p.proname,arguments`,
    views: `SELECT viewname,definition FROM pg_views WHERE schemaname='public' ORDER BY viewname`,
    policies: `SELECT tablename,policyname,permissive,roles,cmd,qual,with_check FROM pg_policies WHERE schemaname='public' ORDER BY tablename,policyname`,
    sequences: `SELECT sequencename,data_type::text AS data_type,start_value::text,min_value::text,max_value::text,increment_by::text,cycle,cache_size::text,last_value::text FROM pg_sequences WHERE schemaname='public' ORDER BY sequencename`,
  };
  const catalog = {};
  for (const [name, sql] of Object.entries(queries)) catalog[name] = await db.$queryRawUnsafe(sql);
  return {contents, catalog};
}

function loopbackCall(base, actor, path, method = 'GET', body) {
  const url = new URL(base + path);
  assert.equal(url.hostname, '127.0.0.1');
  return new Promise((resolve, reject) => {
    const req = request(url, {method, headers: {'content-type': 'application/json', ...(actor ? {authorization: 'Bearer ' + actor.token} : {})}}, res => {
      let text = ''; res.setEncoding('utf8');
      res.on('data', chunk => {text += chunk; if (text.length > 3_000_000) req.destroy(new Error('Bounded synthetic response exceeded'));});
      res.on('end', () => {let data; try {data = JSON.parse(text);} catch {data = text;} resolve({status: res.statusCode, data});});
    });
    req.on('error', reject); req.setTimeout(20_000, () => req.destroy(new Error('Synthetic recovery HTTP timeout')));
    if (body !== undefined) req.write(JSON.stringify(body)); req.end();
  });
}

exports.verifyCommerceNativeRecovery = async function verifyCommerceNativeRecovery(f, {order, financial, supportCaseId}) {
  const source = new URL(process.env.DATABASE_URL || 'invalid:');
  assert.equal(process.env.CI, 'true'); assert.equal(process.env.NODE_ENV, 'test');
  assert.equal(process.env.Q03_DB_TEST_CONFIRM, 'DISPOSABLE_LOOPBACK_ONLY');
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(source.hostname));
  assert.match(source.pathname, /^\/commerce_test_b08_[a-z0-9_]+$/);
  assert.equal(process.env.B08_ACCEPTANCE_STAGE, undefined, 'Q03 requires the complete original commerce suite.');
  const container = process.env.Q03_POSTGRES_CONTAINER;
  if (container) assert.match(container, /^[a-f0-9]{12,64}$/);
  const canonicalCi = process.env.GITHUB_ACTIONS === 'true';
  if (canonicalCi) {
    assert.equal(Number(process.versions.node.split('.')[0]), 22, 'Canonical Q03 acceptance requires the Node 22 application runtime.');
    assert.ok(container, 'Canonical Q03 acceptance requires the PostgreSQL 18 service container.');
    assert.equal(process.env.Q03_ALLOW_LOCAL_PG17, undefined, 'Local PostgreSQL compatibility mode is forbidden in canonical CI.');
  }
  const expectedMajor = process.env.Q03_ALLOW_LOCAL_PG17 === '1' && process.env.GITHUB_ACTIONS !== 'true' ? 17 : 18;
  const native = (command, args, input) => {
    assert.ok(['pg_dump', 'pg_restore', 'psql'].includes(command));
    const connection = ['--host=127.0.0.1', '--username=' + decodeURIComponent(source.username), ...(!container ? ['--port=' + (source.port || '5432')] : [])];
    const executable = container ? 'docker' : resolve(process.env.Q03_POSTGRES_BIN || '/usr/bin', command);
    const argv = container ? ['exec', ...(input ? ['-i'] : []), '-e', 'PGPASSWORD', container, command, ...connection, ...args] : [...connection, ...args];
    const result = spawnSync(executable, argv, {input, env: {...process.env, PGPASSWORD: decodeURIComponent(source.password)}, maxBuffer: 128 * 1024 * 1024, timeout: 60_000});
    assert.equal(result.status, 0, `Synthetic ${command} failed: ${result.stderr?.toString().slice(-2000) || result.error?.message || result.signal}`);
    return result.stdout;
  };
  const checks = [], pass = name => {checks.push(name); console.log('PASS Q03 ' + name);};
  const copyName = 'commerce_test_q03_restore_' + randomUUID().replaceAll('-', '');
  const copied = new URL(source); copied.pathname = '/' + copyName;
  let copyCreated = false, restoredApp;
  const db = new PrismaClient({datasourceUrl: source.href}), restored = new PrismaClient({datasourceUrl: copied.href});
  const initialDatabaseUrl = process.env.DATABASE_URL;
  const providerWrites = () => f.requests.filter(row => row.method === 'POST').length;
  try {
    // Keep one rental open across recovery. Its reservation, collection and
    // handover all use the same native routes as the completed order above.
    const offer = await f.offerings('q03-inflight-recovery');
    const input = {...offer.input, items: offer.input.items.filter(row => row.kind === 'RENTAL')};
    const inflightOrder = f.ok(await f.call(f.buyer, '/store/unified-orders', 'POST', input));
    assert.equal(inflightOrder.lines.length, 1); const line = inflightOrder.lines[0];
    const collection = await f.collectLine(line);
    f.ok(await f.call(f.owner, `/trips/admin/equipment-rentals/${line.sourceId}/payment-confirmation`, 'POST'));
    f.ok(await f.call(f.owner, `/trips/admin/equipment-rentals/${line.sourceId}/handover-scan`, 'POST', {code: offer.assetCode, handoverCondition: 'Synthetic Q03 original inspected state'}));
    const [inflight] = await f.db.$queryRaw`SELECT * FROM "EquipmentRental" WHERE "id"=${line.sourceId}`;
    assert.notEqual(inflight.status, 'RETURNED'); assert.equal(inflight.paymentStatus, 'PAID'); assert.equal(inflight.returnedAt, null);
    const completedView = f.ok(await f.call(f.buyer, '/store/unified-orders/' + order.id));
    const cancellationView = f.ok(await f.call(f.buyer, '/store/unified-orders/' + financial.cancellation.orderId));
    const writesAtBackup = providerWrites();
    // Stop the source application before taking its consistent backup. The
    // original source stays stopped throughout all restored-copy mutations.
    await f.app.close();
    const [server] = await db.$queryRaw`SELECT current_database() AS database,current_setting('server_version') AS version`;
    assert.equal(server.database, source.pathname.slice(1)); assert.equal(Number(server.version.split('.')[0]), expectedMajor);
    const before = await snapshot(db);
    const requiredTables = ['EquipmentRental', 'EquipmentRentalItem', 'UnifiedStoreOrder', 'CommerceCollectionEvidence', 'CommerceInvoiceFinalization', 'CommerceSourceTransferReceipt', 'CustomerCase', 'ManagedDocument'];
    for (const name of requiredTables) {
      const table = before.contents.find(row => row.table === name);
      assert.ok(table, 'Missing required native table: ' + name);
      assert.ok(Number(table.count) > 0, 'Required native table must be populated: ' + name);
    }
    pass('same HTTP-created completed, cancelled and in-flight native sources are present before backup');
    assert.equal((await db.$queryRaw`SELECT datname FROM pg_database WHERE datname=${copyName}`).length, 0);
    const archive = native('pg_dump', ['--format=custom', '--no-owner', '--no-privileges', '--dbname=' + server.database]);
    assert.ok(archive.length > 1000 && archive.subarray(0, 5).toString() === 'PGDMP');
    await db.$executeRawUnsafe('CREATE DATABASE ' + identifier(copyName)); copyCreated = true;
    native('pg_restore', ['--exit-on-error', '--single-transaction', '--no-owner', '--no-privileges', '--dbname=' + copyName], archive);
    const recovered = await snapshot(restored);
    assert.deepEqual(recovered, before, 'Every original table row, binary byte fingerprint and schema invariant must survive native restore.');
    pass('native pg_dump/pg_restore retains all rows, binary fingerprints and schema catalogs');
    for (const name of ['20261126100000_unified_store_orders', '20261126103000_commerce_source_finance']) {
      const sql = await readFile(resolve(__dirname, '../prisma/migrations', name, 'migration.sql'));
      native('psql', ['--no-psqlrc', '--quiet', '--set=ON_ERROR_STOP=1', '--dbname=' + copyName], sql);
    }
    assert.deepEqual(await snapshot(restored), recovered);
    pass('forward replay of original grouped-order and financial migrations preserves recovered evidence');
    const negative = new Error('SYNTHETIC_Q03_ROLLBACK');
    try {await restored.$transaction(async tx => {
      await tx.$executeRaw`UPDATE "EquipmentRental" SET "status"='RETURNED' WHERE "id"=${line.sourceId}`;
      assert.notDeepEqual((await snapshot(tx)).contents, before.contents, 'Fingerprint check must detect corrupted source state.');
      throw negative;
    }, {timeout: 30000});} catch (error) {assert.equal(error, negative);}
    assert.deepEqual(await snapshot(restored), recovered);
    pass('negative control detects changed rental state and rollback restores the exact snapshot');
    process.env.DATABASE_URL = copied.href;
    const {NestFactory} = require('@nestjs/core');
    restoredApp = await NestFactory.create(f.load('app.module.js').AppModule, {logger: false, abortOnError: false});
    restoredApp.setGlobalPrefix('api/v1'); restoredApp.useBodyParser('json', {limit: '15mb'});
    await restoredApp.listen(0, '127.0.0.1');
    const base = (await restoredApp.getUrl()) + '/api/v1';
    const call = (actor, path, method, body) => loopbackCall(base, actor, path, method, body);
    const actual = restoredApp.get(f.load('database/database.service.js').DatabaseService);
    const [connected] = await actual.$queryRaw`SELECT current_database() AS database`;
    assert.equal(connected.database, copyName, 'Recovery must run the application against the restored copy.');
    assert.equal(f.ok(await call(null, '/health/ready')).status, 'ready');
    assert.deepEqual(f.ok(await call(f.buyer, '/store/unified-orders/' + order.id)), completedView);
    assert.deepEqual(f.ok(await call(f.buyer, '/store/unified-orders/' + financial.cancellation.orderId)), cancellationView);
    const cases = f.ok(await call(f.buyer, '/customer-service/cases/mine'));
    assert.equal(cases.find(row => row.id === supportCaseId).status, 'CLOSED');
    f.denied(await call(f.stranger, '/store/unified-orders/' + order.id), 404);
    f.denied(await call(null, '/store/unified-orders/' + order.id), 401);
    pass('restored application reads the same settled, refunded and closed support records with preserved access boundaries');
    const returnPath = `/trips/equipment-rentals/${line.sourceId}/return-scan`;
    const returnedInput = {code: offer.assetCode, condition: 'OK', notes: 'Synthetic Q03 restored original rental returned intact'};
    f.denied(await call(f.stranger, returnPath, 'POST', returnedInput), 403);
    const financeBefore = await restored.financeEntry.findMany({orderBy: {id: 'asc'}, include: {approvals: {orderBy: {id: 'asc'}}}});
    const rentalBefore = await restored.$queryRaw`SELECT * FROM "EquipmentRental" WHERE "id"=${line.sourceId}`;
    await restored.$executeRawUnsafe("CREATE FUNCTION q03_return_audit_failure() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.\"action\"='EQUIPMENT_RENTAL_ITEM_RETURNED' THEN RAISE EXCEPTION 'synthetic Q03 audit failure'; END IF; RETURN NEW; END $$");
    await restored.$executeRawUnsafe('CREATE TRIGGER q03_return_audit_failure BEFORE INSERT ON "AuditEvent" FOR EACH ROW EXECUTE FUNCTION q03_return_audit_failure()');
    try {f.denied(await call(f.owner, returnPath, 'POST', returnedInput), 500);} finally {
      await restored.$executeRawUnsafe('DROP TRIGGER q03_return_audit_failure ON "AuditEvent"');
      await restored.$executeRawUnsafe('DROP FUNCTION q03_return_audit_failure()');
    }
    assert.deepEqual(await restored.$queryRaw`SELECT * FROM "EquipmentRental" WHERE "id"=${line.sourceId}`, rentalBefore);
    assert.equal(await restored.auditEvent.count({where: {resourceId: line.sourceId, action: 'EQUIPMENT_RENTAL_ITEM_RETURNED'}}), 0);
    pass('post-recovery audit failure rolls back return state and leaves original financial entries intact');
    const results = await Promise.all([1, 2, 3].map(() => call(f.owner, returnPath, 'POST', returnedInput).then(f.ok)));
    assert.equal(results.length, 3);
    const [completed] = await restored.$queryRaw`SELECT * FROM "EquipmentRental" WHERE "id"=${line.sourceId}`;
    assert.equal(completed.status, 'RETURNED'); assert.equal(completed.paymentStatus, 'PAID'); assert.ok(completed.returnedAt);
    assert.equal(await restored.auditEvent.count({where: {resourceId: line.sourceId, action: 'EQUIPMENT_RENTAL_ITEM_HANDED_OVER'}}), 1);
    assert.equal(await restored.auditEvent.count({where: {resourceId: line.sourceId, action: 'EQUIPMENT_RENTAL_ITEM_RETURNED'}}), 1);
    assert.deepEqual(await restored.financeEntry.findMany({orderBy: {id: 'asc'}, include: {approvals: {orderBy: {id: 'asc'}}}}), financeBefore);
    const replayedOrders = await Promise.all([1, 2].map(() => call(f.buyer, '/store/unified-orders', 'POST', input).then(f.ok)));
    assert.ok(replayedOrders.every(row => row.id === inflightOrder.id && row.lines[0].sourceId === line.sourceId));
    const collectionAfter = await restored.commerceCollectionEvidence.findUniqueOrThrow({where: {sourceType_sourceId: {sourceType: line.sourceType, sourceId: line.sourceId}}});
    assert.equal(collectionAfter.id, collection.evidence.id); assert.equal(collectionAfter.financeEntryId, collection.revenue.id);
    assert.equal(await restored.unifiedStoreOrder.count({where: {requestId: input.requestId}}), 1);
    assert.equal(providerWrites(), writesAtBackup); assert.deepEqual(f.providerErrors, []);
    pass('concurrent return and original-order replay after recovery create one return and no extra payment, refund or ledger');
    assert.deepEqual(await snapshot(db), before, 'Recovery and resumed commands must never change the original source database.');
    pass('stopped source database remains unchanged after every recovered-copy command');
    return {kind: 'Q03_MIXED_NATIVE_COMMERCE_RECOVERY_V1', status: 'PASS', nodeVersion: process.version,
      postgresVersion: server.version, runtimeTier: canonicalCi ? 'CANONICAL_CI_NODE22_PG18' : `LOCAL_PG${expectedMajor}_SIGNAL_ONLY`,
      archiveSha256: digest(archive), archiveBytes: archive.length, originalSha256: digest(before), recoveredSha256: digest(recovered),
      snapshotScope: 'PUBLIC_TABLES_AND_COVERED_CATALOGS', postgresOwnershipAclRestored: false,
      catalogSha256: digest(before.catalog), tables: before.contents,
      tableCount: before.contents.length, populatedTables: before.contents.filter(row => Number(row.count) > 0).map(row => row.table),
      sourceOrders: [order.id, financial.cancellation.orderId, inflightOrder.id], originalRentalId: line.sourceId,
      originalRentalContractHash: line.contractHash, sourceBeforeStatus: inflight.status, restoredAfterStatus: completed.status,
      originalCollectionFinanceEntryId: collection.revenue.id, sourceUnchanged: true, forwardReplayUnchanged: true,
      postRestoreProviderWrites: providerWrites() - writesAtBackup, productionWrites: 0, productionPitrVerified: false,
      operationalAcceptance: false, checks};
  } finally {
    if (restoredApp) await restoredApp.close();
    process.env.DATABASE_URL = initialDatabaseUrl;
    await restored.$disconnect();
    if (copyCreated) await db.$executeRawUnsafe('DROP DATABASE ' + identifier(copyName));
    await db.$disconnect();
  }
};
