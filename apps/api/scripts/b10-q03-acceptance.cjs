// Same-source acceptance: the entire B08 suite, native departmental handoff,
// then pg_dump/pg_restore and resumption of an original in-flight rental.
// All people, sessions, providers, documents and money here are synthetic.
const assert = require('node:assert/strict');
const {createHash, randomUUID} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const {readFile, readdir, mkdir, writeFile} = require('node:fs/promises');
const {resolve, relative, dirname} = require('node:path');
const {runMixedCommerceAcceptance} = require('./mixed-commerce-http-checks.cjs');
const {verifyCommerceNativeRecovery} = require('./q03-commerce-native-recovery.cjs');

const root = resolve(__dirname, '../../..');
const sha256 = value => createHash('sha256').update(typeof value === 'string' || Buffer.isBuffer(value) ? value : JSON.stringify(value)).digest('hex');

async function sourceManifest() {
  const files = [];
  async function scan(directory) {
    for (const entry of (await readdir(directory, {withFileTypes: true})).sort((a, b) => a.name.localeCompare(b.name))) {
      const path = resolve(directory, entry.name);
      if (entry.isDirectory()) await scan(path);
      else if (entry.isFile()) files.push({path: relative(root, path), sha256: sha256(await readFile(path))});
    }
  }
  for (const directory of ['apps/api/src', 'apps/api/prisma', 'apps/api/scripts', 'apps/api/dist']) await scan(resolve(root, directory));
  for (const path of ['package.json', 'package-lock.json', 'apps/api/package.json']) files.push({path, sha256: sha256(await readFile(resolve(root, path)))});
  return {gitHead: execFileSync('git', ['rev-parse', 'HEAD'], {cwd: root, encoding: 'utf8'}).trim(),
    worktreeDirty: !!execFileSync('git', ['status', '--porcelain', '--untracked-files=normal'], {cwd: root, encoding: 'utf8'}).trim(),
    sha256: sha256(files), files};
}

