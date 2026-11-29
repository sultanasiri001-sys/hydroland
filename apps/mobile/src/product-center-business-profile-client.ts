import {authorizedFetch} from './api';
import {Request} from './product-client';
import {id, object, Row, rows, text} from './product-model';

export const businessProfileFields: Array<[string, string, string, number]> = [
  ['displayName', 'اسم المركز', 'Center name', 240],
  ['legalName', 'الاسم النظامي', 'Legal name', 240],
  ['registrationNumber', 'رقم السجل أو الترخيص', 'Registration or licence number', 120],
  ['address', 'العنوان الوطني أو عنوان المركز', 'National or center address', 300],
  ['trainingMembershipReference', 'منظمة التدريب ومرجع عضوية المركز', 'Training agency and center membership reference', 300],
  ['regionCode', 'المنطقة', 'Region', 32],
];
export const editableCenterStates = ['ACTIVE', 'PENDING_REVIEW', 'REJECTED'];
const valid = (organization: Row) => typeof organization.id === 'string' && /^[a-f0-9-]{36}$/i.test(organization.id) && typeof organization.displayName === 'string' && typeof organization.updatedAt === 'string' && Number.isFinite(Date.parse(organization.updatedAt)) && ['ACTIVE', 'PENDING_REVIEW', 'REJECTED', 'DRAFT', 'SUSPENDED', 'ARCHIVED'].includes(text(organization.status));
export function managedBusinessProfiles(value: unknown): Row[] {
  if (!Array.isArray(value) || rows(value).some(member => typeof object(member.organization).displayName !== 'string')) throw new Error('تعذرت قراءة ملفات المراكز. / Center profiles could not be verified.');
  const members = rows(value).filter(member => member.status === 'ACTIVE' && ['OWNER', 'ADMIN'].includes(text(member.role)) && object(member.organization).kind === 'DIVE_CENTER');
  if (members.some(member => !valid(object(member.organization))) || new Set(members.map(member => object(member.organization).id)).size !== members.length) throw new Error('Invalid center profile source.');
  return members;
}
export function createCenterBusinessClient(request: Request = authorizedFetch) {
  return {
    mine: async (signal?: AbortSignal) => managedBusinessProfiles(await request<unknown>('/organizations/mine', {signal, cache: 'no-store'})),
    save: async (organization: Row, body: Row) => {const result = await request<Row>('/center/' + id(organization.id) + '/business-profile', {method: 'PATCH', body: JSON.stringify(body)}); if (!valid(result) || result.id !== organization.id || ![organization.status, ...(organization.status === 'REJECTED' ? ['PENDING_REVIEW'] : [])].includes(result.status)) throw new Error('تعذر تأكيد حفظ الملف وحالة مراجعته. / Profile save and review state could not be verified.'); return result;},
  };
}
export const centerBusinessApi = createCenterBusinessClient();
