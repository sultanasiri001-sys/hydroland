import {useState} from 'react';
import {randomUUID} from 'expo-crypto';
import {useProduct} from './product-context';
import {Row, date, rows, text} from './product-model';
import {Facts} from './product-record-ui';
import {Card, Paragraph} from './product-ui';
import {WorkflowField, WorkflowForm} from './product-workflow-form';
import {customerServiceApi as api} from './product-customer-service-client';
import {caseBody, caseTypes, ordinaryCase, priorities, supportLabel, supportText} from './product-customer-service-model';

export function CaseRecord({record}: {record: Row}) {
  const {t, locale} = useProduct();
  return <Card title={text(record.subject)} testID={'support-case-' + text(record.id)}>
    <Paragraph>{supportLabel(record.status, t)}</Paragraph><Facts items={[[t('نوع الطلب', 'Type'), supportLabel(record.type, t)], [t('الأولوية', 'Priority'), supportLabel(record.priority, t)], [t('المسؤول', 'Assigned owner'), record.assignedAccountId], [t('المهلة', 'Deadline'), date(record.dueAt, locale)], [t('آخر تحديث', 'Last updated'), date(record.updatedAt, locale)], [t('نوع المرجع', 'Reference type'), record.referenceType], [t('المرجع', 'Reference'), record.referenceId]]}/>
    {record.overdue === true ? <Paragraph>{t('تجاوزت الحالة مهلتها المقررة.', 'This case is past its recorded deadline.')}</Paragraph> : null}
    <Paragraph>{text(record.description)}</Paragraph>
    {record.status === 'RESOLVED' ? <Paragraph>{t('الحل لا يغلق الطلب تلقائيًا. يبقى بانتظار قبول العميل أو اعتراضه.', 'A proposed resolution does not automatically close the case. It awaits the customer’s acceptance or objection.')}</Paragraph> : null}
    {record.type === 'SAFETY_CONCERN' ? <Paragraph>{t('متابعة الدعم لا تمنح تصريح رحلة أو اعتماد سلامة؛ قرار السلامة يبقى في مساره المعتمد.', 'Support follow-up does not authorize a trip or approve safety; safety decisions remain in their approved workflow.')}</Paragraph> : null}
    {rows(record.interactions).map(item => <Card key={text(item.id)}><Facts items={[[t('المتحدث', 'Speaker'), supportLabel(item.actorType, t)], [t('التاريخ', 'Date'), date(item.createdAt, locale)]]}/><Paragraph>{text(item.message)}</Paragraph></Card>)}
  </Card>;
}
export function NewCase({organizationId, reload}: {organizationId?: string; reload: () => void}) {
  const {t} = useProduct(), [requestId] = useState(randomUUID);
  const fields: WorkflowField[] = [
    {name: 'type', label: t('نوع الطلب', 'Type'), value: 'QUESTION', options: caseTypes.map(value => ({value, label: supportLabel(value, t)}))},
    {name: 'subject', label: t('عنوان الطلب', 'Subject'), maxLength: 180},
    {name: 'description', label: t('التفاصيل', 'Description'), multiline: true, maxLength: 10000},
    ...(!organizationId ? [
      {name: 'priority', label: t('الأولوية', 'Priority'), value: 'NORMAL', options: priorities.map(value => ({value, label: supportLabel(value, t)}))},
      {name: 'referenceType', label: t('نوع المرجع المرتبط (اختياري)', 'Reference type (optional)'), optional: true, maxLength: 200},
      {name: 'referenceId', label: t('رقم المرجع المرتبط (اختياري)', 'Reference ID (optional)'), optional: true, maxLength: 200},
    ] : []),
  ];
  return <WorkflowForm testID="support-create" title={t('طلب جديد', 'New case')} fields={fields} label={t('تسجيل الطلب', 'Create case')} confirmLabel={t('راجعت بيانات الطلب وأؤكد إرساله', 'I reviewed this case and confirm submission')}
    build={values => {const body = caseBody(values, !!organizationId); return body.referenceType === 'STORE_ORDER' ? {...body, requestId} : body;}}
    submit={body => organizationId ? api.createOrganizationCase(organizationId, body) : api.create(body)} reload={reload}>
    <Paragraph muted>{t('بلاغ الرسالة الخاصة يُنشأ من الرسالة نفسها. طلبات المتجر ترتبط برقم طلب تابع لحسابك.', 'Report a private message from the message itself. Store cases must refer to an order belonging to your account.')}</Paragraph>
  </WorkflowForm>;
}
export function CustomerCaseActions({record, organizationId, canWrite, reload}: {record: Row; organizationId?: string; canWrite: boolean; reload: () => void}) {
  const {t, profile} = useProduct(), caseId = text(record.id);
  if (!canWrite || !ordinaryCase(record) || record.status === 'CLOSED') return null;
  const canRespond = record.status === 'RESOLVED' && (organizationId ? record.canRespondToResolution === true : record.customerId === profile?.id);
  return <>
    <WorkflowForm testID="support-reply" title={t('إضافة رد', 'Reply')} fields={[{name: 'message', label: t('رسالتك', 'Your message'), multiline: true, maxLength: 10000}]} label={t('إرسال الرد', 'Send reply')} build={values => ({message: supportText(values.message, 10000)})} submit={body => organizationId ? api.replyOrganization(organizationId, caseId, String(body.message)) : api.reply(caseId, String(body.message))} reload={reload}/>
    {canRespond ? <WorkflowForm testID="support-resolution" title={t('قرارك في الحل المقترح', 'Respond to the proposed resolution')} fields={[
      {name: 'decision', label: t('القرار', 'Decision'), options: ['ACCEPT', 'OBJECT'].map(value => ({value, label: supportLabel(value, t)}))},
      {name: 'message', label: t('توضيح القرار', 'Decision explanation'), multiline: true, maxLength: 10000},
    ]} label={t('حفظ قرار العميل', 'Save customer response')} build={values => {if (!['ACCEPT', 'OBJECT'].includes(values.decision ?? '')) throw new Error('اختر القرار. / Choose a decision.'); return {decision: values.decision, message: supportText(values.message, 10000)};}} submit={body => organizationId ? api.respondOrganization(organizationId, caseId, body) : api.respond(caseId, body)} reload={reload}/> : null}
  </>;
}