async function verifyDepartmentalHandoff(f, {order, financial}) {
  const {db, call, ok, denied, owner, buyer, stranger, center} = f;
  const checks = [], pass = name => {checks.push(name); console.log('PASS B10 ' + name);};
  const goods = order.lines.find(line => line.kind === 'GOODS');
  assert.ok(goods && financial.cancellation && financial.invoices.length === 4);
  const reviewer = await f.account('b10-case-reviewer');
  await db.roleAssignment.create({data: {accountId: reviewer.id, role: 'ADMIN', status: 'ACTIVE'}});
  const author = await f.account('b10-document-author'), signer = await f.account('b10-document-signer');
  for (const [actor, role] of [[author, 'STAFF'], [signer, 'ADMIN']]) {
    await db.organizationMember.create({data: {organizationId: center.id, accountId: actor.id, role, status: 'ACTIVE'}});
  }
  const financialState = async () => ({
    entries: await db.financeEntry.findMany({orderBy: {id: 'asc'}, include: {approvals: {orderBy: {id: 'asc'}}}}),
    collections: await db.commerceCollectionEvidence.findMany({orderBy: {id: 'asc'}}),
    invoices: await db.commerceInvoiceFinalization.findMany({orderBy: {id: 'asc'}}),
    receipts: await db.commerceSourceTransferReceipt.findMany({orderBy: {id: 'asc'}}),
  });
  const authorityState = async () => ({
    roles: await db.roleAssignment.findMany({orderBy: {id: 'asc'}}),
    memberships: await db.organizationMember.findMany({orderBy: {id: 'asc'}}),
    grants: await db.financeOperationGrant.findMany({orderBy: {id: 'asc'}}),
  });
  const financeBefore = await financialState(), authorityBefore = await authorityState();
  const input = {requestId: randomUUID(), type: 'PAYMENT_ISSUE', priority: 'NORMAL',
    subject: 'Synthetic B10 original order partial refund review',
    description: 'Review original grouped order ' + order.id + ' and existing refund and settlement references.',
    referenceType: 'STORE_ORDER', referenceId: goods.sourceId};
  denied(await call(stranger, '/customer-service/cases', 'POST', input), 404);
  const created = ok(await call(buyer, '/customer-service/cases', 'POST', input));
  const replay = ok(await call(buyer, '/customer-service/cases', 'POST', input));
  assert.equal(replay.id, created.id); assert.equal(created.referenceId, goods.sourceId);
  assert.equal(await db.customerCase.count({where: {id: created.id}}), 1);
  assert.equal(await db.auditEvent.count({where: {resourceId: created.id, action: 'customer_case.created'}}), 1);
  denied(await call(buyer, '/customer-service/cases', 'POST', {...input, subject: 'Changed support request'}), 409);
  pass('support request binds to the original goods source with owner isolation and idempotent creation');
  const path = '/customer-service/admin/cases/' + created.id;
  const read = actor => call(actor, path).then(ok);
  const action = async (actor, name, body) => {
    const detail = await read(actor);
    assert.equal(typeof detail.review.token, 'string');
    // The token is an ephemeral same-session receipt, never part of evidence.
    return ok(await call(actor, path + '/' + name, 'POST', {...body, reviewToken: detail.review.token}));
  };
  const deadline = new Date(Date.now() + 3_600_000).toISOString();
  denied(await call(owner, path + '/assign', 'POST', {assignedAccountId: owner.id, dueAt: deadline}), 409);
  assert.equal((await action(owner, 'assign', {assignedAccountId: owner.id, dueAt: deadline})).status, 'ASSIGNED');
  const stale = await read(owner);
  ok(await call(buyer, '/customer-service/cases/' + created.id + '/replies', 'POST', {message: 'Original refund and transfer evidence need independent review.'}));
  denied(await call(owner, path + '/wait', 'POST', {message: 'Stale read', reviewToken: stale.review.token}), 409);
  assert.equal((await action(owner, 'wait', {message: 'Please confirm the original source references.'})).status, 'WAITING_CUSTOMER');
  denied(await call(stranger, '/customer-service/cases/' + created.id + '/replies', 'POST', {message: 'Foreign reply'}), 404);
  ok(await call(buyer, '/customer-service/cases/' + created.id + '/replies', 'POST', {message: 'Confirmed the original transaction references; no replacement sale requested.'}));
  const escalated = await action(owner, 'escalate', {assignedAccountId: reviewer.id, message: 'Review the same source through finance.', dueAt: deadline});
  assert.equal(escalated.escalationRoute, 'FINANCE'); assert.equal(escalated.assignedAccountId, reviewer.id);
  const ownerRead = await read(owner);
  denied(await call(owner, path + '/resolve', 'POST', {message: 'Not the assigned resolver', reviewToken: ownerRead.review.token}), 400);
  assert.equal((await action(reviewer, 'resolve', {message: 'Existing posted refund and original receipt reconcile without any new finance entry.'})).status, 'RESOLVED');
  const response = '/customer-service/cases/' + created.id + '/resolution-response';
  denied(await call(stranger, response, 'POST', {decision: 'ACCEPT', message: 'Foreign close'}), 404);
  assert.equal(ok(await call(buyer, response, 'POST', {decision: 'OBJECT', message: 'Record the source handoff acknowledgment before closure.'})).status, 'ASSIGNED');
  pass('fresh review receipts govern assignment, customer wait, finance escalation, resolution and customer objection');

  // This generic legal acknowledgment contains references only. It does not
  // replace a source contract, reconstruct a ledger, or confer authority.
  const department = 'LEGAL_CONTRACTS_INSURANCE';
  const payload = {groupedOrder: order.id, originalGoods: goods.sourceId, customerCase: created.id,
    invoiceReferences: financial.invoices.map(row => row.id).join(', '),
    settlementReferences: financial.settlements.map(row => row.financeEntryId).join(', ')};
  const template = ok(await call(owner, '/documents/templates', 'POST', {organizationId: center.id,
    code: 'B10-HANDOFF-V1', titleAr: 'إقرار استلام مراجع اختبار B10', titleEn: 'Synthetic B10 source handoff acknowledgment', department,
    fields: Object.keys(payload).map(key => ({key, labelAr: key, labelEn: key, type: 'TEXT', required: true})), printable: true}));
  const docInput = {organizationId: center.id, templateId: template.id, department, contentHash: 'sha256:' + sha256(payload), payload};
  const doc = ok(await call(author, '/documents', 'POST', docInput));
  const docPath = '/documents/' + doc.id;
  ok(await call(author, docPath + '/submit', 'POST'));
  denied(await call(author, docPath + '/approve', 'POST'), 403);
  ok(await call(owner, docPath + '/approve', 'POST'));
  denied(await call(owner, docPath + '/sign', 'POST'), 400);
  const signed = ok(await call(signer, docPath + '/sign', 'POST'));
  assert.equal(signed.status, 'SIGNED'); assert.equal(signed.contentHash, docInput.contentHash);
  assert.deepEqual(signed.payload, payload);
  denied(await call(stranger, docPath), 403);
  denied(await call(signer, '/finance/admin/entries', 'POST', {organizationId: center.id, financeAccountId: f.financeAccount.id,
    type: 'REVENUE', amountMinor: 1, referenceType: 'B10_SIGNED_DOCUMENT', referenceId: doc.id}), 403);
  assert.deepEqual(await authorityState(), authorityBefore);
  assert.equal(await db.documentLifecycleEvent.count({where: {documentId: doc.id, action: 'SIGNED'}}), 1);
  pass('independent document author, approver and signer retain original references without IAM or financial authority');
  assert.equal((await action(reviewer, 'resolve', {message: 'Original sources reconciled; acknowledgment ' + doc.id + ' records references only.'})).status, 'RESOLVED');
  assert.equal(ok(await call(buyer, response, 'POST', {decision: 'ACCEPT', message: 'Accepted the reviewed original source evidence and closed this synthetic request.'})).status, 'CLOSED');
  denied(await call(buyer, '/customer-service/cases/' + created.id + '/replies', 'POST', {message: 'Closed case mutation'}), 400);
  const finalCase = await read(reviewer);
  assert.equal(finalCase.status, 'CLOSED'); assert.equal(finalCase.referenceId, goods.sourceId);
  for (const name of ['created', 'assign', 'wait', 'escalate', 'resolve', 'resolution_objected', 'resolution_accepted']) {
    assert.ok(finalCase.history.some(row => row.action === 'customer_case.' + name), 'Missing handoff history ' + name);
  }
  assert.ok(finalCase.history.filter(row => ['customer_case.assign', 'customer_case.wait', 'customer_case.escalate', 'customer_case.resolve'].includes(row.action))
    .every(row => row.metadata.review?.sourceDigest && !row.metadata.review.token && !row.metadata.review.sessionId));
  const financeAfter = await financialState(); assert.deepEqual(financeAfter, financeBefore);
  assert.deepEqual(await authorityState(), authorityBefore);
  assert.equal(ok(await call(buyer, '/store/unified-orders/' + order.id)).id, order.id);
  pass('customer acceptance closes the original support case with retained audit history and byte-equivalent finance records');
  return {kind: 'B10_NATIVE_DEPARTMENTAL_HANDOFF_V1', status: 'PASS', groupedOrderId: order.id, originalGoodsId: goods.sourceId,
    supportCaseId: created.id, supportStatus: finalCase.status, escalationRoute: 'FINANCE',
    handoffDocumentId: doc.id, handoffDocumentHash: signed.contentHash, handoffDocumentStatus: signed.status,
    handoffDocumentPurpose: 'SOURCE_REFERENCE_ACKNOWLEDGMENT_ONLY', financialBeforeSha256: sha256(financeBefore),
    financialAfterSha256: sha256(financeAfter), authorityUnchanged: true, ledgerCopied: false, productionWrites: 0,
    operationalAcceptance: false, checks};
}

