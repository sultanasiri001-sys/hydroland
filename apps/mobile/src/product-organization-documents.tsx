import {useEffect, useRef, useState} from 'react';
import {router} from 'expo-router';
import * as Crypto from 'expo-crypto';
import * as DocumentPicker from 'expo-document-picker';
import {File, Paths} from 'expo-file-system';
import {ApiError} from './api';
import {organizationApi} from './product-organization-client';
import {instant} from './product-center-command';
import {useProduct} from './product-context';
import {useProductAction} from './product-hooks';
import {integer, money, moneyInput, object, Row, rows, text} from './product-model';
import {Facts} from './product-record-ui';
import {Button, Card, Choices, Field, Notice, Paragraph, Toggle} from './product-ui';

type Draft = Record<string, string>;
type Attachment = {filename: string; mimeType: string; base64: string};
const unresolvedDrafts = new Set<string>();
const roleLabels = [['maker', 'منشئ الطلب', 'Order maker'], ['recommender', 'الموصي', 'Recommender'], ['receiver', 'المستلم', 'Receiver'], ['accountant', 'المحاسب', 'Accountant'], ['treasurer', 'مؤكد التنفيذ المالي', 'Treasurer'], ['acceptor', 'القابل المستقل', 'Independent acceptor']] as const;
const evidenceLabels = [['INVOICE', 'الفاتورة الأصلية', 'Original invoice'], ['RECEIPT', 'محضر الاستلام', 'Delivery receipt'], ['RECEIPT_ACCEPTANCE', 'قبول الاستلام', 'Delivery acceptance'], ['SETTLEMENT', 'إثبات التسوية', 'Settlement evidence'], ['REVERSAL', 'دليل العكس', 'Reversal evidence'], ['RECOVERY', 'إثبات الاسترداد', 'Recovery evidence'], ['FINAL_ACCEPTANCE', 'القبول المستقل', 'Independent acceptance']] as const;
function required(value: unknown, maximum = 8000): string {if (typeof value !== 'string' || !value.trim() || value.length > maximum) throw new Error('أكمل الحقول المطلوبة ضمن الحدود المعروضة. / Complete the required fields within their limits.'); return value.trim();}
function day(value: string) {if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value) throw new Error('أدخل تاريخًا صحيحًا: YYYY-MM-DD. / Enter a valid YYYY-MM-DD date.'); return value;}
function validSource(row: Row) {return row.valid === true && Number.isSafeInteger(row.version) && Number(row.version) > 0 && typeof row.hash === 'string' && /^[a-f0-9]{64}$/.test(row.hash);}
function approvedProof(order: Row, kind: string) {const found = rows(order.moneyProofs).filter(row => row.kind === kind && row.status === 'APPROVED'); return found.length === 1 ? found[0] : null;}
export function procurementDraftKinds(workspace: Row, order?: Row): string[] {
  if (object(object(workspace.capabilities).createDocuments).allowed !== true) return [];
  if (!order) return ['SUPPLIER', 'CONTRACT'];
  if (object(order.integrity).valid !== true) return [];
  const available: string[] = [], lines = rows(order.lines), paid = rows(order.moneyProofs).some(row => row.kind === 'SETTLEMENT' && row.status === 'CONFIRMED');
  if (order.status === 'APPROVED' && !paid) {if (!order.invoice) available.push('INVOICE'); if (lines.some(row => Number(row.remainingQuantity) > 0)) available.push('RECEIPT'); if (lines.length && lines.every(row => row.remainingQuantity === 0) && !order.receiptAcceptance) available.push('RECEIPT_ACCEPTANCE');}
  const differentTreasurer = object(workspace.actor).personId !== object(object(order.participants).treasurer).personId;
  if (differentTreasurer && approvedProof(order, 'SETTLEMENT')) available.push('SETTLEMENT');
  if (differentTreasurer && order.status === 'RECOVERY_REQUIRED' && approvedProof(order, 'RECOVERY')) available.push('RECOVERY');
  if (['APPROVED', 'SETTLED'].includes(text(order.status)) && object(order.terms).reversalPolicy === 'FULL_ORDER_RETURN_AND_RECOVERY' && !order.reversal && (order.invoice || rows(order.receipts).length || rows(order.moneyProofs).length)) available.push('REVERSAL');
  if (['SETTLED', 'REVERSED', 'RECOVERED'].includes(text(order.status)) && !object(order.acceptance).document) available.push('FINAL_ACCEPTANCE');
  return available;
}
export function compileProcurementContract(draft: Draft, lines: Draft[], workspace: Row): Row {
  const supplier = rows(object(workspace.documents).suppliers).find(row => row.id === draft.supplier && validSource(row)); if (!supplier) throw new Error('اختر تأهيل مورد صالحًا. / Choose a valid supplier qualification.');
  const entries = lines.map((line, index) => {const quantity = integer(line.quantity ?? '', 1, 2147483647), unitPriceMinor = moneyInput(line.unitPrice ?? ''), taxMinor = moneyInput(line.tax ?? ''), taxTreatment = line.taxTreatment; if (unitPriceMinor < 1 || !['TAXABLE', 'EXEMPT', 'ZERO_RATED'].includes(taxTreatment ?? '') || (taxTreatment === 'TAXABLE' ? taxMinor <= 0 : taxMinor !== 0)) throw new Error('راجع المعاملة الضريبية والقيم الصريحة. / Review explicit tax treatment and amounts.'); return {lineId: 'line-' + (index + 1), description: required(line.description, 1000), quantity, unitPriceMinor, taxMinor, taxTreatment, taxReason: required(line.taxReason, 1000)};});
  const totalMinor = entries.reduce((sum, line) => sum + line.quantity * line.unitPriceMinor + line.taxMinor, 0);
  if (!entries.length || entries.length > 50 || !Number.isSafeInteger(totalMinor) || totalMinor > 2147483647 || day(draft.validFrom ?? '') > day(draft.validUntil ?? '')) throw new Error('راجع الكميات والقيم والتواريخ. / Review quantities, amounts and dates.');
  const people = rows(workspace.participants).filter(row => row.procurementEligible === true), participants: Row = {};
  for (const [role] of roleLabels) {const accountId = draft[role + 'AccountId']; if (!people.some(row => row.accountId === accountId)) throw new Error('اختر كل مسؤول من أعضاء الجهة المؤهلين. / Choose every responsible person from eligible organization members.'); participants[role + 'AccountId'] = accountId;}
  if (!['NONE', 'BEFORE_ANY_EFFECT'].includes(draft.cancellationPolicy ?? '') || !['NONE', 'FULL_ORDER_RETURN_AND_RECOVERY'].includes(draft.reversalPolicy ?? '') || !['MANUAL_EVIDENCE', 'EXTERNAL_REFERENCE_ONLY'].includes(draft.integrationMode ?? '')) throw new Error('اختر السياسات المتفق عليها. / Select the agreed policies.');
  return {purpose: 'F08_PROCUREMENT_CONTRACT_V1', purchaseReference: required(draft.purchaseReference, 200), supplierDocumentId: supplier.id, supplierDocumentHash: supplier.hash, currency: 'SAR', totalMinor, procurementMethod: required(draft.procurementMethod, 200), procurementSystem: required(draft.procurementSystem, 200), integrationMode: draft.integrationMode, ...(draft.integrationMode === 'EXTERNAL_REFERENCE_ONLY' ? {integrationReference: required(draft.integrationReference, 1000)} : {}), validFrom: draft.validFrom, validUntil: draft.validUntil, ...participants, lines: entries, settlementPolicy: 'FULL_ORDER_AFTER_RECEIPT_ACCEPTANCE', cancellationPolicy: draft.cancellationPolicy, cancellationTerms: required(draft.cancellationTerms), reversalPolicy: draft.reversalPolicy, reversalTerms: required(draft.reversalTerms), acceptanceMethod: required(draft.acceptanceMethod, 1000)};
}
export function compileProcurementEvidence(kind: string, draft: Draft, order: Row): Row {
  day(required(draft.occurredAt).slice(0, 10)); const occurredAt = instant(required(draft.occurredAt)); if (Date.parse(occurredAt) > Date.now()) throw new Error('وقت الواقعة لا يكون في المستقبل. / The occurrence cannot be in the future.');
  const body: Row = {purpose: 'F08_PROCUREMENT_EVIDENCE_V1', kind, orderId: order.id, contractHash: object(order.contract).hash, reference: required(draft.reference, 500), occurredAt, findings: required(draft.findings)};
  if (['INVOICE', 'SETTLEMENT', 'RECOVERY', 'REVERSAL'].includes(kind)) {body.currency = 'SAR'; body.amountMinor = kind === 'REVERSAL' ? object(order.totals).settledMinor : order.amountMinor;}
  if (kind === 'INVOICE') body.lines = rows(object(order.terms).lines);
  if (kind === 'RECEIPT') {body.quantities = rows(order.lines).filter(line => Number(line.remainingQuantity) > 0).map(line => ({lineId: text(line.lineId), quantity: integer(draft['quantity-' + text(line.lineId)] ?? '0', 0, Number(line.remainingQuantity))})).filter(line => line.quantity > 0); if (!(body.quantities as Row[]).length) throw new Error('أدخل كمية مستلمة واحدة على الأقل. / Enter at least one received quantity.');}
  if (kind === 'REVERSAL') body.quantities = rows(order.lines).filter(line => Number(line.receivedQuantity) > 0).map(line => ({lineId: line.lineId, quantity: line.receivedQuantity}));
  if (kind === 'RECEIPT_ACCEPTANCE') body.evidenceDigest = order.receiptDigest;
  if (kind === 'FINAL_ACCEPTANCE') body.evidenceDigest = order.completionDigest;
  if (kind === 'SETTLEMENT' || kind === 'RECOVERY') {const proof = approvedProof(order, kind); if (!proof) throw new Error('أعد قراءة القيد المعتمد. / Read the approved entry again.'); body.financeEntryId = proof.financeEntryId; body.bankName = required(draft.bankName, 200); body.bankReference = required(draft.bankReference, 200);}
  return body;
}
export function ProcurementDrafts({organizationId, workspace, order}: {organizationId: string; workspace: Row; order?: Row}) {
  const {t} = useProduct(), [kind, setKind] = useState(''), available = procurementDraftKinds(workspace, order);
  const labels: Array<readonly [string, string, string]> = [['SUPPLIER', 'تأهيل مورد', 'Supplier qualification'], ['CONTRACT', 'عقد شراء وتفويض', 'Purchase contract and mandate'], ...evidenceLabels];
  if (!available.length) return null;
  const code = kind === 'SUPPLIER' ? 'F08-PROCUREMENT-SUPPLIER-V1' : kind === 'CONTRACT' ? 'F08-PROCUREMENT-CONTRACT-V1' : 'F08-PROCUREMENT-EVIDENCE-V1', template = rows(workspace.templates).find(row => row.code === code);
  return <Card title={t('تجهيز مصادر المشتريات', 'Prepare procurement source documents')}><Paragraph>{t('تُحفظ مسودة لمراجعتها واعتمادها وتوقيعها في المستندات. تُستكمل صلاحيات الأطراف وقراراتهم من مصادرها.', 'A draft is saved for document review, approval and signature. Participant authority and decisions come from their original records.')}</Paragraph><Choices testID="procurement-draft-kind" label={t('نوع المستند', 'Document type')} value={kind} options={labels.filter(([key]) => available.includes(key)).map(([value, ar, en]) => ({value, label: t(ar, en)}))} onChange={setKind}/>
    {kind && template ? <ProcurementDocumentForm key={kind + text(order?.digest)} kind={kind} organizationId={organizationId} workspace={workspace} template={template} order={order}/> : kind ? <Paragraph>{t('يلزم تجهيز قالب المشتريات الحالي للجهة أولًا.', 'The current organization procurement template must be prepared first.')}</Paragraph> : null}
  </Card>;
}
function ProcurementDocumentForm({organizationId, workspace, template, kind, order}: {organizationId: string; workspace: Row; template: Row; kind: string; order?: Row}) {
  const {t, locale, authKey, current, ensureCurrent} = useProduct(), action = useProductAction(), active = useRef(true), [draft, setDraft] = useState<Draft>({}), [lines, setLines] = useState<Draft[]>([{}]), [file, setFile] = useState<Attachment | null>(null), [confirmed, setConfirmed] = useState(false), [submitted, setSubmitted] = useState(false), [saved, setSaved] = useState<Row | null>(null), [attachmentPending, setAttachmentPending] = useState(false);
  useEffect(() => {active.current = true; return () => {active.current = false;};}, []);
  const live = () => active.current && current(authKey), disabled = submitted || action.busy, change = (key: string, value: string) => {setDraft({...draft, [key]: value}); setConfirmed(false);};
  const financial = ['INVOICE', 'SETTLEMENT', 'RECOVERY', 'REVERSAL'].includes(kind), suppliers = rows(object(workspace.documents).suppliers).filter(validSource), people = rows(workspace.participants).filter(row => row.procurementEligible === true);
  async function pick() {const attachment = await action.run(async () => {const result = await DocumentPicker.getDocumentAsync({type: 'application/pdf', multiple: false, copyToCacheDirectory: true}); if (result.canceled) return null; const asset = result.assets[0]; if (!asset) return null; const selected = new File(asset.uri); try {if (!live()) return null; if (!selected.exists || selected.size < 5 || selected.size > 10 * 1024 * 1024 || !asset.name.toLowerCase().endsWith('.pdf')) throw new Error('اختر PDF أصليًا حتى 10 ميغابايت. / Choose an original PDF up to 10 MB.'); const bytes = await selected.bytes(); if (new TextDecoder().decode(bytes.slice(0, 5)) !== '%PDF-') throw new Error('الملف ليس PDF صالحًا. / The file is not a valid PDF.'); const base64 = await selected.base64(); if (!live()) return null; return {filename: asset.name, mimeType: 'application/pdf', base64};} finally {if (asset.uri.startsWith(Paths.cache.uri) && selected.exists) selected.delete();}}, ''); if (attachment && live()) {setFile(attachment); setConfirmed(false);}}
  async function save() {
    if (disabled || !confirmed || financial && !file) return;
    setSubmitted(true);
    const result = await action.run(async () => {
      const payload: Row = kind === 'SUPPLIER' ? {purpose: 'F08_PROCUREMENT_SUPPLIER_V1', supplierName: required(draft.supplierName), supplierRef: required(draft.supplierRef), supplierAcceptanceRef: required(draft.supplierAcceptanceRef), validUntil: day(draft.validUntil ?? ''), scope: required(draft.scope)} : kind === 'CONTRACT' ? compileProcurementContract(draft, lines, workspace) : compileProcurementEvidence(kind, draft, order!);
      const contentHash = 'sha256:' + await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, JSON.stringify(payload));
      await ensureCurrent(authKey); if (!live()) return null;
      const fingerprint = JSON.stringify([authKey, organizationId, template.id, contentHash]);
      const recover = async () => {const matches = (await organizationApi.documents(organizationId)).filter(row => row.organizationId === organizationId && row.templateId === template.id && row.contentHash === contentHash && row.createdByAccountId === object(workspace.actor).accountId && row.status === 'DRAFT'); if (matches.length !== 1) throw new Error('لم تُحسم نتيجة الحفظ. افتح مستندات الجهة قبل إنشاء نسخة أخرى. / Save outcome is unresolved. Check organization documents before creating another copy.'); return matches[0]!;};
      let document: Row;
      try {if (unresolvedDrafts.has(fingerprint)) document = await recover(); else {unresolvedDrafts.add(fingerprint); document = await organizationApi.createDocument({organizationId, templateId: template.id, department: template.department, contentHash, payload});}}
      catch (error) {
        if (!live()) throw error;
        if (error instanceof ApiError && error.status < 500) {unresolvedDrafts.delete(fingerprint); throw error;}
        document = await recover();
      }
      if (document.organizationId !== organizationId || document.templateId !== template.id || typeof document.id !== 'string') throw new Error('لم تُحسم مطابقة المسودة المحفوظة. / Saved draft binding is unresolved.');
      unresolvedDrafts.delete(fingerprint);
      if (file && live()) {try {await ensureCurrent(authKey); if (live()) await organizationApi.attachDocument(document.id, file);} catch {if (live()) setAttachmentPending(true);}}
      return document;
    }, '');
    if (result && live()) setSaved(result);
  }
  const field = (key: string, ar: string, en: string, multiline = false, maxLength = 8000) => <Field key={key} testID={'procurement-draft-' + key} label={t(ar, en)} value={draft[key] ?? ''} onChange={value => change(key, value)} editable={!disabled} multiline={multiline} maxLength={maxLength}/>;
  const choose = (key: string, ar: string, en: string, options: Array<{value: string; label: string}>) => <Choices key={key} testID={'procurement-draft-' + key} label={t(ar, en)} value={draft[key] ?? ''} options={options} onChange={value => {if (!disabled) change(key, value);}}/>;
  if (saved) return <Card testID="procurement-draft-saved"><Paragraph>{attachmentPending ? t('حُفظت المسودة وتحتاج إكمال المرفق.', 'The draft was saved and its attachment needs completion.') : t('حُفظت المسودة للمراجعة والتوقيع المستقل.', 'The draft was saved for independent review and signature.')}</Paragraph><Button testID="procurement-draft-open" label={t('فتح المسودة المحفوظة', 'Open saved draft')} onPress={() => router.push({pathname: '/documents', params: {organizationId, documentId: text(saved.id)}})}/></Card>;
  return <Card>
    {kind === 'SUPPLIER' ? <>{field('supplierName', 'اسم المورد', 'Supplier name')}{field('supplierRef', 'مرجع المورد', 'Supplier reference')}{field('supplierAcceptanceRef', 'مرجع قبول المورد', 'Supplier acceptance reference')}{field('validUntil', 'صالح حتى (YYYY-MM-DD)', 'Valid until (YYYY-MM-DD)')}{field('scope', 'نطاق التأهيل', 'Qualification scope', true)}</> : null}
    {kind === 'CONTRACT' ? <>
      {choose('supplier', 'تأهيل المورد الموقع', 'Signed supplier qualification', suppliers.map(row => ({value: text(row.id), label: text(row.referenceNumber) + ' · ' + text(row.title)})))}
      {field('purchaseReference', 'مرجع أمر الشراء', 'Purchase reference', false, 200)}{field('procurementMethod', 'طريقة المشتريات المتفق عليها', 'Agreed procurement method', false, 200)}{field('procurementSystem', 'وسيلة التبادل المتفق عليها', 'Agreed procurement system', false, 200)}
      {choose('integrationMode', 'حدود الربط', 'Integration boundary', [{value: 'MANUAL_EVIDENCE', label: t('أدلة يدوية', 'Manual evidence')}, {value: 'EXTERNAL_REFERENCE_ONLY', label: t('مرجع عملية خارجية', 'External process reference')}])}{draft.integrationMode === 'EXTERNAL_REFERENCE_ONLY' ? field('integrationReference', 'مرجع العملية الخارجية', 'External process reference', false, 1000) : null}
      {field('validFrom', 'بداية النفاذ (YYYY-MM-DD)', 'Valid from (YYYY-MM-DD)')}{field('validUntil', 'نهاية النفاذ (YYYY-MM-DD)', 'Valid until (YYYY-MM-DD)')}
      {roleLabels.map(([role, ar, en]) => choose(role + 'AccountId', ar, en, people.map(row => ({value: text(row.accountId), label: text(row.name)}))))}
      <Paragraph>{t('أدخل الأسعار والضريبة كما وردت في الاتفاق.', 'Enter prices and explicit tax as agreed.')}</Paragraph>
      {lines.map((line, index) => <Card key={index} title={t('البند ', 'Line ') + (index + 1)}>{[['description', 'الوصف', 'Description'], ['quantity', 'الكمية', 'Quantity'], ['unitPrice', 'سعر الوحدة بالريال', 'Unit price in SAR'], ['tax', 'ضريبة البند بالريال', 'Line tax in SAR'], ['taxReason', 'أساس الضريبة', 'Tax basis']].map(([key, ar, en]) => <Field key={key} testID={'procurement-line-' + index + '-' + key} label={t(ar!, en!)} value={line[key!] ?? ''} onChange={value => {setLines(lines.map((row, i) => i === index ? {...row, [key!]: value} : row)); setConfirmed(false);}} editable={!disabled} maxLength={1000} keyboard={['quantity', 'unitPrice', 'tax'].includes(key!) ? 'decimal-pad' : 'default'}/>)}
        <Choices testID={'procurement-line-' + index + '-taxTreatment'} label={t('المعاملة الضريبية', 'Tax treatment')} value={line.taxTreatment ?? ''} options={[{value: 'TAXABLE', label: t('خاضع', 'Taxable')}, {value: 'EXEMPT', label: t('معفى', 'Exempt')}, {value: 'ZERO_RATED', label: t('صفري', 'Zero rated')}]} onChange={value => {if (!disabled) {setLines(lines.map((row, i) => i === index ? {...row, taxTreatment: value} : row)); setConfirmed(false);}}}/>
        <Button testID={'procurement-line-' + index + '-remove'} kind="quiet" disabled={disabled || lines.length < 2} label={t('حذف البند', 'Remove line')} onPress={() => {setLines(lines.filter((_, i) => i !== index)); setConfirmed(false);}}/>
      </Card>)}<Button testID="procurement-line-add" kind="quiet" disabled={disabled || lines.length >= 50} label={t('إضافة بند', 'Add line')} onPress={() => {setLines([...lines, {}]); setConfirmed(false);}}/>
      <Paragraph>{t('التسوية: كامل الطلب بعد قبول الاستلام.', 'Settlement: the complete order after delivery acceptance.')}</Paragraph>
      {choose('cancellationPolicy', 'سياسة الإلغاء', 'Cancellation policy', [{value: 'NONE', label: t('غير مسموح', 'Not permitted')}, {value: 'BEFORE_ANY_EFFECT', label: t('قبل أي أثر تنفيذي', 'Before any execution effect')}])}{field('cancellationTerms', 'شروط الإلغاء الفعلية', 'Actual cancellation terms', true)}
      {choose('reversalPolicy', 'سياسة العكس', 'Reversal policy', [{value: 'NONE', label: t('غير مسموح', 'Not permitted')}, {value: 'FULL_ORDER_RETURN_AND_RECOVERY', label: t('إعادة كامل الطلب والاسترداد', 'Full order return and recovery')}])}{field('reversalTerms', 'شروط العكس الفعلية', 'Actual reversal terms', true)}{field('acceptanceMethod', 'طريقة القبول المستقل', 'Independent acceptance method', true, 1000)}
    </> : null}
    {order ? <><Facts items={[[t('طلب المشتريات', 'Procurement order'), order.purchaseReference], [t('المبلغ المرتبط', 'Bound amount'), financial ? money(kind === 'REVERSAL' ? object(order.totals).settledMinor : order.amountMinor, 'SAR', locale) : null]]}/>{field('reference', 'مرجع المستند الأصلي', 'Original document reference', false, 500)}{field('occurredAt', 'وقت الواقعة مع المنطقة الزمنية', 'Occurrence time including time zone')}{field('findings', 'نتيجة التحقق والسبب', 'Verification findings and reason', true)}
      {kind === 'RECEIPT' ? rows(order.lines).filter(row => Number(row.remainingQuantity) > 0).map(row => <Card key={text(row.lineId)} title={text(row.description)}><Facts items={[[t('المتبقي', 'Remaining'), row.remainingQuantity]]}/>{field('quantity-' + text(row.lineId), 'الكمية المستلمة', 'Received quantity')}</Card>) : null}
      {kind === 'SETTLEMENT' || kind === 'RECOVERY' ? <>{field('bankName', 'اسم البنك', 'Bank name', false, 200)}{field('bankReference', 'مرجع التنفيذ البنكي', 'Bank execution reference', false, 200)}</> : null}
    </> : null}
    <Button testID="procurement-draft-file" kind="quiet" disabled={disabled} label={file ? file.filename : financial ? t('إرفاق الأصل PDF (مطلوب)', 'Attach original PDF (required)') : t('إرفاق الأصل PDF (اختياري)', 'Attach original PDF (optional)')} onPress={() => void pick()}/>
    <Toggle testID="procurement-draft-confirm" label={t('راجعت بيانات هذه المسودة ومصادرها', 'I reviewed this draft and its sources')} value={confirmed} onChange={setConfirmed} disabled={disabled}/><Notice error={action.error} testID="procurement-draft-notice"/>
    {submitted && action.error ? <><Paragraph>{t('راجع المستندات بعد تعذر الحفظ قبل إنشاء مسودة أخرى.', 'Check documents after the failed save before creating another draft.')}</Paragraph><Button testID="procurement-draft-check-list" kind="quiet" label={t('فتح مستندات الجهة', 'Open organization documents')} onPress={() => router.push({pathname: '/documents', params: {organizationId}})}/></> : null}
    <Button testID="procurement-draft-save" label={t('حفظ المسودة', 'Save draft')} disabled={disabled || !confirmed || financial && !file} busy={action.busy} onPress={() => void save()}/>
  </Card>;
}
