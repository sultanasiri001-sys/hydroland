import assert from 'node:assert/strict';
import {customerServerSource} from './product-customer-server-source.mjs';
const {CustomerCaseService} = customerServerSource('customer-service/customer-case.service');
const {CustomerCaseManagementService, assertOrdinaryCustomerCase} = customerServerSource('customer-service/customer-case-management.service');
const {PrivacyGrievanceService} = customerServerSource('customer-service/privacy-grievance.service');
const {PrivacyErasureService} = customerServerSource('privacy/privacy-erasure.service');
const {ProviderAppealRehearsalController} = customerServerSource('customer-service/provider-appeal-rehearsal.controller');
const {issueCustomerCaseReview, verifyCustomerCaseReview} = customerServerSource('customer-service/customer-case-review');
const {parsePin} = customerServerSource('privacy/retention-source');
let passed = 0;
async function check(name, run) {await run(); passed++; console.log('PASS', name);}
const inputOnly = {serializable: async () => ({inputValidated: true})};
await check('original customer-case input rejects injected authority and dedicated report bypasses before any transaction', async () => {
  const service = new CustomerCaseService(inputOnly, {}), body = {type: 'SUPPORT', subject: 'Synthetic case', description: 'Synthetic input validation only'};
  assert.equal((await service.create('actor', body)).inputValidated, true);
  for (const invalid of [{...body, customerId: 'someone-else'}, {...body, status: 'CLOSED'}, {...body, referenceType: 'PRIVATE_MESSAGE_ABUSE', referenceId: 'message'}, {...body, referenceType: 'PROVIDER_QUALITY_TRIP_REHEARSAL_V1', referenceId: 'trip'}, {...body, requestId: 'not-a-store-request'}, {...body, type: 'UNSUPPORTED'}]) await assert.rejects(() => service.create('actor', invalid));
});
await check('original staff parser allows exactly the action fields and real timezone-aware deadlines', async () => {
  const service = new CustomerCaseManagementService(inputOnly, {}, {}, {}), token = 'synthetic-token';
  assert.equal((await service.act('actor', 'case', 'WAIT', {reviewToken: token, message: 'Please clarify'}, 'session')).inputValidated, true);
  const dueAt = new Date(Date.now() + 86400000).toISOString(); assert.equal((await service.act('actor', 'case', 'ASSIGN', {reviewToken: token, assignedAccountId: 'reviewer', dueAt}, 'session')).inputValidated, true);
  for (const invalid of [{reviewToken: token, assignedAccountId: 'reviewer', dueAt: '2027-02-30T10:00:00Z'}, {reviewToken: token, assignedAccountId: 'reviewer', dueAt: '2027-12-01T10:00'}, {reviewToken: token, assignedAccountId: 'reviewer', message: 'injected-message'}, {reviewToken: token, assignedAccountId: 'reviewer', status: 'CLOSED'}]) await assert.rejects(() => service.act('actor', 'case', 'ASSIGN', invalid, 'session'));
  await assert.rejects(() => service.act('actor', 'case', 'RESOLVE', {reviewToken: token, message: 'Synthetic resolution', dueAt}, 'session'));
});
await check('server review receipts bind actor, session, authority revision, source digest and exact expiry', () => {
  const context = {actorId: 'actor', sessionId: 'session', caseId: 'case', authorityDigest: 'role-revision-1', sourceDigest: 'case-revision-1'}, now = Date.now(), review = issueCustomerCaseReview(context, now);
  assert.ok(verifyCustomerCaseReview(review.token, context, now + 100).nonce);
  for (const key of Object.keys(context)) assert.throws(() => verifyCustomerCaseReview(review.token, {...context, [key]: 'changed'}, now + 100));
  assert.throws(() => verifyCustomerCaseReview(review.token, context, now + 120000)); assert.throws(() => verifyCustomerCaseReview(review.token, context, now - 1));
  assert.throws(() => verifyCustomerCaseReview(review.token.slice(0, -1) + (review.token.endsWith('a') ? 'b' : 'a'), context, now + 1));
  assert.throws(() => assertOrdinaryCustomerCase({referenceType: 'PROVIDER_QUALITY_TRIP_REHEARSAL_V1'}));
});
await check('original privacy decision refuses a claimed correction without the matching execution audit', async () => {
  let changed = false;
  const tx = {account: {findFirst: async () => ({roleAssignments: []}), findUniqueOrThrow: async () => ({personId: 'reviewer-person'})},
    privacyGrievance: {findFirst: async () => ({customerId: 'customer', customer: {personId: 'customer-person'}, organizationId: 'center', organization: {ownerId: 'reviewer'}, state: 'CENTER_PENDING', dueAt: new Date(Date.now() + 86400000), personalDataRequestId: 'request', personalDataRequest: {kind: 'CORRECTION', domain: 'ACCOUNT', executionAuditId: 'unmatched-audit'}, decisionPersonId: null}), update: async () => {changed = true;}}, auditEvent: {findFirst: async () => null}};
  const service = new PrivacyGrievanceService({serializable: run => run(tx)}, {}, {});
  await assert.rejects(() => service.act('reviewer', 'case', {action: 'CENTER_RESOLVE', message: 'Synthetic claim of completed correction', disposition: 'APPLIED'})); assert.equal(changed, false);
});
await check('the actual erasure service denies execution while its existing provider/recovery gates are disabled', async () => {
  let calls = 0;
  const service = new PrivacyErasureService({serializable: () => {calls++; throw Error('Unexpected transaction');}}, {}, {put: () => {calls++;}}, {assertReady: () => {calls++;}});
  assert.equal(service.enabled(), false); await assert.rejects(() => service.execute('actor', 'case', {})); assert.equal(calls, 0);
});
await check('original source pins reject an invented version, altered hashes or extra execution permissions', () => {
  const pin = {documentId: 'reviewed-source', version: 1, contentHash: 'a'.repeat(64), sourceHash: 'b'.repeat(64)};
  assert.equal(parsePin(pin).documentId, 'reviewed-source'); for (const invalid of [{...pin, version: 0}, {...pin, sourceHash: 'invented'}, {...pin, executed: true}, {...pin, contentHash: 'not-a-hash'}, {...pin, documentId: ''}]) assert.throws(() => parsePin(invalid));
});
await check('provider controller independently denies the organization owner, a member and the observation author', async () => {
  let created = 0, changed = 0, member = null, ownerId = 'different-owner';
  const tx = {roleAssignment: {findFirst: async () => ({role: 'REVIEWER'})}, organization: {findFirst: async () => ({ownerId})}, organizationMember: {findFirst: async () => member}, trip: {findFirst: async () => ({id: 'trip'})}, customerCase: {findFirst: async () => ({id: 'observation', customerId: 'reviewer', status: 'ASSIGNED'}), create: async () => {created++; return {id: 'observation'};}, update: async () => {changed++;}}, auditEvent: {findFirst: async () => null}};
  const controller = new ProviderAppealRehearsalController({serializable: run => run(tx)}, {record: async () => undefined}), req = {auth: {accountId: 'reviewer'}};
  ownerId = 'reviewer'; await assert.rejects(() => controller.observe(req, 'organization', {tripId: 'trip', reason: 'Synthetic owner cannot review itself'}));
  ownerId = 'different-owner'; member = {role: 'MEMBER'}; await assert.rejects(() => controller.observe(req, 'organization', {tripId: 'trip', reason: 'Synthetic member cannot review itself'}));
  member = null; await assert.rejects(() => controller.decide(req, 'organization', 'observation', {outcome: 'UPHOLD', reason: 'Observer cannot decide its own observation'})); assert.equal(created, 0); assert.equal(changed, 0);
});
await check('actual hold release rejects the same person as first confirmer and never writes a release', async () => {
  let writes = 0;
  const tx = {account: {findFirst: async () => ({id: 'reviewer', personId: 'same-person', roleAssignments: []})}, privacyGrievance: {findUnique: async () => ({customerId: 'customer', customer: {personId: 'customer-person'}, organizationId: 'center', organization: {ownerId: 'reviewer', owner: {status: 'ACTIVE', emailVerifiedAt: new Date()}, status: 'ACTIVE', kind: 'DIVE_CENTER'}, personalDataRequest: {id: 'request', kind: 'ERASURE', domain: 'BOOKINGS', accountId: 'customer', routingCenterId: 'center', recordRef: 'booking'}, state: 'RESOLVED', escalatedAt: null, appealedAt: null})},
    $queryRaw: async strings => strings.join('').includes('FROM "PrivacyRecordHold"') ? [{id: 'hold', releaseRequestedByPersonId: 'same-person', releasedAt: null}] : [], $executeRaw: async () => {writes++;}};
  const service = new PrivacyErasureService({serializable: run => run(tx)}, {}, {}, {}); await assert.rejects(() => service.releaseHold('reviewer', 'case', 'hold', {reason: 'Synthetic release reason'})); assert.equal(writes, 0);
});
console.log('Customer server source checks: ' + passed + '/' + passed + ' PASS (checked-in validators and guards with isolated transaction/ORM boundaries; no database or production action).');