async function main() {
  assert.equal(process.env.Q03_DB_TEST_CONFIRM, 'DISPOSABLE_LOOPBACK_ONLY');
  assert.equal(process.env.B08_ACCEPTANCE_STAGE, undefined, 'The integrated runner requires the full commerce suite.');
  assert.equal(process.env.B08_TEST_DIST, undefined, 'The integrated receipt requires the canonical apps/api/dist runtime without an override.');
  const startedAt = new Date().toISOString(), manifest = await sourceManifest();
  let handoff, recovery;
  const commerce = await runMixedCommerceAcceptance({afterAcceptance: async (fixture, context) => {
    assert.ok(context.financial?.cancellation, 'B10/Q03 requires every original full-suite assertion.');
    handoff = await verifyDepartmentalHandoff(fixture, context);
    recovery = await verifyCommerceNativeRecovery(fixture, {...context, supportCaseId: handoff.supportCaseId});
  }});
  const afterManifest = await sourceManifest();
  assert.equal(afterManifest.sha256, manifest.sha256, 'Source and built application must stay unchanged for the entire acceptance run.');
  const evidence = {schemaVersion: 1, suite: 'B10_Q03_SAME_SOURCE_NATIVE_ACCEPTANCE', status: 'PASS', startedAt,
    completedAt: new Date().toISOString(), nodeVersion: process.version, database: 'DISPOSABLE_LOOPBACK', provider: 'SYNTHETIC_LOOPBACK',
    source: manifest, commerce, handoff, recovery, operationalAcceptance: false, realBankExecution: false,
    productionPitrVerified: false, paidModelCalls: 0, productionWrites: 0};
  const target = resolve(process.env.B10_Q03_EVIDENCE_FILE || 'artifacts/b10-q03-acceptance.json');
  await mkdir(dirname(target), {recursive: true}); await writeFile(target, JSON.stringify(evidence, null, 2) + '\n', {mode: 0o600});
  console.log(JSON.stringify({suite: evidence.suite, status: evidence.status, sourceSha256: manifest.sha256,
    commerceChecks: commerce.passed, handoffChecks: handoff.checks.length, recoveryChecks: recovery.checks.length,
    nodeVersion: process.version, postgresVersion: recovery.postgresVersion, runtimeTier: recovery.runtimeTier}, null, 2));
}

if (require.main === module) main().catch(error => {console.error(error); process.exitCode = 1;});
