import {useEffect, useMemo, useRef, useState} from 'react';
import {AppState, Linking} from 'react-native';
import {useProduct} from './product-context';
import {useProductAction, useProductResource} from './product-hooks';
import {date, httpsUrl, integer, money, object, Row, rows, text} from './product-model';
import {Facts, State} from './product-record-ui';
import {Button, Card, Notice, Paragraph, Resource, Toggle} from './product-ui';
import {storeApi, sourceActions} from './product-store-client';
import {acceptStoreQuote, saudiDateTime} from './product-store-contract';
import {OriginalContract} from './product-checkout';
import {WorkflowForm} from './product-workflow-form';
import {randomUUID} from 'expo-crypto';

export function StoreOrder({orderId}: {orderId: string}) {
  const {t, locale} = useProduct(), data = useProductResource(signal => storeApi.order(orderId, signal), [orderId]);
  const [selected, setSelected] = useState('');
  return <Resource {...data} retry={() => void data.refresh()}>{data.data ? <>
    <Card title={t('طلبك الموحد', 'Your unified order')}><Facts items={[[t('مرجع الطلب', 'Order reference'), data.data.id], [t('التاريخ', 'Date'), date(data.data.createdAt, locale)], [t('الإجمالي', 'Total'), money(data.data.totalMinor, data.data.currency, locale)], [t('المحصّل', 'Collected'), money(data.data.paidMinor, data.data.currency, locale)], [t('المتبقي', 'Remaining'), money(data.data.remainingMinor, data.data.currency, locale)]]}/><Paragraph>{t('تُدفع كل خدمة أو سلعة من طلبها الأصلي وتُراجع حالتها بصورة مستقلة.', 'Each service or goods order is paid through its original record and its status is checked separately.')}</Paragraph></Card>
    {rows(data.data.lines).map(line => <Card key={text(line.id)} title={text(line.title)}><State value={line.status}/><State value={line.paymentStatus}/><Facts items={[[t('المبلغ', 'Amount'), money(line.amountMinor, line.currency, locale)], [t('مرجع المصدر', 'Original reference'), line.sourceId]]}/>
      {line.sourceReviewRequired === true ? <Paragraph>{t('السجل الأصلي يحتاج مراجعة قبل الدفع أو الإلغاء.', 'The original record needs review before payment or cancellation.')}</Paragraph> : <Button testID={'store-line-' + line.id} label={t('الشروط والإجراءات', 'Terms and actions')} onPress={() => setSelected(text(line.id, ''))}/>}
      {selected === line.id ? <StoreSource key={text(line.id) + ':' + text(line.paymentStatus)} line={line} reload={() => void data.refresh()}/> : null}
    </Card>)}
  </> : null}</Resource>;
}

