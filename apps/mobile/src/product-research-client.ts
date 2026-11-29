import {authorizedFetch} from './api';
import {Request} from './product-client';
import {id, query, Row} from './product-model';
export function createResearchClient(request: Request = authorizedFetch) {
  const base = '/admin/research-initiatives', record = (value: string) => base + '/' + id(value);
  const read = (path: string, signal?: AbortSignal) => request<Row>(path, {signal, cache: 'no-store'}), write = (path: string, body: Row) => request<Row>(path, {method: 'POST', body: JSON.stringify(body)});
  return {
    list: (before?: string, signal?: AbortSignal) => read(base + query({before}), signal),
    create: (body: Row) => write(base, body),
    detail: (value: string, signal?: AbortSignal) => read(record(value), signal),
    revise: (value: string, body: Row) => write(record(value) + '/revise', body),
    candidates: (value: string, before?: string, signal?: AbortSignal) => read(record(value) + '/review/candidates' + query({before}), signal),
    assignmentPreview: (value: string, body: Row) => write(record(value) + '/review/preview', body),
    assign: (value: string, body: Row) => write(record(value) + '/review/assign', body),
    revoke: (value: string, body: Row) => write(record(value) + '/review/revoke', body),
    transitionPreview: (value: string, body: Row) => write(record(value) + '/transitions/preview', body),
    transition: (value: string, body: Row) => write(record(value) + '/transitions', body),
    inbox: (before?: string, signal?: AbortSignal) => read('/research-reviews/inbox' + query({before}), signal),
    review: (value: string, signal?: AbortSignal) => read('/research-reviews/' + id(value), signal),
    decide: (value: string, body: Row) => write('/research-reviews/' + id(value) + '/decisions', body),
  };
}
export const researchApi = createResearchClient();
