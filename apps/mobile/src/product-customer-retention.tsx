import {useEffect, useRef, useState} from 'react';
import {router} from 'expo-router';
import {randomUUID} from 'expo-crypto';
import {useProduct} from './product-context';
import {useProductAction, useProductResource} from './product-hooks';
import {Row, date, object, rows, text} from './product-model';
import {Facts} from './product-record-ui';
import {Button, Card, Choices, Notice, Paragraph, Resource, Toggle} from './product-ui';
import {WorkflowForm} from './product-workflow-form';
import {customerServiceApi as api} from './product-customer-service-client';
import {supportSourcePin, supportText} from './product-customer-service-model';

function SourceDetails({source}: {source: Row}) {
  const {t} = useProduct();
  return <Card><Facts items={[[t('المستند الأصلي', 'Original document'), source.documentId], [t('الإصدار', 'Version'), source.version]]}/>
    <Button testID={'privacy-source-open-' + text(source.documentId)} kind="quiet" label={t('قراءة المستند الأصلي', 'Read original document')} onPress={() => router.push({pathname: '/documents' as never, params: {documentId: text(source.documentId)}})}/>
  </Card>;
}
function SourceCommand({sources, testID, title, label, submit, reload}: {sources: Row[]; testID: string; title: string; label: string; submit: (source: Row) => Promise<unknown>; reload: () => void}) {
  const {t} = useProduct();
  return <WorkflowForm testID={testID} title={title} fields={[{name: 'source', label: t('القرار المعتمد من المصدر', 'Approved source decision'), options: sources.map((row, index) => ({value: String(index), label: text(row.label)}))}]} label={label} build={values => {const row = sources.find((_, index) => String(index) === values.source); if (!row) throw new Error('اختر قرارًا من المصدر الحالي. / Choose a current source decision.'); return {source: supportSourcePin(row.source)};}} submit={body => submit(object(body.source))} reload={reload}>
    {sources.map((row, index) => <SourceDetails key={index} source={object(row.source)}/>)}
  </WorkflowForm>;
}
export function CustomerRetentionAdministration() {
  const {t, locale} = useProduct(), data = useProductResource(signal => api.retention(signal));
  const reload = () => void data.refresh();
  return <Resource {...data} retry={reload}>{data.data?.canActivate === true ? <Card title={t('نفاذ مدد الاحتفاظ وقرارات التصرف', 'Retention effective date and dispositions')} testID="privacy-retention-loaded">
    <Paragraph>{text(data.data.notice)}</Paragraph><Facts items={[[t('تاريخ النفاذ المعتمد', 'Approved effective date'), date(data.data.effectiveFrom, locale)]]}/>
    <Paragraph>{t('ربط قرار النفاذ أو التصرف لا يشغّل حذفًا عامًا. يبقى التنفيذ مرتبطًا بطلب وسجل وقرار أصلي محدد.', 'Binding an effective-date decision or disposition does not start general deletion. Execution remains bound to a specific request, record and original decision.')}</Paragraph>
    {!data.data.effectiveFrom && rows(data.data.sources).length ? <SourceCommand testID="privacy-retention-activate" title={t('تثبيت قرار النفاذ', 'Bind effective-date decision')} label={t('تثبيت القرار المختار', 'Bind selected decision')} sources={rows(data.data.sources)} submit={source => api.activateRetention(source)} reload={reload}/> : !data.data.effectiveFrom ? <Paragraph>{t('لا يوجد قرار نفاذ معتمد متاح. أكمل المستند ومراجعته المستقلة أولًا.', 'No approved effective-date decision is available. Complete its document and independent review first.')}</Paragraph> : null}
    {data.data.templatesReady !== true ? <WorkflowForm testID="privacy-retention-templates" label={t('تجهيز نماذج الاحتفاظ والتصرف', 'Prepare retention and disposition templates')} build={() => ({})} submit={() => api.prepareRetentionTemplates()} reload={reload}><Paragraph>{t('تجهيز النماذج لا ينشئ موافقة أو تاريخ نفاذ.', 'Preparing templates creates no approval or effective date.')}</Paragraph></WorkflowForm> : null}
    {rows(data.data.dispositionSources).filter(row => row.authorized !== true).length ? <SourceCommand testID="privacy-retention-disposition" title={t('ربط قرار التصرف المراجع', 'Bind reviewed disposition')} label={t('ربط القرار بسجله المحدد', 'Bind decision to its specified record')} sources={rows(data.data.dispositionSources).filter(row => row.authorized !== true)} submit={source => api.bindDisposition(source)} reload={reload}/> : null}
    <Button testID="privacy-retention-refresh" kind="quiet" label={t('تحديث القرارات', 'Refresh decisions')} onPress={reload}/>
  </Card> : data.data ? <Paragraph>{t('لا تتاح إدارة نفاذ الاحتفاظ لهذا الحساب.', 'Retention effective-date administration is unavailable to this account.')}</Paragraph> : null}</Resource>;
}
function ApprovedErasure({caseId, sources, reload}: {caseId: string; sources: Row[]; reload: () => void}) {
  const {t, foreground, current, authKey} = useProduct(), action = useProductAction(), [selected, setSelected] = useState(''), [confirmed, setConfirmed] = useState(false);
  const [command, setCommand] = useState<Row | null>(null), [receipt, setReceipt] = useState<Row | null>(null), [uncertain, setUncertain] = useState(false), live = useRef(foreground); live.current = foreground;
  const epoch = useRef(0);
  useEffect(() => {if (!foreground) {epoch.current++; setConfirmed(false);}}, [foreground]);
  const choice = sources.find((_, index) => String(index) === selected), source = command ? object(command.source) : object(choice?.source);
  async function execute() {
    if (!confirmed || !live.current || action.busy || receipt) return;
    let body: Row;
    try {body = command ?? {operationId: randomUUID(), source: supportSourcePin(choice?.source)};} catch {return;}
    const ticket = epoch.current;
    setCommand(body); setConfirmed(false); setUncertain(true);
    const result = await action.run(async () => {
      if (!live.current || ticket !== epoch.current) throw new Error('Review this action in the foreground.');
      // An explicit recovery retries the same operation and source, never a new erasure.
      if (command) {const options = await api.erasureOptions(caseId); if (options.enabled !== true || !live.current || ticket !== epoch.current || !current(authKey)) throw new Error('Erasure gate, account or app state changed.');}
      return api.executeErasure(caseId, body);
    }, '');
    if (result?.executed === true && result.externalReceiptSaved === true && result.operationId === body.operationId && typeof result.executionAuditId === 'string' && result.executionAuditId) {setReceipt(result); setUncertain(false);}
  }
  return <Card title={t('تنفيذ المحو المعتمد', 'Execute approved erasure')} testID="privacy-erasure-command">
    <Paragraph>{t('اختر قرار التصرف المطابق واقرأ أصله قبل التأكيد. لا تكتمل العملية إلا بإثبات تنفيذ وإيصال خارجي محفوظ من الخادم.', 'Select the matching disposition and read its original before confirming. Completion requires execution evidence and a saved external receipt from the server.')}</Paragraph>
    <Choices testID="privacy-erasure-source" label={t('قرار التصرف المعتمد', 'Approved disposition')} value={selected} options={sources.map((row, index) => ({value: String(index), label: text(row.label)}))} onChange={value => {if (!command) {setSelected(value); setConfirmed(false);}}}/>
    {source.documentId ? <SourceDetails source={source}/> : null}
    {command ? <Facts items={[[t('رقم المحاولة المثبتة', 'Pinned operation reference'), command.operationId]]}/> : null}
    <Notice error={action.error}/>
    {uncertain ? <Paragraph testID="privacy-erasure-uncertain">{t('لم يُؤكد اكتمال الإيصال. يمكنك مراجعة الطلب أو إعادة نفس المحاولة صراحةً؛ لن يُنشأ رقم تنفيذ جديد.', 'Receipt completion is unconfirmed. Review the request or explicitly retry the same operation; no new operation reference will be created.')}</Paragraph> : null}
    {receipt ? <><Paragraph testID="privacy-erasure-confirmed">{t('أكد الخادم التنفيذ وحفظ الإيصال الخارجي.', 'The server confirmed execution and saved the external receipt.')}</Paragraph><Facts items={[[t('مرجع إثبات التنفيذ', 'Execution evidence reference'), receipt.executionAuditId]]}/></> : <>
      <Toggle testID="privacy-erasure-confirm" label={command ? t('راجعت المحاولة السابقة وأؤكد استكمال نفس الإيصال', 'I reviewed the prior attempt and confirm completing the same receipt') : t('قرأت القرار وموانع الاحتفاظ وأؤكد المحو المحدد فيه', 'I read the decision and retention restrictions and confirm the specified erasure')} value={confirmed} onChange={setConfirmed}/>
      <Button testID="privacy-erasure-execute" kind="danger" label={command ? t('إعادة نفس المحاولة الموثقة', 'Retry the same recorded operation') : t('تنفيذ المحو المعتمد', 'Execute approved erasure')} disabled={!confirmed || (!command && !choice)} busy={action.busy} onPress={() => void execute()}/>
    </>}
    <Button testID="privacy-erasure-refresh" kind="quiet" busy={action.busy} label={t('قراءة حالة الطلب الحالية', 'Read current request state')} onPress={reload}/>
  </Card>;
}
export function CustomerErasure({record, refreshed}: {record: Row; refreshed: () => void}) {
  const {t, locale} = useProduct(), caseId = text(record.id), data = useProductResource(signal => api.erasureOptions(caseId, signal), [caseId]);
  const canRecord = record.canCenter === true || record.canDepartment === true, reload = () => {void data.refresh(); refreshed();};
  return <Resource {...data} retry={() => void data.refresh()}>{data.data ? <Card title={t('قرارات المحو والتجميد', 'Erasure decisions and holds')} testID="privacy-erasure-loaded">
    <Paragraph>{text(data.data.notice)}</Paragraph><Facts items={[[t('نفاذ الاحتفاظ', 'Retention effective date'), date(data.data.effectiveFrom, locale)], [t('نطاق الطلب', 'Request domain'), data.data.requestDomain]]}/>
    {canRecord && data.data.enabled === true && rows(data.data.sources).length ? <ApprovedErasure caseId={caseId} sources={rows(data.data.sources)} reload={reload}/> : <Paragraph>{t('لا يتاح المحو هنا دون تفعيل وقرار أصلي مطابق. تبقى مراجعة موانع الاحتفاظ واجبة.', 'Erasure is unavailable without activation and a matching original decision. Retention restrictions still apply.')}</Paragraph>}
    {canRecord ? <WorkflowForm testID="privacy-hold" title={t('تسجيل تجميد', 'Record hold')} fields={[{name: 'reason', label: t('سبب التجميد', 'Hold reason'), multiline: true, maxLength: 1000}, {name: 'scope', label: t('النطاق', 'Scope'), value: 'RECORD', options: [{value: 'RECORD', label: t('هذا السجل', 'This record')}, {value: 'DOMAIN', label: t('جميع سجلات العضو في هذا النطاق', 'All member records in this domain')}]}]} label={t('تسجيل التجميد', 'Record hold')} build={values => ({reason: supportText(values.reason, 1000, 5), entireDomain: values.scope === 'DOMAIN'})} submit={body => api.hold(caseId, body)} reload={reload}/> : null}
    {rows(data.data.holds).map(hold => <Card key={text(hold.id)} title={t('تجميد قائم', 'Active hold')}><Paragraph>{text(hold.reason)}</Paragraph>{hold.releasePending === true && hold.canConfirmRelease !== true ? <Paragraph testID={'privacy-hold-pending-' + text(hold.id)}>{t('ينتظر رفع التجميد تأكيد مراجع مخول آخر.', 'Hold release is awaiting another authorized reviewer.')}</Paragraph> : <WorkflowForm testID={'privacy-hold-release-' + text(hold.id)} fields={[{name: 'reason', label: t('سبب رفع التجميد', 'Reason for release'), multiline: true, maxLength: 1000}]} label={hold.releasePending === true ? t('تأكيد رفع التجميد', 'Confirm hold release') : t('طلب رفع التجميد', 'Request hold release')} build={values => ({reason: supportText(values.reason, 1000, 5)})} submit={body => api.releaseHold(caseId, text(hold.id), String(body.reason))} reload={reload}/>}</Card>)}
  </Card> : null}</Resource>;
}
