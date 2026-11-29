import {authorizedFetch} from './api';
import {Request} from './product-client';
import {id, object, query, Row, rows, text} from './product-model';
import {agentDepartmentDirectors, agentDocumentCountKeys, agentSourceSpecs} from './product-agents-source-catalog';

export const agentTaskStates = ['QUEUED', 'RUNNING', 'COMPLETED', 'FAILED', 'INTERRUPTED', 'CANCELLED', 'REVIEWED'];
export const agentTaskActions = ['READ_OPERATIONS', 'DRAFT_MESSAGE', 'DRAFT_CAMPAIGN', 'DRAFT_REPORT', 'REQUEST_HUMAN_APPROVAL'];
export const governanceReviewOrder = ['GOV_QUALITY_AUDIT', 'GOV_TECH_REVIEW', 'GOV_SECURITY_RISK', 'GOV_COMPLIANCE_POLICY', 'GOV_VERIFICATION', 'GOV_FINAL_GATE'];
export const governanceStatuses = ['NOT_STARTED', 'WAITING_FOR_REVIEW', 'REVIEW_IN_PROGRESS', 'CORRECTION_REQUIRED', 'EVIDENCE_REQUIRED', 'OWNER_ESCALATION_REQUIRED', 'REVIEW_STOPPED', 'ROUTE_DEFERRED', 'INTEGRITY_REVIEW_REQUIRED', 'READY_FOR_OWNER'];
export const reportStates = ['REVIEWING', 'FORMATTING', 'EMAIL_PENDING', 'COMPLETE', 'ATTENTION_REQUIRED'];
const uuid = (value: unknown) => typeof value === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value);
const count = (value: unknown) => Number.isSafeInteger(value) && Number(value) >= 0;
const timestamp = (value: unknown) => typeof value === 'string' && Number.isFinite(Date.parse(value));
const failure = () => new Error('تعذر تأكيد سجل الوكلاء أو نطاق المصدر. / The agent record or source scope could not be verified.');
export function verifyAgentCatalog(value: Row): Row {
  const provider = object(value.provider), budget = object(value.budget);
  if (typeof value.initialized !== 'boolean' || !timestamp(value.observedAt) || !count(value.metricsMaxAgeSeconds) || Number(value.metricsMaxAgeSeconds) > 300 || typeof provider.ready !== 'boolean' || budget.currency !== 'USD' || !['limitMicroUsd', 'reservedMicroUsd', 'taskReserveMicroUsd'].every(key => count(budget[key])) || !Array.isArray(value.items) || value.items.length < 1 || value.items.length > 500) throw failure();
  for (const row of rows(value)) if (typeof row.key !== 'string' || !/^[A-Z][A-Z0-9_]{1,100}$/.test(row.key) || !['UNINITIALIZED', 'PAUSED', 'ENABLED'].includes(text(row.state)) || row.state !== 'UNINITIALIZED' && !uuid(row.revision) || !Array.isArray(row.allowedActions) || row.allowedActions.some(action => !agentTaskActions.includes(String(action))) || typeof row.canEnable !== 'boolean' || typeof row.canPause !== 'boolean') throw failure();
  if (new Set(rows(value).map(row => row.key)).size !== rows(value).length) throw failure();
  return value;
}
export function agentMetricsFresh(catalog: Row, receivedAt: number, now = Date.now()): boolean {
  const observed = Date.parse(text(catalog.observedAt)), worker = Date.parse(text(catalog.workerObservedAt)), age = observed - worker + Math.max(0, now - receivedAt);
  return Number.isFinite(age) && age >= 0 && age <= Number(catalog.metricsMaxAgeSeconds) * 1000;
}
export function verifyAgentTask(row: Row, agentKey?: string): Row {
  if (!uuid(row.id) || !uuid(row.revision) || !agentTaskStates.includes(text(row.state)) || !agentTaskActions.includes(text(row.action)) || agentKey && row.agentKey !== agentKey || typeof row.prompt !== 'string' || row.result !== null && typeof row.result !== 'string') throw failure();
  return row;
}
export function agentTaskChoices(task: Row): string[] {
  const choices: string[] = [], routing = object(task.governanceRouting);
  if (task.state === 'QUEUED') choices.push('CANCEL');
  if (['FAILED', 'INTERRUPTED'].includes(text(task.state))) choices.push('ACKNOWLEDGE');
  if (task.state === 'FAILED' && !task.result && ['PROVIDER_RATE_LIMITED', 'PROVIDER_OVERLOADED'].includes(text(task.errorCode)) && count(task.attemptCount) && Number(task.attemptCount) < 4) choices.push('PROVIDER_RETRY');
  if (task.state === 'COMPLETED' && ['GOVERNANCE_QUEUE_FULL', 'GOVERNANCE_AGENT_UNINITIALIZED'].includes(text(routing.status))) choices.push('RESUME_GOVERNANCE');
  if (task.state === 'COMPLETED' && ['QUEUE_FULL', 'AGENT_UNINITIALIZED'].includes(text(object(routing.draftCorrection).status))) choices.push('RESUME_DRAFT_CORRECTION');
  return choices;
}
export const agentCorrectionAllowed = (key: string, action: string) => ['EXECUTIVE', 'MARKETING', 'SALES', 'SUPPORT', 'INVENTORY', 'SOCIAL'].includes(key) && ['DRAFT_REPORT', 'DRAFT_MESSAGE', 'DRAFT_CAMPAIGN'].includes(action);
export function verifyDepartmentSource(value: Row, agentKey: string): Row {
  const version = Number(value.version), department = text(value.department), spec = agentSourceSpecs[version]?.[department], catalog = object(value.catalog);
  const counts = (input: unknown, keys: string[]) => {const data = object(input); return Object.keys(data).length === keys.length && keys.every(key => count(data[key]));};
  if (Object.keys(value).length !== 8 || !spec || value.scope !== 'INTERNAL_PLATFORM_ORGANIZATION' || value.coverage !== 'PARTIAL' || agentDepartmentDirectors[department] !== agentKey || Object.keys(catalog).length !== 2 || !/^\d{4}-\d{2}-\d{2}\.\d{1,3}$/.test(text(catalog.revision)) || !/^[a-f0-9]{64}$/.test(text(catalog.codesDigest)) || !counts(value.documents, agentDocumentCountKeys) || !counts(value.metrics, spec.metrics) || !Array.isArray(value.missingSources) || value.missingSources.length !== 1 || value.missingSources[0] !== spec.gap) throw failure();
  return value;
}
export function verifyOperationsEvidence(value: unknown, agentKey: string): Row | null {
  if (value === null || value === undefined) return null;
  const row = object(value); if (['NOT_RECORDED', 'INVALID'].includes(text(row.status))) return row;
  if (row.status !== 'RECORDED' || !timestamp(row.observedAt)) throw failure();
  const match = text(row.scope).match(/^DEPARTMENT_AGGREGATE_V([2-7])$/);
  if (match) {if (object(row.values).version !== Number(match[1])) throw failure(); verifyDepartmentSource(object(row.values), agentKey);}
  else {const values = object(row.values), keys = ['pendingReviews', 'openTrips', 'activeBookings', 'pendingOrganizations']; if (Object.keys(values).length !== 4 || !keys.every(key => count(values[key]))) throw failure();}
  return row;
}
export function verifyDepartmentPreview(value: Row): Row {
  const version = value.sourceVersion ?? 2;
  if (value.scope !== 'DEPARTMENT_SOURCE_PREVIEW' || value.readOnly !== true || value.generationTested !== false || value.operationalAcceptance !== 'NOT_ASSESSED' || value.coverage !== 'PARTIAL' || !timestamp(value.observedAt) || !Array.isArray(value.departments) || value.departments.length !== 14 || new Set(rows(value.departments).map(row => row.department)).size !== 14 || !agentSourceSpecs[Number(version)]) throw failure();
  for (const row of rows(value.departments)) {
    const spec = agentSourceSpecs[Number(version)]?.[text(row.department)];
    if (!spec || agentDepartmentDirectors[text(row.department)] !== row.agentKey || !['ACTIVE', 'INACTIVE', 'NOT_CONFIGURED'].includes(text(row.unitState)) || row.operationalCountsConnected !== Boolean(spec.metrics.length)) throw failure();
    if (row.unitState === 'ACTIVE') {if (object(row.evidence).version !== version) throw failure(); verifyDepartmentSource(object(row.evidence), text(row.agentKey));} else if (row.evidence !== null) throw failure();
  }
  return value;
}
export function verifyGovernanceFile(file: Row, sourceId: string): Row {
  const source = object(file.source);
  if (file.scope !== 'ADVISORY_RUNTIME_OUTPUTS' || file.readOnly !== true || file.approved !== false || source.id !== sourceId || !uuid(source.id) || !uuid(source.revision) || file.stageCount !== 6 || !governanceStatuses.includes(text(file.status)) || !count(file.completedReviews) || Number(file.completedReviews) > 6 || !Array.isArray(file.reviews) || file.reviews.length !== 6 || rows(file.reviews).some((row, index) => row.agentKey !== governanceReviewOrder[index])) throw failure();
  const evidence = verifyOperationsEvidence(source.operationsEvidence, text(source.agentKey));
  if (file.status === 'READY_FOR_OWNER' && source.action === 'READ_OPERATIONS' && evidence?.status !== 'RECORDED') throw failure();
  const correction = object(file.draftCorrection); if (Object.keys(correction).length && correction.status !== 'INTEGRITY_REVIEW_REQUIRED' && (correction.status !== 'LINKED' || !uuid(correction.taskId) || !agentTaskStates.includes(text(correction.state)))) throw failure();
  return file;
}
function verifyReport(row: Row, reportId: string, detail: boolean): Row {
  if (row.id !== reportId || !uuid(row.id) || !uuid(row.ownerId) || !reportStates.includes(text(row.state)) || detail && row.approved !== false || !Array.isArray(row.sources) || row.sources.length !== 14 || new Set(rows(row.sources).map(source => source.departmentCode)).size !== 14 || rows(row.sources).some(source => agentDepartmentDirectors[text(source.departmentCode)] !== source.agentKey || !uuid(source.taskId))) throw failure();
  return row;
}
export function createAgentsClient(request: Request = authorizedFetch) {
  const base = '/admin/agents', get = (path: string, signal?: AbortSignal) => request<Row>(base + path, {signal, cache: 'no-store'}), send = (path: string, body: Row, method = 'POST') => request<Row>(base + path, {method, body: JSON.stringify(body)});
  return {
    catalog: async (signal?: AbortSignal) => verifyAgentCatalog(await get('', signal)),
    initialize: (body: Row) => send('/initialize', body),
    appoint: (body: Row) => send('/section-head-appointments', body),
    control: (key: string, body: Row) => send('/' + id(key) + '/control', body, 'PATCH'),
    connection: async () => {const value = await get('/provider-connection'); if (value.scope !== 'MODEL_ACCESS_ONLY' || value.generationTested !== false || typeof value.connected !== 'boolean' || !timestamp(value.checkedAt)) throw failure(); return value;},
    recoverProvider: (body: Row) => send('/provider-recovery', body),
    tasks: async (key: string, cursor?: string, signal?: AbortSignal) => {const value = await get('/' + id(key) + '/tasks' + query({cursor}), signal); if (!Array.isArray(value.items) || value.items.length > 20 || value.nextCursor !== null && !uuid(value.nextCursor)) throw failure(); rows(value).forEach(row => verifyAgentTask(row, key)); return value;},
    enqueue: async (key: string, body: Row) => verifyAgentTask(await send('/' + id(key) + '/tasks', body), key),
    taskDecision: async (taskId: string, action: string, body: Row) => {const path = action === 'PROVIDER_RETRY' ? '/provider-retry' : action === 'RESUME_GOVERNANCE' ? '/governance-resume' : action === 'RESUME_DRAFT_CORRECTION' ? '/draft-correction' : '/decision'; const saved = await send('/tasks/' + id(taskId) + path, {...body, ...(path === '/decision' ? {action} : {})}, path === '/decision' ? 'PATCH' : 'POST'); if (saved.id !== taskId || path === '/provider-retry' && (saved.state !== 'QUEUED' || saved.resumed !== true) || path === '/governance-resume' && (!uuid(saved.reviewTaskId) || typeof saved.resumed !== 'boolean') || path === '/draft-correction' && !uuid(saved.correctionTaskId)) throw failure(); return saved;},
    reviewInbox: async (cursor?: string, signal?: AbortSignal) => {const value = await get('/governance-reviews' + query({cursor}), signal); if (value.scope !== 'ADVISORY_RUNTIME_OUTPUTS' || value.readOnly !== true || !Array.isArray(value.items) || value.items.length > 20 || value.nextCursor !== null && !uuid(value.nextCursor) || rows(value).some(row => row.approved !== false || !uuid(object(row.source).id) || !governanceStatuses.includes(text(row.status)))) throw failure(); return value;},
    review: async (taskId: string, signal?: AbortSignal) => verifyGovernanceFile(await get('/governance-reviews/' + id(taskId), signal), taskId),
    sources: async (signal?: AbortSignal) => verifyDepartmentPreview(await get('/department-sources', signal)),
    reportCatalog: async (signal?: AbortSignal) => {const value = await get('/reporting/catalog', signal); if (!Array.isArray(value.directors) || value.directors.length !== 14 || value.recipient !== 'VERIFIED_PLATFORM_OWNER' || value.finalApproval !== 'PLATFORM_OWNER' || new Set(rows(value.directors).map(row => row.code)).size !== 14 || rows(value.directors).some(row => agentDepartmentDirectors[text(row.code)] !== row.agentKey)) throw failure(); return value;},
    reports: async (signal?: AbortSignal) => {const value = await get('/reporting/cycles', signal); if (!Array.isArray(value.items) || value.items.length > 20 || rows(value).some(row => !uuid(row.id) || !reportStates.includes(text(row.state)))) throw failure(); return value;},
    report: async (reportId: string, signal?: AbortSignal) => verifyReport(await get('/reporting/cycles/' + id(reportId), signal), reportId, true),
    startReport: async (body: Row) => verifyReport(await send('/reporting/cycles', body), text(body.requestId), false),
  };
}
export const agentsApi = createAgentsClient();
