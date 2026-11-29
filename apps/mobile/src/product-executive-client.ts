import {authorizedFetch} from './api';
import {Request} from './product-client';
import {id, query, Row} from './product-model';
export function createExecutiveClient(request: Request = authorizedFetch) {
  const org = (value: string) => '/executive-decisions/organizations/' + id(value), doc = (organizationId: string, documentId: string) => org(organizationId) + '/documents/' + id(documentId);
  const read = (path: string, signal?: AbortSignal) => request<Row>(path, {signal, cache: 'no-store'}), write = (path: string, body: Row) => request<Row>(path, {method: 'POST', body: JSON.stringify(body)});
  return {
    inbox: (cursor?: string, signal?: AbortSignal) => read('/executive-decisions/inbox' + query({cursor}), signal),
    candidates: (organizationId: string, department: string, signal?: AbortSignal) => read(org(organizationId) + '/candidates' + query({department}), signal),
    source: (organizationId: string, documentId: string, signal?: AbortSignal) => read(doc(organizationId, documentId) + '/source', signal),
    issue: (organizationId: string, documentId: string, body: Row) => write(doc(organizationId, documentId) + '/issue', body),
    detail: (organizationId: string, documentId: string, signal?: AbortSignal) => read(doc(organizationId, documentId), signal),
    transition: (organizationId: string, documentId: string, body: Row) => write(doc(organizationId, documentId) + '/transitions', body),
  };
}
export const executiveApi = createExecutiveClient();
