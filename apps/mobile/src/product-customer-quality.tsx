import {useState} from 'react';
import {useProduct} from './product-context';
import {useProductResource} from './product-hooks';
import {Row, date, object, roles, rows, text} from './product-model';
import {EventHistory, Facts} from './product-record-ui';
import {Button, Card, Choices, Field, Paragraph, Resource} from './product-ui';
import {WorkflowForm} from './product-workflow-form';
import {customerServiceApi as api} from './product-customer-service-client';
import {supportLabel, supportText} from './product-customer-service-model';

export type QualityReference = {organizationId: string; caseId: string};
function QualityRecord({reference, memberships}: {reference: QualityReference; memberships: Row[]}) {
  const {t, profile, locale} = useProduct(), data = useProductResource(signal => api.quality(reference.organizationId, reference.caseId, signal), [reference.organizationId, reference.caseId]);
  const observation = object(data.data?.observation), membership = memberships.find(row => object(row.organization).id === reference.organizationId);
  const independentCandidate = !membership && observation.customerId !== profile?.id && roles(profile).some(role => ['ADMIN', 'REVIEWER'].includes(role));
  const canAppeal = membership && ['OWNER', 'ADMIN', 'OPERATOR'].includes(String(membership.role)) && observation.customerId !== profile?.id && observation.status === 'OPEN';
  const reload = () => void data.refresh();
  return <Resource {...data} retry={reload}>{data.data ? <Card title={text(observation.subject)} testID="quality-record-loaded">
    <Facts items={[[t('الجهة', 'Organization'), observation.organizationId], [t('الرحلة الأصلية', 'Original trip'), observation.referenceId], [t('تاريخ الملاحظة', 'Observation date'), date(observation.createdAt, locale)], [t('نتيجة القرار', 'Decision outcome'), data.data.effectiveOutcome ? supportLabel(data.data.effectiveOutcome, t) : t('لم يصدر قرار', 'No decision issued')]]}/>
    <Paragraph>{text(observation.description)}</Paragraph><Paragraph>{observation.status === 'RESOLVED' ? t('سُجل قرار المراجع المستقل.', 'The independent reviewer’s decision was recorded.') : supportLabel(observation.status, t)}</Paragraph>
    <Paragraph>{t('هذه الملاحظة لها مسار اعتراض مستقل. لا تُستخدم إجراءات الشكوى العادية لإغلاقها أو تغييرها.', 'This observation has an independent appeal workflow. Ordinary customer-case actions do not change or close it.')}</Paragraph>
    {rows(data.data.replies).map(row => <Card key={text(row.id)}><Paragraph>{supportLabel(row.actorType, t)}</Paragraph><Paragraph>{text(row.message)}</Paragraph><Paragraph muted>{date(row.createdAt, locale)}</Paragraph></Card>)}
    {canAppeal ? <WorkflowForm testID="quality-appeal" title={t('اعتراض المزود', 'Provider appeal')} fields={[{name: 'reason', label: t('سبب الاعتراض', 'Appeal reason'), multiline: true, maxLength: 2000}]} label={t('تسجيل اعتراض المزود', 'Record provider appeal')} build={values => ({reason: supportText(values.reason, 2000)})} submit={body => api.appealQuality(reference.organizationId, reference.caseId, String(body.reason))} reload={reload}/> : null}
    {independentCandidate && observation.status === 'ASSIGNED' ? <WorkflowForm testID="quality-decision" title={t('قرار المراجع المستقل', 'Independent review decision')} fields={[{name: 'outcome', label: t('النتيجة', 'Outcome'), options: ['RETRACT', 'UPHOLD'].map(value => ({value, label: supportLabel(value, t)}))}, {name: 'reason', label: t('تسبيب القرار', 'Decision rationale'), multiline: true, maxLength: 2000}]} label={t('تسجيل قرار المراجعة', 'Record review decision')} build={values => {if (!['RETRACT', 'UPHOLD'].includes(values.outcome ?? '')) throw new Error('اختر نتيجة المراجعة. / Choose a review outcome.'); return {outcome: values.outcome, reason: supportText(values.reason, 2000)};}} submit={body => api.decideQuality(reference.organizationId, reference.caseId, body)} reload={reload}>
      <Paragraph>{t('يتحقق الخادم من استقلال المراجع؛ لا يقرر صاحب الملاحظة أو المعترض أو عضو الجهة.', 'The server verifies independence: the observer, appellant and organization members cannot decide.')}</Paragraph>
    </WorkflowForm> : null}
    <Button testID="quality-refresh" kind="quiet" label={t('تحديث سجل الملاحظة', 'Refresh observation record')} onPress={reload}/><EventHistory items={rows(data.data.history)}/>
  </Card> : null}</Resource>;
}
export function CustomerQuality({initial}: {initial?: QualityReference | null}) {
  const {t, profile} = useProduct(), [organizationId, setOrganizationId] = useState(initial?.organizationId ?? ''), [caseId, setCaseId] = useState(initial?.caseId ?? ''), [reference, setReference] = useState<QualityReference | null>(initial ?? null), [creating, setCreating] = useState(false);
  const data = useProductResource(signal => api.organizations(signal)), memberships = data.data?.filter(row => row.status === 'ACTIVE' && object(row.organization).status === 'ACTIVE') ?? [];
  const member = memberships.some(row => object(row.organization).id === organizationId), reviewer = roles(profile).some(role => ['ADMIN', 'REVIEWER'].includes(role));
  const changeOrganization = (value: string) => {setOrganizationId(value); setReference(null); setCreating(false);};
  return <Resource {...data} retry={() => void data.refresh()}>{data.data ? <>
    <Card title={t('جودة المزود والاعتراضات المستقلة', 'Provider quality and independent appeals')} testID="quality-workspace-loaded">
      {memberships.length ? <Choices testID="quality-organization-choice" label={t('جهاتك', 'Your organizations')} value={organizationId} options={memberships.map(row => ({value: text(object(row.organization).id), label: text(object(row.organization).displayName)}))} onChange={changeOrganization}/> : null}
      <Field testID="quality-organization-id" label={t('مرجع الجهة', 'Organization reference')} value={organizationId} maxLength={200} onChange={changeOrganization}/>
      <Field testID="quality-case-id" label={t('مرجع ملاحظة الجودة', 'Quality observation reference')} value={caseId} maxLength={200} onChange={value => {setCaseId(value); setReference(null);}}/>
      <Button testID="quality-read" disabled={!organizationId.trim() || !caseId.trim()} label={t('قراءة الملاحظة الأصلية', 'Read original observation')} onPress={() => {setCreating(false); setReference({organizationId: organizationId.trim(), caseId: caseId.trim()});}}/>
      {reviewer && !member ? <Button testID="quality-observe-open" kind="quiet" disabled={!organizationId.trim()} label={t('تسجيل ملاحظة على رحلة مزود', 'Record a provider trip observation')} onPress={() => {setCreating(true); setReference(null);}}/> : null}
      <Paragraph muted>{t('مرجع الملاحظة يأتي من سجل الجهة أو الإحالة المعتمدة. يتحقق الخادم من العضوية أو استقلال المراجع قبل عرض السجل.', 'Use the observation reference from the organization record or an authorized referral. The server verifies membership or reviewer independence before returning the record.')}</Paragraph>
    </Card>
    {creating && reviewer && !member ? <WorkflowForm key={organizationId} testID="quality-observe" title={t('ملاحظة جودة جديدة', 'New quality observation')} fields={[{name: 'tripId', label: t('مرجع الرحلة الأصلية لدى الجهة', 'Original trip reference for this organization'), maxLength: 160}, {name: 'reason', label: t('الملاحظة وأدلتها', 'Observation and supporting evidence'), multiline: true, maxLength: 2000}]} label={t('تسجيل الملاحظة', 'Record observation')} build={values => ({tripId: supportText(values.tripId, 160), reason: supportText(values.reason, 2000)})} submit={body => api.observeQuality(organizationId.trim(), String(body.tripId), String(body.reason))} after={result => {const row = object(result); if (typeof row.id === 'string') {setCaseId(row.id); setReference({organizationId: organizationId.trim(), caseId: row.id});}}} reload={() => setCreating(false)}/> : null}
    {reference ? <QualityRecord key={reference.organizationId + ':' + reference.caseId} reference={reference} memberships={memberships}/> : null}
  </> : null}</Resource>;
}
