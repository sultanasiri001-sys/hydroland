import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {DatabaseService} from '../dist/database/database.service.js';
import {DocumentAuthorizationService} from '../dist/document-forms/document-authorization.service.js';
import {DocumentPersistenceService} from '../dist/document-forms/document-persistence.service.js';
import {PlatformDocumentSourceService} from '../dist/document-forms/platform-document-source.service.js';

export async function checkDocumentRevisionPins() {
  if (process.env.CI !== 'true' || !['127.0.0.1', 'localhost', '[::1]'].includes(new URL(process.env.DATABASE_URL).hostname)) throw new Error('Document revision fixtures require CI and disposable loopback PostgreSQL.');
  const db = new DatabaseService(), concurrentDb = new DatabaseService(), suffix = randomUUID();
  const authorization = new DocumentAuthorizationService(db), service = new DocumentPersistenceService(db, authorization, new PlatformDocumentSourceService(db, authorization));
  const otherAuthorization = new DocumentAuthorizationService(concurrentDb), otherService = new DocumentPersistenceService(concurrentDb, otherAuthorization, new PlatformDocumentSourceService(concurrentDb, otherAuthorization));
  let person, account, organization, template, document;
  const serializable = db.serializable.bind(db);
  try {
    person = await db.person.create({data: {firstName: 'Synthetic', lastName: 'Document revision test'}});
    account = await db.account.create({data: {personId: person.id, email: `revision-${suffix}@example.test`, passwordHash: 'disposable-fixture-only', status: 'ACTIVE', emailVerifiedAt: new Date()}});
    organization = await db.organization.create({data: {displayName: 'Synthetic document revision fixture', kind: 'DIVE_CENTER', status: 'ACTIVE', ownerId: account.id}});
    await db.organizationMember.create({data: {organizationId: organization.id, accountId: account.id, role: 'OWNER', status: 'ACTIVE'}});
    template = await db.documentTemplate.create({data: {organizationId: organization.id, code: 'QA-REVISION-' + suffix, titleAr: 'نموذج صناعي', titleEn: 'Synthetic template', department: 'ADMIN_AFFAIRS_RECORDS', version: 1, status: 'ACTIVE', fields: [{key: 'summary', labelAr: 'الملخص', labelEn: 'Summary', type: 'TEXT', required: true}]}});
    document = await service.createDocument(account.id, {organizationId: organization.id, templateId: template.id, department: template.department, contentHash: 'fixture-v1', payload: {summary: 'initial'}});
    const input = (expectedDocumentVersion, summary) => ({expectedDocumentVersion, contentHash: 'fixture-' + summary, payload: {summary}});
    const second = await service.revise(account.id, document.id, input(1, 'version-two'));
    assert.equal(second.version, 2);
    await assert.rejects(() => service.revise(account.id, document.id, input(1, 'stale-client')), error => error.getStatus?.() === 409);
    assert.equal((await db.managedDocument.findUniqueOrThrow({where: {id: document.id}})).contentHash, 'fixture-version-two');
    assert.equal(await db.documentRevision.count({where: {documentId: document.id}}), 2);
    for (const invalid of [0, -1, 1.5, '2', Number.MAX_SAFE_INTEGER + 1]) await assert.rejects(() => service.revise(account.id, document.id, input(invalid, 'invalid')), error => error.getStatus?.() === 400);
    console.log('PASS ordinary pinned document revision rejects stale/invalid versions with no extra snapshot');

    const outcomes = await Promise.allSettled([service.revise(account.id, document.id, input(2, 'parallel-a')), otherService.revise(account.id, document.id, input(2, 'parallel-b'))]);
    assert.equal(outcomes.filter(result => result.status === 'fulfilled').length, 1);
    const conflict = outcomes.find(result => result.status === 'rejected'); assert.equal(conflict.reason.getStatus?.(), 409);
    assert.equal((await db.managedDocument.findUniqueOrThrow({where: {id: document.id}})).version, 3);
    assert.equal(await db.documentRevision.count({where: {documentId: document.id}}), 3);
    console.log('PASS two concurrent writers of the same native client pin produce one revision and one conflict');

    const legacy = await service.revise(account.id, document.id, {contentHash: 'fixture-legacy-v4', payload: {summary: 'legacy without optional pin'}});
    assert.equal(legacy.version, 4); console.log('PASS compatible legacy caller without optional pin retains existing behavior');
    let interleaved = false;
    db.serializable = async work => {
      if (!interleaved) {interleaved = true; const concurrent = await otherService.revise(account.id, document.id, input(4, 'committed-after-preflight')); assert.equal(concurrent.version, 5);}
      return serializable(work);
    };
    await assert.rejects(() => service.revise(account.id, document.id, input(4, 'late-stale-client')), error => error.getStatus?.() === 409);
    db.serializable = serializable;
    const final = await db.managedDocument.findUniqueOrThrow({where: {id: document.id}});
    assert.equal(interleaved, true); assert.equal(final.version, 5); assert.equal(final.payload.summary, 'committed-after-preflight');
    assert.equal(await db.documentRevision.count({where: {documentId: document.id}}), 5);
    assert.equal(await db.documentLifecycleEvent.count({where: {documentId: document.id, action: 'REVISE'}}), 4);
    console.log('PASS a revision committed after client/service preflight is caught inside the locked transaction');
  } finally {
    db.serializable = serializable;
    if (document) {await db.documentLifecycleEvent.deleteMany({where: {documentId: document.id}}); await db.documentRevision.deleteMany({where: {documentId: document.id}}); await db.managedDocument.delete({where: {id: document.id}});}
    if (organization) {await db.documentTemplate.deleteMany({where: {organizationId: organization.id}}); await db.documentReferenceCounter.deleteMany({where: {organizationId: organization.id}}); await db.documentBrandSnapshot.deleteMany({where: {organizationId: organization.id}}); await db.organizationMember.deleteMany({where: {organizationId: organization.id}}); await db.organization.delete({where: {id: organization.id}});}
    if (account) await db.account.delete({where: {id: account.id}}); if (person) await db.person.delete({where: {id: person.id}});
    await concurrentDb.$disconnect(); await db.$disconnect();
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await checkDocumentRevisionPins();
