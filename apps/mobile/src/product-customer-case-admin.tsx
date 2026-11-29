import {useEffect, useRef, useState} from 'react';
import {useProduct} from './product-context';
import {useProductResource} from './product-hooks';
import {Row, date, object, rows, text} from './product-model';
import {EventHistory, Facts} from './product-record-ui';
import {Button, Card, Choices, Paragraph, Resource} from './product-ui';
import {WorkflowField, WorkflowForm} from './product-workflow-form';
import {customerServiceApi as api} from './product-customer-service-client';
import {CaseRecord} from './product-customer-case-record';
import {CaseMessageEvidence} from './product-customer-case-evidence';
import {caseDeadline, caseReviewUsable, ordinaryCase, supportClock, supportLabel, supportText} from './product-customer-service-model';

type StaffAction = 'ASSIGN' | 'WAIT' | 'ESCALATE' | 'RESOLVE';
function CaseReview({caseId, assignees, back}: {caseId: string; assignees: Row[]; back: () => void}) {
  const {t} = useProduct(), data = useProductResource(async signal => {const startedAt = supportClock(); return {record: await api.review(caseId, signal), startedAt};}, [caseId]);
  return <><Button testID="support-inbox-back" kind="quiet" label={t('صندوق الخدمة', 'Service inbox')} onPress={back}/><Resource {...data} retry={() => void data.refresh()}>{data.data ? <ReviewedCase key={String(data.data.startedAt)} record={data.data.record} startedAt={data.data.startedAt} assignees={assignees} reload={() => void data.refresh()}/> : null}</Resource></>;
}
function ReviewedCase({record, startedAt, assignees, reload}: {record: Row; startedAt: number; assignees: Row[]; reload: () => void}) {
  const {t, profile, locale, foreground} = useProduct(), [paused, setPaused] = useState(false), [action, setAction] = useState<StaffAction | ''>('');
  const [expired, setExpired] = useState(false), review = object(record.review), caseId = text(record.id);
  const live = useRef({paused, expired, foreground}); live.current = {paused, expired, foreground};
  useEffect(() => {if (!foreground) setPaused(true);}, [foreground]);
  useEffect(() => {const delay = Date.parse(text(review.expiresAt)) - Date.parse(text(review.observedAt)) - (supportClock() - startedAt); const timer = setTimeout(() => setExpired(true), Math.max(0, Math.min(delay || 0, 120000))); return () => clearTimeout(timer);}, [review.expiresAt, review.observedAt, startedAt]);
  const usable = () => caseReviewUsable(record, profile?.id ?? '', startedAt, live.current.paused || live.current.expired || !live.current.foreground);
  const options: StaffAction[] = ordinaryCase(record) && ['OPEN', 'ASSIGNED', 'WAITING_CUSTOMER'].includes(String(record.status)) ? ['ASSIGN', 'ESCALATE', ...(record.status === 'ASSIGNED' ? ['WAIT' as const] : []), ...(['ASSIGNED', 'WAITING_CUSTOMER'].includes(String(record.status)) && record.assignedAccountId === profile?.id ? ['RESOLVE' as const] : [])] : [];
  const assignment = action === 'ASSIGN' || action === 'ESCALATE';
  const fields: WorkflowField[] = [
    ...(assignment ? [{name: 'assignedAccountId', label: t('المسؤول المكلّف', 'Assigned owner'), value: typeof record.assignedAccountId === 'string' && assignees.some(row => row.id === record.assignedAccountId) ? record.assignedAccountId : '', options: assignees.map(row => ({value: text(row.id), label: text(row.displayName, text(row.email))}))},
      {name: 'dueAt', label: t('مهلة صريحة مع المنطقة الزمنية؛ اتركها فارغة للإبقاء على الحالية', 'Explicit deadline with timezone; leave blank to keep the current one'), optional: !!record.dueAt, maxLength: 40}] : []),
    ...(action !== 'ASSIGN' ? [{name: 'message', label: t('الرسالة أو سبب الإجراء', 'Message or reason'), multiline: true, maxLength: 10000}] : []),
  ];
  return <>
    <Card title={t('مراجعة المصدر الحالي', 'Current source review')} testID="support-review-loaded"><Facts items={[[t('وقت قراءة المصدر', 'Source observed'), date(review.observedAt, locale)], [t('آخر تحديث للمصدر', 'Source updated'), date(review.sourceUpdatedAt, locale)], [t('المراجع', 'Reviewer'), review.actorAccountId]]}/>
      <Paragraph>{usable() ? t('إذن المراجعة صالح لهذه النسخة والجلسة فقط.', 'Review authorization applies only to this version and session.') : t('توقفت الإجراءات. حدّث المصدر وراجعه من جديد.', 'Actions are paused. Refresh and review the source again.')}</Paragraph>
      <Button testID="support-review-pause" kind="quiet" disabled={!usable()} label={t('إيقاف الإجراءات', 'Pause actions')} onPress={() => setPaused(true)}/>
      <Button testID="support-review-refresh" kind="quiet" label={t('تحديث الحالة ومراجعتها', 'Refresh and review case')} onPress={reload}/>
    </Card><CaseRecord record={record}/>
    {usable() && options.length ? <><Choices testID="support-staff-action" label={t('الإجراء', 'Action')} value={action} options={options.map(value => ({value, label: supportLabel(value, t)}))} onChange={value => setAction(value as StaffAction)}/>
      {action && options.includes(action) ? <WorkflowForm key={action} testID="support-staff-command" fields={fields} label={supportLabel(action, t)} build={values => {
        if (!usable()) throw new Error('حدّث مصدر الحالة. / Refresh the case source.');
        const body: Row = {reviewToken: review.token};
        if (assignment) {if (!assignees.some(row => row.id === values.assignedAccountId)) throw new Error('اختر مسؤولًا من القائمة الحالية. / Choose a current assignee.'); body.assignedAccountId = values.assignedAccountId; if (values.dueAt?.trim()) body.dueAt = caseDeadline(values.dueAt.trim()); else if (!record.dueAt) throw new Error('حدد مهلة صريحة. / Set an explicit deadline.');}
        if (action !== 'ASSIGN') body.message = supportText(values.message, 10000);
        return body;
      }} submit={body => {if (!usable()) return Promise.reject(new Error('Refresh current case.')); return api.act(caseId, action, body);}} reload={reload}/>: null}</> : null}
    {record.referenceType === 'PRIVATE_MESSAGE_ABUSE' ? <CaseMessageEvidence caseId={caseId} closed={record.status === 'CLOSED'} usable={usable} reload={reload}/> : null}
    <Card title={t('سجل الإجراءات', 'Case history')}><EventHistory items={rows(record.history)}/></Card>
  </>;
}
export function CustomerCaseAdmin({caseId: initialId = ''}: {caseId?: string}) {
  const {t} = useProduct(), [page, setPage] = useState(1), [selected, setSelected] = useState(initialId);
  const data = useProductResource(async signal => {const [inbox, assignees] = await Promise.all([api.inbox(page, signal), api.assignees(signal)]); return {inbox, assignees};}, [page]);
  return <Resource {...data} retry={() => void data.refresh()}>{data.data ? selected ? <CaseReview key={selected} caseId={selected} assignees={data.data.assignees} back={() => {setSelected(''); void data.refresh();}}/> : <>
    <Card testID="support-inbox-loaded"><Facts items={[[t('الصفحة', 'Page'), page], [t('الحالات', 'Cases'), data.data.inbox.total]]}/><Button testID="support-inbox-refresh" kind="quiet" label={t('تحديث الصندوق', 'Refresh inbox')} onPress={() => void data.refresh()}/></Card>
    {rows(data.data.inbox).map(row => <Card key={text(row.id)} title={text(row.subject)}><Paragraph>{supportLabel(row.status, t)}</Paragraph><Button testID={'support-admin-open-' + text(row.id)} label={t('قراءة الحالة ومراجعتها', 'Read and review case')} onPress={() => setSelected(text(row.id))}/></Card>)}
    <Button testID="support-inbox-previous" kind="quiet" disabled={page <= 1} label={t('السابق', 'Previous')} onPress={() => setPage(page - 1)}/><Button testID="support-inbox-next" kind="quiet" disabled={page * 20 >= Number(data.data.inbox.total ?? 0)} label={t('التالي', 'Next')} onPress={() => setPage(page + 1)}/>
  </> : null}</Resource>;
}
