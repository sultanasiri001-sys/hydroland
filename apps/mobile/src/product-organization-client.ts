import {authorizedFetch} from './api';
import {Request} from './product-client';
import {id, query, Row} from './product-model';
export function createOrganizationClient(request: Request = authorizedFetch) {
  const get = <T = Row>(path: string, signal?: AbortSignal) => request<T>(path, {signal});
  const send = (path: string, body?: Row, method = 'POST') => request<Row>(path, {method, ...(body === undefined ? {} : {body: JSON.stringify(body)})});
  const org = (organizationId: string) => '/organizations/' + id(organizationId);
  return {
    mine: (signal?: AbortSignal) => get<Row[]>('/organizations/mine', signal),
    reviewQueue: (signal?: AbortSignal) => get<Row[]>('/organizations', signal),
    review: (organizationId: string, body: {outcome: string; reason: string}) => send(org(organizationId) + '/decision', body),
    create: (body: Row) => send('/organizations', body),
    update: (organizationId: string, body: Row) => send(org(organizationId), body, 'PATCH'),
    members: (organizationId: string, signal?: AbortSignal) => get<Row[]>(org(organizationId) + '/members', signal),
    invite: (organizationId: string, email: string, role: string) => send(org(organizationId) + '/members', {email, role}),
    respond: (organizationId: string, accept: boolean, expectedUpdatedAt: string) => send(org(organizationId) + '/membership-response', {accept, expectedUpdatedAt}),
    financialProfile: (organizationId: string, signal?: AbortSignal) => get(org(organizationId) + '/financial-profile', signal),
    saveFinancialProfile: (organizationId: string, body: Row) => send(org(organizationId) + '/financial-profile', body, 'PATCH'),
    bookings: (organizationId: string, page: number, signal?: AbortSignal) => get(org(organizationId) + '/bookings' + query({page}), signal),
    createBooking: (organizationId: string, body: {tripId: string; seats: number; requestKey: string; participantNames?: string[]}) => send(org(organizationId) + '/bookings', body),
    booking: (organizationId: string, bookingId: string, signal?: AbortSignal) => get(org(organizationId) + '/bookings/' + id(bookingId), signal),
    cancelBooking: (organizationId: string, bookingId: string, body: {requestId: string; expectedState: string; reason: string}) => send(org(organizationId) + '/bookings/' + id(bookingId) + '/cancel', body),
    participant: (organizationId: string, bookingId: string, participantId: string, body: {expectedUpdatedAt: string; fullName: string; certificationTitle: string | null}) => send(org(organizationId) + '/bookings/' + id(bookingId) + '/participants/' + id(participantId), body, 'PATCH'),
    quote: (organizationId: string, bookingId: string, signal?: AbortSignal) => get(org(organizationId) + '/bookings/' + id(bookingId) + '/prepayment/quote', signal),
    checkout: (organizationId: string, bookingId: string, body: {requestId: string; quoteHash: string; policyVersion: string}) => send(org(organizationId) + '/bookings/' + id(bookingId) + '/prepayment', body),
    refreshPayment: (organizationId: string, bookingId: string) => send(org(organizationId) + '/bookings/' + id(bookingId) + '/prepayment/refresh'),
    procurement: (organizationId: string, signal?: AbortSignal) => get(org(organizationId) + '/procurement/workspace', signal),
    procurementOrder: (organizationId: string, orderId: string, signal?: AbortSignal) => get(org(organizationId) + '/procurement/orders/' + id(orderId), signal),
    createProcurement: (organizationId: string, body: Row) => send(org(organizationId) + '/procurement/orders', body),
    procurementAction: (organizationId: string, orderId: string, action: 'recommend' | 'approve' | 'invoice' | 'receipts' | 'receipt-acceptance' | 'settlement/prepare' | 'settlement/approve' | 'settlement/confirm' | 'cancel' | 'reverse' | 'recovery/prepare' | 'recovery/approve' | 'recovery/confirm' | 'acceptance', body: Row) => send(org(organizationId) + '/procurement/orders/' + id(orderId) + '/' + action, body),
    installProcurement: (organizationId: string) => send(org(organizationId) + '/procurement/templates/install', {}),
    mandate: (organizationId: string, documentId: string, signal?: AbortSignal) => get(org(organizationId) + '/booking-payment-mandates/' + id(documentId), signal),
    approveMandate: (organizationId: string, documentId: string, body: {expectedVersion: number; expectedContentHash: string}) => send(org(organizationId) + '/booking-payment-mandates/' + id(documentId) + '/approve', body),
    documents: (organizationId: string, signal?: AbortSignal) => get<Row[]>('/documents/organizations/' + id(organizationId) + '/list', signal),
    createDocument: (body: Row) => send('/documents', body),
    attachDocument: (documentId: string, body: {filename: string; mimeType: string; base64: string}) => send('/documents/' + id(documentId) + '/attachments', body),
  };
}
export const organizationApi = createOrganizationClient();