export function StoreSource({line, reload}: {line: Row; reload: () => void}) {
  const {t, locale, profile, authKey, current, ensureCurrent} = useProduct(), actions = sourceActions(line);
  const data = useProductResource(signal => actions.quote ? storeApi.quote(line, signal) : Promise.resolve(null), [line.sourceId, line.paymentId, line.paymentStatus]);
  const [accepted, setAccepted] = useState(''), [payment, setPayment] = useState<Row | null>(null), [returned, setReturned] = useState(false);
  const action = useProductAction(), opened = useRef(false), latest = useRef<() => void>(() => {});
  async function refresh() {
    const result = await action.run(() => storeApi.refresh(payment?.id && line.kind === 'TRIP' ? {...line, paymentId: payment.id, actions: {...object(line.actions), refresh: '/payments/' + encodeURIComponent(text(payment.id)) + '/refresh'}} : line), t('تمت قراءة حالة الدفع من الخادم.', 'Payment status was read from the server.'));
    if (result) {setPayment(result); setReturned(false); reload();}
  }
  latest.current = () => void refresh();
  useEffect(() => {const subscription = AppState.addEventListener('change', state => {if (state === 'active' && opened.current && current(authKey)) {opened.current = false; setReturned(true); latest.current();}}); return () => subscription.remove();}, [authKey, current]);
  let valid = false;
  try {if (data.data && profile) {acceptStoreQuote(data.data, line, profile.id); valid = true;}} catch { /* The original binding is checked again at submission. */ }
  async function pay() {
    if (!data.data || !profile || !valid || accepted !== data.data.quoteHash) return;
    const result = await action.run(async () => {
      const accepted = acceptStoreQuote(data.data!, line, profile.id);
      const state = await storeApi.checkout(line, line.kind === 'TRIP'
        ? {bookingId: line.sourceId, idempotencyKey: 'booking:' + line.sourceId, policyAcceptance: {version: accepted.policyVersion, quoteHash: accepted.quoteHash}}
        : {quoteHash: accepted.quoteHash, acceptedPolicyVersion: accepted.policyVersion, idempotencyKey: (line.kind === 'GOODS' ? 'store:' : line.kind === 'COURSE' ? 'course:' : 'rental:') + line.sourceId});
      if (state.checkoutUrl) {await ensureCurrent(authKey); const url = httpsUrl(state.checkoutUrl); opened.current = true; await Linking.openURL(url);}
      return state;
    }, t('طُلب الدفع. تحقق من النتيجة بعد العودة.', 'Checkout was requested. Check the result after returning.'));
    if (result) setPayment(result); else setAccepted('');
  }
  const snapshot = object(data.data?.snapshot), issuer = object(snapshot.issuer);
  return <><Resource {...data} retry={() => {setAccepted(''); void data.refresh();}}>{data.data && valid ? <>
    {line.kind === 'TRIP' || line.kind === 'COURSE' ? <OriginalContract snapshot={snapshot} policyVersion={text(data.data.policyVersion)}/> : <Card title={t('الشروط الأصلية', 'Original terms')}><Facts items={[[t('المورد', 'Supplier'), issuer.legalName], [t('السجل التجاري', 'Registration number'), issuer.registrationNumber], [t('الإجمالي', 'Total'), money(snapshot.amountMinor, snapshot.currency, locale)], [t('إصدار الشروط', 'Terms version'), data.data.policyVersion], [t('التسليم الأصلي', 'Original handover'), date(snapshot.scheduledHandoverAt, locale)], [t('الإرجاع الأصلي', 'Original return'), date(snapshot.originalDueAt, locale)]]}/>
      <Paragraph>{line.kind === 'RENTAL' ? t('إلغاء مجاني قبل التسليم بـ٢٤ ساعة أو أكثر؛ خصم ٢٥٪ داخل آخر ٢٤ ساعة وقبل التسليم. لا استرداد اختياري بعد التسليم. يتحمل المستأجر الضرر الجديد المثبت عند الإرجاع، دون ضمان مالي مقدم. تُراجع الحقوق النظامية وتعذر التسليم بصورة مستقلة.', 'Free cancellation at least 24 hours before handover; 25% retained within the last 24 hours before handover. No voluntary refund after handover. The renter is liable for new damage proven at return, without an upfront deposit. Statutory rights and failure to deliver are reviewed separately.') : t('إرجاع السلع المؤهلة خلال ٧ أيام من الاستلام الفعلي. تُراجع حالات العيب وعدم المطابقة والضمان بصورة مستقلة.', 'Eligible goods may be returned within seven days of actual receipt. Defects, nonconformity and warranty claims are reviewed separately.')}</Paragraph>
      {rows(snapshot.lines).map((row, i) => <Facts key={text(row.id, String(i))} items={[[t('الصنف', 'Item'), row.title ?? object(row.contractSnapshot).title ?? row.equipmentName], [t('الكمية', 'Quantity'), row.quantity], [t('المبلغ', 'Amount'), money(row.amountMinor, 'SAR', locale)]]}/>)}
    </Card>}
    {actions.checkout ? <><Toggle testID="store-source-accept" label={t('قرأت الشروط الأصلية وأوافق عليها', 'I read and accept the original terms')} value={accepted === data.data.quoteHash} onChange={yes => setAccepted(yes ? text(data.data!.quoteHash, '') : '')}/><Button testID="store-source-pay" label={t('المتابعة إلى الدفع', 'Continue to payment')} disabled={!accepted || accepted !== data.data.quoteHash} busy={action.busy} onPress={() => void pay()}/></> : null}
  </> : data.data ? <Paragraph>{t('تعذر مطابقة شروط الطلب؛ حدّث السجل قبل المتابعة.', 'The original terms could not be matched; refresh the record before continuing.')}</Paragraph> : null}</Resource>
    <Notice error={action.error} message={action.message}/>{payment ? <State value={payment.status}/> : null}{returned ? <Paragraph>{t('بانتظار تحقق ناجح من الخادم؛ الرجوع من المزود لا يثبت الدفع.', 'A successful server check is required; returning from the provider does not prove payment.')}</Paragraph> : null}
    {actions.refresh || (payment?.id && line.kind === 'TRIP') ? <Button testID="store-source-refresh" label={t('تحديث حالة الدفع', 'Refresh payment status')} busy={action.busy} onPress={() => void refresh()}/> : null}
    {actions.cancel ? <WorkflowForm testID="store-source-cancel" label={t('طلب الإلغاء', 'Request cancellation')} build={() => ({})} submit={() => storeApi.cancel(line)} reload={reload}/> : null}
    {line.kind === 'GOODS' ? <GoodsReceipt orderId={text(line.sourceId, '')}/> : null}
  </>;
}

