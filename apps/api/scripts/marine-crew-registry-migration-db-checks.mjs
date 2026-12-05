import assert from 'node:assert/strict';
import {createHash, randomUUID} from 'node:crypto';
import {readFile, mkdir, writeFile, realpath} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {dirname, isAbsolute, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {PrismaClient} from '@prisma/client';
import {sqlStatements} from './internal-research-test-support.mjs';

// This test never accepts an application database or a remote PostgreSQL host.
// It applies the original PR766 SQL only inside schemas created by this process.
const database = new URL(process.env.DATABASE_URL || 'postgresql://invalid/invalid');
assert(process.env.NODE_ENV === 'test' && process.env.CI === 'true'
  && process.env.F02_CREW_MIGRATION_CONFIRM === 'ISOLATED_LOOPBACK_DATABASE',
'Explicit disposable F02 crew migration confirmation is required');
assert(['127.0.0.1', 'localhost', '[::1]'].includes(database.hostname)
  && database.pathname === '/f02_crew_migration_test_ci'
  && !['host', 'hostaddr', 'options'].some(key => database.searchParams.has(key)),
'Only the dedicated loopback f02_crew_migration_test_ci database is allowed');
database.searchParams.set('schema', 'public');

const require = createRequire(import.meta.url);
const hash = value => createHash('sha256').update(value).digest('hex');
const migrationName = '20261130203000_marine_crew_registry';
const migrationPath = fileURLToPath(new URL(`../prisma/migrations/${migrationName}/migration.sql`, import.meta.url));
const migrationSha256 = '6073808da1b3697ef3a4429b8aa819467a397f048ab6107e46dad385b90fe2d0';
const priorCommit = '4ead1d9bd7a13e6c3415a3f6c12dafaefc937557';
const priorSchemaSha256 = '11f53016920298956d1e1fa6125e13d27418e1e798a89d1a9bf45c79b1e1aa16';
const result = {
  schema: 'hydroland-f02-crew-foundation-migration-v1', status: 'FAIL',
  scope: 'ISOLATED_POSTGRESQL_18_CREW_FOUNDATION',
  source: {migrationName, migrationSha256, priorCommit, priorSchemaSha256},
  startedAt: new Date().toISOString(), assertions: 0, cases: [], cleanup: [],
  productionDatabaseTouched: false, applicationVersionSwitchTested: false,
  productionRollbackVerified: false, providerPitrVerified: false,
  limits: [
    'Tests the additive crew migration and generated clients, not historical full migration replay.',
    'Prior-client acceptance covers explicit Account and MarineAsset reads on the expanded schema; it is not a full application deployment or rollback.',
    'DRAFT and PENDING defaults do not accept crew approval, role qualification, private PDF delivery or operational assignment.',
  ],
};
let phase = 'source identity', root;
const eq = (actual, expected, label) => { assert.deepEqual(actual, expected, label); result.assertions++; };
const truth = (value, label) => { assert(value, label); result.assertions++; };
const rejectsSql = async (operation, code, label) => {
  await assert.rejects(operation, error => error?.code === 'P2010' && error?.meta?.code === code, label);
  result.assertions++;
};

// Prisma formats generated schemas and moves model-level attributes below
// fields. Compare complete declarations with the pinned input; only declaration
// order, whitespace, comments and the isolated output path are ignored.
// Field attributes, relation keys, defaults and quoted strings remain exact.
const withoutClientOutput = text => text.replace(/generator\s+client\s*\{[\s\S]*?^\}/m,
  block => block.replace(/^[\t ]*output[\t ]*=[\t ]*"(?:\\.|[^"\\])*"[\t ]*\r?\n/gm, ''));
const schemaTokens = text => (withoutClientOutput(text).match(/"(?:\\.|[^"\\])*"|\/\/[^\n]*|\/\*[\s\S]*?\*\/|[A-Za-z_]\w*|\d+|[^\s]/g) || [])
  .filter(token => !token.startsWith('//') && !token.startsWith('/*'));
const canonicalSchema = text => {
  const source = withoutClientOutput(text).replace(/"(?:\\.|[^"\\])*"|\/\/[^\n]*|\/\*[\s\S]*?\*\//g,
    token => token.startsWith('"') ? token : '');
  const blockPattern = /^(generator|datasource|model|enum)\s+(\w+)\s*\{([\s\S]*?)^\}/gm;
  const blocks = [...source.matchAll(blockPattern)].map(([, kind, name, body]) => {
    const declarations = []; let current = [], depth = 0;
    for (const line of body.split('\n')) {
      const tokens = schemaTokens(line); current.push(...tokens);
      for (const token of tokens) {
        if (token === '(' || token === '[') depth++;
        if (token === ')' || token === ']') depth--;
        assert(depth >= 0, 'Schema declaration must have balanced arguments');
      }
      if (depth === 0 && current.length) { declarations.push(JSON.stringify(current)); current = []; }
    }
    assert(depth === 0 && current.length === 0, 'Schema declaration must be complete');
    // Enum value order is retained because it can carry database meaning.
    if (kind !== 'enum') declarations.sort();
    return {kind, name, declarations};
  });
  assert(blocks.length > 0 && source.replace(blockPattern, '').trim() === '', 'Only complete supported schema blocks may be compared');
  return blocks.sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name));
};

