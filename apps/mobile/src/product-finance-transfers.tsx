import {useEffect, useState} from 'react';
import {randomUUID} from 'expo-crypto';
import {useProduct} from './product-context';
import {useProductAction, useProductResource} from './product-hooks';
import {financeOperationsApi as api, TransferKind} from './product-finance-operations-client';
import {FinanceForm, financeNote, financeReference, financeTime} from './product-finance-operations-form';
import {sharePrivateBytes} from './product-native-files';
import {date, money, Row, rows, text} from './product-model';
import {Button, Card, Choices, Notice, Paragraph, Resource} from './product-ui';
import {Facts, State} from './product-record-ui';

export function FinanceTransfers({centerId}: {centerId: string}) {
  const {t} = useProduct(), [kind, setKind] = useState<TransferKind>('service');
  return <><Paragraph>{t('سجّل حوالة نُفذت خارج هيدرولاند ثم راجع إثبات وصولها بصورة مستقلة. هذه العمليات لا ترسل أموالًا من التطبيق.', 'Record a transfer made outside Hydroland and independently review evidence of receipt. These actions do not send money from the app.')}</Paragraph>
    <Choices testID="finance-transfer-kind" label={t('سجل الحوالات', 'Transfer register')} value={kind} onChange={value => setKind(value as TransferKind)} options={[{value: 'service', label: t('خدمات حجوزات الجهات', 'Organization booking services')}, {value: 'commerce', label: t('مصادر الطلب الموحد', 'Unified order sources')}]}/>
    <TransferRegister key={centerId + kind} centerId={centerId} kind={kind}/>
  </>;
}
function TransferRegister({centerId, kind}: {centerId: string; kind: TransferKind}) {
  const {t} = useProduct(), data = useProductResource(signal => api.transfers(centerId, kind, signal), [centerId, kind]);
  const reload = () => void data.refresh();
  return <><Button testID="finance-transfer-refresh" kind="quiet" label={t('تحديث سجل الحوالات', 'Refresh transfer register')} onPress={reload}/><Resource {...data} retry={reload}>{data.data ? <>
    {data.data.canSubmit === true ? <TransferSubmission centerId={centerId} kind={kind} candidates={rows(data.data.candidates)} reload={reload}/> : null}
    <Paragraph muted>{t('آخر ١٠٠ حوالة مسجلة؛ يعيد الخادم التحقق من أصل المستحق عند كل قرار.', 'The latest 100 registered transfers; the server rechecks the original entitlement for every decision.')}</Paragraph>
    {rows(data.data).length ? rows(data.data).map(row => <TransferRecord key={text(row.id)} centerId={centerId} kind={kind} row={row} reload={reload}/>) : <Paragraph>{t('لا توجد حوالات مسجلة.', 'No transfers have been recorded.')}</Paragraph>}
  </> : null}</Resource></>;
}
function TransferSubmission({centerId, kind, candidates, reload}: {centerId: string; kind: TransferKind; candidates: Row[]; reload: () => void}) {
  const {t, locale} = useProduct(), [requestId] = useState(randomUUID);
  if (!candidates.length) return <Paragraph>{t('لا توجد مستحقات معتمدة متاحة لتسجيل حوالة.', 'No approved entitlements are available for recording a transfer.')}</Paragraph>;
  return <FinanceForm testID="finance-transfer-new" title={t('حوالة خارجية منفذة', 'Completed external transfer')} fields={[
    {name: 'entry', label: t('المستحق المعتمد', 'Approved entitlement'), options: candidates.map(row => ({value: text(row.financeEntryId), label: text(row.sourceId ?? row.bookingId) + ' · ' + money(row.amountMinor, row.currency, locale)}))},
    {name: 'bank', label: t('اسم البنك', 'Bank name')}, {name: 'reference', label: t('مرجع الحوالة البنكية', 'Bank transfer reference')}, {name: 'time', label: t('وقت التحويل مع المنطقة الزمنية', 'Transfer time with time zone')},
  ]} pdf={() => true} label={t('تسجيل الحوالة للمراجعة', 'Record transfer for review')} build={(values, documentBase64) => {
    const candidate = candidates.find(row => row.financeEntryId === values.entry);
    if (!candidate || !Number.isSafeInteger(candidate.amountMinor) || Number(candidate.amountMinor) < 1 || candidate.currency !== 'SAR') throw new Error(t('اختر مستحقًا صالحًا من السجل.', 'Choose a valid entitlement from the register.'));
    return {requestId, financeEntryId: candidate.financeEntryId, amountMinor: candidate.amountMinor, currency: 'SAR', bankName: financeReference(values.bank), bankReference: financeReference(values.reference), transferredAt: financeTime(values.time), documentBase64};
  }} submit={body => api.submitTransfer(centerId, kind, body)} reload={reload}/>;
}
function TransferRecord({centerId, kind, row, reload}: {centerId: string; kind: TransferKind; row: Row; reload: () => void}) {
  const {t, locale, profile, current, authKey} = useProduct(), action = useProductAction(), key = text(row.id);
  return <Card testID={'finance-transfer-' + key} title={text(row.bankReference)}><State value={row.status}/><Facts items={[
    [t('المصدر', 'Source'), row.sourceId ?? row.bookingId], [t('قيد المستحق', 'Entitlement entry'), row.financeEntryId], [t('اعتماد الفاتورة', 'Invoice finalization'), row.invoiceFinalizationId], [t('البنك', 'Bank'), row.bankName], [t('المبلغ', 'Amount'), money(row.amountMinor, row.currency, locale)],
    [t('وقت التحويل', 'Transferred at'), date(row.transferredAt, locale)], [t('وقت الوصول', 'Received at'), date(row.receivedAt, locale)], [t('قرار المراجعة', 'Review note'), row.decisionNote],
  ]}/>{(['transfer', ...(row.receiptDocumentSha256 ? ['receipt'] : [])] as Array<'transfer' | 'receipt'>).map(document => <Button key={document} testID={'finance-transfer-' + key + '-' + document} kind="quiet" busy={action.busy} label={document === 'receipt' ? t('فتح أصل إثبات الوصول', 'Open original receipt evidence') : t('فتح أصل إثبات الحوالة', 'Open original transfer evidence')} onPress={() => void action.run(async () => {const bytes = await api.transferDocument(centerId, kind, key, document); return sharePrivateBytes(new Uint8Array(bytes), 'pdf', () => current(authKey));}, '')}/>)}<Notice error={action.error}/>
    {row.canConfirm === true && row.status === 'PENDING' && row.submittedBy !== profile?.id ? <FinanceForm testID={'finance-transfer-review-' + key} title={t('مراجعة الوصول المستقلة', 'Independent receipt review')} fields={[
      {name: 'decision', label: t('القرار', 'Decision'), options: [{value: 'CONFIRMED', label: t('تأكيد الوصول', 'Confirm receipt')}, {value: 'REJECTED', label: t('رفض الإثبات', 'Reject evidence')}]},
      {name: 'note', label: t('سبب القرار', 'Decision reason'), maxLength: 1000, multiline: true}, {name: 'received', label: t('وقت الوصول مع المنطقة الزمنية عند التأكيد', 'Receipt time with time zone when confirming'), optional: true},
    ]} pdf={values => values.decision === 'CONFIRMED'} label={t('حفظ قرار الوصول', 'Save receipt decision')} build={(values, documentBase64) => {
      if (!['CONFIRMED', 'REJECTED'].includes(values.decision ?? '')) throw new Error(t('اختر القرار.', 'Choose a decision.'));
      const body: Row = {decision: values.decision, note: financeNote(values.note)};
      if (values.decision === 'CONFIRMED') {body.receivedAt = financeTime(values.received); body.documentBase64 = documentBase64; if (Date.parse(String(body.receivedAt)) < Date.parse(String(row.transferredAt))) throw new Error(t('الوصول لا يسبق التحويل.', 'Receipt cannot precede the transfer.'));}
      return body;
    }} submit={body => api.reviewTransfer(centerId, kind, key, body)} reload={reload}><Paragraph muted>{t('التأكيد يحتاج أصل إثبات وصول مختلفًا عن مستند التحويل، ويرحّل المستحق المعتمد بعد إعادة التحقق.', 'Confirmation requires separate original receipt evidence and posts the approved entitlement after rechecking it.')}</Paragraph></FinanceForm> : null}
  </Card>;
}
export function FinancePayees({centerId}: {centerId: string}) {
  const {t} = useProduct(), data = useProductResource(signal => api.payees(centerId, signal), [centerId]);
  return <Resource {...data} retry={() => void data.refresh()} empty={!rows(data.data).length}>{rows(data.data).map(row => <Payee key={text(row.id)} centerId={centerId} row={row}/>)}</Resource>;
}
function Payee({centerId, row}: {centerId: string; row: Row}) {
  const {t, foreground} = useProduct(), action = useProductAction(), [bank, setBank] = useState<Row | null>(null);
  useEffect(() => {if (!foreground) setBank(null);}, [foreground]);
  return <Card title={text(row.name)}><Paragraph>{t('آخر أربعة أرقام: ', 'Last four digits: ') + text(row.lastFour)}</Paragraph>{bank ? <><Facts items={[[t('صاحب الحساب', 'Account holder'), bank.holder], ['IBAN', bank.iban]]}/><Button testID={'finance-payee-hide-' + text(row.id)} kind="quiet" label={t('إخفاء بيانات البنك', 'Hide bank details')} onPress={() => setBank(null)}/></> : <Button testID={'finance-payee-reveal-' + text(row.id)} kind="quiet" busy={action.busy} label={t('عرض بيانات التحويل وتسجيل الاطلاع', 'Reveal bank details and record access')} onPress={() => void action.run(() => api.payeeBank(centerId, text(row.id)), '').then(result => {if (result) setBank(result);})}/>}<Notice error={action.error}/></Card>;
}
