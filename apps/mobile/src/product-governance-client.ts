import {authorizedFetch} from './api';
import {Request} from './product-client';
import {id, object, query, Row, rows, text} from './product-model';

export const assessmentGateIds = ['REFERENCE_APPLICABILITY', 'DOCUMENT_COVERAGE', 'SCOPED_AUTHORIZATION', 'PERSISTED_EXECUTION', 'VERIFICATION_AND_EXCEPTIONS', 'REVISION_PRINT_RETENTION', 'END_TO_END_ACCEPTANCE'] as const;
export const assessmentPolicy = 'DEPARTMENT_CLOSURE_ASSESSMENT_V1';
export function hash(value: unknown): value is string {return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);}
export function assessmentInput(detail: Row, gates: Row[]): Row {
  if (!Number.isSafeInteger(detail.expectedRevision) || Number(detail.expectedRevision) < 0 || !text(detail.specificationVersion, '')) throw new Error('Invalid assessment revision.');
  if (gates.length !== assessmentGateIds.length || new Set(gates.map(g => g.id)).size !== assessmentGateIds.length) throw new Error('All seven assessment criteria are required.');
  return {expectedRevision: detail.expectedRevision, specificationVersion: detail.specificationVersion, gates: assessmentGateIds.map(key => {
    const gate = gates.find(g => g.id === key);
    if (!gate || !['NOT_ASSESSED', 'BLOCKED'].includes(text(gate.verificationStatus)) || typeof gate.note !== 'string' || gate.note.length > 1000 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(gate.note) || gate.verificationStatus === 'BLOCKED' && gate.note.trim().length < 5 || !Array.isArray(gate.evidence) || gate.evidence.length > 3) throw new Error('أكمل سبب كل مانع ومراجع الأدلة. / Complete each blocker reason and its evidence references.');
    const evidence = rows(gate.evidence).map(row => {if (!text(row.documentId, '') || !Number.isSafeInteger(row.version) || Number(row.version) < 1) throw new Error('Invalid evidence version.'); return {documentId: row.documentId, version: row.version};}).sort((a, b) => String(a.documentId).localeCompare(String(b.documentId)));
    if (new Set(evidence.map(e => e.documentId)).size !== evidence.length) throw new Error('Duplicate evidence reference.');
    return {id: key, verificationStatus: gate.verificationStatus, note: gate.note.trim(), evidence};
  })};
}
export function checkedAssessment(value: unknown, department: string): Row {
  const data = object(value);
  if (data.schemaVersion !== 1 || data.policy !== assessmentPolicy || data.department !== department || !text(data.organizationId, '') || !Number.isSafeInteger(data.expectedRevision) || Number(data.expectedRevision) < 0 || !text(data.specificationVersion, '') || data.canRecord !== true || data.departmentClosed !== false || data.closureDecisionReference !== null || !Array.isArray(data.history)) throw new Error('Invalid gap-assessment response.');
  if (data.current) {const current = object(data.current); if (current.revision !== data.expectedRevision || typeof current.assessmentCurrent !== 'boolean') throw new Error('Invalid current assessment.'); assessmentInput(data, rows(current.gates));}
  return data;
}
export function checkedAssessmentPlan(value: unknown, detail: Row, draft: Row): Row {
  const data = object(value);
  if (data.policy !== assessmentPolicy || data.schemaVersion !== 1 || data.organizationId !== detail.organizationId || data.department !== detail.department || data.expectedRevision !== draft.expectedRevision || data.specificationVersion !== draft.specificationVersion || !hash(data.expectedPlanHash)) throw new Error('Assessment preview does not match the current scope.');
  if (JSON.stringify(assessmentInput(data, rows(data.gates))) !== JSON.stringify(draft)) throw new Error('Assessment preview changed the reviewed inputs.');
  return data;
}
export function checkedControl(value: unknown): Row {
  const row = object(value);
  if (!text(row.id, '') || !text(row.labelAr, '') || !hash(row.revision) || !['ENABLED', 'DISABLED', 'REVIEW'].includes(text(row.state)) || typeof row.canDisable !== 'boolean') throw new Error('Invalid operational control.');
  return row;
}
export function createGovernanceClient(request: Request = authorizedFetch) {
  const get = <T = Row>(path: string, signal?: AbortSignal) => request<T>(path, {signal});
  const post = (path: string, body: Row) => request<Row>(path, {method: 'POST', body: JSON.stringify(body)});
  const assessment = (department: string) => '/admin/department-references/' + id(department) + '/assessment';
  return {
    async references(signal?: AbortSignal) {const data = await get('/admin/department-references', signal); if (data.referenceOnly !== true || data.canActivate !== false || !Array.isArray(data.departments) || !data.departments.length || data.departments.some(value => {const cycle = object(object(value).operatingCycle); return cycle.departmentClosed !== false || cycle.closureDecisionReference !== null || !Array.isArray(cycle.closureGates) || cycle.closureGates.length !== assessmentGateIds.length;})) throw new Error('Reference catalog is incomplete.'); return data;},
    async assessment(department: string, signal?: AbortSignal) {return checkedAssessment(await get(assessment(department), signal), department);},
    assessmentDocuments: (department: string, term: string, after: string, signal?: AbortSignal) => get(assessment(department) + '/documents' + query({query: term, after}), signal),
    previewAssessment: (department: string, body: Row) => post(assessment(department) + '/preview', body),
    recordAssessment: (department: string, body: Row) => post(assessment(department), body),
    async sourceLinks(signal?: AbortSignal) {const data = await get('/admin/operational-source-links', signal); if (data.policy !== 'OPERATIONAL_SOURCE_REVIEW_LINK_V1' || data.canActivate !== false || data.canRecord !== true || !Array.isArray(data.documents) || !Array.isArray(data.controls)) throw new Error('Invalid source-link workspace.'); return data;},
    previewSourceLinks: (body: Row) => post('/admin/operational-source-links/preview', body),
    recordSourceLinks: (body: Row) => post('/admin/operational-source-links', body),
    async controls(signal?: AbortSignal) {const result = await get<Row[]>('/admin/operational-controls', signal); if (!Array.isArray(result)) throw new Error('Invalid operational-control list.'); return result.map(checkedControl);},
    async changeControl(controlId: string, body: Row) {const row = checkedControl(await request('/admin/operational-controls/' + id(controlId), {method: 'PATCH', body: JSON.stringify(body)})); if (row.id !== controlId || row.state !== body.state) throw new Error('The saved control could not be verified; reread the current state.'); return row;},
    dashboardOrganizations: (term: string, signal?: AbortSignal) => get<Row[]>('/admin/d12/organizations' + query({q: term}), signal),
    async dashboard(organizationId: string, from: string, to: string, signal?: AbortSignal) {const data = await get('/admin/d12/organizations/' + id(organizationId) + '/summary' + query({from, to}), signal); if (data.version !== 'D12.dashboard.v2' || object(data.organization).id !== organizationId || !Array.isArray(data.audit) || !Array.isArray(data.revenue) || !Array.isArray(data.receivables) || !Array.isArray(data.unmeasured) || object(data.settlements).schemaVersion !== 'D12.settlement-records.v1') throw new Error('Invalid organization dashboard.'); return data;},
  };
}
export const governanceApi = createGovernanceClient();
