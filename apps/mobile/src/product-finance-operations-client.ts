import {ApiError, authorizedBinaryFetch, authorizedFetch} from './api';
import {Request} from './product-client';
import {id, query, Row, rows, text} from './product-model';

export type TransferKind = 'service' | 'commerce';
export type RefundKind = 'TRIP' | 'RENTAL' | 'COURSE' | 'GOODS';
export function createFinanceOperationsClient(request: Request = authorizedFetch, binary = authorizedBinaryFetch) {
  const get = <T = Row>(path: string, signal?: AbortSignal) => request<T>(path, {signal});
  const post = (path: string, body: Row = {}) => request<Row>(path, {method: 'POST', body: JSON.stringify(body)});
  const center = (key: string) => '/finance/centers/' + id(key);
  const source = (centerId: string, type: string, sourceId: string) => center(centerId) + '/commerce-sources/' + id(type) + '/' + id(sourceId);
  const transfer = (centerId: string, kind: TransferKind) => center(centerId) + '/' + kind + '-transfers';
  return {
    async centers(ownerCandidate: boolean, signal?: AbortSignal) {
      const own = await get<Row[]>('/finance/mine/centers', signal);
      if (!Array.isArray(own)) throw new Error('Invalid finance center response.');
      let owned: Row[] = [], owner = false;
      if (ownerCandidate) {
        try {const value = await get('/finance/owner/commerce-centers', signal); owned = rows(value, ['centers']); owner = true;}
        catch (error) {if (!(error instanceof ApiError) || error.status !== 403) throw error;}
      }
      const result = new Map<string, Row>();
      for (const row of own) result.set(text(row.id), {...row, accountant: true, owner: false});
      for (const row of owned) result.set(text(row.id), {...row, accountant: result.has(text(row.id)), owner: true});
      return {owner, centers: [...result.values()]};
    },
    executeRefund(kind: RefundKind, sourceId: string, requestId: string, financeEntryId: string, idempotencyKey: string) {
      if (kind === 'TRIP') return post('/payments/refund-operations', {paymentId: sourceId, requestAuditEventId: requestId, financeEntryId, idempotencyKey});
      if (kind === 'RENTAL') return post('/payments/rentals/' + id(sourceId) + '/refund-operations', {requestId, financeEntryId, idempotencyKey});
      return post('/payments/' + (kind === 'COURSE' ? 'courses/cancellations/' : 'goods/returns/') + id(requestId) + '/refund', {financeEntryId});
    },
    reconcileRefund(kind: 'TRIP' | 'RENTAL', sourceId: string, operationId: string) {
      return post(kind === 'TRIP' ? '/payments/refund-operations/' + id(operationId) + '/reconcile' : '/payments/rentals/' + id(sourceId) + '/refund-operations/' + id(operationId) + '/reconcile');
    },
    cancelRentalReservation: (rentalId: string, operationId: string, reason: string) => post('/payments/rentals/' + id(rentalId) + '/refund-operations/' + id(operationId) + '/cancel-reservation', {reason}),
    grant: (body: Row) => post('/payments/refund-operations/financial-grants', body),
    revokeGrant: (grantId: string) => post('/payments/refund-operations/financial-grants/' + id(grantId) + '/revoke'),
    transfers: (centerId: string, kind: TransferKind, signal?: AbortSignal) => get(transfer(centerId, kind), signal),
    submitTransfer: (centerId: string, kind: TransferKind, body: Row) => post(transfer(centerId, kind), body),
    reviewTransfer: (centerId: string, kind: TransferKind, transferId: string, body: Row) => post(transfer(centerId, kind) + '/' + id(transferId) + '/review', body),
    transferDocument: (centerId: string, kind: TransferKind, transferId: string, document: 'transfer' | 'receipt') => binary(transfer(centerId, kind) + '/' + id(transferId) + '/document' + query({kind: document})),
    catalog: (centerId: string, signal?: AbortSignal) => get(center(centerId) + '/commerce-sources', signal),
    source: (centerId: string, type: string, sourceId: string, signal?: AbortSignal) => get(source(centerId, type, sourceId), signal),
    finalize: (centerId: string, type: string, sourceId: string, body: Row) => post(source(centerId, type, sourceId) + '/invoice-finalization', body),
    allocate: (centerId: string, type: string, sourceId: string, body: Row) => post(source(centerId, type, sourceId) + '/allocation', body),
    revokeAllocation: (centerId: string, type: string, sourceId: string, body: Row) => post(source(centerId, type, sourceId) + '/allocation/revoke', body),
    prepare: (centerId: string, type: string, sourceId: string, body: Row) => post(source(centerId, type, sourceId) + '/prepare', body),
    trip: (centerId: string, organizationId: string, bookingId: string, owner: boolean, signal?: AbortSignal) => get(owner ? '/finance/owner/organizations/' + id(organizationId) + '/service-entitlements/trips/' + id(bookingId) : center(centerId) + '/service-entitlements/trips/' + id(bookingId), signal),
    allocateTrip: (organizationId: string, bookingId: string, body: Row) => post('/finance/owner/organizations/' + id(organizationId) + '/service-entitlements/trips/' + id(bookingId) + '/allocation', body),
    revokeTrip: (organizationId: string, bookingId: string, body: Row) => post('/finance/owner/organizations/' + id(organizationId) + '/service-entitlements/trips/' + id(bookingId) + '/allocation/revoke', body),
    prepareTrip: (centerId: string, bookingId: string, body: Row) => post(center(centerId) + '/service-entitlements/trips/' + id(bookingId) + '/prepare', body),
    payees: (centerId: string, signal?: AbortSignal) => get<Row[]>(center(centerId) + '/payees', signal),
    payeeBank: (centerId: string, accountId: string) => post(center(centerId) + '/payees/' + id(accountId) + '/bank'),
  };
}
export const financeOperationsApi = createFinanceOperationsClient();