async function sourceRows(db) {
  return {
    accounts: await db.$queryRawUnsafe('SELECT "id"::text AS id,"email","status"::text AS status,"retained" FROM "Account" ORDER BY "id"'),
    assets: await db.$queryRawUnsafe('SELECT "id"::text AS id,"name","status"::text AS status,"retained" FROM "MarineAsset" ORDER BY "id"'),
  };
}
async function priorReads(db) {
  return {
    accounts: await db.account.findMany({orderBy: {id: 'asc'}, select: {id: true, email: true, status: true}}),
    assets: await db.marineAsset.findMany({orderBy: {id: 'asc'}, select: {id: true, name: true, status: true}}),
  };
}

try {
  const migration = await readFile(migrationPath, 'utf8');
  eq(hash(migration), migrationSha256, 'Original PR766 migration bytes must remain unchanged');
  const candidateSchema = await readFile(new URL('../prisma/schema.prisma', import.meta.url), 'utf8');
  result.source.candidateSchemaSha256 = hash(candidateSchema);
  const currentGeneratedSchema = await readFile(join(dirname(require.resolve('.prisma/client/default.js')), 'schema.prisma'), 'utf8');
  eq(canonicalSchema(currentGeneratedSchema), canonicalSchema(candidateSchema), 'Current Prisma client must match the candidate schema');
  const priorDirectory = process.env.F02_CREW_PRIOR_CLIENT_DIR;
  const priorSchemaFile = process.env.F02_CREW_PRIOR_SCHEMA_FILE;
  truth(priorDirectory && isAbsolute(priorDirectory) && priorSchemaFile && isAbsolute(priorSchemaFile),
    'Provide the generated prior-client directory and its pinned source schema');
  const priorSource = await readFile(priorSchemaFile, 'utf8');
  eq(hash(withoutClientOutput(priorSource)), priorSchemaSha256, 'Prior source must be exactly the accepted 4ead schema');
  const priorGeneratedSchema = await readFile(join(priorDirectory, 'schema.prisma'), 'utf8');
  eq(canonicalSchema(priorGeneratedSchema), canonicalSchema(priorSource), 'Generated prior client must match its pinned input');
  const {PrismaClient: PriorPrismaClient} = require(join(await realpath(priorDirectory), 'index.js'));
  root = new PrismaClient({datasourceUrl: database.href});
  phase = 'isolated database identity';
  const [identity] = await root.$queryRawUnsafe("SELECT current_database() AS name,current_setting('server_version_num')::int AS version");
  eq(identity.name, 'f02_crew_migration_test_ci', 'Connected database must be the dedicated fixture');
  eq(Math.floor(identity.version / 10000), 18, 'Native PostgreSQL 18 is required for this acceptance');
  result.database = {name: identity.name, version: identity.version, host: 'loopback'};
  const [existingCrewType] = await root.$queryRawUnsafe("SELECT count(*)::int AS count FROM pg_type WHERE typname='MarineCrewReviewStatus'");
  eq(existingCrewType.count, 0, 'Fresh fixture must not contain a crew enum in another schema');

  // The mixed case matches the observed production boundary: MarineAsset TEXT,
  // Account UUID. Non-UUID legacy strings make the all-TEXT case meaningful.
  for (const [assetType, accountType] of [['text', 'text'], ['uuid', 'uuid'], ['text', 'uuid']]) {
    for (const mode of ['empty', 'upgrade']) {
      const label = `${assetType}/${accountType}/${mode}`;
      const schema = 'f02_crew_' + randomUUID().replaceAll('-', '');
      assert.match(schema, /^f02_crew_[a-f0-9]{32}$/);
      phase = label + ': create owned schema';
      await root.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`);
      const url = new URL(database); url.searchParams.set('schema', schema);
      const db = new PrismaClient({datasourceUrl: url.href});
      const previous = new PriorPrismaClient({datasourceUrl: url.href});
      const startedAssertions = result.assertions;
      try {
        truth(db.marineCrewMember && db.marineCrewDocument, 'New client exposes both reconciled crew models');
        eq('marineCrewMember' in previous, false, 'Previous client does not contain the new crew delegate');
        await db.$executeRawUnsafe('CREATE TYPE "AccountStatus" AS ENUM (\'PENDING_VERIFICATION\',\'ACTIVE\',\'SUSPENDED\',\'ARCHIVED\')');
        await db.$executeRawUnsafe('CREATE TYPE "MarineAssetStatus" AS ENUM (\'DRAFT\',\'PENDING_REVIEW\',\'ACTIVE\',\'SUSPENDED\',\'OUT_OF_SERVICE\',\'RETIRED\')');
        await db.$executeRawUnsafe(`CREATE TABLE "Account" ("id" ${accountType} PRIMARY KEY,"email" TEXT NOT NULL UNIQUE,"status" "AccountStatus" NOT NULL DEFAULT 'ACTIVE',"retained" TEXT NOT NULL)`);
        await db.$executeRawUnsafe(`CREATE TABLE "MarineAsset" ("id" ${assetType} PRIMARY KEY,"name" TEXT NOT NULL,"status" "MarineAssetStatus" NOT NULL DEFAULT 'ACTIVE',"retained" TEXT NOT NULL)`);
        const assetIds = [1, 2].map(n => assetType === 'uuid' ? randomUUID() : `legacy-boat-${n}`);
        const accountIds = [1, 2].map(n => accountType === 'uuid' ? randomUUID() : `legacy-account-${n}`);
        const insertSources = async () => {
          for (let n = 0; n < 2; n++) {
            await db.$executeRawUnsafe(`INSERT INTO "Account" ("id","email","retained") VALUES ($1::${accountType},$2,'unchanged-existing-account')`, accountIds[n], `crew-fixture-${n}@example.invalid`);
            await db.$executeRawUnsafe(`INSERT INTO "MarineAsset" ("id","name","retained") VALUES ($1::${assetType},$2,'unchanged-existing-boat')`, assetIds[n], `Synthetic boat ${n}`);
          }
        };
        if (mode === 'upgrade') await insertSources();
        const before = await sourceRows(db), previousBefore = await priorReads(previous);
        phase = label + ': exact forward migration';
        for (const statement of sqlStatements(migration)) await db.$executeRawUnsafe(statement);
        eq(await sourceRows(db), before, label + ': original source records are unchanged by migration');
        eq(await priorReads(previous), previousBefore, label + ': actual prior Prisma client reads are unchanged after migration');
        eq(await db.marineCrewMember.count(), 0, label + ': migration creates no crew memberships');
        eq(await db.marineCrewDocument.count(), 0, label + ': migration creates no crew documents');

        const foreignKeys = await db.$queryRawUnsafe(`SELECT c.conname AS name,a.atttypid::regtype::text AS source_type,b.atttypid::regtype::text AS target_type,c.confdeltype::text AS on_delete,c.confupdtype::text AS on_update,c.convalidated AS validated FROM pg_constraint c JOIN pg_namespace n ON n.oid=c.connamespace JOIN LATERAL unnest(c.conkey,c.confkey) AS k(source_num,target_num) ON true JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=k.source_num JOIN pg_attribute b ON b.attrelid=c.confrelid AND b.attnum=k.target_num WHERE n.nspname=$1 AND c.contype='f' ORDER BY c.conname`, schema);
        eq(foreignKeys, [
          {name: 'MarineCrewDocument_marineCrewMemberId_fkey', source_type: 'text', target_type: 'text', on_delete: 'r', on_update: 'c', validated: true},
          {name: 'MarineCrewMember_accountId_fkey', source_type: accountType, target_type: accountType, on_delete: 'r', on_update: 'c', validated: true},
          {name: 'MarineCrewMember_marineAssetId_fkey', source_type: assetType, target_type: assetType, on_delete: 'r', on_update: 'c', validated: true},
        ], label + ': exact native identity types and restrictive FK contracts');

        if (mode === 'empty') await insertSources();
        const retainedSources = await sourceRows(db), retainedPriorReads = await priorReads(previous);
        phase = label + ': generated Prisma consumer';
        const member = await db.marineCrewMember.create({data: {marineAssetId: assetIds[0], accountId: accountIds[0], duty: 'SYNTHETIC_CREW'}});
        eq({status: member.status, revision: member.revision, approvedAt: member.approvedAt, removedAt: member.removedAt},
          {status: 'DRAFT', revision: 1, approvedAt: null, removedAt: null}, label + ': generated client creates an unapproved draft');
        eq(await db.marineCrewMember.findUnique({where: {marineAssetId_accountId: {marineAssetId: assetIds[0], accountId: accountIds[0]}}, select: {id: true}}),
          {id: member.id}, label + ': composite lookup used by the later registry preserves native identity types');
        const document = await db.marineCrewDocument.create({data: {marineCrewMemberId: member.id, documentType: 'QUALIFICATION', storageKey: 'synthetic-private-key.pdf'}});
        eq(document.status, 'PENDING', label + ': generated client creates a pending document');
        const related = await db.marineCrewMember.findUnique({where: {id: member.id}, select: {
          marineAsset: {select: {id: true, name: true}}, account: {select: {id: true, email: true}},
          documents: {select: {id: true, status: true}},
        }});
        eq(related, {marineAsset: {id: assetIds[0], name: 'Synthetic boat 0'},
          account: {id: accountIds[0], email: 'crew-fixture-0@example.invalid'},
          documents: [{id: document.id, status: 'PENDING'}]}, label + ': generated Prisma relationship reads preserve native identities');

        phase = label + ': raw SQL consumers and defaults';
        const rawMember = randomUUID(), rawDocument = randomUUID();
        const insertMember = (id, asset, account) => db.$executeRawUnsafe(`INSERT INTO "MarineCrewMember" ("id","marineAssetId","accountId","duty","updatedAt") VALUES ($1,$2::${assetType},$3::${accountType},'SYNTHETIC_RAW','2026-12-05 00:00:00')`, id, asset, account);
        const insertDocument = (id, crew, key) => db.$executeRawUnsafe('INSERT INTO "MarineCrewDocument" ("id","marineCrewMemberId","documentType","storageKey","updatedAt") VALUES ($1,$2,\'LICENSE\',$3,\'2026-12-05 00:00:00\')', id, crew, key);
        await insertMember(rawMember, assetIds[1], accountIds[1]);
        await insertDocument(rawDocument, rawMember, null);
        const [rawDefaults] = await db.$queryRawUnsafe('SELECT m."status"::text AS member_status,m."revision",m."approvedAt",d."status" AS document_status FROM "MarineCrewMember" m JOIN "MarineCrewDocument" d ON d."marineCrewMemberId"=m."id" WHERE m."id"=$1', rawMember);
        eq(rawDefaults, {member_status: 'DRAFT', revision: 1, approvedAt: null, document_status: 'PENDING'}, label + ': database defaults keep raw SQL writes inactive');
        eq(await db.marineCrewMember.findUnique({where: {id: rawMember}, select: {marineAssetId: true, accountId: true}}),
          {marineAssetId: assetIds[1], accountId: accountIds[1]}, label + ': Prisma reads raw SQL records across TEXT/UUID boundary');

        phase = label + ': foreign keys and uniqueness reject invalid writes';
        const absentAsset = assetType === 'uuid' ? randomUUID() : 'absent-legacy-boat';
        const absentAccount = accountType === 'uuid' ? randomUUID() : 'absent-legacy-account';
        await rejectsSql(() => insertMember(randomUUID(), absentAsset, accountIds[0]), '23503', label + ': unknown boat is rejected');
        await rejectsSql(() => insertMember(randomUUID(), assetIds[0], absentAccount), '23503', label + ': unknown account is rejected');
        await rejectsSql(() => insertDocument(randomUUID(), 'absent-crew', null), '23503', label + ': orphan document is rejected');
        await rejectsSql(() => insertMember(randomUUID(), assetIds[0], accountIds[0]), '23505', label + ': duplicate boat/account membership is rejected');
        await rejectsSql(() => insertDocument(randomUUID(), rawMember, 'synthetic-private-key.pdf'), '23505', label + ': duplicate private storage key is rejected');
        await rejectsSql(() => db.$executeRawUnsafe(`DELETE FROM "MarineAsset" WHERE "id"=$1::${assetType}`, assetIds[0]), '23503', label + ': referenced boat is retained');
        await rejectsSql(() => db.$executeRawUnsafe(`DELETE FROM "Account" WHERE "id"=$1::${accountType}`, accountIds[0]), '23503', label + ': referenced account is retained');
        await rejectsSql(() => db.$executeRawUnsafe('DELETE FROM "MarineCrewMember" WHERE "id"=$1', member.id), '23503', label + ': documented crew record is retained');
        await assert.rejects(db.$transaction(async tx => {
          await tx.marineCrewMember.update({where: {id: member.id}, data: {duty: 'ROLLED_BACK_SYNTHETIC_CHANGE'}});
          throw new Error('F02_SYNTHETIC_TRANSACTION_ROLLBACK');
        }), /F02_SYNTHETIC_TRANSACTION_ROLLBACK/); result.assertions++;
        eq((await db.marineCrewMember.findUnique({where: {id: member.id}})).duty, 'SYNTHETIC_CREW', label + ': failed transaction retains the original draft');
        eq(await sourceRows(db), retainedSources, label + ': all previous source data survives acceptance checks');
        eq(await priorReads(previous), retainedPriorReads, label + ': old client remains compatible while new crew records are retained');
        eq(await db.marineCrewMember.count(), 2, label + ': rejected writes and old-client reads preserve both new drafts');
        eq(await db.marineCrewDocument.count(), 2, label + ': rejected writes and old-client reads preserve both documents');
        result.cases.push({status: 'PASS', assetType, accountType, mode, assertions: result.assertions - startedAssertions,
          sourceRowsBefore: before.accounts.length + before.assets.length,
          sourceRowsAfter: retainedSources.accounts.length + retainedSources.assets.length,
          originalSourceSha256: hash(JSON.stringify(before)), finalSourceSha256: hash(JSON.stringify(retainedSources)),
          newDrafts: 2, pendingDocuments: 2, priorClientReadCompatibility: 'PASS', nativeForeignKeys: 3});
      } finally {
        await db.$disconnect(); await previous.$disconnect();
        await root.$executeRawUnsafe(`DROP SCHEMA "${schema}" CASCADE`);
        const [cleanup] = await root.$queryRawUnsafe('SELECT to_regnamespace($1) IS NULL AS gone', schema);
        eq(cleanup.gone, true, label + ': only the owned temporary schema is removed');
        result.cleanup.push({case: label, status: 'PASS'});
      }
    }
  }
  phase = 'final isolation verification';
  const [remaining] = await root.$queryRawUnsafe("SELECT count(*)::int AS count FROM pg_type WHERE typname='MarineCrewReviewStatus'");
  eq(remaining.count, 0, 'All owned crew enum instances were removed with their schemas');
  eq(result.cases.length, 6, 'All three identity pairs passed both empty install and populated upgrade');
  result.status = 'PASS';
} catch (error) {
  result.failure = {phase, name: error?.name || 'Error', code: error?.code || null, sqlState: error?.meta?.code || null,
    message: error?.name === 'AssertionError' ? error.message : 'Acceptance failed; connection details and raw database errors are omitted.'};
  process.exitCode = 1;
} finally {
  if (root) await root.$disconnect();
  result.finishedAt = new Date().toISOString();
  const serialized = JSON.stringify(result, null, 2) + '\n';
  if (process.env.F02_CREW_MIGRATION_RESULT_FILE) {
    const output = process.env.F02_CREW_MIGRATION_RESULT_FILE;
    await mkdir(dirname(output), {recursive: true}); await writeFile(output, serialized);
  }
  console.log(serialized);
}
