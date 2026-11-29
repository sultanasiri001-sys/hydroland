import {useState} from 'react';
import {randomUUID} from 'expo-crypto';
import {router} from 'expo-router';
import {useProduct} from './product-context';
import {useProductResource} from './product-hooks';
import {Row, date, object, rows, text} from './product-model';
import {Facts} from './product-record-ui';
import {Button, Card, Paragraph, Resource} from './product-ui';
import {WorkflowField, WorkflowForm} from './product-workflow-form';
import {customerServiceApi as api} from './product-customer-service-client';
import {CustomerErasure, CustomerRetentionAdministration} from './product-customer-retention';
import {supportLabel, supportText} from './product-customer-service-model';

function NewGrievance({centers, topics, reload}: {centers: Row[]; topics: Row[]; reload: () => void}) {
  const {t, locale} = useProduct(), [requestKey] = useState(randomUUID);
  return <WorkflowForm testID="privacy-grievance-create" title={t('تقديم تظلم', 'File a grievance')} fields={[
    {name: 'centerId', label: t('المركز المرتبط بحسابك', 'Center linked to your account'), options: centers.map(row => ({value: text(row.id), label: text(row.displayName)}))},
    {name: 'topic', label: t('موضوع البيانات', 'Data topic'), options: topics.map(row => ({value: text(row.domain), label: text(locale === 'ar' ? row.ar : row.en)}))},
    {name: 'description', label: t('وصف الطلب', 'Request description'), multiline: true, maxLength: 3000},
  ]} label={t('إرسال التظلم للمركز', 'Submit grievance to center')} build={values => {
    if (!centers.some(row => row.id === values.centerId) || !topics.some(row => row.domain === values.topic)) throw new Error('اختر مركزًا وموضوعًا من القائمة الحالية. / Choose a center and topic from the current list.');
    return {centerId: values.centerId, topic: values.topic, description: supportText(values.description, 3000), requestKey};
  }} submit={body => api.submitGrievance(body)} reload={reload}/>;
}
function PrivacyRecord({record, reload}: {record: Row; reload: () => void}) {
  const {t, locale} = useProduct(), [erasure, setErasure] = useState(false), caseId = text(record.id), department = record.canDepartment === true;
  const canHandle = record.canCenter === true || department, linked = typeof record.personalDataRequestId === 'string' && !!record.personalDataRequestId;
  const decisions = [...(record.hasExecutionProof === true ? ['APPLIED'] : []), 'DEFERRED', 'REFUSED'];
  const fields: WorkflowField[] = [
    ...(linked ? [{name: 'disposition', label: t('قرار طلب البيانات', 'Data request decision'), options: decisions.map(value => ({value, label: supportLabel(value, t)}))}] : []),
    {name: 'message', label: t('النتيجة التي ستصل للمشترك والمركز', 'Outcome for the member and center'), multiline: true, maxLength: 3000},
    ...(department ? [{name: 'report', label: t('التقرير الداخلي للإدارة العليا', 'Internal report for executive management'), multiline: true, maxLength: 3000}] : []),
  ];
  return <Card testID={'privacy-case-' + caseId} title={text(object(record.organization).displayName)}>
    <Paragraph>{text(record.description)}</Paragraph><Paragraph>{record.state === 'RESOLVED' ? t('سُجلت المعالجة', 'Resolution recorded') : supportLabel(record.state, t)}</Paragraph>
    <Facts items={[[t('مهلة المركز', 'Center deadline'), date(record.dueAt, locale)], [t('طلب البيانات', 'Data request'), record.personalDataRequestId], [t('القرار الأول', 'Initial outcome'), record.firstOutcome], [t('سبب التظلم', 'Appeal reason'), record.appealReason], [t('إجراء المركز', 'Center action'), record.centerAction], [t('النتيجة', 'Outcome'), record.outcome]]}/>
    {record.canAppeal === true ? <WorkflowForm testID="privacy-appeal" title={t('التظلم على القرار', 'Appeal decision')} fields={[{name: 'reason', label: t('سبب التظلم', 'Appeal reason'), multiline: true, maxLength: 3000}]} label={t('إحالة التظلم للإدارة المختصة', 'Submit appeal to department')} build={values => ({reason: supportText(values.reason, 3000)})} submit={body => api.appealGrievance(caseId, String(body.reason))} reload={reload}/> : null}
    {record.requestKind === 'ERASURE' && ((record.hasExecutionProof !== true && canHandle) || record.canManageHolds === true) ? <><Button testID="privacy-erasure-open" kind="quiet" label={t('قرارات المحو والتجميد', 'Erasure decisions and holds')} onPress={() => setErasure(!erasure)}/>{erasure ? <CustomerErasure record={record} refreshed={reload}/> : null}</> : null}
    {record.canCenter === true && record.state === 'CENTER_PENDING' ? <WorkflowForm testID="privacy-center-handle" title={t('إجراء المركز', 'Center action')} fields={[{name: 'message', label: t('الإجراء المتخذ', 'Action taken'), multiline: true, maxLength: 3000}]} label={t('تسجيل الإجراء', 'Record action')} build={values => ({action: 'CENTER_HANDLE', message: supportText(values.message, 3000)})} submit={body => api.actGrievance(caseId, body)} reload={reload}/> : null}
    {canHandle ? <WorkflowForm testID="privacy-resolve" title={t('تسجيل النتيجة وإبلاغ الأطراف', 'Record outcome and notify parties')} fields={fields} label={department ? t('رفع التقرير وإبلاغ الطرفين', 'File report and notify both parties') : t('إنهاء المعالجة وإبلاغ الطرفين', 'Resolve and notify both parties')} build={values => {
      const body: Row = {action: department ? 'DEPARTMENT_RESOLVE' : 'CENTER_RESOLVE', message: supportText(values.message, 3000)};
      if (department) body.report = supportText(values.report, 3000);
      if (linked) {if (!decisions.includes(values.disposition ?? '')) throw new Error('اختر القرار المطابق لإثبات التنفيذ. / Choose a decision consistent with execution evidence.'); body.disposition = values.disposition;}
      return body;
    }} submit={body => api.actGrievance(caseId, body)} reload={reload}>
      {linked && record.hasExecutionProof !== true ? <Paragraph>{t('لا يتاح اختيار «نُفذ» دون إثبات مرتبط بالطلب. القرار وحده لا ينفذ حذفًا أو تصحيحًا.', 'Applied is unavailable without evidence linked to this request. A decision alone does not erase or correct data.')}</Paragraph> : null}
    </WorkflowForm> : null}
  </Card>;
}
export function CustomerPrivacy() {
  const {t} = useProduct(), [page, setPage] = useState(1), [selected, setSelected] = useState(''), [create, setCreate] = useState(false), [retention, setRetention] = useState(false);
  const data = useProductResource(signal => api.grievances(page, signal), [page]), record = rows(data.data).find(row => row.id === selected), reload = () => {setCreate(false); void data.refresh();};
  return <Resource {...data} retry={reload}>{data.data ? <>
    <Card testID="privacy-inbox-loaded"><Button testID="privacy-refresh" kind="quiet" label={t('تحديث التظلمات', 'Refresh grievances')} onPress={reload}/><Button testID="privacy-personal-requests" kind="quiet" label={t('طلبات بياناتي في الحساب: بياناتي وخصوصيتي', 'My data requests in Account: Data and privacy')} onPress={() => router.push('/account')}/>
      {rows(data.data.centers).length ? <Button testID="privacy-new" label={t('تقديم تظلم جديد', 'New grievance')} onPress={() => {setCreate(true); setSelected('');}}/> : <Paragraph>{t('يتطلب تقديم تظلم جديد ارتباطًا بمركز غوص.', 'Filing a new grievance requires a linked dive center.')}</Paragraph>}
      {data.data.canActivateRetention === true ? <Button testID="privacy-retention-open" kind="quiet" label={t('إدارة نفاذ الاحتفاظ', 'Manage retention effective date')} onPress={() => setRetention(!retention)}/> : null}
    </Card>
    {data.data.canActivateRetention === true && retention ? <CustomerRetentionAdministration/> : null}
    {create ? <NewGrievance centers={rows(data.data.centers)} topics={rows(data.data.topics)} reload={reload}/> : null}
    {record ? <><Button testID="privacy-back" kind="quiet" label={t('كل التظلمات', 'All grievances')} onPress={() => setSelected('')}/><PrivacyRecord record={record} reload={reload}/></> : !create ? rows(data.data).map(row => <Card key={text(row.id)} title={text(object(row.organization).displayName)}><Paragraph>{text(row.description)}</Paragraph><Button testID={'privacy-open-' + text(row.id)} label={t('فتح التظلم', 'Open grievance')} onPress={() => setSelected(text(row.id))}/></Card>) : null}
    <Button testID="privacy-previous" kind="quiet" disabled={page <= 1} label={t('السابق', 'Previous')} onPress={() => {setSelected(''); setCreate(false); setPage(page - 1);}}/><Button testID="privacy-next" kind="quiet" disabled={data.data.more !== true} label={t('التالي', 'Next')} onPress={() => {setSelected(''); setCreate(false); setPage(page + 1);}}/>
  </> : null}</Resource>;
}
