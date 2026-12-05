// Reproduce the production Finance/Invoice contracts from immutable SQL, then
// exercise the generated Prisma client. The fixture is synthetic and disposable.
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { PrismaClient } from '@prisma/client';

const migrationHashes = {
  '20260913154000_payments': '1fb10df85cfe553f21cc8cde363386cbdcfbe7bcd456374cd8f4af3ceef34a5e',
  '20260917003500_finance_accountant_shifts': 'e90d58f0660960cf926739d971177452a2ccde1b73d653356cf12612919a87bb',
  '20260917014500_finance_deferred_invoice': 'ca40b3fee020dfbed44f6510a3d27db50dbe7870d3af1d65162fc8312f233425',
};
const migrations = new Map();
const schema = 'purple3_contract_' + randomUUID().replaceAll('-', '');
let root, db;
const checks = [];
let createdSchema = false;
let phase = 'configuration';
const result = { suite: 'purple3-prisma-historical-contract', status: 'FAIL', passed: 0, failed: 1, postgresMajor: 18, identityType: 'UUID', migrationHashes, checks, cleanup: { status: 'NOT_ATTEMPTED' }, syntheticOnly: true, providerCalls: 0, productionWrites: 0, limit: 'Scoped historical Finance/Invoice contracts; this is not a full migration-history bootstrap.' };
const failure = (error, at) => ({ phase: at, name: ['Error', 'AssertionError', 'PrismaClientKnownRequestError', 'PrismaClientInitializationError', 'PrismaClientValidationError'].includes(error?.name) ? error.name : 'Error', code: typeof error?.code === 'string' && /^[A-Z0-9_]+$/.test(error.code) ? error.code : null });
const pass = name => { checks.push(name); console.log('PASS', name); };
const sqlState = state => error => error?.meta?.code === state;
const apply = async name => {
  // These three hash-pinned files contain plain statements, with no procedural
  // bodies or semicolons inside SQL strings. Apply their original statements.
  for (const statement of migrations.get(name).split(';').map(s => s.trim()).filter(Boolean)) {
    await db.$executeRawUnsafe(statement);
  }
};

