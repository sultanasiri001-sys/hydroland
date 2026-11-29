import {apiFetch, authorizedBinaryFetch, authorizedFetch} from './api';
import {Request} from './product-client';
import {id, object, query, Row} from './product-model';

export type StoreKind = 'GOODS' | 'TRIP' | 'COURSE' | 'RENTAL';
export function sourceActions(line: Row) {
  const kinds: Record<string, StoreKind> = {STORE_ORDER: 'GOODS', TRIP_BOOKING: 'TRIP', TRAINING_ENROLLMENT: 'COURSE', EQUIPMENT_RENTAL: 'RENTAL'};
  const roots: Record<string, string> = {STORE_ORDER: '/store/orders/', TRIP_BOOKING: '/payments/bookings/', TRAINING_ENROLLMENT: '/payments/courses/', EQUIPMENT_RENTAL: '/payments/rentals/'};
  if (typeof line.sourceType !== 'string' || kinds[line.sourceType] !== line.kind || !roots[line.sourceType] || typeof line.sourceId !== 'string' || line.sourceReviewRequired === true) return {} as Record<string, string>;
  const root = roots[line.sourceType] + id(line.sourceId), actions = object(line.actions);
  const expected: Record<string, string | undefined> = {quote: root + '/quote', checkout: line.kind === 'TRIP' ? '/payments' : root + '/checkout', refresh: line.kind === 'TRIP' ? typeof line.paymentId === 'string' ? '/payments/' + id(line.paymentId) + '/refresh' : undefined : root + '/refresh', cancel: line.kind === 'TRIP' ? '/trips/bookings/' + id(line.sourceId) + '/cancel' : line.kind === 'COURSE' ? root + '/cancellation' : line.kind === 'RENTAL' ? '/trips/equipment-rentals/' + id(line.sourceId) + '/mine/cancel' : undefined};
  return Object.fromEntries(Object.entries(expected).filter(([key, path]) => path !== undefined && path === actions[key])) as Record<string, string>;
}
export function createStoreClient(privateRequest: Request = authorizedFetch, publicRequest: Request = apiFetch) {
  const get = <T = Row>(path: string, signal?: AbortSignal) => privateRequest<T>(path, {signal});
  const send = (path: string, body: unknown = {}, method = 'POST') => privateRequest<Row>(path, {method, body: JSON.stringify(body)});
  const action = (line: Row, key: string) => {const path = sourceActions(line)[key]; if (!path) throw new Error('Original source action is unavailable.'); return path;};
  return {
    catalog: (kind: StoreKind, signal?: AbortSignal) => publicRequest<Row[]>(kind === 'GOODS' ? '/store/products' : kind === 'TRIP' ? '/trips' : kind === 'COURSE' ? '/store/courses' : '/store/rental-offers', {signal}),
    createUnified: (requestId: string, items: Row[]) => send('/store/unified-orders', {requestId, items}),
    orders: (signal?: AbortSignal) => get('/store/unified-orders', signal),
    order: (orderId: string, signal?: AbortSignal) => get('/store/unified-orders/' + id(orderId), signal),
    originalOrders: (signal?: AbortSignal) => get<Row[]>('/store/orders/mine', signal),
    quote: (line: Row, signal?: AbortSignal) => get(action(line, 'quote'), signal),
    checkout: (line: Row, body: Row) => send(action(line, 'checkout'), body),
    refresh: (line: Row) => send(action(line, 'refresh')),
    cancel: (line: Row) => send(action(line, 'cancel'), {}, line.kind === 'TRIP' ? 'PATCH' : 'POST'),
    preferences: (signal?: AbortSignal) => get<Row[]>('/store/preferences/mine', signal),
    preference: (productId: string, kind: 'favorite' | 'stock-alert', enabled: boolean) => send('/store/preferences/' + id(productId) + '/' + kind, {enabled}, 'PUT'),
    feedback: (productId: string, signal?: AbortSignal) => publicRequest<Row[]>('/store/products/' + id(productId) + '/feedback', {signal}),
    ownFeedback: (productId: string, signal?: AbortSignal) => get('/store/products/' + id(productId) + '/feedback/mine', signal),
    saveFeedback: (productId: string, body: Row) => send('/store/products/' + id(productId) + '/feedback', body),
    storefronts: (q = '', after = '', signal?: AbortSignal) => publicRequest<Row[]>('/store/storefronts' + query({q, after}), {signal}),
    storefront: (storeId: string, signal?: AbortSignal) => publicRequest<Row>('/store/storefronts/' + id(storeId), {signal}),
    providerCatalog: (signal?: AbortSignal) => get('/store/provider/catalog', signal),
    adminProducts: (signal?: AbortSignal) => get<Row[]>('/store/admin/products', signal),
    adminProduct: (body: Row, productId?: string) => send('/store/admin/products' + (productId ? '/' + id(productId) : ''), body, productId ? 'PATCH' : 'POST'),
    importCatalog: (mode: 'admin' | 'provider', body: Row) => send('/store/' + mode + '/catalog/import', body),
    adminOrders: (signal?: AbortSignal) => get<Row[]>('/store/admin/orders', signal),
    adminOrderStatus: (orderId: string, status: string) => send('/store/admin/orders/' + id(orderId) + '/status', {status}, 'PATCH'),
    adminFeedback: (signal?: AbortSignal) => get<Row[]>('/store/admin/feedback', signal),
    adminModerateFeedback: (feedbackId: string, body: Row) => send('/store/admin/feedback/' + id(feedbackId), body, 'PATCH'),
    activityPromotions: (signal?: AbortSignal) => get<Row[]>('/store/admin/activity-promotions', signal),
    activityPromotion: (type: string, recordId: string, body: Row) => {if (!['trip', 'course', 'rental'].includes(type)) throw new Error('Unknown activity type.'); return send('/store/admin/activity-promotions/' + type + '/' + id(recordId), body, 'PUT');},
    providerProduct: (body: Row, productId?: string) => send('/store/provider/products' + (productId ? '/' + id(productId) : ''), body, productId ? 'PATCH' : 'POST'),
    providerProductStatus: (productId: string, body: Row, remove = false) => send('/store/provider/products/' + id(productId) + (remove ? '' : '/status'), body, remove ? 'DELETE' : 'PATCH'),
    providerStorefront: (signal?: AbortSignal) => get('/store/provider/storefront', signal),
    saveStorefront: (body: Row) => send('/store/provider/storefront', body, 'PUT'),
    inventory: (signal?: AbortSignal) => get('/store/provider/inventory', signal),
    stockLocation: (body: Row) => send('/store/provider/inventory/locations', body),
    stockCount: (body: Row) => send('/store/provider/inventory/counts', body),
    stockTransfer: (body: Row) => send('/store/provider/inventory/transfers', body),
    fulfillment: (signal?: AbortSignal) => get<Row[]>('/store/provider/fulfillment', signal),
    shipment: (itemId: string, body: Row) => send('/store/provider/fulfillment/' + id(itemId), body),
    orderTracking: (orderId: string, signal?: AbortSignal) => get('/store/orders/' + id(orderId) + '/fulfillment', signal),
    delivery: (orderId: string, itemId: string, body: Row) => send('/store/orders/' + id(orderId) + '/items/' + id(itemId) + '/deliveries', body),
    returnGoods: (deliveryId: string, body: Row) => send('/store/deliveries/' + id(deliveryId) + '/returns', body),
    returns: (received: boolean, signal?: AbortSignal) => get<Row[]>('/store/provider/returns' + (received ? '?stage=received' : ''), signal),
    verifyRemedy: (returnId: string, body: Row) => send('/store/provider/returns/' + id(returnId) + '/remedy', body),
    receiveReturn: (returnId: string, receivedAt: string) => send('/store/provider/returns/' + id(returnId) + '/receipt', {receivedAt}),
    providerFeedback: (signal?: AbortSignal) => get<Row[]>('/store/provider/feedback', signal),
    moderateFeedback: (feedbackId: string, body: Row) => send('/store/provider/feedback/' + id(feedbackId), body, 'PATCH'),
    orderReport: (from: string, to: string, signal?: AbortSignal) => get('/store/provider/reports/orders' + query({from, to}), signal),
    rentals: (signal?: AbortSignal) => get<Row[]>('/trips/equipment-rentals/mine', signal),
    rental: (rentalId: string, signal?: AbortSignal) => get('/trips/equipment-rentals/' + id(rentalId) + '/mine', signal),
    extend: (rentalId: string, requestedUntil: string) => send('/trips/equipment-rentals/' + id(rentalId) + '/extension-request', {requestedUntil}),
    returnIntent: (rentalId: string) => send('/trips/equipment-rentals/' + id(rentalId) + '/return-intent'),
    cancelRental: (rentalId: string) => send('/trips/equipment-rentals/' + id(rentalId) + '/mine/cancel'),
    adminRentals: (signal?: AbortSignal) => get<Row[]>('/trips/admin/equipment-rentals', signal),
    adminRental: (rentalId: string, signal?: AbortSignal) => get('/trips/equipment-rentals/' + id(rentalId), signal),
    rentalHandover: (rentalId: string, signal?: AbortSignal) => get('/trips/admin/equipment-rentals/' + id(rentalId) + '/handover', signal),
    confirmRentalPayment: (rentalId: string) => send('/trips/admin/equipment-rentals/' + id(rentalId) + '/payment-confirmation'),
    handoverScan: (rentalId: string, body: Row) => send('/trips/admin/equipment-rentals/' + id(rentalId) + '/handover-scan', body),
    returnScan: (rentalId: string, body: Row) => send('/trips/equipment-rentals/' + id(rentalId) + '/return-scan', body),
    reviewExtension: (rentalId: string, decision: string) => send('/trips/equipment-rentals/' + id(rentalId) + '/extension-review', {decision}),
    damage: (itemId: string, signal?: AbortSignal) => get('/trips/rental-damage/items/' + id(itemId) + '/mine', signal),
    respondDamage: (damageId: string, body: Row) => send('/trips/rental-damage/' + id(damageId) + '/respond', body),
    centerDamage: (signal?: AbortSignal) => get<Row[]>('/trips/rental-damage/center', signal),
    reviewDamage: (damageId: string, body: Row) => send('/trips/rental-damage/' + id(damageId) + '/review', body),
    uploadDamage: (itemId: string, body: FormData) => privateRequest<Row>('/trips/rental-damage/items/' + id(itemId), {method: 'POST', body}),
    damageBytes: (damageId: string, signal?: AbortSignal) => authorizedBinaryFetch('/trips/rental-damage/' + id(damageId) + '/document', signal),
    rewards: (signal?: AbortSignal) => get('/rewards/mine', signal),
    rewardEntries: (signal?: AbortSignal) => get<Row[]>('/rewards/mine/entries', signal),
    offers: (centerId: string, signal?: AbortSignal) => get<Row[]>('/rewards/centers/' + id(centerId) + '/offers', signal),
    rewardQuote: (offerId: string, signal?: AbortSignal) => get('/rewards/offers/' + id(offerId) + '/quote', signal),
    pendingRewards: (offerId: string, signal?: AbortSignal) => get<Row[]>('/rewards/offers/' + id(offerId) + '/pending', signal),
    reserveReward: (offerId: string, body: Row) => send('/rewards/offers/' + id(offerId) + '/reservations', body),
    rewardPayment: (reservationId: string) => send('/rewards/reservations/' + id(reservationId) + '/payment'),
    cancelReward: (reservationId: string) => send('/rewards/reservations/' + id(reservationId) + '/cancel'),
    completeReward: (reservationId: string, financeEntryId?: string) => send('/rewards/reservations/' + id(reservationId) + '/complete', financeEntryId ? {financeEntryId} : {}),
    proposedRewards: (centerId: string, body: Row) => send('/rewards/centers/' + id(centerId) + '/offers', body),
    approveReward: (offerId: string) => send('/rewards/offers/' + id(offerId) + '/approve'),
  };
}
export const storeApi = createStoreClient();
