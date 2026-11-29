import {authorizedFetch} from './api';
import {Request} from './product-client';
import {id, query, Row} from './product-model';

export function createContractLibraryClient(request: Request = authorizedFetch) {
  const base = '/contracts/library', item = (value: string) => base + '/' + id(value);
  const read = (path: string, signal?: AbortSignal) => request<Row>(path, {signal, cache: 'no-store'}), write = (path: string, body: Row) => request<Row>(path, {method: 'POST', body: JSON.stringify(body)});
  return {
    workspace: (signal?: AbortSignal) => read(base + '/workspace', signal),
    list: (filters: {q?: string; category?: string; state?: string} = {}, signal?: AbortSignal) => read(base + query(filters), signal),
    get: (value: string, signal?: AbortSignal) => read(item(value), signal),
    history: (value: string, signal?: AbortSignal) => read(item(value) + '/history', signal),
    events: (value: string, signal?: AbortSignal) => read(item(value) + '/events', signal),
    initialize: () => write(base + '/initialize', {reviewed: true}),
    ownerResponsibility: (body: Row) => write(base + '/owner-responsibility', body),
    revise: (value: string, body: Row, copy = false) => write(item(value) + (copy ? '/copy' : '/revise'), body),
    decision: (value: string, body: Row) => write(item(value) + '/decision', body),
  };
}
export function createCooperationClient(request: Request = authorizedFetch) {
  const base = '/contracts/cooperation', item = (value: string) => base + '/' + id(value);
  const read = (path: string, signal?: AbortSignal) => request<Row>(path, {signal, cache: 'no-store'});
  return {
    workspace: (signal?: AbortSignal) => read(base + '/workspace', signal),
    list: (cursor?: string, signal?: AbortSignal) => read(base + query({cursor}), signal),
    get: (value: string, signal?: AbortSignal) => read(item(value), signal),
    create: (body: Row) => request<Row>(base, {method: 'POST', body: JSON.stringify(body)}),
    mutate: (value: string, action: 'fields' | 'sync' | 'issue' | 'sign' | 'decision', body: Row) => request<Row>(item(value) + '/' + action, {method: action === 'fields' ? 'PUT' : 'POST', body: JSON.stringify(body)}),
  };
}
export function createLegalContractsClient(request: Request = authorizedFetch) {
  const base = '/legal/contracts', org = (value: string) => base + '/organizations/' + id(value), item = (organizationId: string, value: string) => org(organizationId) + '/records/' + id(value);
  const read = (path: string, signal?: AbortSignal) => request<Row>(path, {signal, cache: 'no-store'}), write = (path: string, body?: Row) => request<Row>(path, {method: 'POST', ...(body ? {body: JSON.stringify(body)} : {})});
  return {
    workspaces: (signal?: AbortSignal) => read(base + '/workspaces', signal),
    workspace: (organizationId: string, signal?: AbortSignal) => read(org(organizationId) + '/workspace', signal),
    install: (organizationId: string) => write(org(organizationId) + '/templates/install'),
    get: (organizationId: string, value: string, signal?: AbortSignal) => read(item(organizationId, value), signal),
    register: (organizationId: string, body: Row) => write(org(organizationId) + '/records', body),
    action: (organizationId: string, value: string, body: Row) => write(item(organizationId, value) + '/actions', body),
  };
}
export const libraryApi = createContractLibraryClient(), cooperationApi = createCooperationClient(), legalApi = createLegalContractsClient();
