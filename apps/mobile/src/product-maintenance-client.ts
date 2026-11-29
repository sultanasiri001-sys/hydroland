import {authorizedFetch} from './api';
import {Request} from './product-client';
import {id, Row} from './product-model';

export function createMaintenanceClient(request: Request = authorizedFetch) {
  const get = <T = Row>(path: string, signal?: AbortSignal) => request<T>(path, {signal, cache: 'no-store'});
  const post = (path: string, body: Row) => request<Row>(path, {method: 'POST', body: JSON.stringify(body)});
  const base = (organizationId: string) => '/organizations/' + id(organizationId) + '/maintenance';
  return {
    organizations: (signal?: AbortSignal) => get<Row[]>('/maintenance/organizations', signal),
    workspace: (organizationId: string, signal?: AbortSignal) => get(base(organizationId) + '/workspace', signal),
    detail: (organizationId: string, workOrderId: string, signal?: AbortSignal) => get(base(organizationId) + '/orders/' + id(workOrderId), signal),
    create: (organizationId: string, body: Row) => post(base(organizationId) + '/orders', body),
    action: (organizationId: string, workOrderId: string, action: string, body: Row) => post(base(organizationId) + '/orders/' + id(workOrderId) + '/' + id(action), body),
    plan: (organizationId: string, body: Row) => post(base(organizationId) + '/plans', body),
    planState: (organizationId: string, planId: string, body: Row) => post(base(organizationId) + '/plans/' + id(planId) + '/state', body),
  };
}
export const maintenanceApi = createMaintenanceClient();
