import {authorizedFetch} from './api';
import {Request} from './product-client';
import {id, object, Row, rows, text} from './product-model';

export const courseOfferStates = ['DRAFT', 'ACTIVE', 'INACTIVE'];
const uuid = (value: unknown) => typeof value === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value);
const timestamp = (value: unknown) => typeof value === 'string' && Number.isFinite(Date.parse(value));
const integer = (value: unknown, min = 0) => Number.isSafeInteger(value) && Number(value) >= min && Number(value) <= 2_147_483_647;
export function verifyCourseOffer(row: Row, organizationId: string): Row {
  if (!uuid(row.id) || row.organizationId !== organizationId || row.currency !== 'SAR' || !courseOfferStates.includes(text(row.status)) || !timestamp(row.updatedAt) || !timestamp(row.startsAt) || !timestamp(row.endsAt) || Date.parse(text(row.endsAt)) <= Date.parse(text(row.startsAt)) || !integer(row.capacity, 1) || !integer(row.priceMinor) || !['courseCode', 'title', 'locationName'].every(key => typeof row[key] === 'string' && String(row[key]).trim()) || typeof row.description !== 'string') throw new Error('تعذر مطابقة عرض الدورة ومصدره. / Course offer and source could not be verified.');
  return row;
}
export function verifyCourseCatalog(value: Row): Row {
  const organization = object(value.organization);
  if (!uuid(organization.id) || typeof organization.displayName !== 'string' || !Array.isArray(value.courses)) throw new Error('تعذر تحديد مركز العروض الحالي. / Current offer provider could not be verified.');
  const seen = new Set();
  for (const course of rows(value.courses)) {verifyCourseOffer(course, text(organization.id)); if (seen.has(course.id) || !integer(object(course._count).enrollments)) throw new Error('Invalid course catalog.'); seen.add(course.id);}
  return value;
}
export function createProviderCoursesClient(request: Request = authorizedFetch) {
  const base = '/store/provider', send = (path: string, body: Row, method = 'POST') => request<Row>(base + path, {method, body: JSON.stringify(body)});
  return {
    catalog: async (signal?: AbortSignal) => verifyCourseCatalog(await request<Row>(base + '/catalog', {signal, cache: 'no-store'})),
    save: async (organizationId: string, body: Row, courseId?: string) => {const value = verifyCourseOffer(await send('/courses' + (courseId ? '/' + id(courseId) : ''), body, courseId ? 'PATCH' : 'POST'), organizationId); if (value.id !== (courseId || body.requestId)) throw new Error('Course save receipt mismatch.'); return value;},
    status: async (courseId: string, body: Row, remove = false) => {const value = await send('/courses/' + id(courseId) + (remove ? '' : '/status'), body, remove ? 'DELETE' : 'PATCH'); if (value.id !== courseId || value.deleted !== remove || value.existingOrdersPreserved !== true || !remove && value.status !== body.status) throw new Error('Course action receipt mismatch.'); return value;},
  };
}
export const providerCoursesApi = createProviderCoursesClient();
