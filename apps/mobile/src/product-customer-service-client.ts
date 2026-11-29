import {authorizedFetch} from './api';
import {Request} from './product-client';
import {id, query, Row} from './product-model';

/** Existing server contracts. No client field grants ownership or closes a case. */
export function createCustomerServiceClient(request: Request = authorizedFetch) {
  const get = <T = Row>(path: string, signal?: AbortSignal) => request<T>(path, {signal, cache: 'no-store'});
  const post = (path: string, body: Row) => request<Row>(path, {method: 'POST', body: JSON.stringify(body)});
  const cases = '/customer-service/cases', admin = '/customer-service/admin/cases';
  const org = (organizationId: string) => '/organizations/' + id(organizationId) + '/requests';
  const privacy = '/privacy/grievances';
  const quality = (organizationId: string) => '/organizations/' + id(organizationId) + '/provider-quality';
  return {
    mine: (signal?: AbortSignal) => get<Row[]>(cases + '/mine', signal),
    create: (body: Row) => post(cases, body),
    reply: (caseId: string, message: string) => post(cases + '/' + id(caseId) + '/replies', {message}),
    respond: (caseId: string, body: Row) => post(cases + '/' + id(caseId) + '/resolution-response', body),
    organizations: (signal?: AbortSignal) => get<Row[]>('/organizations/mine', signal),
    organizationCases: (organizationId: string, page: number, signal?: AbortSignal) => get(org(organizationId) + query({page, pageSize: 20}), signal),
    organizationCase: (organizationId: string, caseId: string, signal?: AbortSignal) => get(org(organizationId) + '/' + id(caseId), signal),
    createOrganizationCase: (organizationId: string, body: Row) => post(org(organizationId), body),
    replyOrganization: (organizationId: string, caseId: string, message: string) => post(org(organizationId) + '/' + id(caseId) + '/replies', {message}),
    respondOrganization: (organizationId: string, caseId: string, body: Row) => post(org(organizationId) + '/' + id(caseId) + '/resolution-response', body),
    inbox: (page: number, signal?: AbortSignal) => get(admin + query({page, pageSize: 20}), signal),
    assignees: (signal?: AbortSignal) => get<Row[]>(admin + '/assignees', signal),
    review: (caseId: string, signal?: AbortSignal) => get(admin + '/' + id(caseId), signal),
    act: (caseId: string, action: 'ASSIGN' | 'WAIT' | 'ESCALATE' | 'RESOLVE', body: Row) => post(admin + '/' + id(caseId) + '/' + action.toLowerCase(), body),
    grievances: (page: number, signal?: AbortSignal) => get(privacy + query({page}), signal),
    submitGrievance: (body: Row) => post(privacy, body),
    appealGrievance: (caseId: string, reason: string) => post(privacy + '/' + id(caseId) + '/appeal', {reason}),
    actGrievance: (caseId: string, body: Row) => post(privacy + '/' + id(caseId) + '/actions', body),
    erasureOptions: (caseId: string, signal?: AbortSignal) => get(privacy + '/' + id(caseId) + '/erasure-options', signal),
    executeErasure: (caseId: string, body: Row) => post(privacy + '/' + id(caseId) + '/erasure', body),
    hold: (caseId: string, body: Row) => post(privacy + '/' + id(caseId) + '/retention-holds', body),
    releaseHold: (caseId: string, holdId: string, reason: string) => post(privacy + '/' + id(caseId) + '/retention-holds/' + id(holdId) + '/release', {reason}),
    retention: (signal?: AbortSignal) => get('/privacy/retention-activation', signal),
    activateRetention: (source: Row) => post('/privacy/retention-activation', {source}),
    prepareRetentionTemplates: () => post('/privacy/retention-templates', {confirmed: true}),
    bindDisposition: (source: Row) => post('/privacy/retention-dispositions', {source}),
    quality: (organizationId: string, caseId: string, signal?: AbortSignal) => get(quality(organizationId) + '/' + id(caseId), signal),
    observeQuality: (organizationId: string, tripId: string, reason: string) => post(quality(organizationId) + '/observations', {tripId, reason}),
    appealQuality: (organizationId: string, caseId: string, reason: string) => post(quality(organizationId) + '/' + id(caseId) + '/appeals', {reason}),
    decideQuality: (organizationId: string, caseId: string, body: Row) => post(quality(organizationId) + '/' + id(caseId) + '/decision', body),
  };
}
export const customerServiceApi = createCustomerServiceClient();
