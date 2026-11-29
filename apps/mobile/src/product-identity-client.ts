import {authorizedFetch} from './api';
import type {Request} from './product-client';
import {id, query, Row} from './product-model';

export const selfServiceRoles = ['DIVER', 'INSTRUCTOR', 'DIVE_CENTER', 'BOAT_OWNER', 'STAFF', 'ORGANIZATION'] as const;
export type SelfServiceRole = typeof selfServiceRoles[number];
export type ActivationOutcome = 'APPROVED' | 'REJECTED' | 'MORE_INFORMATION_REQUIRED';
/** Actor identity and all grants remain the server's responsibility. */
export function createIdentityClient(request: Request = authorizedFetch) {
  const get = <T>(path: string, signal?: AbortSignal) => request<T>(path, {signal});
  const post = <T = Row>(path: string, body?: unknown, method = 'POST') => request<T>(path, {method, ...(body === undefined ? {} : {body: JSON.stringify(body)})});
  return {
    activationRequests: (signal?: AbortSignal) => get<Row[]>('/activation-requests/mine', signal),
    requestActivation: (role: SelfServiceRole) => post('/activation-requests', {role}),
    resubmitActivation: (requestId: string) => post('/activation-requests/' + id(requestId) + '/resubmit'),
    activationQueue: (signal?: AbortSignal) => get<Row[]>('/activation-requests/review-queue', signal),
    decideActivation: (requestId: string, outcome: ActivationOutcome, reason: string) => post('/activation-requests/' + id(requestId) + '/decision', {outcome, reason}),
    accounts: (search = '', cursor = '', signal?: AbortSignal) => get<Row>('/admin/accounts' + query({search, cursor}), signal),
    setAccountStatus: (accountId: string, status: 'ACTIVE' | 'SUSPENDED', reason: string, expectedUpdatedAt: string) => post('/admin/accounts/' + id(accountId) + '/status', {status, reason, expectedUpdatedAt, reviewed: true}, 'PATCH'),
  };
}
export const identityApi = createIdentityClient();
