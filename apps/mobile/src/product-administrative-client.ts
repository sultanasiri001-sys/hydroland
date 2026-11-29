import {authorizedFetch} from './api';
import {Request} from './product-client';
import {id, query, Row} from './product-model';
export function createAdministrativeClient(request: Request = authorizedFetch) {
  const base = '/administrative-affairs', record = (value: string) => base + '/records/' + id(value), routing = (value: string) => base + '/routings/' + id(value);
  const read = <T = Row>(path: string, signal?: AbortSignal) => request<T>(path, {signal, cache: 'no-store'}), write = (path: string, method: 'POST' | 'PATCH', body?: Row) => request<Row>(path, {method, ...(body ? {body: JSON.stringify(body)} : {})});
  return {
    units: (organizationId: string, signal?: AbortSignal) => read<Row[]>(base + '/units' + query({organizationId}), signal),
    records: (organizationId: string, q = '', status?: string, signal?: AbortSignal) => read<Row[]>(base + '/records' + query({organizationId, q, status}), signal),
    record: (recordId: string, signal?: AbortSignal) => read(record(recordId), signal),
    create: (body: Row) => write(base + '/records', 'POST', body),
    register: (recordId: string) => write(record(recordId) + '/register', 'PATCH'),
    archive: (recordId: string) => write(record(recordId) + '/archive', 'PATCH'),
    route: (recordId: string, toUnitId: string) => write(record(recordId) + '/routings', 'POST', {toUnitId}),
    members: (organizationId: string, signal?: AbortSignal) => read<Row[]>('/organizations/' + id(organizationId) + '/members', signal),
    assign: (routingId: string, assigneeAccountId: string) => write(routing(routingId) + '/assign', 'PATCH', {assigneeAccountId}),
    reply: (routingId: string, replyText: string) => write(routing(routingId) + '/reply', 'POST', {replyText}),
    decide: (routingId: string, decision: 'APPROVE' | 'REJECT') => write(routing(routingId) + '/decision', 'PATCH', {decision}),
    deliver: (routingId: string) => write(routing(routingId) + '/deliver', 'PATCH'),
    schedule: (body: Row) => write(base + '/meetings', 'POST', body),
    resources: (signal?: AbortSignal) => read<Row[]>('/trips/admin/calendar/resources', signal),
  };
}
export const administrativeApi = createAdministrativeClient();