try {
  assert.equal(process.env.CI, 'true', 'This regression runs only in CI.');
  assert.equal(process.env.NODE_ENV, 'test');
  assert.equal(process.env.PURPLE3_FINANCE_CONTRACT_CONFIRM, 'ISOLATED_LOOPBACK_DATABASE');
  assert.equal(process.env.RENDER_SERVICE_ID, undefined, 'Never run this fixture on Render.');
  const base = new URL(process.env.DATABASE_URL || 'invalid:');
  assert.ok(['postgresql:', 'postgres:'].includes(base.protocol));
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(base.hostname));
  assert.equal(base.pathname, '/purple3_finance_contract_test_ci');
  for (const key of base.searchParams.keys()) {
    assert.ok(!['host', 'hostaddr', 'options'].includes(key.toLowerCase()), 'Connection host and session overrides are forbidden.');
  }
  base.searchParams.set('schema', 'public');
  phase = 'immutable-migration-history';
  for (const [name, digest] of Object.entries(migrationHashes)) {
    const sql = await readFile(new URL(`../prisma/migrations/${name}/migration.sql`, import.meta.url), 'utf8');
    assert.equal(createHash('sha256').update(sql).digest('hex'), digest, 'Applied migration history must not be rewritten.');
    migrations.set(name, sql);
  }
  const scoped = new URL(base);
  scoped.searchParams.set('schema', schema);
  root = new PrismaClient({ datasourceUrl: base.toString() });
  db = new PrismaClient({ datasourceUrl: scoped.toString() });
  phase = 'database-identity';
  const [identity] = await root.$queryRaw`SELECT current_database() AS name, current_setting('server_version_num')::int AS version`;
  assert.equal(identity.name, base.pathname.slice(1));
  assert.ok(identity.version >= 180000 && identity.version < 190000, 'Run against PostgreSQL 18, matching production.');
  phase = 'historical-schema-and-payment-baseline';
  await root.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`);
  createdSchema = true;
  assert.equal((await db.$queryRaw`SELECT current_schema() AS name`)[0].name, schema);

  // Only prerequisite identities are synthetic. The Payment, Invoice and
  // accountant-shift tables/constraints below come from the historical SQL.
  await db.$executeRawUnsafe('CREATE TABLE "Organization" (id UUID PRIMARY KEY)');
  await db.$executeRawUnsafe('CREATE TABLE "Account" (id UUID PRIMARY KEY)');
  await db.$executeRawUnsafe('CREATE TABLE "Booking" (id UUID PRIMARY KEY)');
  await apply('20260913154000_payments');
  await apply('20260917003500_finance_accountant_shifts');
  const organizationId = randomUUID(), accountId = randomUUID(), recipientId = randomUUID();
  const bookingId = randomUUID(), paymentId = randomUUID(), secondPaymentId = randomUUID();
  const invoiceId = randomUUID(), fromShiftId = randomUUID(), toShiftId = randomUUID(), handoverId = randomUUID();
  await db.$executeRawUnsafe('INSERT INTO "Organization" (id) VALUES ($1::uuid)', organizationId);
  await db.$executeRawUnsafe('INSERT INTO "Account" (id) VALUES ($1::uuid),($2::uuid)', accountId, recipientId);
  await db.$executeRawUnsafe('INSERT INTO "Booking" (id) VALUES ($1::uuid)', bookingId);
  await db.$executeRawUnsafe('INSERT INTO "Payment" (id,"bookingId","accountId","amountMinor","idempotencyKey") VALUES ($1::uuid,$3::uuid,$4::uuid,100,\'synthetic-legacy\'),($2::uuid,$3::uuid,$4::uuid,100,\'synthetic-new\')', paymentId, secondPaymentId, bookingId, accountId);
  await db.$executeRawUnsafe('INSERT INTO "Invoice" (id,"paymentId",number,status) VALUES ($1::uuid,$2::uuid,\'SYNTHETIC-LEGACY\',\'ISSUED\')', invoiceId, paymentId);
  await assert.rejects(
    db.$executeRawUnsafe('INSERT INTO "Invoice" (number) VALUES (\'SYNTHETIC-BEFORE-DEFERRED\')'),
    sqlState('23502'),
  );
  pass('historical Invoice requires a payment before the deferred-invoice migration');

  phase = 'nullable-invoice-and-optional-relation';
  const legacyInvoice = (await db.$queryRawUnsafe('SELECT id::text,"paymentId"::text,number,status::text,"createdAt" FROM "Invoice" WHERE id=$1::uuid', invoiceId))[0];
  await apply('20260917014500_finance_deferred_invoice');
  assert.deepEqual((await db.$queryRawUnsafe('SELECT id::text,"paymentId"::text,number,status::text,"createdAt" FROM "Invoice" WHERE id=$1::uuid', invoiceId))[0], legacyInvoice);
  const invoiceSelect = { id: true, paymentId: true, number: true, status: true, payment: { select: { id: true } } };
  const deferred = [];
  for (const number of ['SYNTHETIC-DEFERRED-1', 'SYNTHETIC-DEFERRED-2']) {
    deferred.push(await db.invoice.create({ data: { number, status: 'ISSUED' }, select: invoiceSelect }));
  }
  assert.ok(deferred.every(row => row.paymentId === null && row.payment === null));
  const loaded = await db.invoice.findMany({ select: invoiceSelect });
  assert.equal(loaded.length, 3);
  assert.equal(loaded.filter(row => row.payment === null).length, 2);
  assert.equal(loaded.find(row => row.id === invoiceId).payment.id, paymentId);
  pass('generated Prisma creates and reads multiple deferred invoices with a null optional relation while preserving a recorded payment link');

  phase = 'invoice-unique-and-foreign-key-protection';
  await assert.rejects(
    db.invoice.update({ where: { id: deferred[0].id }, data: { paymentId }, select: invoiceSelect }),
    error => error?.code === 'P2002',
  );
  await assert.rejects(
    db.invoice.update({ where: { id: deferred[0].id }, data: { paymentId: randomUUID() }, select: invoiceSelect }),
    error => error?.code === 'P2003',
  );
  const linked = await db.invoice.update({ where: { id: deferred[0].id }, data: { paymentId: secondPaymentId }, select: invoiceSelect });
  assert.equal(linked.paymentId, secondPaymentId);
  assert.equal(linked.payment.id, secondPaymentId);
  assert.deepEqual((await db.$queryRawUnsafe('SELECT id::text,"paymentId"::text,number,status::text,"createdAt" FROM "Invoice" WHERE id=$1::uuid', invoiceId))[0], legacyInvoice);
  pass('deferred invoices retain unique and foreign-key protection and can attach a valid distinct payment');

  phase = 'historical-handover-default-prisma-read';
  await db.$executeRawUnsafe('INSERT INTO "FinanceAccountantShift" (id,"accountantAccountId","centerOrgUnitId","updatedAt") VALUES ($1::uuid,$3::uuid,$5::uuid,CURRENT_TIMESTAMP),($2::uuid,$4::uuid,$5::uuid,CURRENT_TIMESTAMP)', fromShiftId, toShiftId, accountId, recipientId, organizationId);
  const requestedAt = new Date('2026-09-17T10:15:30.125Z');
  await db.$executeRawUnsafe('INSERT INTO "FinanceShiftHandover" (id,"fromShiftId","toShiftId","fromAccountantId","toAccountantId","expectedCashMinor","requestedAt") VALUES ($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5::uuid,100,$6::timestamp)', handoverId, fromShiftId, toShiftId, accountId, recipientId, requestedAt);
  // A default model read catches both an invented offeredAt column and incorrect
  // required scalar declarations. No select projection hides those regressions.
  const handover = await db.financeShiftHandover.findUniqueOrThrow({ where: { id: handoverId } });
  assert.equal(handover.actualCashMinor, null);
  assert.equal(handover.varianceMinor, null);
  assert.equal(handover.offeredAt.toISOString(), requestedAt.toISOString());
  assert.equal(handover.fromShiftId, fromShiftId);
  assert.equal(handover.toShiftId, toShiftId);
  assert.equal(handover.status, 'PENDING');
  pass('generated Prisma reads historical nullable handover amounts and maps offeredAt to requestedAt');

  phase = 'mapped-requested-at-write';
  const revisedAt = new Date('2026-09-17T10:20:30.250Z');
  await db.financeShiftHandover.update({ where: { id: handoverId }, data: { actualCashMinor: 105, varianceMinor: 5, offeredAt: revisedAt } });
  const [stored] = await db.$queryRawUnsafe('SELECT "actualCashMinor","varianceMinor","requestedAt",status::text FROM "FinanceShiftHandover" WHERE id=$1::uuid', handoverId);
  assert.deepEqual(stored, { actualCashMinor: 105, varianceMinor: 5, requestedAt: revisedAt, status: 'PENDING' });
  const columns = await db.$queryRawUnsafe('SELECT column_name,is_nullable FROM information_schema.columns WHERE table_schema=$1 AND table_name=\'FinanceShiftHandover\' AND column_name IN (\'actualCashMinor\',\'varianceMinor\',\'requestedAt\',\'offeredAt\') ORDER BY column_name', schema);
  assert.deepEqual(columns, [
    { column_name: 'actualCashMinor', is_nullable: 'YES' },
    { column_name: 'requestedAt', is_nullable: 'NO' },
    { column_name: 'varianceMinor', is_nullable: 'YES' },
  ]);
  pass('Prisma writes the existing requestedAt column without adding a column or changing nullability');

  phase = 'nullable-handover-and-constraint-protection';
  const nullable = await db.financeShiftHandover.update({ where: { id: handoverId }, data: { actualCashMinor: null, varianceMinor: null } });
  assert.equal(nullable.actualCashMinor, null);
  assert.equal(nullable.varianceMinor, null);
  assert.equal(nullable.status, 'PENDING');
  assert.equal(nullable.offeredAt.toISOString(), revisedAt.toISOString());
  await assert.rejects(db.$executeRawUnsafe('UPDATE "FinanceShiftHandover" SET "actualCashMinor"=-1 WHERE id=$1::uuid', handoverId), sqlState('23514'));
  await assert.rejects(db.$executeRawUnsafe('UPDATE "FinanceShiftHandover" SET "fromShiftId"=$2::uuid WHERE id=$1::uuid', handoverId, randomUUID()), sqlState('23503'));
  await assert.rejects(db.$executeRawUnsafe('DELETE FROM "FinanceAccountantShift" WHERE id=$1::uuid', fromShiftId), error => ['23503', '23001'].includes(error?.meta?.code));
  assert.equal(await db.financeShiftHandover.count(), 1);
  assert.equal(await db.invoice.count(), 3);
  pass('nullable historical values remain valid while cash checks, parent references and retained rows stay protected');
} catch (error) {
  result.failure = failure(error, phase);
  process.exitCode = 1;
} finally {
  try {
    await db?.$disconnect();
    if (createdSchema) {
      await root.$executeRawUnsafe(`DROP SCHEMA "${schema}" CASCADE`);
      const [remaining] = await root.$queryRaw`SELECT to_regnamespace(${schema})::text AS name`;
      assert.equal(remaining.name, null, 'The disposable fixture schema must be removed.');
      result.cleanup = { status: 'PASS', schemaAbsent: true };
    } else result.cleanup = { status: 'NOT_CREATED', createdByTest: false };
  } catch (error) {
    result.cleanup = { status: 'FAIL', failure: failure(error, 'cleanup') };
    process.exitCode = 1;
  } finally {
    try { await root?.$disconnect(); }
    catch (error) { result.cleanup = { status: 'FAIL', failure: failure(error, 'cleanup-disconnect') }; process.exitCode = 1; }
  }
}
result.passed = checks.length;
result.status = !result.failure && checks.length === 6 && result.cleanup.status === 'PASS' ? 'PASS' : 'FAIL';
result.failed = result.status === 'PASS' ? 0 : 1;
if (result.failed) process.exitCode = 1;
// Publish the receipt only after teardown is verified. A failed case or cleanup
// keeps a sanitized FAIL receipt and a failing process exit code.
if (process.env.PURPLE3_FINANCE_CONTRACT_RESULT_FILE) {
  try {
    const file = resolve(process.env.PURPLE3_FINANCE_CONTRACT_RESULT_FILE);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, JSON.stringify(result, null, 2) + '\n');
  } catch (error) { result.status = 'FAIL'; result.failed = 1; result.failure = failure(error, 'receipt-write'); process.exitCode = 1; }
}
console.log(JSON.stringify(result));
