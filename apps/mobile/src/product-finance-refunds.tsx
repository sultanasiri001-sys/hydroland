import {useState} from 'react';
import {CryptoDigestAlgorithm, digestStringAsync} from 'expo-crypto';
import {useProduct} from './product-context';
import {SessionChangedError} from './session';
import {useProductAction} from './product-hooks';
import {financeOperationsApi as api, RefundKind} from './product-finance-operations-client';
import {FinanceForm, financeNote, financeReference, financeTime} from './product-finance-operations-form';
import {date, money, moneyInput, Row, text} from './product-model';
import {Button, Card, Choices, Notice, Paragraph} from './product-ui';
import {Facts, State} from './product-record-ui';

export function FinanceRefunds() {
  const {t} = useProduct(), [kind, setKind] = useState<RefundKind>('TRIP'), [mode, setMode] = useState('EXECUTE');
  return <><Paragraph>{t('التنفيذ يحتاج الطلب الأصلي وقيد استرداد معتمد وتفويضًا ماليًا ساريًا. يحدد الخادم المبلغ والسياسة ويفصل المُعد والمعتمد والمنفذ.', 'Execution requires the original request, an approved refund entry and a current financial mandate. The server determines the amount and policy and separates preparation, approval and execution.')}</Paragraph>
    <Choices testID="finance-refund-kind" label={t('مصدر الاسترداد', 'Refund source')} value={kind} onChange={value => {setKind(value as RefundKind); setMode('EXECUTE');}} options={[{value: 'TRIP', label: t('رحلة', 'Trip')}, {value: 'RENTAL', label: t('تأجير معدات', 'Equipment rental')}, {value: 'COURSE', label: t('إلغاء دورة', 'Course cancellation')}, {value: 'GOODS', label: t('إرجاع سلعة', 'Goods return')}]}/>
    {kind === 'TRIP' || kind === 'RENTAL' ? <Choices testID="finance-refund-mode" label={t('العملية', 'Action')} value={mode} onChange={setMode} options={[{value: 'EXECUTE', label: t('تنفيذ مصرح به', 'Authorized execution')}, {value: 'RECONCILE', label: t('مطابقة عملية سابقة', 'Reconcile existing operation')} ]}/> : null}
    <RefundAction key={kind + mode} kind={kind} reconcile={mode === 'RECONCILE'}/>
  </>;
}
function RefundAction({kind, reconcile}: {kind: RefundKind; reconcile: boolean}) {
  const {t, profile, current, authKey} = useProduct(), [result, setResult] = useState<Row | null>(null), [saved, setSaved] = useState<Row | null>(null);
  return <><FinanceForm testID="finance-refund" label={reconcile ? t('قراءة دليل المطابقة', 'Read reconciliation evidence') : t('تنفيذ الاسترداد المعتمد', 'Execute approved refund')}
    fields={reconcile ? [...(kind === 'RENTAL' ? [{name: 'source', label: t('مرجع التأجير الأصلي', 'Original rental reference')}] : []), {name: 'operation', label: t('مرجع عملية الاسترداد السابقة', 'Existing refund operation reference')}] : [
      ...(kind === 'TRIP' || kind === 'RENTAL' ? [{name: 'source', label: kind === 'TRIP' ? t('مرجع الدفعة الأصلية', 'Original payment reference') : t('مرجع التأجير الأصلي', 'Original rental reference')}] : []),
      {name: 'request', label: t('مرجع طلب الاسترداد أو الإلغاء أو الإرجاع الأصلي', 'Original refund, cancellation or return request reference')}, {name: 'entry', label: t('مرجع قيد الاسترداد المعتمد', 'Approved refund ledger entry reference')},
    ]} build={values => reconcile ? {operation: financeReference(values.operation), source: kind === 'RENTAL' ? financeReference(values.source) : ''} : {source: kind === 'TRIP' || kind === 'RENTAL' ? financeReference(values.source) : '', request: financeReference(values.request), entry: financeReference(values.entry)}}
    submit={async body => {
      if (reconcile) return api.reconcileRefund(kind as 'TRIP' | 'RENTAL', String(body.source), String(body.operation));
      // The same actor + approved original references retain one key across remounts.
      // No new key is generated merely because a network response was lost.
      const key = 'native-refund:' + await digestStringAsync(CryptoDigestAlgorithm.SHA256, JSON.stringify([profile!.id, kind, body.source, body.request, body.entry]));
      if (!current(authKey)) throw new SessionChangedError();
      return api.executeRefund(kind, String(body.source), String(body.request), String(body.entry), key);
    }} after={(value, body) => {setResult(value); setSaved(body);}}>
    <Paragraph muted>{t('النتيجة غير المؤكدة تبقى بحاجة إلى مطابقة. لا تُعد إرسالها أو تُنشئ قيدًا آخر بدلًا عنها.', 'An uncertain outcome remains subject to reconciliation. Do not resend it or create a replacement ledger entry.')}</Paragraph>
    </FinanceForm>{result ? <RefundResult value={result} kind={kind} sourceId={text(saved?.source, '')} update={setResult}/> : null}
  </>;
}
function RefundResult({value, kind, sourceId, update}: {value: Row; kind: RefundKind; sourceId: string; update: (value: Row) => void}) {
  const {t, locale} = useProduct(), action = useProductAction(), confirmed = value.financialActionExecuted === true && ['SUCCEEDED', 'POSTED'].includes(String(value.status));
  const operationId = text(value.id ?? value.operationId, '');
  return <Card testID="finance-refund-result" title={confirmed ? t('الاسترداد مؤكد', 'Refund confirmed') : t('الاسترداد غير مؤكد التنفيذ', 'Refund execution is not confirmed')}><State value={value.status}/><Facts items={[[t('العملية', 'Operation'), operationId], [t('المبلغ', 'Amount'), money(value.amountMinor, value.currency, locale)], [t('نتيجة التنفيذ', 'Execution outcome'), value.financialOutcome], [t('وقت التأكيد', 'Confirmation time'), date(value.confirmedAt, locale)], [t('المطابقة', 'Reconciliation'), value.reconciliation]]}/>
    {!confirmed && operationId && (kind === 'TRIP' || kind === 'RENTAL') ? <Button testID="finance-refund-reconcile" kind="quiet" busy={action.busy} label={t('قراءة دليل المطابقة', 'Read reconciliation evidence')} onPress={() => void action.run(async () => {const current = await api.reconcileRefund(kind, sourceId, operationId); return current;}, '').then(current => {if (current) update(current);})}/> : null}
    {kind === 'RENTAL' && value.status === 'RESERVED' ? <FinanceForm testID="finance-refund-cancel-reservation" fields={[{name: 'reason', label: t('سبب إلغاء الحجز غير المرسل', 'Reason to cancel the undispatched reservation'), multiline: true, maxLength: 1000}]} label={t('إلغاء الحجز قبل الإرسال', 'Cancel reservation before dispatch')} build={v => ({reason: financeNote(v.reason)})} submit={v => api.cancelRentalReservation(sourceId, operationId, String(v.reason))} after={update}/> : null}
    <Notice error={action.error}/></Card>;
}
export function FinanceMandates() {
  const {t, locale} = useProduct(), [mode, setMode] = useState('GRANT'), [result, setResult] = useState<Row | null>(null);
  return <><Paragraph>{t('المنح والإلغاء لمالك المنصة المالي المتحقق منه فقط. الدور الإداري وحده لا يمنح التفويض.', 'Only the verified platform finance owner can grant or revoke mandates. An administrative role alone does not grant financial authority.')}</Paragraph>
    <Choices testID="finance-mandate-mode" label={t('التفويض', 'Mandate')} value={mode} onChange={value => {setMode(value); setResult(null);}} options={[{value: 'GRANT', label: t('تفويض محدد', 'Bounded mandate')}, {value: 'REVOKE', label: t('إلغاء تفويض', 'Revoke mandate')}]}/>
    {mode === 'GRANT' ? <FinanceForm key="grant" testID="finance-mandate" fields={[{name: 'accountId', label: t('مرجع الحساب المفوض', 'Delegate account reference')}, {name: 'organizationId', label: t('مرجع الجهة المصدرة', 'Issuing organization reference')}, {name: 'operation', label: t('العملية المفوضة', 'Authorized operation'), options: [{value: 'APPROVE_REFUND', label: t('اعتماد الاسترداد', 'Approve refund')}, {value: 'EXECUTE_REFUND', label: t('تنفيذ الاسترداد', 'Execute refund')}]}, {name: 'limit', label: t('حد العملية بالريال', 'Per-operation limit in SAR'), keyboard: 'decimal-pad'}, {name: 'from', label: t('ساري من، مع المنطقة الزمنية', 'Valid from, with time zone')}, {name: 'until', label: t('ساري حتى، مع المنطقة الزمنية', 'Valid until, with time zone')}]} label={t('منح التفويض', 'Grant mandate')} build={v => {
      const validFrom = financeTime(v.from, false), validUntil = financeTime(v.until, false), limitMinor = moneyInput(v.limit ?? '');
      if (!['APPROVE_REFUND', 'EXECUTE_REFUND'].includes(v.operation ?? '') || limitMinor < 1 || limitMinor > 2147483647 || Date.parse(validUntil) <= Math.max(Date.now(), Date.parse(validFrom))) throw new Error(t('تحقق من العملية والحد وفترة السريان.', 'Check the operation, limit and validity period.'));
      return {accountId: financeReference(v.accountId), organizationId: financeReference(v.organizationId), operation: v.operation, currency: 'SAR', limitMinor, validFrom, validUntil};
    }} submit={api.grant} after={setResult}/> : <FinanceForm key="revoke" testID="finance-mandate-revoke" fields={[{name: 'id', label: t('مرجع التفويض الأصلي', 'Original mandate reference')}]} label={t('إلغاء التفويض', 'Revoke mandate')} build={v => ({id: financeReference(v.id)})} submit={v => api.revokeGrant(String(v.id))} after={setResult}/>}
    {result ? <Card testID="finance-mandate-result"><Facts items={[[t('مرجع التفويض', 'Mandate reference'), result.id], [t('العملية', 'Operation'), result.operation], [t('الحد', 'Limit'), money(result.limitMinor, result.currency, locale)], [t('نهاية السريان', 'Valid until'), date(result.validUntil, locale)], [t('وقت الإلغاء', 'Revoked at'), date(result.revokedAt, locale)]]}/></Card> : null}
  </>;
}
