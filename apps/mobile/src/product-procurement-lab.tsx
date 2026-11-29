import {useRef, useState} from 'react';
import {randomUUID} from 'expo-crypto';
import {useLocalSearchParams} from 'expo-router';
import {useProduct} from './product-context';
import {useProductAction, useProductResource} from './product-hooks';
import {date, money, object, query, roles, Row, rows, text} from './product-model';
import {Facts, State} from './product-record-ui';
import {Button, Card, Choices, Field, Notice, Paragraph, Resource, Screen, SignIn, Toggle} from './product-ui';
import {WorkflowField, WorkflowForm} from './product-workflow-form';
import {useRequestKey} from './product-request-key';
import {procurementLabApi as api} from './product-procurement-lab-client';
import {labActionLabel, labActionRoles, labPayload, labSession, labWorkspace, syntheticLines} from './product-procurement-lab-model';
import {LabIntegration} from './product-procurement-lab-integration';
import {safeReturnTo} from './navigation';

export default function ProcurementLab() {
  const {t, profile, authKey} = useProduct(), params = useLocalSearchParams<{sessionId?: string; view?: string}>(), sessionId = typeof params.sessionId === 'string' ? params.sessionId : '', view = params.view === 'INTEGRATION' ? 'INTEGRATION' : 'SIMULATION';
  return <Screen testID="procurement-lab-screen" title={t('تجربة المشتريات وإعداد الربط', 'Procurement simulation and integration preparation')}>
    {!profile ? <SignIn returnTo={safeReturnTo('/procurement-lab' + query({sessionId, view}))}/> : roles(profile).includes('ADMIN') ? <LabWorkspace key={JSON.stringify([authKey, sessionId, view])} initialId={sessionId} initialView={view}/> : <Paragraph>{t('تحتاج هذه المساحة إلى مالك المنصة الإداري الحالي.', 'This workspace requires the current administrative platform owner.')}</Paragraph>}
  </Screen>;
}
function LabWorkspace({initialId, initialView}: {initialId: string; initialView: string}) {
  const {t, locale} = useProduct(), data = useProductResource(async signal => labWorkspace(await api.workspace(signal))), [selected, setSelected] = useState(initialId), [view, setView] = useState(initialView), [create, setCreate] = useState(false);
  return <><Paragraph>{t('بيانات مصطنعة. لا تنشئ هذه التجربة جهة أو مستندًا معتمدًا أو قيدًا ماليًا حقيقيًا، ولا تسجل قبول ممثل جهة حقيقية.', 'Synthetic data. This simulation creates no real organization, approved business document or financial posting, and records no real representative acceptance.')}</Paragraph>
    <Button testID="procurement-lab-refresh" kind="quiet" label={t('تحديث المساحة', 'Refresh workspace')} onPress={() => void data.refresh()}/>
    <Resource {...data} retry={() => void data.refresh()}>{data.data ? <>
      <Paragraph testID="procurement-lab-loaded">{t('مساحة المحاكاة المحفوظة', 'Saved simulation workspace')}</Paragraph>
      <Choices testID="procurement-lab-view" label={t('المساحة', 'Workspace')} value={view} onChange={setView} options={[{value: 'SIMULATION', label: t('التجارب المحفوظة', 'Saved simulations')}, {value: 'INTEGRATION', label: t('إعداد الربط وعقد التبادل', 'Integration settings and exchange contract')}]}/>
      {view === 'INTEGRATION' ? <LabIntegration key={text(object(data.data.integration).revision)} integration={object(data.data.integration)} contract={object(data.data.contract)} reload={() => void data.refresh()}/> : <>
        {object(object(data.data.capabilities).create).allowed === true ? <Button testID="lab-create-open" kind="quiet" label={t('تجربة مصطنعة جديدة', 'New synthetic simulation')} onPress={() => setCreate(!create)}/> : <Paragraph>{t('بلغت المساحة حد التجارب المحفوظة.', 'The workspace reached its retained simulation limit.')}</Paragraph>}
        {create ? <LabCreation saved={record => {setSelected(text(record.id)); setCreate(false); void data.refresh();}}/> : null}
        {rows(data.data.sessions).map(row => <Card key={text(row.id)}><State value={row.status}/><Facts items={[[t('المبلغ التجريبي', 'Simulation amount'), money(row.amountMinor, 'SAR', locale)], [t('التاريخ', 'Date'), date(row.createdAt, locale)]]}/><Button testID={'lab-open-' + row.id} label={t('فتح التجربة', 'Open simulation')} onPress={() => {setSelected(text(row.id)); setCreate(false);}}/></Card>)}
        {selected ? <LabSession key={selected} sessionId={selected}/> : null}
      </>}
    </> : null}</Resource></>;
}
type DraftLine = {id: string; description: string; quantity: string; price: string; tax: string; treatment: string; reason: string};
function LabCreation({saved}: {saved: (record: Row) => void}) {
  const {t} = useProduct(), action = useProductAction(), [confirmed, setConfirmed] = useState(false), [error, setError] = useState(''), [locked, setLocked] = useState(false);
  const request = useRef<Row | null>(null), sequence = useRef(2);
  const [lines, setLines] = useState<DraftLine[]>([{id: 'line-1', description: t('معدات مصطنعة للتجربة', 'Synthetic test equipment'), quantity: '3', price: '10.00', tax: '4.50', treatment: 'TAXABLE', reason: t('ضريبة صريحة للتجربة فقط', 'Explicit simulation tax only')}, {id: 'line-2', description: t('مستلزمات مصطنعة للتجربة', 'Synthetic test supplies'), quantity: '2', price: '5.00', tax: '0.00', treatment: 'EXEMPT', reason: t('إعفاء تجريبي فقط', 'Simulation exemption only')}]);
  const change = (id: string, key: keyof DraftLine, value: string) => {if (locked) return; setLines(previous => previous.map(line => line.id === id ? {...line, [key]: value} : line)); setConfirmed(false);};
  return <Card title={t('بنود التجربة', 'Simulation lines')}><Paragraph>{t('الضريبة مبلغ صريح لكل بند؛ لا تُفترض نسبة ضريبية أو معاملة حقيقية.', 'Tax is an explicit amount for each line; no actual tax rate or treatment is assumed.')}</Paragraph>
    {lines.map(line => <Card key={line.id}>
      {(['description', 'quantity', 'price', 'tax', 'reason'] as const).map(key => <Field key={key} testID={'lab-line-' + line.id + '-' + key} label={key === 'description' ? t('الوصف', 'Description') : key === 'quantity' ? t('الكمية', 'Quantity') : key === 'price' ? t('سعر الوحدة بالريال', 'Unit price in SAR') : key === 'tax' ? t('ضريبة البند بالريال', 'Line tax in SAR') : t('سبب المعاملة الضريبية', 'Tax treatment reason')} value={line[key]} onChange={value => change(line.id, key, value)} editable={!locked} maxLength={key === 'description' || key === 'reason' ? 1000 : 20} keyboard={['quantity', 'price', 'tax'].includes(key) ? 'decimal-pad' : 'default'}/>)}
      <Choices testID={'lab-line-' + line.id + '-treatment'} label={t('المعاملة الضريبية', 'Tax treatment')} value={line.treatment} onChange={value => change(line.id, 'treatment', value)} options={[{value: 'TAXABLE', label: t('خاضع للضريبة', 'Taxable')}, {value: 'EXEMPT', label: t('معفى', 'Exempt')}, {value: 'ZERO_RATED', label: t('نسبة صفرية', 'Zero rated')}]}/>
      <Button testID={'lab-line-remove-' + line.id} kind="quiet" disabled={locked || lines.length <= 1} label={t('حذف البند', 'Remove line')} onPress={() => {setLines(lines.filter(item => item.id !== line.id)); setConfirmed(false);}}/>
    </Card>)}
    <Button testID="lab-line-add" kind="quiet" disabled={locked || lines.length >= 20} label={t('إضافة بند', 'Add line')} onPress={() => {setLines([...lines, {id: 'line-' + (++sequence.current), description: '', quantity: '1', price: '', tax: '0.00', treatment: 'EXEMPT', reason: ''}]); setConfirmed(false);}}/>
    <Toggle testID="lab-create-confirm" label={t('أؤكد إنشاء تجربة مصطنعة بهذه البنود', 'I confirm a synthetic simulation with these lines')} value={confirmed} disabled={locked} onChange={setConfirmed}/>
    <Button testID="lab-create-save" disabled={!confirmed} busy={action.busy} label={locked ? t('استعادة نتيجة الطلب نفسه', 'Recover this same request') : t('إنشاء التجربة', 'Create simulation')} onPress={() => {
      if (!confirmed) return;
      try {if (!request.current) {const values = Object.fromEntries(lines.flatMap(line => Object.entries(line).filter(([key]) => key !== 'id').map(([key, value]) => [line.id + '-' + key, value]))); request.current = {requestId: randomUUID(), scenario: 'STANDARD_V1', lines: syntheticLines(values, lines.map(line => line.id))};} setError(''); setLocked(true); const body = request.current; void action.run(async () => labSession(await api.create(body)), '').then(result => {if (result) saved(result);});} catch (value) {setError(value instanceof Error ? value.message : 'Invalid simulation lines');}
    }}/><Notice error={error || action.error}/>{locked ? <Paragraph>{t('تحتفظ إعادة المحاولة بالبنود نفسها ومعرّف الطلب نفسه حتى تتأكد النتيجة.', 'A retry keeps the same lines and request identity until the result is confirmed.')}</Paragraph> : null}
  </Card>;
}
function LabSession({sessionId}: {sessionId: string}) {
  const data = useProductResource(async signal => labSession(await api.session(sessionId, signal), sessionId), [sessionId]);
  return <Resource {...data} retry={() => void data.refresh()}>{data.data ? <LabRecord key={text(data.data.revision) + ':' + text(data.data.digest)} record={data.data} reload={() => void data.refresh()}/> : null}</Resource>;
}
function LabRecord({record, reload}: {record: Row; reload: () => void}) {
  const {t, locale} = useProduct(), [role, setRole] = useState('MAKER'), [selected, setSelected] = useState('');
  const available = Object.entries(object(record.actions)).filter(([key, value]) => Object.hasOwn(labActionRoles, key) && object(value).allowed === true && object(value).role === role);
  return <Card title={t('الحالة والأدلة التجريبية', 'Simulation state and evidence')} testID="lab-session-loaded"><State value={record.status}/><Facts items={[[t('الإجمالي التجريبي', 'Simulation total'), money(object(record.totals).amountMinor, 'SAR', locale)], [t('المسوى تجريبيًا', 'Simulated settlement'), money(object(record.totals).settledMinor, 'SAR', locale)], [t('المسترد تجريبيًا', 'Simulated recovery'), money(object(record.totals).recoveredMinor, 'SAR', locale)], [t('الصافي التجريبي', 'Simulation net'), money(object(record.totals).netPaidMinor, 'SAR', locale)], [t('إصدار التجربة', 'Simulation revision'), record.revision]]}/>
    {rows(record.lines).map(line => <Card key={text(line.lineId)} title={text(line.description)}><Facts items={[[t('الكمية', 'Quantity'), line.quantity], [t('سعر الوحدة', 'Unit price'), money(line.unitPriceMinor, 'SAR', locale)], [t('ضريبة البند', 'Line tax'), money(line.taxMinor, 'SAR', locale)], [t('المستلم', 'Received'), line.receivedQuantity], [t('المتبقي', 'Remaining'), line.remainingQuantity], [t('المعاد', 'Returned'), line.returnedQuantity]]}/></Card>)}
    <Choices testID="lab-role" label={t('الدور داخل المحاكاة', 'Role within the simulation')} value={role} onChange={value => {setRole(value); setSelected('');}} options={rows(record.roles).map(row => ({value: text(row.id), label: text(locale === 'ar' ? row.labelAr : row.labelEn)}))}/><Paragraph>{t('هذا اختيار دور تجريبي؛ يسجل الخادم حسابك الفعلي ولا يمنح صلاحية عمل أو توقيعًا حقيقيًا.', 'This selects a simulated role; the server records your actual account and grants no real business authority or signature.')}</Paragraph>
    {available.map(([key]) => <Button key={key} testID={'lab-action-' + key} label={labActionLabel(key, t)} onPress={() => setSelected(key)}/>)}
    {selected && available.some(([key]) => key === selected) ? <LabActionForm key={selected + ':' + role} record={record} action={selected} role={role} reload={reload}/> : null}
    {object(record.acceptance).valid === true ? <Paragraph testID="lab-simulation-accepted">{t('اكتمل القبول التجريبي لهذه الدورة فقط؛ القبول الحقيقي وإقفال المشروع غير مسجلين بهذا الإجراء.', 'Only this simulation cycle has accepted evidence; this action records neither real representative acceptance nor project closure.')}</Paragraph> : null}
    <Card title={t('سجل الحركات التجريبية', 'Simulation movement history')}>{rows(record.simulatedLedger).map(row => <Facts key={text(row.id)} items={[[t('الحالة', 'State'), row.status], [t('مرجع الحركة', 'Movement reference'), row.reference], [t('المبلغ التجريبي', 'Simulation amount'), money(row.amountMinor, 'SAR', locale)]]}/>)}</Card>
    <Card title={t('سجل الإجراءات', 'Action history')}>{rows(record.events).map(row => <Paragraph key={text(row.id)}>{labActionLabel(text(row.action), t) + ' · ' + text(row.revision) + ' · ' + date(row.occurredAt, locale)}</Paragraph>)}</Card>
    <Button testID="lab-session-refresh" kind="quiet" label={t('إعادة قراءة التجربة', 'Read current simulation')} onPress={reload}/>
  </Card>;
}
function LabActionForm({record, action, role, reload}: {record: Row; action: string; role: string; reload: () => void}) {
  const {t} = useProduct(), request = useRequestKey(), fields: WorkflowField[] = [];
  if (['RECOMMEND', 'APPROVE', 'APPROVE_SETTLEMENT', 'APPROVE_RECOVERY'].includes(action)) fields.push({name: 'decision', label: t('القرار التجريبي', 'Simulation decision'), options: [{value: 'APPROVE', label: t('موافقة تجريبية', 'Simulated approval')}, {value: 'DECLINE', label: t('رفض تجريبي', 'Simulated decline')}]}, {name: 'note', label: t('سبب القرار', 'Decision reason'), multiline: true, maxLength: 1000});
  if (['INVOICE', 'RECEIVE', 'CONFIRM_SETTLEMENT', 'CONFIRM_RECOVERY', 'REVERSE'].includes(action)) fields.push({name: 'reference', label: t('مرجع الإثبات التجريبي', 'Simulation evidence reference'), maxLength: 200});
  if (action === 'RECEIVE') rows(record.lines).forEach((line, index) => {if (Number(line.remainingQuantity) > 0) fields.push({name: 'quantity' + index, label: text(line.description) + ' · ' + t('الكمية المستلمة', 'Received quantity'), value: '0', keyboard: 'numeric'});});
  if (['RECEIPT_ACCEPTANCE', 'ACCEPTANCE'].includes(action)) fields.push({name: 'note', label: t('ملاحظة القبول التجريبي', 'Simulation acceptance note'), multiline: true, maxLength: 1000});
  if (['CANCEL', 'REVERSE'].includes(action)) fields.push({name: 'reason', label: t('سبب الإجراء', 'Action reason'), multiline: true, maxLength: 1000});
  return <WorkflowForm testID="lab-action-form" title={labActionLabel(action, t)} label={t('تسجيل الإجراء التجريبي', 'Record simulation action')} confirmLabel={t('راجعت دليل التجربة وأؤكد إجراءً مصطنعًا فقط', 'I reviewed the simulation evidence and confirm a synthetic action only')} fields={fields} build={values => request({expectedRevision: record.revision, expectedDigest: record.digest, action, role, payload: labPayload(action, values, record)})} submit={async body => labSession(await api.act(text(record.id), body), text(record.id))} reload={reload}/>;
}
