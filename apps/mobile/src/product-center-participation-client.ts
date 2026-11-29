import {authorizedBinaryFetch, authorizedFetch} from './api';
import {Request} from './product-client';
import {id, query, Row} from './product-model';
export function createParticipationClient(request: Request = authorizedFetch) {
  const get = (path: string, signal?: AbortSignal) => request<Row>(path, {signal});
  const post = (path: string, body: Row) => request<Row>(path, {method: 'POST', body: JSON.stringify(body)});
  return {
    workspace: (signal?: AbortSignal) => get('/participation/workspace', signal),
    account: (organizationId: string, email: string) => get('/participation/accounts' + query({organizationId, email})),
    createCase: (body: Row) => post('/participation/cases', body),
    case: (caseId: string, signal?: AbortSignal) => get('/participation/cases/' + id(caseId), signal),
    act: (caseId: string, body: Row) => post('/participation/cases/' + id(caseId) + '/actions', body),
    createSource: (body: Row) => post('/participation/sources', body),
    source: (sourceId: string, signal?: AbortSignal) => get('/participation/sources/' + id(sourceId), signal),
    sourceAction: (sourceId: string, body: Row) => post('/participation/sources/' + id(sourceId) + '/actions', body),
    attachment: (sourceId: string, attachmentId: string) => authorizedBinaryFetch('/participation/sources/' + id(sourceId) + '/attachments/' + id(attachmentId)),
  };
}
export const participationApi = createParticipationClient();
