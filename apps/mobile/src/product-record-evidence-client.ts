import {authorizedFetch} from './api';
import {Request} from './product-client';
import {id, query, Row} from './product-model';
export function createRecordEvidenceClient(request: Request = authorizedFetch) {
  const base = '/admin/operational-evidence', read = (path: string, signal?: AbortSignal) => request<Row>(path, {signal, cache: 'no-store'}), write = (path: string, body: Row) => request<Row>(path, {method: 'POST', body: JSON.stringify(body)});
  return {
    list: (kind: string, status?: string, cursor?: string, signal?: AbortSignal) => read(base + query({kind, status, cursor}), signal),
    detail: (evidenceId: string, signal?: AbortSignal) => read(base + '/' + id(evidenceId), signal),
    create: (body: Row) => write(base, body),
    transition: (evidenceId: string, action: 'record' | 'archive', body: Row) => write(base + '/' + id(evidenceId) + '/' + action, body),
    references: (type: 'document' | 'record' | 'retention', kind: string, search: string, cursor?: string, subjectId?: string, signal?: AbortSignal) => read(base + '/references' + query({type, kind, query: search, cursor, subjectId}), signal),
  };
}
export const recordEvidenceApi = createRecordEvidenceClient();
