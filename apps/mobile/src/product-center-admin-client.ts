import {authorizedFetch} from './api';
import {Request} from './product-client';
import {id, query, Row} from './product-model';
export function createCenterAdminClient(request: Request = authorizedFetch) {
  const get = <T = Row>(path: string, signal?: AbortSignal) => request<T>(path, {signal});
  const send = (path: string, body: Row, method = 'POST') => request<Row>(path, {method, body: JSON.stringify(body)});
  return {
    trips: (signal?: AbortSignal) => get<Row[]>('/trips/admin', signal),
    createTrip: (body: Row) => {const {requestId: _requestId, ...fields} = body; return send('/trips/admin', {...fields, status: 'DRAFT'});},
    price: (tripId: string, pricePerSeatMinor: number) => send('/trips/admin/' + id(tripId) + '/price', {pricePerSeatMinor}, 'PATCH'),
    location: (tripId: string, body: Row) => send('/trips/admin/' + id(tripId) + '/location', body, 'PATCH'),
    lifecycle: (tripId: string, signal?: AbortSignal) => get('/trips/admin/' + id(tripId) + '/lifecycle', signal),
    tripAction: (tripId: string, body: Row) => {const {action, ...fields} = body; if (action === 'COMPLETE') return send('/trips/admin/' + id(tripId) + '/complete', fields); const status = action === 'PUBLISH' || action === 'REOPEN' ? 'OPEN' : action === 'CLOSE' ? 'CLOSED' : action === 'CANCEL' ? 'CANCELLED' : null; if (!status) throw new Error('Unknown trip action.'); return send('/trips/admin/' + id(tripId) + '/status', {...fields, status}, 'PATCH');},
    bookings: (tripId: string, signal?: AbortSignal) => get<Row[]>('/trips/admin/' + id(tripId) + '/bookings', signal),
    bookingAction: (tripId: string, bookingId: string, action: string) => {if (!['confirm', 'cancel'].includes(action)) throw new Error('Unknown booking action.'); return send('/trips/admin/' + id(tripId) + '/bookings/' + id(bookingId) + '/' + action, {}, 'PATCH');},
    clearance: (tripId: string, reason: string) => send('/trips/admin/' + id(tripId) + '/operational-clearance', {reason}),
    calendar: (from: string, to: string, signal?: AbortSignal) => get<Row[]>('/trips/admin/calendar' + query({from, to}), signal),
    resources: (signal?: AbortSignal) => get<Row[]>('/trips/admin/calendar/resources', signal),
    createResource: (body: Row) => send('/trips/admin/calendar/resources', body),
    resourceStatus: (resourceId: string, active: boolean) => send('/trips/admin/calendar/resources/' + id(resourceId) + '/status', {active}, 'PATCH'),
    allocations: (tripId: string, signal?: AbortSignal) => get<Row[]>('/trips/admin/calendar/' + id(tripId) + '/allocations', signal),
    allocate: (tripId: string, resourceIds: string[]) => send('/trips/admin/calendar/' + id(tripId) + '/allocations', {resourceIds}),
    weather: (tripId: string, signal?: AbortSignal) => get('/trips/admin/weather-gate/trips/' + id(tripId), signal),
    refreshWeather: (tripId: string) => send('/trips/admin/weather-gate/trips/' + id(tripId) + '/refresh', {}),
    decideWeather: (tripId: string, body: Row) => send('/trips/admin/weather-gate/trips/' + id(tripId) + '/decision', body),
    weatherSettings: (signal?: AbortSignal) => get('/trips/admin/weather-gate', signal),
    configureWeather: (body: Row) => send('/trips/admin/weather-gate', body, 'PATCH'),
    safety: (tripId: string, signal?: AbortSignal) => get<Row[]>('/trips/' + id(tripId) + '/safety/history', signal),
    assessSafety: (tripId: string, body: Row) => send('/trips/' + id(tripId) + '/safety', body),
    decideSafety: (tripId: string, checklistId: string, body: Row) => send('/trips/' + id(tripId) + '/safety/checklists/' + id(checklistId) + '/decision', body, 'PATCH'),
    publicTrips: (signal?: AbortSignal) => get<Row[]>('/trips', signal),
    accounts: (search: string, cursor?: string, signal?: AbortSignal) => get('/admin/accounts' + query({search, cursor}), signal),
  };
}
export const centerAdminApi = createCenterAdminClient();
