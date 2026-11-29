import {authorizedFetch, ApiError} from './api';
import {Request} from './product-client';
import {id, object, query, Row, rows, text} from './product-model';

export const technologyKinds = ['ACCESS', 'CHANGE', 'INCIDENT', 'RISK'] as const;
export const technologyStates = ['DRAFT', 'SUBMITTED', 'APPROVED', 'IN_PROGRESS', 'EXECUTED', 'TEST_FAILED', 'VERIFIED', 'RISK_ACCEPTED', 'ROLLBACK_REQUIRED', 'ROLLED_BACK', 'CLOSED', 'REJECTED', 'REVOKED'];
export const technologyActions = ['SUBMIT', 'APPROVE', 'REJECT', 'START', 'RECORD_EXECUTION', 'PASS_TEST', 'FAIL_TEST', 'ACCEPT_RISK', 'REQUEST_ROLLBACK', 'RECORD_ROLLBACK', 'CLOSE', 'REVOKE'];
export const accessOperations = ['ACCOUNT_STATUS', 'PAUSE_CYBER_SECURITY', 'CONTAIN_CYBER_INCIDENT', 'ACCEPT_SECURITY_RISK'] as const;
const uuid = (value: unknown) => typeof value === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value);
const hash = (value: unknown) => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const revision = (value: unknown) => Number.isSafeInteger(value) && Number(value) >= 1;
const invalid = () => new Error('تعذر تأكيد نطاق الطلب وإصداره. / The request scope and revision could not be verified.');

