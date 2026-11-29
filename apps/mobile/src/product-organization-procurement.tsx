import {useState} from 'react';
import {router} from 'expo-router';
import * as Crypto from 'expo-crypto';
import {organizationApi} from './product-organization-client';
import {CommandNotice, useCenterCommand} from './product-center-command';
import {useProduct} from './product-context';
import {useProductResource} from './product-hooks';
import {date, money, object, Row, rows, text} from './product-model';
import {Facts, State} from './product-record-ui';
import {Button, Card, Choices, Field, Paragraph, Resource, Toggle} from './product-ui';
import {ProcurementDrafts} from './product-organization-documents';

const definitions = [
  ['recommend', 'recommend', 'توصية المشتريات', 'Procurement recommendation', 'decision'],
  ['approve', 'approve', 'قرار الإدارة العليا', 'Management decision', 'decision'],
  ['invoice', 'invoice', 'تسجيل الفاتورة', 'Record supplier invoice', 'INVOICE'],
  ['receive', 'receipts', 'استلام توريد', 'Record delivery receipt', 'RECEIPT'],
  ['receiptAcceptance', 'receipt-acceptance', 'قبول الاستلام', 'Accept delivery evidence', 'RECEIPT_ACCEPTANCE'],
  ['prepareSettlement', 'settlement/prepare', 'تجهيز التسوية', 'Prepare settlement', 'account'],
  ['approveSettlement', 'settlement/approve', 'قرار التسوية', 'Settlement decision', 'decision'],
  ['confirmSettlement', 'settlement/confirm', 'تأكيد التسوية الخارجية', 'Confirm external settlement', 'SETTLEMENT'],
  ['cancel', 'cancel', 'إلغاء الطلب', 'Cancel order', 'cancel'],
  ['reverse', 'reverse', 'تسجيل العكس', 'Record reversal', 'REVERSAL'],
  ['prepareRecovery', 'recovery/prepare', 'تجهيز الاسترداد', 'Prepare recovery', 'account'],
  ['approveRecovery', 'recovery/approve', 'قرار الاسترداد', 'Recovery decision', 'decision'],
  ['confirmRecovery', 'recovery/confirm', 'تأكيد الاسترداد الخارجي', 'Confirm external recovery', 'RECOVERY'],
  ['acceptance', 'acceptance', 'القبول المستقل للأدلة', 'Independent evidence acceptance', 'FINAL_ACCEPTANCE'],
] as const;
type Definition = typeof definitions[number];
const allowed = (value: unknown) => object(value).allowed === true;
const validDocument = (row: Row) => row.valid === true && typeof row.id === 'string' && Number.isSafeInteger(row.version) && Number(row.version) > 0 && typeof row.hash === 'string' && /^[a-f0-9]{64}$/.test(row.hash);
export function procurementEvidence(workspace: Row, order: Row, kind: string) {
  return rows(object(workspace.documents).evidence).filter(row => validDocument(row) && row.purpose === 'F08_PROCUREMENT_EVIDENCE_V1' && row.kind === kind && object(row.payload).orderId === order.id && object(row.payload).contractHash === object(order.contract).hash);
}
function sourceBody(row: Row) {return {documentId: text(row.id), documentVersion: row.version, documentHash: text(row.hash)};}
function verifyOrder(value: Row, organizationId: string, orderId?: string) {
  if (value.organizationId !== organizationId || (orderId && value.id !== orderId) || typeof value.id !== 'string' || value.currency !== 'SAR' || !Number.isSafeInteger(value.revision) || Number(value.revision) < 1 || typeof value.digest !== 'string' || !/^[a-f0-9]{64}$/.test(value.digest)) throw new Error('تعذرت مطابقة طلب المشتريات والجهة. / Procurement order could not be matched to its organization.');
  return value;
}
export function OrganizationProcurement({organizationId}: {organizationId: string}) {
  const {t} = useProduct(), [selected, setSelected] = useState('');
  const data = useProductResource(async signal => {const workspace = await organizationApi.procurement(organizationId, signal); if (object(workspace.organization).id !== organizationId) throw new Error('Organization source mismatch.'); return workspace;}, [organizationId]);
  const refresh = () => void data.refresh();
  return <><Button testID="procurement-refresh" kind="quiet" label={t('تحديث المشتريات', 'Refresh procurement')} onPress={refresh}/><Resource {...data} retry={refresh}>{data.data ? <>
    <Card testID="procurement-workspace" title={t('طلبات المشتريات', 'Procurement orders')}><Paragraph>{t('تعرض الإجراءات صلاحية الحساب المعين في المصادر الحالية. تجهيز القيود وتسجيل الإثباتات لا يرسلان أموالًا.', 'Actions follow the named account authority in current source records. Preparing entries and recording evidence do not transfer funds.')}</Paragraph>
      {rows(data.data.orders).map(row => <Card key={text(row.id)} title={text(row.purchaseReference)}><State value={row.status}/><Button testID={'procurement-order-' + text(row.id)} label={t('فتح الطلب', 'Open order')} onPress={() => setSelected(text(row.id))}/></Card>)}
      {!rows(data.data.orders).length ? <Paragraph muted>{t('لا توجد طلبات مشتريات حالية.', 'There are no current procurement orders.')}</Paragraph> : null}
    </Card>
    {selected ? <ProcurementDetail key={selected} organizationId={organizationId} orderId={selected} workspace={data.data} refresh={refresh}/> : <><ProcurementCreate organizationId={organizationId} workspace={data.data} refresh={refresh}/><ProcurementDrafts organizationId={organizationId} workspace={data.data}/></>}
    {selected ? <Button testID="procurement-new" kind="quiet" label={t('طلب جديد من عقد موقع', 'New order from a signed contract')} onPress={() => setSelected('')}/> : null}
  </> : null}</Resource></>;
}
function ProcurementCreate({organizationId, workspace, refresh}: {organizationId: string; workspace: Row; refresh: () => void}) {
  const {t} = useProduct(), command = useCenterCommand(refresh), [selected, setSelected] = useState(''), [reviewed, setReviewed] = useState(false), [requestId] = useState(() => Crypto.randomUUID());
  const capabilities = object(workspace.capabilities), contracts = rows(object(workspace.documents).contracts).filter(row => validDocument(row) && object(row.payload).makerAccountId === object(workspace.actor).accountId), contract = contracts.find(row => row.id === selected);
  return <Card title={t('إنشاء طلب من عقد معتمد', 'Create an order from an approved contract')}>
    {allowed(capabilities.create) ? <><Choices testID="procurement-contract" label={t('العقد الموقع الحالي', 'Current signed contract')} value={selected} options={contracts.map(row => ({value: text(row.id), label: text(row.referenceNumber) + ' · ' + text(row.title) + ' · v' + text(row.version)}))} onChange={value => {if (!command.disabled) {setSelected(value); setReviewed(false);}}}/>
      {contract ? <><ProcurementDocument organizationId={organizationId} title={t('العقد المختار', 'Selected contract')} row={contract}/><ProcurementTerms row={object(contract.payload)}/></> : null}
      <Toggle testID="procurement-create-reviewed" label={t('راجعت العقد والجهة والمبلغ والأطراف المعينين', 'I reviewed the contract, organization, amount and named participants')} value={reviewed} onChange={setReviewed} disabled={command.disabled}/>
      <Button testID="procurement-create-save" label={t('إنشاء طلب المشتريات', 'Create procurement order')} disabled={command.disabled || !contract || !reviewed} onPress={() => void command.run(async () => {if (!contract) return; const result = verifyOrder(await organizationApi.createProcurement(organizationId, {requestId, contractDocumentId: contract.id, contractVersion: contract.version, contractHash: contract.hash}), organizationId); if (object(result.command).requestId !== requestId) throw new Error('Procurement command mismatch.');})}/>
    </> : <Paragraph>{text(object(capabilities.create).reason, t('يلزم عقد موقع وصلاحية منشئ الطلب.', 'A signed contract and named creator authority are required.'))}</Paragraph>}
    {allowed(capabilities.installTemplates) ? <Button testID="procurement-install-templates" kind="quiet" disabled={command.disabled} label={t('تجهيز نماذج المشتريات للجهة', 'Prepare organization procurement templates')} onPress={() => void command.run(() => organizationApi.installProcurement(organizationId))}/> : null}
    <CommandNotice command={command} refresh={refresh} testID="procurement-create"/>
  </Card>;
}
function ProcurementDetail({organizationId, orderId, workspace, refresh}: {organizationId: string; orderId: string; workspace: Row; refresh: () => void}) {
  const data = useProductResource(async signal => verifyOrder(await organizationApi.procurementOrder(organizationId, orderId, signal), organizationId, orderId), [organizationId, orderId]);
  return <Resource {...data} retry={() => void data.refresh()}>{data.data ? <ProcurementOrder key={text(data.data.digest)} organizationId={organizationId} row={data.data} workspace={workspace} refresh={refresh}/> : null}</Resource>;
}
function ProcurementOrder({organizationId, row, workspace, refresh}: {organizationId: string; row: Row; workspace: Row; refresh: () => void}) {
  const {t, locale} = useProduct(), integrity = object(row.integrity), totals = object(row.totals), acceptance = object(row.acceptance), [view, setView] = useState('ACTIONS');
  const sourceRows: Array<[string, Row]> = [[t('العقد', 'Contract'), object(row.contract)], [t('المورد', 'Supplier'), object(row.supplier)], [t('الفاتورة', 'Invoice'), object(row.invoice)], [t('قبول الاستلام', 'Delivery acceptance'), object(row.receiptAcceptance)], [t('العكس', 'Reversal'), object(row.reversal)], [t('قبول الأدلة', 'Evidence acceptance'), object(acceptance.document)]];
  return <Card testID="procurement-order-detail" title={text(row.purchaseReference)}><State value={row.status}/><Facts items={[[t('الإصدار الحالي', 'Current revision'), row.revision]]}/>
    {integrity.valid !== true ? <Card><Paragraph>{t('تحتاج المصادر إلى مراجعة قبل المتابعة.', 'Source records need review before continuing.')}</Paragraph>{Array.isArray(integrity.reviewReasons) ? integrity.reviewReasons.map((reason, i) => <Paragraph key={i}>{text(reason)}</Paragraph>) : null}</Card> : null}
    <Facts items={[[t('الإجمالي', 'Total'), money(totals.amountMinor, row.currency, locale)], [t('المسوّى', 'Settled'), money(totals.settledMinor, row.currency, locale)], [t('المسترد', 'Recovered'), money(totals.recoveredMinor, row.currency, locale)], [t('الأثر الصافي', 'Net paid'), money(totals.netPaidMinor, row.currency, locale)], [t('المتبقي للتسوية', 'Remaining settlement'), money(totals.remainingMinor, row.currency, locale)], [t('المتبقي للاسترداد', 'Required recovery'), money(totals.recoveryRequiredMinor, row.currency, locale)]]}/>
    <Choices testID="procurement-detail-view" label={t('تفاصيل الطلب', 'Order details')} value={view} onChange={setView} options={[{value: 'ACTIONS', label: t('الإجراءات', 'Actions')}, {value: 'CONTRACT', label: t('العقد والبنود', 'Contract and items')}, {value: 'EVIDENCE', label: t('الإثباتات', 'Evidence')}, {value: 'HISTORY', label: t('السجل', 'History')}]}/>
    {view === 'ACTIONS' ? definitions.map(definition => integrity.valid === true && allowed(object(row.actions)[definition[0]]) ? <ProcurementAction key={definition[0]} organizationId={organizationId} order={row} workspace={workspace} definition={definition} refresh={refresh}/> : <Card key={definition[0]} title={t(definition[2], definition[3])}><Paragraph muted>{text(object(object(row.actions)[definition[0]]).reason, t('غير متاح في الحالة الحالية.', 'Unavailable in the current state.'))}</Paragraph></Card>) : null}
    {view === 'CONTRACT' ? <><ProcurementTerms row={object(row.terms)}/>{rows(row.lines).map(line => <Card key={text(line.lineId)} title={text(line.description)}><Facts items={[[t('الكمية المطلوبة', 'Ordered quantity'), line.quantity], [t('سعر الوحدة', 'Unit price'), money(line.unitPriceMinor, row.currency, locale)], [t('الضريبة المصرح بها', 'Declared tax'), money(line.taxMinor, row.currency, locale)], [t('الإجمالي', 'Total'), money(line.totalMinor, row.currency, locale)], [t('المستلم', 'Received'), line.receivedQuantity], [t('المتبقي', 'Remaining'), line.remainingQuantity], [t('المعاد', 'Returned'), line.returnedQuantity]]}/></Card>)}</> : null}
    {view === 'EVIDENCE' ? <><ProcurementDrafts organizationId={organizationId} workspace={workspace} order={row}/>{sourceRows.filter(([, source]) => source.id).map(([title, source]) => <ProcurementDocument key={title} organizationId={organizationId} title={title} row={source}/>)}
      {rows(row.receipts).map(receipt => <Card key={text(receipt.id)} title={t('سجل استلام', 'Delivery receipt')}><ProcurementDocument organizationId={organizationId} row={object(receipt.document)}/><Facts items={[[t('المستلم', 'Received by'), receipt.receivedByAccountId], [t('التاريخ', 'Date'), date(receipt.createdAt, locale)]]}/>{rows(receipt.lines).map(line => <Paragraph key={text(line.lineId)}>{text(rows(row.lines).find(item => item.lineId === line.lineId)?.description)} · {text(line.quantity)}</Paragraph>)}</Card>)}
      {rows(row.moneyProofs).map(proof => <Card key={text(proof.id)} title={proof.kind === 'RECOVERY' ? t('إثبات الاسترداد', 'Recovery evidence') : t('إثبات التسوية', 'Settlement evidence')}><State value={proof.status}/><Facts items={[[t('المبلغ', 'Amount'), integrity.valid === true ? money(proof.amountMinor, proof.currency, locale) : t('يحتاج مراجعة', 'Needs review')], [t('القيد المالي', 'Financial entry'), proof.financeEntryId], [t('معد القيد', 'Prepared by'), proof.preparedByAccountId], [t('المعتمد', 'Approved by'), proof.approvedByAccountId], [t('مؤكد التنفيذ', 'Execution confirmed by'), proof.confirmedByAccountId], [t('تاريخ التنفيذ', 'Transferred at'), date(proof.transferredAt, locale)]]}/>{object(proof.document).id ? <ProcurementDocument organizationId={organizationId} row={object(proof.document)}/> : null}</Card>)}
      {object(acceptance.document).id ? <Card title={t('قبول أدلة الطلب', 'Order evidence acceptance')}><Paragraph>{acceptance.valid === true ? t('قبول الأدلة مسجل لهذا الطلب.', 'Evidence acceptance is recorded for this order.') : text(acceptance.reason)}</Paragraph><Facts items={[[t('المراجع المستقل', 'Independent reviewer'), acceptance.actorName], [t('التاريخ', 'Date'), date(acceptance.acceptedAt, locale)]]}/></Card> : null}
    </> : null}
    {view === 'HISTORY' ? <>{['recommendation', 'approval'].map(key => object(row[key]).decision ? <Card key={key} title={key === 'recommendation' ? t('التوصية', 'Recommendation') : t('قرار الإدارة', 'Management decision')}><Facts items={[[t('القرار', 'Decision'), object(row[key]).decision], [t('صاحب القرار', 'Decision maker'), object(row[key]).actorAccountId], [t('المسوغات', 'Rationale'), object(row[key]).note]]}/></Card> : null)}{rows(row.events).map(event => <Card key={text(event.id)} title={text(event.action)}><Facts items={[[t('الحساب', 'Account'), event.actorAccountId], [t('الإصدار الناتج', 'Resulting revision'), event.afterRevision], [t('التاريخ', 'Date'), date(event.createdAt, locale)]]}/></Card>)}</> : null}
  </Card>;
}
function ProcurementAction({organizationId, order, workspace, definition, refresh}: {organizationId: string; order: Row; workspace: Row; definition: Definition; refresh: () => void}) {
  const {t} = useProduct(), [key, path, ar, en, type] = definition, prefix = 'procurement-' + key, command = useCenterCommand(refresh);
  const [decision, setDecision] = useState(''), [note, setNote] = useState(''), [selected, setSelected] = useState(''), [reviewed, setReviewed] = useState(false), [requestId] = useState(() => Crypto.randomUUID());
  const evidence = procurementEvidence(workspace, order, type), document = evidence.find(row => row.id === selected), accounts = rows(workspace.financeAccounts).filter(row => row.currency === 'SAR');
  const ready = type === 'decision' ? Boolean(decision && note.trim()) : type === 'account' ? accounts.some(row => row.id === selected) : type === 'cancel' ? Boolean(note.trim()) : Boolean(document);
  async function submit() {
    const payload = type === 'decision' ? {decision, note: note.trim()} : type === 'account' ? {financeAccountId: selected} : type === 'cancel' ? {reason: note.trim()} : sourceBody(document!);
    const result = verifyOrder(await organizationApi.procurementAction(organizationId, text(order.id), path, {requestId, expectedRevision: order.revision, expectedDigest: order.digest, ...payload}), organizationId, text(order.id));
    if (object(result.command).requestId !== requestId) throw new Error('Procurement command mismatch.');
  }
  return <Card testID={prefix} title={t(ar, en)}>
    {type === 'decision' ? <Choices testID={prefix + '-decision'} label={t('القرار', 'Decision')} value={decision} onChange={value => {if (!command.disabled) {setDecision(value); setReviewed(false);}}} options={[{value: 'APPROVE', label: t('موافقة', 'Approve')}, {value: 'DECLINE', label: t('رفض', 'Decline')}]}/> : null}
    {type === 'decision' || type === 'cancel' ? <Field testID={prefix + '-note'} label={t('مسوغات الإجراء', 'Action rationale')} value={note} onChange={value => {setNote(value); setReviewed(false);}} multiline maxLength={2000} editable={!command.disabled}/> : null}
    {type === 'account' ? <Choices testID={prefix + '-account'} label={t('الحساب المالي بالريال', 'Financial account in SAR')} value={selected} options={accounts.map(row => ({value: text(row.id), label: text(row.name)}))} onChange={value => {if (!command.disabled) {setSelected(value); setReviewed(false);}}}/> : null}
    {!['decision', 'account', 'cancel'].includes(type) ? <>{evidence.length ? <Choices testID={prefix + '-document'} label={t('الإثبات الموقع المرتبط بهذا الطلب', 'Signed evidence bound to this order')} value={selected} options={evidence.map(row => ({value: text(row.id), label: text(row.referenceNumber) + ' · v' + text(row.version)}))} onChange={value => {if (!command.disabled) {setSelected(value); setReviewed(false);}}}/> : <Paragraph>{t('لا يوجد إثبات موقع صالح لهذا الإجراء في الطلب.', 'No valid signed evidence is available for this action on this order.')}</Paragraph>}{document ? <ProcurementDocument organizationId={organizationId} row={document}/> : null}</> : null}
    <Toggle testID={prefix + '-reviewed'} label={t('راجعت الإجراء وإصدارات مصادره وأطلب تسجيله بصلاحيتي', 'I reviewed this action and its source versions and request it under my authority')} value={reviewed} onChange={setReviewed} disabled={command.disabled}/>
    <CommandNotice command={command} refresh={refresh} testID={prefix}/><Button testID={prefix + '-save'} label={t(ar, en)} disabled={command.disabled || !ready || !reviewed} onPress={() => void command.run(submit)}/>
  </Card>;
}
export function ProcurementDocument({row, title, organizationId}: {row: Row; title?: string; organizationId: string}) {
  const {t} = useProduct(), payload = object(row.payload);
  return <Card title={title ?? text(row.title, t('مصدر موقع', 'Signed source'))}><Facts items={[[t('المرجع', 'Reference'), row.referenceNumber], [t('الإصدار', 'Version'), row.version], [t('بصمة المصدر', 'Source digest'), row.hash], [t('المرجع الأصلي', 'Original reference'), payload.reference], [t('التحقق المسجل', 'Recorded findings'), payload.findings]]}/><Button testID={'procurement-document-open-' + text(row.id)} kind="quiet" label={t('فتح المصدر ومرفقاته الأصلية', 'Open source and original attachments')} onPress={() => router.push({pathname: '/documents', params: {organizationId, documentId: text(row.id)}})}/></Card>;
}
function ProcurementTerms({row}: {row: Row}) {
  const {t, locale} = useProduct(), participants = object(row.participants);
  return <Card title={t('شروط التوريد', 'Supply terms')}><Facts items={[[t('مرجع الشراء', 'Purchase reference'), row.purchaseReference], [t('الإجمالي', 'Total'), money(row.totalMinor, 'SAR', locale)], [t('طريقة الشراء', 'Purchase method'), row.procurementMethod], [t('نظام الشراء', 'Procurement system'), row.procurementSystem], [t('صالح من', 'Valid from'), row.validFrom], [t('صالح حتى', 'Valid until'), row.validUntil], [t('شروط القبول', 'Acceptance terms'), row.acceptanceMethod], [t('الإلغاء', 'Cancellation policy'), row.cancellationPolicy], [t('شروط الإلغاء', 'Cancellation terms'), row.cancellationTerms], [t('العكس', 'Reversal policy'), row.reversalPolicy], [t('شروط العكس', 'Reversal terms'), row.reversalTerms], [t('منشئ الطلب', 'Order maker'), participants.maker ?? row.makerAccountId], [t('الموصي', 'Recommender'), participants.recommender ?? row.recommenderAccountId], [t('المحاسب', 'Accountant'), participants.accountant ?? row.accountantAccountId], [t('المستلم', 'Receiver'), participants.receiver ?? row.receiverAccountId], [t('مؤكد التنفيذ المالي', 'Treasurer'), participants.treasurer ?? row.treasurerAccountId], [t('القابل المستقل', 'Independent acceptor'), participants.acceptor ?? row.acceptorAccountId]]}/></Card>;
}
