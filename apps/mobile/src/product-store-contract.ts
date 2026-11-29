import {acceptedQuote} from './product-checkout';
import {integer, object, Row, text} from './product-model';
import {StoreKind} from './product-store-client';

export type CartLine = {key: string; title: string; kind: StoreKind; item: Row; amountMinor: number};
export function saudiDateTime(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) throw new Error('أدخل الموعد بصيغة YYYY-MM-DDTHH:mm بتوقيت السعودية. / Enter YYYY-MM-DDTHH:mm in Saudi time.');
  const parsed = Date.parse(value + ':00+03:00');
  if (!Number.isFinite(parsed) || new Date(parsed + 3 * 3600000).toISOString().slice(0, 16) !== value) throw new Error('تحقق من الموعد. / Check the date and time.');
  return new Date(parsed).toISOString();
}
export function cartLine(kind: StoreKind, source: Row, quantity: string, start: string, end: string, now = Date.now()): CartLine {
  if (typeof source.id !== 'string' || !source.id) throw new Error('Original offer required.');
  const amount = kind === 'TRIP' ? object(source.price).pricePerSeatMinor : source.priceMinor;
  if (!Number.isSafeInteger(amount) || Number(amount) < 0 || (source.currency !== undefined && source.currency !== 'SAR')) throw new Error('السعر غير متاح. / Price is unavailable.');
  const count = kind === 'GOODS' || kind === 'TRIP' ? integer(quantity, 1, 2000) : 1;
  if (kind === 'GOODS' && (source.kind !== 'GOODS' || !Number.isSafeInteger(source.stockQuantity) || count > Number(source.stockQuantity))) throw new Error('الكمية أكبر من المخزون المعروض. / Quantity exceeds the displayed stock.');
  if (kind === 'TRIP' && Number.isSafeInteger(source.remainingSeats) && !['DISABLED', 'REVIEW'].includes(text(object(source.bookingPolicy).capacityLimit, '')) && count > Number(source.remainingSeats)) throw new Error('عدد المقاعد غير متاح. / The requested seats are unavailable.');
  const item: Row = {kind, ...(kind === 'GOODS' ? {productId: source.id, quantity: count} : kind === 'TRIP' ? {tripId: source.id, seats: count} : kind === 'COURSE' ? {courseId: source.id} : {resourceId: source.id}), expectedUnitPriceMinor: amount};
  if (kind === 'RENTAL') {
    const scheduledHandoverAt = saudiDateTime(start), dueAt = saudiDateTime(end);
    if (source.available !== true || Date.parse(scheduledHandoverAt) <= now || Date.parse(dueAt) <= Date.parse(scheduledHandoverAt)) throw new Error('اختر قطعة متاحة وموعد إرجاع بعد تسليم مستقبلي. / Choose an available item and a return after a future handover.');
    Object.assign(item, {scheduledHandoverAt, dueAt});
  }
  return {key: kind + ':' + source.id, kind, title: text(source.nameAr ?? source.title ?? source.name), item, amountMinor: Number(amount) * count};
}
export function acceptStoreQuote(quote: Row, line: Row, accountId: string) {
  const snapshot = object(quote.snapshot);
  if (line.sourceReviewRequired === true || !Number.isSafeInteger(line.amountMinor) || snapshot.amountMinor !== line.amountMinor || snapshot.currency !== line.currency || snapshot.currency !== 'SAR') throw new Error('تغيرت بيانات العملية؛ أعد تحميل الطلب. / Transaction details changed; reload the order.');
  if (line.kind === 'TRIP' || line.kind === 'COURSE') return acceptedQuote(quote, line.kind, text(line.sourceId, ''), accountId);
  const sourceType = line.kind === 'GOODS' ? 'STORE_ORDER' : line.kind === 'RENTAL' ? 'EQUIPMENT_RENTAL' : '';
  if (!sourceType || quote.policyVersion !== '2026-11-21.1' || snapshot.version !== quote.policyVersion || snapshot.sourceType !== sourceType || snapshot.sourceId !== line.sourceId || snapshot.customerAccountId !== accountId || snapshot.organizationId !== line.organizationId || typeof quote.quoteHash !== 'string' || !/^[a-f0-9]{64}$/.test(quote.quoteHash)) throw new Error('Original quote is unavailable.');
  return {quoteHash: quote.quoteHash, policyVersion: text(quote.policyVersion)};
}