export function verifyTechnologyList(value: Row): Row {
  if (value.schemaVersion !== 1 || value.policy !== 'TECHNOLOGY_REQUEST_V1' || !['OWNER', 'ASSIGNEE'].includes(text(value.role)) || !Array.isArray(value.items) || value.items.length > 50 || typeof value.hasMore !== 'boolean' || (value.nextCursor !== null && !uuid(value.nextCursor)) || value.hasMore !== Boolean(value.nextCursor)) throw invalid();
  for (const row of rows(value)) if (!uuid(row.id) || !revision(row.revision) || !technologyStates.includes(text(row.state)) || !technologyKinds.includes(row.kind as typeof technologyKinds[number])) throw invalid();
  return value;
}
export function verifyTechnologyDetail(value: Row, expectedId: string): Row {
  const row = object(value.record), proof = object(row.requestProof);
  if (value.schemaVersion !== 1 || value.policy !== 'TECHNOLOGY_REQUEST_V1' || !['OWNER', 'ASSIGNEE', 'RELEASE_OWNER'].includes(text(value.role)) || row.id !== expectedId || !uuid(row.id) || !uuid(row.organizationId) || row.requestKey !== row.id || row.policy !== value.policy || !revision(row.revision) || !hash(row.recordDigest) || !technologyStates.includes(text(row.state)) || !technologyKinds.includes(row.kind as typeof technologyKinds[number]) || !Array.isArray(value.actions) || value.actions.some(action => !technologyActions.includes(String(action))) || !Array.isArray(value.history) || value.history.length > 50 || !uuid(proof.documentId) || !revision(proof.version) || !hash(proof.contentHash) || !Number.isFinite(Date.parse(text(row.expiresAt)))) throw invalid();
  return value;
}
export function verifyTechnologyReferences(value: Row): Row {
  if (!Array.isArray(value.items) || value.items.length > 50 || (value.nextCursor !== null && !uuid(value.nextCursor)) || rows(value).some(row => !uuid(row.id) || typeof row.label !== 'string')) throw invalid();
  return value;
}
export function verifyAccessRecord(value: Row, expectedId?: string): Row {
  const source = object(value.source);
  if (!uuid(value.id) || expectedId && value.id !== expectedId || !uuid(value.organizationId) || !uuid(value.ownerId) || !revision(value.revision) || !hash(value.digest) || !['PROPOSED', 'EXECUTED', 'VERIFIED', 'TEST_FAILED', 'ROLLED_BACK', 'RISK_ACCEPTED', 'CLOSED', 'REVOKED'].includes(text(value.state)) || !accessOperations.includes(value.operation as typeof accessOperations[number]) || !['ACCOUNT', 'AGENT_RUNTIME', 'SECURITY_RISK'].includes(text(value.targetKind)) || !uuid(source.id) || !revision(source.version) || !hash(source.hash) || typeof source.reference !== 'string' || !Number.isFinite(Date.parse(text(value.expiresAt))) || typeof value.recommendation !== 'string' || !uuid(value.taskId)) throw invalid();
  if (value.operation === 'ACCOUNT_STATUS' ? value.targetKind !== 'ACCOUNT' || !uuid(value.targetId) || !['ACTIVE', 'SUSPENDED'].includes(text(value.status)) : value.operation === 'ACCEPT_SECURITY_RISK' ? value.targetKind !== 'SECURITY_RISK' || value.targetId !== source.caseReference || !Number.isFinite(Date.parse(text(value.riskReviewAt))) : value.targetKind !== 'AGENT_RUNTIME' || value.targetId !== 'CYBER_SECURITY' || value.status !== 'PAUSED') throw invalid();
  return value;
}
export function accessChoices(row: Row): string[] {
  const state = text(row.state);
  if (['CLOSED', 'REVOKED', 'RISK_ACCEPTED'].includes(state)) return [];
  if (Date.parse(text(row.expiresAt)) <= Date.now()) return ['REVOKE'];
  return state === 'PROPOSED' ? ['APPROVE_EXECUTE', 'REVOKE'] : ['EXECUTED', 'ROLLED_BACK'].includes(state) ? ['VERIFY', 'FAIL_TEST', ...(state === 'EXECUTED' ? ['ROLLBACK'] : []), 'REVOKE'] : state === 'TEST_FAILED' ? ['ROLLBACK', 'REVOKE'] : state === 'VERIFIED' ? ['CLOSE', 'ROLLBACK', 'REVOKE'] : [];
}
export async function scopedTechnologyAction(operation: () => Promise<unknown>, denied: () => void) {
  try {return await operation();} catch (error) {if (error instanceof ApiError && [401, 403].includes(error.status)) denied(); throw error;}
}
export function createTechnologyClient(request: Request = authorizedFetch) {
  const get = (path: string, signal?: AbortSignal) => request<Row>(path, {signal, cache: 'no-store'});
  const post = (path: string, body: Row) => request<Row>(path, {method: 'POST', body: JSON.stringify(body)});
  const base = '/technology/requests', access = '/technology/agent-access';
  return {
    list: async (cursor?: string, signal?: AbortSignal) => verifyTechnologyList(await get(base + query({cursor}), signal)),
    detail: async (requestId: string, signal?: AbortSignal) => verifyTechnologyDetail(await get(base + '/' + id(requestId), signal), requestId),
    references: async (type: 'request' | 'proof' | 'assignee' | 'target' | 'audit', kind?: string, caseId?: string, cursor?: string, signal?: AbortSignal) => verifyTechnologyReferences(await get(base + '/references' + query({type, kind, caseId, cursor}), signal)),
    create: async (body: Row) => verifyTechnologyDetail(await post(base, body), text(body.requestKey)),
    transition: async (requestId: string, action: string, body: Row) => verifyTechnologyDetail(await post(base + '/' + id(requestId) + '/actions/' + id(action), body), requestId),
    accessList: async (signal?: AbortSignal) => {const value = await get(access, signal); if (!Array.isArray(value.items) || value.items.length > 50 || value.limit !== 50) throw invalid(); rows(value).forEach(row => verifyAccessRecord(row)); return value;},
    accessReferences: async (signal?: AbortSignal) => {const value = await get(access + '/references', signal); for (const key of ['documents', 'changes', 'incidents', 'risks', 'tasks', 'proofs', 'changeProofs', 'incidentProofs']) if (!Array.isArray(value[key]) || rows(value[key]).length > 50 || rows(value[key]).some(row => !uuid(row.id) || typeof row.label !== 'string')) throw invalid(); if (value.limit !== 50) throw invalid(); return value;},
    proposeAccess: async (body: Row) => verifyAccessRecord(await post(access, body), text(body.requestId)),
    decideAccess: async (requestId: string, action: string, body: Row) => verifyAccessRecord(await post(access + '/' + id(requestId) + '/actions/' + id(action), body), requestId),
  };
}
export const technologyApi = createTechnologyClient();
