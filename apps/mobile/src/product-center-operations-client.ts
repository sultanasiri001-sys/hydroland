import {authorizedFetch} from './api';
import {Request} from './product-client';
import {id, query, Row} from './product-model';
export function createCenterOperationsClient(request: Request = authorizedFetch) {
  const get = <T = Row>(path: string, signal?: AbortSignal) => request<T>(path, {signal});
  const send = (path: string, body: Row, method = 'POST') => request<Row>(path, {method, body: JSON.stringify(body)});
  return {
    overview: (signal?: AbortSignal) => get('/center/me/overview', signal),
    trips: (signal?: AbortSignal) => get<Row[]>('/center/me/trips', signal),
    vessels: (signal?: AbortSignal) => get<Row[]>('/center/me/trip-vessels', signal),
    saveTrip: (body: Row, tripId?: string) => send('/center/me/trips' + (tripId ? '/' + id(tripId) : ''), body, tripId ? 'PATCH' : 'POST'),
    publishTrip: (tripId: string, body: Row) => send('/center/me/trips/' + id(tripId) + '/publish', body),
    deleteTrip: (tripId: string, expectedUpdatedAt: string) => send('/center/me/trips/' + id(tripId), {expectedUpdatedAt}, 'DELETE'),
    lifecycle: (tripId: string, signal?: AbortSignal) => get('/center/me/trips/' + id(tripId) + '/lifecycle', signal),
    tripAction: (tripId: string, body: Row) => send('/center/me/trips/' + id(tripId) + '/actions', body),
    returnRoster: (tripId: string, signal?: AbortSignal) => get('/trips/return-accountability/' + id(tripId), signal),
    saveReturn: (tripId: string, body: Row) => send('/trips/return-accountability/' + id(tripId), body),
    bookings: (filter: {page?: number; q?: string; status?: string; tripId?: string}, signal?: AbortSignal) => get('/center/me/bookings' + query(filter), signal),
    booking: (bookingId: string, signal?: AbortSignal) => get('/center/me/bookings/' + id(bookingId), signal),
    bookingAction: (bookingId: string, body: Row) => send('/center/me/bookings/' + id(bookingId) + '/actions', body),
    team: (signal?: AbortSignal) => get<Row[]>('/center/me/team', signal),
    invite: (body: {email: string; role: string}) => send('/center/me/team/invitations', body),
    cancelInvitation: (membershipId: string, expectedUpdatedAt: string) => send('/center/me/team/' + id(membershipId) + '/cancel-invitation', {expectedUpdatedAt}),
    manageMember: (membershipId: string, body: Row) => send('/center/me/team/' + id(membershipId), body, 'PATCH'),
    professionals: (signal?: AbortSignal) => get<Row[]>('/center/me/professionals', signal),
    compensation: (accountId: string, signal?: AbortSignal) => get('/center/me/professionals/' + id(accountId) + '/compensation', signal),
    saveCompensation: (accountId: string, body: Row) => send('/center/me/professionals/' + id(accountId) + '/compensation', body, 'PATCH'),
    customers: (filter: {page?: number; q?: string; source?: string}, signal?: AbortSignal) => get('/center/me/customers' + query(filter), signal),
    customer: (customerId: string, filter: {bookingsPage: number; trainingPage: number}, signal?: AbortSignal) => get('/center/me/customers/' + id(customerId) + query(filter), signal),
    safety: (filter: {checklistPage?: number; incidentPage?: number; decision?: string; status?: string; severity?: string; q?: string}, signal?: AbortSignal) => get('/center/me/safety' + query(filter), signal),
    safetyTrips: (page: number, signal?: AbortSignal) => get('/center/me/safety/trips' + query({page}), signal),
    safetyTrip: (tripId: string, signal?: AbortSignal) => get('/center/me/safety/trips/' + id(tripId), signal),
    safetyRecord: (kind: 'checklists' | 'incidents', recordId: string, signal?: AbortSignal) => get('/center/me/safety/' + kind + '/' + id(recordId), signal),
    safetySubmit: (kind: 'checklists' | 'incidents', tripId: string, body: Row) => send('/center/me/safety/trips/' + id(tripId) + '/' + kind, body),
    crewWorkspace: (tripId?: string, signal?: AbortSignal) => get('/trips/crew/assignments/workspace' + query({tripId}), signal),
    crewMine: (signal?: AbortSignal) => get<Row[]>('/trips/crew/assignments/mine', signal),
    proposeCrew: (tripId: string, body: Row) => send('/trips/crew/assignments/trips/' + id(tripId) + '/proposals', body),
    crewCommand: (assignmentId: string, body: Row) => send('/trips/crew/assignments/' + id(assignmentId) + '/commands', body),
    crewRespond: (assignmentId: string, body: Row) => send('/trips/crew/assignments/' + id(assignmentId) + '/respond', body, 'PATCH'),
    prepareCrewTemplate: () => send('/trips/crew/assignments/qualification-template', {confirmed: true}),
  };
}
export const centerOperationsApi = createCenterOperationsClient();