export function GoodsReceipt({orderId}: {orderId: string}) {
  const {t, locale} = useProduct();
  const data = useProductResource(async signal => ({orders: await storeApi.originalOrders(signal), tracking: await storeApi.orderTracking(orderId, signal)}), [orderId]);
  const requestIds = useMemo(() => new Map<string, string>(), [data.data]);
  const requestId = (key: string) => {if (!requestIds.has(key)) requestIds.set(key, randomUUID()); return requestIds.get(key)!;};
  const order = rows(data.data?.orders).find(row => row.id === orderId);
  const remaining = (total: unknown, used: unknown) => Number(total) - rows(used).reduce((sum, row) => sum + Number(row.quantity), 0);
  return <Resource {...data} retry={() => void data.refresh()}>{order ? <Card title={t('استلام السلع وإرجاعها', 'Goods receipt and returns')}>{rows(order.items).map(item => <Card key={text(item.id)} title={text(object(item.product).nameAr ?? object(item.contractSnapshot).title)}>
    {rows(data.data?.tracking).filter(row => row.itemId === item.id).map(row => <Facts key={text(row.itemId)} items={[[t('التجهيز', 'Fulfillment'), object(row.notice).state], [t('شركة الشحن', 'Carrier'), object(row.notice).carrier], [t('رقم التتبع', 'Tracking number'), object(row.notice).tracking], [t('موقع الاستلام', 'Pickup location'), object(row.notice).pickup]]}/>)}
    <Facts items={[[t('الكمية الأصلية', 'Original quantity'), item.quantity]]}/>
    {remaining(item.quantity, item.deliveries) > 0 ? <WorkflowForm testID={'store-receive-' + item.id} title={t('توثيق الاستلام الفعلي', 'Record actual receipt')} label={t('حفظ الاستلام', 'Save receipt')} fields={[{name: 'quantity', label: t('الكمية المستلمة', 'Received quantity'), keyboard: 'numeric'}, {name: 'receivedAt', label: t('موعد الاستلام بتوقيت السعودية YYYY-MM-DDTHH:mm', 'Receipt time in Saudi time YYYY-MM-DDTHH:mm')}]} build={v => ({requestId: requestId('delivery:' + item.id), quantity: integer(v.quantity ?? '', 1, Number(item.quantity) - rows(item.deliveries).reduce((sum, d) => sum + Number(d.quantity), 0)), receivedAt: saudiDateTime(v.receivedAt ?? '')})} submit={body => storeApi.delivery(orderId, text(item.id), body)} reload={() => void data.refresh()}/> : <Paragraph>{t('اكتمل توثيق استلام الكمية.', 'Receipt of the full quantity is recorded.')}</Paragraph>}
    {rows(item.deliveries).map(delivery => <Card key={text(delivery.id)}><Facts items={[[t('الاستلام', 'Receipt'), date(delivery.receivedAt, locale)], [t('الكمية', 'Quantity'), delivery.quantity]]}/>{remaining(delivery.quantity, delivery.returns) > 0 ? <WorkflowForm testID={'store-return-' + delivery.id} label={t('طلب إرجاع الكمية', 'Request quantity return')} fields={[{name: 'quantity', label: t('الكمية', 'Quantity'), keyboard: 'numeric'}, {name: 'reason', label: t('سبب الإرجاع', 'Return reason'), options: [{value: 'CHANGE_OF_MIND', label: t('تغيير الرأي', 'Change of mind')}, {value: 'DEFECT', label: t('عيب', 'Defect')}, {value: 'NON_CONFORMITY', label: t('عدم المطابقة', 'Nonconformity')}, {value: 'WARRANTY', label: t('ضمان', 'Warranty')}]}]} build={v => ({requestId: requestId('return:' + delivery.id), quantity: integer(v.quantity ?? '', 1, Number(delivery.quantity) - rows(delivery.returns).reduce((sum, r) => sum + Number(r.quantity), 0)), reason: (v.reason ?? '').trim()})} submit={body => storeApi.returnGoods(text(delivery.id), body)} reload={() => void data.refresh()}/> : <Paragraph>{t('سُجل طلب إرجاع كامل هذه الكمية.', 'A return request covers this full quantity.')}</Paragraph>}</Card>)}
  </Card>)}</Card> : null}</Resource>;
}
