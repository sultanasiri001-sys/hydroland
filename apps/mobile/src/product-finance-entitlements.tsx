import {useState} from 'react';
import {useProduct} from './product-context';
import {useProductAction, useProductResource} from './product-hooks';
import {financeOperationsApi as api} from './product-finance-operations-client';
import {FinanceForm, financeNote, financeReference, financeTime} from './product-finance-operations-form';
import {productApi} from './product-client';
import {sharePrivateBytes, withInvoiceFile} from './product-native-files';
import {money, moneyInput, object, Row, rows, text} from './product-model';
import {Button, Card, Choices, Field, Notice, Paragraph, Resource} from './product-ui';
import {Facts, State} from './product-record-ui';

export function FinanceEntitlements({center}: {center: Row}) {
  const {t} = useProduct(), [mode, setMode] = useState('COMMERCE'), [selection, setSelection] = useState<Row | null>(null), [booking, setBooking] = useState('');
  const centerId = text(center.id), catalog = useProductResource(signal => api.catalog(centerId, signal), [centerId]);
  return <><Choices testID="finance-entitlement-kind" label={t('مصدر المستحق', 'Entitlement source')} value={mode} onChange={value => {setMode(value); setSelection(null);}} options={[{value: 'COMMERCE', label: t('بنود الطلب الموحد', 'Unified order lines')}, {value: 'BOOKING', label: t('حجز جهة أصلي', 'Original organization booking')}]}/>
    <Resource {...catalog} retry={() => void catalog.refresh()}>{catalog.data ? <>
      {mode === 'COMMERCE' ? <><Paragraph muted>{t('آخر ١٠٠ بند مسجل. اختر الأصل لمراجعة التحصيل والتنفيذ والاسترداد.', 'The latest 100 recorded lines. Select the original to review collection, fulfillment and refunds.')}</Paragraph>{rows(catalog.data).map(row => <Button key={text(row.sourceType) + text(row.sourceId)} testID={'finance-source-' + text(row.sourceId)} kind="quiet" label={text(row.title) + ' · ' + text(row.sourceType)} onPress={() => setSelection(row)}/>)}</> : <><Field testID="finance-booking-reference" label={t('مرجع الحجز الأصلي', 'Original booking reference')} value={booking} onChange={setBooking} maxLength={200}/><Button testID="finance-booking-load" label={t('قراءة المستحق', 'Read entitlement')} disabled={!booking.trim()} onPress={() => setSelection({sourceType: 'TRIP_BOOKING', sourceId: booking.trim(), legacy: true})}/></>}
      {selection ? <EntitlementRecord key={text(selection.sourceType) + text(selection.sourceId) + String(selection.legacy)} center={center} source={selection} catalog={catalog.data}/> : null}
    </> : null}</Resource>
  </>;
}
function EntitlementRecord({center, source, catalog}: {center: Row; source: Row; catalog: Row}) {
  const {t, locale} = useProduct(), centerId = text(center.id), sourceId = text(source.sourceId), type = text(source.sourceType), legacy = source.legacy === true;
  const data = useProductResource(signal => legacy ? api.trip(centerId, text(center.organizationId, ''), sourceId, center.owner === true, signal) : api.source(centerId, type, sourceId, signal), [centerId, type, sourceId, legacy]);
  const reload = () => void data.refresh(), record = data.data;
  const accounts = rows(catalog.accounts), canAllocate = catalog.canAllocate === true && (legacy || record?.canAllocate === true), canPrepare = catalog.canPrepare === true && (legacy || record?.canPrepare === true);
  const call = (action: 'allocate' | 'revoke' | 'prepare', body: Row) => legacy
    ? action === 'allocate' ? api.allocateTrip(text(center.organizationId), sourceId, body) : action === 'revoke' ? api.revokeTrip(text(center.organizationId), sourceId, body) : api.prepareTrip(centerId, sourceId, body)
    : action === 'allocate' ? api.allocate(centerId, type, sourceId, body) : action === 'revoke' ? api.revokeAllocation(centerId, type, sourceId, body) : api.prepare(centerId, type, sourceId, body);
  return <><Button testID="finance-entitlement-refresh" kind="quiet" label={t('تحديث الأصل', 'Refresh original')} onPress={reload}/><Resource {...data} retry={reload}>{record ? <Card testID="finance-entitlement-loaded" title={text(source.title, sourceId)}><State value={record.grossReadiness}/><Facts items={[
    [t('مرجع الأصل', 'Original reference'), sourceId], [t('التحصيل الأصلي', 'Original collection'), record.collectionFinanceEntryId],
    [t('المستحق قبل الاستقطاعات', 'Earned gross'), money(record.eligibleGrossAmountMinor, 'SAR', locale)], [t('المسترد', 'Refunded'), money(record.refundedMinor, 'SAR', locale)], [t('العمولة', 'Commission'), money(record.commissionAmountMinor, 'SAR', locale)], [t('الاستقطاعات الأخرى', 'Other deductions'), money(record.otherDeductionsMinor, 'SAR', locale)], [t('صافي المستحق', 'Net entitlement'), money(record.netPayoutAmountMinor, 'SAR', locale)],
    [t('قيد المستحق', 'Entitlement ledger entry'), record.settlementFinanceEntryId], [t('حالة القيد', 'Ledger status'), record.settlementLedgerStatus], [t('اعتماد التوزيع', 'Allocation approval'), record.allocationApprovalEventId],
  ]}/><ReadinessReasons value={record}/>
    {!legacy ? <OriginalInvoice centerId={centerId} sourceId={sourceId} type={type} invoice={object(record.invoice)} reload={reload}/> : <Paragraph muted>{t('حجز الجهة يحتفظ بفاتورته الأصلية وتحويله المستقل. راجع الفاتورة في مركز الحساب.', 'The organization booking retains its original invoice and separate transfer workflow. Review its invoice in the account center.')}</Paragraph>}
    {canAllocate && !record.settlementFinanceEntryId && record.grossReadiness === 'ELIGIBLE' ? <FinanceForm testID="finance-allocation" title={t('توزيع المستحق', 'Allocate entitlement')} fields={[
      {name: 'account', label: t('الحساب المالي الأصلي', 'Existing finance account'), options: accounts.map(row => ({value: text(row.id), label: text(row.name)}))}, {name: 'commission', label: t('العمولة الصريحة بالريال', 'Explicit commission in SAR'), keyboard: 'decimal-pad'}, {name: 'deductions', label: t('الاستقطاعات الأخرى بالريال', 'Other deductions in SAR'), keyboard: 'decimal-pad'},
    ]} label={t('اعتماد التوزيع', 'Approve allocation')} build={v => {
      const account = accounts.find(row => row.id === v.account), commissionAmountMinor = moneyInput(v.commission ?? ''), otherDeductionsMinor = moneyInput(v.deductions ?? '');
      if (!account || !Number.isSafeInteger(record.eligibleGrossAmountMinor) || commissionAmountMinor + otherDeductionsMinor > Number(record.eligibleGrossAmountMinor)) throw new Error(t('تحقق من الحساب والاستقطاعات مقابل المستحق الفعلي.', 'Check the account and deductions against the earned amount.'));
      return {financeAccountId: account.id, commissionAmountMinor, otherDeductionsMinor, expectedEvidenceHash: record.allocationEvidenceHash};
    }} submit={body => call('allocate', body)} reload={reload}/> : null}
    {canAllocate && record.allocationApprovalEventId && !record.settlementFinanceEntryId ? <FinanceForm testID="finance-allocation-revoke" fields={[{name: 'reason', label: t('سبب إلغاء التوزيع الحالي', 'Reason to revoke current allocation'), multiline: true, maxLength: 1000}]} label={t('إلغاء التوزيع الحالي', 'Revoke current allocation')} build={v => ({allocationApprovalEventId: record.allocationApprovalEventId, reason: financeNote(v.reason)})} submit={body => call('revoke', body)} reload={reload}/> : null}
    {canPrepare && record.canPrepareSettlement === true && !record.settlementFinanceEntryId && record.allocationApprovalEventId ? <FinanceForm testID="finance-entitlement-prepare" fields={legacy ? [{name: 'account', label: t('الحساب المعتمد في التوزيع', 'Account approved in the allocation'), options: accounts.map(row => ({value: text(row.id), label: text(row.name)}))}] : []} label={t('تجهيز القيد للمراجعة', 'Prepare entry for approval')} build={v => {
      const account = accounts.find(row => row.id === (legacy ? v.account : record.allocationFinanceAccountId));
      if (!account) throw new Error(t('تحقق من الحساب المعتمد في التوزيع.', 'Check the account approved in the allocation.'));
      return {financeAccountId: account.id, allocationApprovalEventId: record.allocationApprovalEventId};
    }} submit={body => call('prepare', body)} reload={reload}><Paragraph>{t('يُنشأ قيد في دفتر الأستاذ الحالي بانتظار اعتماد مستقل. لا ينفذ التجهيز تحويلًا بنكيًا.', 'This prepares an entry in the existing ledger for independent approval. Preparation does not execute a bank transfer.')}</Paragraph></FinanceForm> : null}
  </Card> : null}</Resource></>;
}
function ReadinessReasons({value}: {value: Row}) {
  const {t} = useProduct(), reasons = [...(Array.isArray(value.blockers) ? value.blockers : []), ...(Array.isArray(value.reviewReasons) ? value.reviewReasons : [])];
  const labels: Record<string, [string, string]> = {
    VERIFIED_ORIGINAL_COLLECTION_REQUIRED: ['يلزم التحصيل الأصلي المطابق.', 'Verified original collection is required.'], OWNER_APPROVED_ALLOCATION_REQUIRED: ['يلزم توزيع معتمد من مالك المنصة.', 'Owner-approved allocation is required.'], FINALIZED_ORIGINAL_INVOICE_REQUIRED: ['يلزم اعتماد أصل الفاتورة.', 'The original invoice must be finalized.'], ORIGINAL_SELLER_INVOICE_DOCUMENT_REQUIRED: ['أرفق أصل فاتورة المورد.', 'Attach the original seller invoice.'], DECLARED_SELLER_FISCAL_PROFILE_REQUIRED: ['أكمل بيانات المورد المالية.', 'Complete the seller fiscal profile.'], DUPLICATE_SETTLEMENT_REQUIRES_RECONCILIATION: ['راجع قيود التسوية المتعارضة.', 'Reconcile conflicting settlement entries.'], PENDING_REFUND_REQUIRES_RECONCILIATION: ['طابق الاسترداد المعلق.', 'Reconcile the pending refund.'],
  };
  return <>{reasons.map((code, index) => <Paragraph key={String(code) + index}>{labels[String(code)] ? t(labels[String(code)]![0], labels[String(code)]![1]) : t('متطلب مراجعة: ', 'Review requirement: ') + text(code)}</Paragraph>)}</>;
}
function OriginalInvoice({centerId, sourceId, type, invoice, reload}: {centerId: string; sourceId: string; type: string; invoice: Row; reload: () => void}) {
  const {t, current, authKey, locale} = useProduct(), action = useProductAction(), document = object(invoice.documentKey), lines = rows(invoice.lines), fiscal = object(invoice.sellerFinancialProfile);
  return <Card title={t('الفاتورة الأصلية', 'Original invoice')}><State value={invoice.status}/><Facts items={[[t('رقم الفاتورة', 'Invoice number'), invoice.number], [t('الضريبة المعلنة', 'Declared tax status'), fiscal.taxStatus], [t('ضريبة الفاتورة', 'Invoice tax'), money(invoice.taxMinor, 'SAR', locale)]]}/><ReadinessReasons value={invoice}/>
    {document.sourceType && document.sourceId ? <><Button testID="finance-invoice-document" kind="quiet" busy={action.busy} label={t('فتح أصل الفاتورة', 'Open original invoice')} onPress={() => void action.run(async () => {const bytes = await productApi.invoiceBytes(text(document.sourceType), text(document.sourceId)); return sharePrivateBytes(new Uint8Array(bytes), 'pdf', () => current(authKey));}, '')}/>
      {invoice.status !== 'FINALIZED' ? <FinanceForm testID="finance-invoice-attach" fields={[{name: 'number', label: t('رقم أصل الفاتورة', 'Original invoice number')}]} label={t('اختيار وإرفاق أصل الفاتورة', 'Choose and attach original invoice')} build={v => ({number: financeReference(v.number)})} submit={async v => {const result = await withInvoiceFile(String(v.number), () => current(authKey), body => productApi.attachInvoice(text(document.sourceType), text(document.sourceId), body)); if (!result) throw new Error('لم تُختَر فاتورة. / No invoice selected.'); return result;}} reload={reload}/> : null}</> : null}
    <Notice error={action.error}/>{invoice.canFinalize === true && invoice.status !== 'FINALIZED' && lines.length ? <FinanceForm testID="finance-invoice-finalize" fields={[{name: 'time', label: t('وقت إصدار الأصل مع المنطقة الزمنية', 'Original issue time with time zone')}, ...lines.map((row, index) => ({name: 'tax' + index, label: t('ضريبة البند بالريال: ', 'Line tax in SAR: ') + text(row.title), keyboard: 'decimal-pad' as const}))]} label={t('اعتماد الفاتورة بعد مراجعة الأصل', 'Finalize invoice after reviewing original')} build={v => {
      const taxLines = lines.map((line, index) => ({lineId: line.lineId, taxMinor: moneyInput(v['tax' + index] ?? '')}));
      if (taxLines.some((line, index) => line.taxMinor > Number(lines[index]!.amountMinor)) || fiscal.taxStatus === 'EXEMPT' && taxLines.some(line => line.taxMinor !== 0)) throw new Error(t('طابق الضريبة مع الأصل وحالة المورد.', 'Match tax to the original invoice and seller status.'));
      return {issuedAt: financeTime(v.time), expectedEvidenceHash: invoice.expectedEvidenceHash, taxLines};
    }} submit={body => api.finalize(centerId, type, sourceId, body)} reload={reload}><Paragraph muted>{t('أدخل ضريبة كل بند من الأصل؛ لا يُفترض معدل ضريبة ولا يُدّعى تحقق حكومي.', 'Enter each line tax from the original; no tax rate is assumed and no tax-authority verification is claimed.')}</Paragraph></FinanceForm> : null}
  </Card>;
}
