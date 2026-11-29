import {useState} from 'react';
import {useLocalSearchParams} from 'expo-router';
import {useProduct} from './product-context';
import {useProductResource} from './product-hooks';
import {Row, object, query, roles, rows, text} from './product-model';
import {safeReturnTo} from './navigation';
import {Button, Card, Choices, Paragraph, Resource, Screen, SignIn} from './product-ui';
import {customerServiceApi as api} from './product-customer-service-client';
import {CaseRecord, CustomerCaseActions, NewCase} from './product-customer-case-record';
import {CustomerCaseAdmin} from './product-customer-case-admin';
import {ordinaryCase, supportLabel} from './product-customer-service-model';
import {CustomerPrivacy} from './product-customer-privacy';
import {CustomerQuality, QualityReference} from './product-customer-quality';

function Mine({caseId}: {caseId: string}) {
  const {t} = useProduct(), [selected, setSelected] = useState(caseId), [create, setCreate] = useState(false), data = useProductResource(signal => api.mine(signal));
  const record = data.data?.find(row => row.id === selected), reload = () => {setCreate(false); void data.refresh();};
  return <Resource {...data} retry={() => void data.refresh()}>{data.data ? <>
    <Card testID="support-mine-loaded"><Button testID="support-mine-refresh" kind="quiet" label={t('تحديث طلباتي', 'Refresh my cases')} onPress={reload}/><Button testID="support-new" label={t('طلب جديد', 'New case')} onPress={() => {setCreate(true); setSelected('');}}/></Card>
    {create ? <NewCase reload={reload}/> : null}
    {selected && !record ? <Paragraph>{t('الطلب غير موجود في قائمة طلبات هذا الحساب. حدّث القائمة أو اختر طلبًا ظاهرًا.', 'This case is not in this account’s case list. Refresh the list or select a visible case.')}</Paragraph> : null}
    {record ? <><Button testID="support-mine-back" kind="quiet" label={t('جميع طلباتي', 'All my cases')} onPress={() => setSelected('')}/><CaseRecord record={record}/><CustomerCaseActions key={text(record.id) + text(record.updatedAt)} record={record} canWrite reload={reload}/></> : !create ? data.data.map(row => <Card key={text(row.id)} title={text(row.subject)}><Paragraph>{supportLabel(row.status, t)}</Paragraph><Button testID={'support-mine-open-' + text(row.id)} label={t('فتح الطلب', 'Open case')} onPress={() => setSelected(text(row.id))}/></Card>) : null}
  </> : null}</Resource>;
}
function OrganizationCases({membership, onQuality}: {membership: Row; onQuality: (reference: QualityReference) => void}) {
  const {t} = useProduct(), organization = object(membership.organization), organizationId = text(organization.id), [page, setPage] = useState(1), [selected, setSelected] = useState(''), [create, setCreate] = useState(false);
  const data = useProductResource(signal => api.organizationCases(organizationId, page, signal), [organizationId, page]), record = rows(data.data).find(row => row.id === selected);
  const canWrite = membership.status === 'ACTIVE' && organization.status === 'ACTIVE' && ['OWNER', 'ADMIN', 'OPERATOR', 'STAFF'].includes(String(membership.role));
  const reload = () => {setCreate(false); void data.refresh();};
  return <Resource {...data} retry={reload}>{data.data ? <>
    <Card title={text(organization.displayName)} testID="support-organization-loaded"><Button testID="support-organization-refresh" kind="quiet" label={t('تحديث طلبات الجهة', 'Refresh organization cases')} onPress={reload}/>{canWrite ? <Button testID="support-organization-new" label={t('طلب جديد باسم الجهة', 'New organization case')} onPress={() => {setCreate(true); setSelected('');}}/> : null}</Card>
    {create ? <NewCase organizationId={organizationId} reload={reload}/> : null}
    {record ? <><Button testID="support-organization-back" kind="quiet" label={t('جميع طلبات الجهة', 'All organization cases')} onPress={() => setSelected('')}/>{ordinaryCase(record) ? <><CaseRecord record={record}/><CustomerCaseActions record={record} organizationId={organizationId} canWrite={canWrite} reload={reload}/></> : <Card title={text(record.subject)}><Paragraph>{t('هذا سجل جودة مزود ويحتاج مسار الجودة المستقل.', 'This is a provider quality record requiring the independent quality workflow.')}</Paragraph><Button testID="support-quality-open" label={t('فتح ملاحظة الجودة', 'Open quality observation')} onPress={() => onQuality({organizationId, caseId: text(record.id)})}/></Card>}</> : !create ? rows(data.data).map(row => <Card key={text(row.id)} title={text(row.subject)}><Paragraph>{supportLabel(row.status, t)}</Paragraph><Button testID={'support-organization-open-' + text(row.id)} label={t('فتح الطلب', 'Open case')} onPress={() => setSelected(text(row.id))}/></Card>) : null}
    <Button testID="support-organization-previous" kind="quiet" disabled={page <= 1} label={t('السابق', 'Previous')} onPress={() => {setSelected(''); setCreate(false); setPage(page - 1);}}/><Button testID="support-organization-next" kind="quiet" disabled={page >= Number(data.data.totalPages ?? 1)} label={t('التالي', 'Next')} onPress={() => {setSelected(''); setCreate(false); setPage(page + 1);}}/>
  </> : null}</Resource>;
}
function OrganizationSupport({onQuality}: {onQuality: (reference: QualityReference) => void}) {
  const {t} = useProduct(), data = useProductResource(signal => api.organizations(signal)), [selected, setSelected] = useState('');
  const memberships = data.data?.filter(row => row.status === 'ACTIVE' && object(row.organization).status === 'ACTIVE') ?? [], membership = memberships.find(row => object(row.organization).id === selected);
  return <Resource {...data} retry={() => void data.refresh()} empty={!memberships.length}><Choices testID="support-organization" label={t('الجهة', 'Organization')} value={selected} options={memberships.map(row => ({value: text(object(row.organization).id), label: text(object(row.organization).displayName)}))} onChange={setSelected}/>{membership ? <OrganizationCases key={selected} membership={membership} onQuality={onQuality}/> : null}</Resource>;
}
function Workspace({caseId}: {caseId: string}) {
  const {t, profile} = useProduct(), admin = roles(profile).includes('ADMIN'), [view, setView] = useState(caseId && admin ? 'STAFF' : 'MINE');
  const [quality, setQuality] = useState<QualityReference | null>(null);
  const options = [{value: 'MINE', label: t('طلباتي', 'My cases')}, {value: 'ORGANIZATION', label: t('طلبات الجهات', 'Organization cases')}, {value: 'PRIVACY', label: t('تظلمات الخصوصية', 'Privacy grievances')}, {value: 'QUALITY', label: t('جودة المزود', 'Provider quality')}, ...(admin ? [{value: 'STAFF', label: t('صندوق فريق الخدمة', 'Service inbox')}] : [])];
  return <><Choices testID="support-tab" label={t('خدمة العملاء', 'Customer service')} value={view} options={options} onChange={setView}/>{view === 'MINE' ? <Mine caseId={caseId}/> : view === 'ORGANIZATION' ? <OrganizationSupport onQuality={reference => {setQuality(reference); setView('QUALITY');}}/> : view === 'PRIVACY' ? <CustomerPrivacy/> : view === 'QUALITY' ? <CustomerQuality initial={quality}/> : view === 'STAFF' && admin ? <CustomerCaseAdmin caseId={caseId}/> : null}</>;
}
export default function CustomerService() {
  const {t, profile, authKey} = useProduct(), params = useLocalSearchParams<{caseId?: string}>(), caseId = typeof params.caseId === 'string' && params.caseId.length <= 200 && !/[\u0000-\u001f\u007f]/.test(params.caseId) ? params.caseId : '';
  return <Screen testID="customer-service-screen" title={t('خدمة العملاء', 'Customer service')} subtitle={t('طلباتك وسجل التواصل والحل ومراجعة النتيجة', 'Your cases, communication history, resolutions and response')}>
    {profile ? <Workspace key={JSON.stringify([authKey, caseId])} caseId={caseId}/> : <SignIn returnTo={safeReturnTo('/customer-service' + query({caseId}))}/>}
  </Screen>;
}
