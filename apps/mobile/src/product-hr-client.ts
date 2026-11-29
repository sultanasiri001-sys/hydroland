import {authorizedFetch} from './api';
import {Request} from './product-client';
import {id, query, Row} from './product-model';
export function createHrClient(request: Request = authorizedFetch) {
  const get = <T = Row>(path: string, signal?: AbortSignal) => request<T>(path, {signal});
  const send = (path: string, body: Row, method = 'POST') => request<Row>(path, {method, body: JSON.stringify(body)});
  const source = (organizationId: string) => '/documents/organizations/' + id(organizationId);
  return {
    capability: (signal?: AbortSignal) => get('/employee-approvals/capability', signal),
    employees: (delegated: boolean, search?: string, cursor?: string, signal?: AbortSignal) => get((delegated ? '/employee-approvals' : '/admin/employees') + query({search, cursor}), signal),
    initialize: (body: Row) => send('/admin/employees/initialize', body),
    request: (body: Row) => send('/admin/employees', body),
    decide: (delegated: boolean, movementId: string, body: Row) => send((delegated ? '/employee-approvals' : '/admin/employees') + '/' + id(movementId) + '/decision', body, 'PATCH'),
    accounts: (search: string, cursor?: string, signal?: AbortSignal) => get('/admin/accounts' + query({search, cursor}), signal),
    delegations: (signal?: AbortSignal) => get('/admin/employees/approval-delegations', signal),
    delegate: (body: Row) => send('/admin/employees/approval-delegations', body),
    controls: (cursor?: string, signal?: AbortSignal) => get('/admin/employees/compliance-controls' + query({cursor}), signal),
    proposeControl: (body: Row) => send('/admin/employees/compliance-controls', body),
    decideControl: (proposalId: string, body: Row) => send('/admin/employees/compliance-controls/' + id(proposalId) + '/decision', body),
    temporaryReview: (body: Row) => send('/admin/employees/temporary-owner-review', body),
    contracts: (employmentId: string, signal?: AbortSignal) => get('/hr/employments/' + id(employmentId) + '/contracts', signal),
    createContract: (employmentId: string, body: Row) => send('/hr/employments/' + id(employmentId) + '/contracts', body),
    document: (documentId: string, signal?: AbortSignal) => get('/documents/' + id(documentId), signal),
    documentWorkspaces: (signal?: AbortSignal) => get('/documents/workspace', signal),
    templates: (organizationId: string, signal?: AbortSignal) => get<Row[]>(source(organizationId) + '/templates', signal),
    documents: (organizationId: string, signal?: AbortSignal) => get<Row[]>(source(organizationId) + '/list', signal),
    appointmentCandidates: (organizationId: string, cursor?: string, signal?: AbortSignal) => get(source(organizationId) + '/hr-source-candidates' + query({cursor}), signal),
    attendanceCandidates: (organizationId: string, kind: string, employeeReference?: string, cursor?: string, signal?: AbortSignal) => get(source(organizationId) + '/hr-attendance-candidates' + query({kind, employeeReference, cursor}), signal),
    previewSource: (organizationId: string, attendance: boolean, body: Row) => send(source(organizationId) + (attendance ? '/hr-attendance-preview' : '/hr-source-preview'), body),
    savedSource: (organizationId: string, documentId: string, version: number, attendance: boolean, signal?: AbortSignal) => get(source(organizationId) + '/documents/' + id(documentId) + (attendance ? '/hr-attendance' : '/hr-source') + query({version}), signal),
  };
}
export const hrApi = createHrClient();
