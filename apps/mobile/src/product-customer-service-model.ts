import {Row, object, text} from './product-model';

export const providerObservation = 'PROVIDER_QUALITY_TRIP_REHEARSAL_V1';
export const caseTypes = ['QUESTION', 'SUPPORT', 'COMPLAINT', 'BOOKING_ISSUE', 'PAYMENT_ISSUE', 'SAFETY_CONCERN'];
export const priorities = ['LOW', 'NORMAL', 'HIGH', 'URGENT'];
const labels: Record<string, [string, string]> = {
  QUESTION: ['استفسار', 'Question'], SUPPORT: ['دعم', 'Support'], COMPLAINT: ['شكوى', 'Complaint'], BOOKING_ISSUE: ['مشكلة حجز', 'Booking issue'], PAYMENT_ISSUE: ['مشكلة دفع', 'Payment issue'], SAFETY_CONCERN: ['ملاحظة سلامة', 'Safety concern'],
  LOW: ['منخفضة', 'Low'], NORMAL: ['عادية', 'Normal'], HIGH: ['عالية', 'High'], URGENT: ['عاجلة', 'Urgent'], OPEN: ['مفتوح', 'Open'], ASSIGNED: ['مُسند', 'Assigned'], WAITING_CUSTOMER: ['بانتظار العميل', 'Waiting for customer'], RESOLVED: ['حل مقدم بانتظار قبول العميل', 'Resolution awaiting customer acceptance'], CLOSED: ['مغلق', 'Closed'],
  ASSIGN: ['تكليف مسؤول', 'Assign owner'], WAIT: ['طلب رد العميل', 'Wait for customer'], ESCALATE: ['تصعيد الحالة', 'Escalate case'], RESOLVE: ['تقديم حل للعميل', 'Offer resolution'], ACCEPT: ['قبول الحل وإغلاق الطلب', 'Accept resolution and close case'], OBJECT: ['الاعتراض وإعادة المعالجة', 'Object and reopen work'],
  CUSTOMER: ['العميل', 'Customer'], STAFF: ['فريق الخدمة', 'Service staff'], SYSTEM: ['النظام', 'System'], AI_AGENT: ['المساعد', 'Assistant'], CENTER_PENDING: ['عند المركز', 'With the center'], CENTER_HANDLING: ['المركز يعالج الطلب', 'Center handling'], DEPARTMENT_PENDING: ['عند الإدارة المختصة', 'With the department'], APPLIED: ['نُفّذ بإثبات مرتبط', 'Applied with linked evidence'], DEFERRED: ['تأجيل التنفيذ', 'Deferred'], REFUSED: ['رفض الطلب', 'Refused'], RETRACT: ['سحب الملاحظة', 'Retract observation'], UPHOLD: ['تأييد الملاحظة', 'Uphold observation'],
};
export const supportLabel = (value: unknown, t: (ar: string, en: string) => string) => {const key = text(value); return labels[key] ? t(...labels[key]) : key;};
export function supportText(value: string | undefined, max: number, min = 1) {
  const clean = value?.trim() ?? '';
  if (clean.length < min || clean.length > max) throw new Error('راجع النص المطلوب وطوله. / Check the required text and its length.');
  return clean;
}
export function caseBody(values: Record<string, string>, organization = false): Row {
  if (!caseTypes.includes(values.type ?? '')) throw new Error('اختر نوع الطلب. / Choose a case type.');
  const body: Row = {type: values.type, subject: supportText(values.subject, 180), description: supportText(values.description, 10000)};
  if (!organization) {
    if (!priorities.includes(values.priority ?? '')) throw new Error('اختر الأولوية. / Choose a priority.');
    body.priority = values.priority;
    const referenceType = values.referenceType?.trim(), referenceId = values.referenceId?.trim();
    if (referenceType || referenceId) {
      if (!referenceType || !referenceId || ['PRIVATE_MESSAGE_ABUSE', providerObservation].includes(referenceType)) throw new Error('استخدم مسار البلاغ المتخصص واربط مرجعًا كاملًا. / Use the dedicated report workflow and a complete reference.');
      body.referenceType = supportText(referenceType, 200); body.referenceId = supportText(referenceId, 200);
    }
  }
  return body;
}
export function caseDeadline(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(?:Z|[+-](\d{2}):(\d{2}))$/.exec(value);
  if (!match) throw new Error('أدخل موعدًا مع المنطقة الزمنية مثل 2026-12-01T10:00:00+03:00. / Enter a timestamp with its timezone.');
  const [year = 0, month = 0, day = 0, hour = 0, minute = 0, second = 0, offsetHour = 0, offsetMinute = 0] = match.slice(1).map(item => Number(item ?? 0));
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day || hour > 23 || minute > 59 || second > 59 || offsetHour > 23 || offsetMinute > 59 || !Number.isFinite(Date.parse(value)) || Date.parse(value) <= Date.now()) throw new Error('الموعد يجب أن يكون تاريخًا صحيحًا في المستقبل. / The deadline must be a real future timestamp.');
  return value;
}
export const supportClock = () => globalThis.performance?.now?.() ?? Date.now();
/** Count the server receipt lifetime from request start; network time never extends it. */
export function caseReviewUsable(record: Row, actorId: string, startedAt: number, paused: boolean) {
  const review = object(record.review), ttl = Date.parse(text(review.expiresAt)) - Date.parse(text(review.observedAt)), elapsed = supportClock() - startedAt;
  return !paused && review.actorAccountId === actorId && review.sourceUpdatedAt === record.updatedAt && typeof review.token === 'string' && review.token.length > 0 && review.token.length <= 4096 && ttl > 0 && ttl <= 120000 && elapsed >= 0 && elapsed < ttl;
}
export const ordinaryCase = (record: Row) => record.referenceType !== providerObservation;
export function supportSourcePin(value: unknown): Row {
  const source = object(value);
  if (Object.keys(source).sort().join(',') !== 'contentHash,documentId,sourceHash,version' || typeof source.documentId !== 'string' || !source.documentId || source.documentId.length > 200 || !Number.isSafeInteger(source.version) || Number(source.version) < 1 || typeof source.contentHash !== 'string' || !/^(?:sha256:)?[a-f0-9]{64}$/.test(source.contentHash) || typeof source.sourceHash !== 'string' || !/^[a-f0-9]{64}$/.test(source.sourceHash)) throw new Error('لم يُرجع الخادم قرارًا أصليًا مطابقًا. / The server did not return a matching original decision.');
  return source;
}
