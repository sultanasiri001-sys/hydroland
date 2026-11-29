import {useState} from 'react';
import {useProduct} from './product-context';
import {useProductAction, useProductResource} from './product-hooks';
import {date, money, moneyInput, object, Row, rows, text} from './product-model';
import {Facts, State} from './product-record-ui';
import {Button, Card, Choices, Field, Notice, Paragraph, Resource} from './product-ui';
import {isoDay, WorkflowForm} from './product-workflow-form';
import {storeApi} from './product-store-client';
import {catalogFields, ManagedCatalog} from './product-store-catalog';
import {decimalMinor, orderCsv, saleInput} from './product-store-catalog-model';
import {sharePrivateBytes} from './product-native-files';

export function StoreAdmin() {
  const {t} = useProduct(), [tab, setTab] = useState('PRODUCTS');
  return <><Choices testID="store-admin-tab" label={t('إدارة متجر المنصة', 'Platform store administration')} value={tab} onChange={setTab} options={[{value: 'PRODUCTS', label: t('المنتجات والكتالوج', 'Products and catalog')}, {value: 'ORDERS', label: t('الطلبات والتقرير', 'Orders and report')}, {value: 'FEEDBACK', label: t('الأسئلة والتقييمات', 'Questions and reviews')}, {value: 'PROMOTIONS', label: t('عروض الرحلات والدورات والتأجير', 'Trip, course and rental promotions')}]}/>{tab === 'PRODUCTS' ? <ManagedCatalog mode="admin"/> : tab === 'ORDERS' ? <AdminOrders/> : tab === 'FEEDBACK' ? <AdminFeedback/> : <ActivityPromotions/>}</>;
}
function AdminOrders() {
  const {t, locale, current, authKey} = useProduct(), data = useProductResource(signal => storeApi.adminOrders(signal)), action = useProductAction();
  const [search, setSearch] = useState(''), [from, setFrom] = useState(''), [to, setTo] = useState(''), [status, setStatus] = useState('ALL'), [selected, setSelected] = useState('');
  let error = '';
  try {if (from) isoDay(from); if (to) isoDay(to); if (from && to && from > to) throw new Error(t('تاريخ البداية بعد النهاية.', 'The start date is after the end date.'));} catch (value) {error = value instanceof Error ? value.message : 'Invalid date';}
  const orders = error ? [] : rows(data.data).filter(row => {
    const created = typeof row.createdAt === 'string' && Number.isFinite(Date.parse(row.createdAt)) ? new Date(Date.parse(row.createdAt) + 10800000).toISOString().slice(0, 10) : '';
    return (!from || created >= from) && (!to || created <= to) && (status === 'ALL' || row.status === status) && [row.id, object(row.account).email, object(object(row.account).person).firstName, object(object(row.account).person).lastName].some(value => text(value, '').toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  });
  const next: Record<string, string[]> = {CREATED: ['CONFIRMED', 'CANCELLED'], CONFIRMED: ['FULFILLED', 'CANCELLED'], CANCELLED: [], FULFILLED: []};
  const label = (state: string) => state === 'CREATED' ? t('جديد', 'Created') : state === 'CONFIRMED' ? t('مؤكد', 'Confirmed') : state === 'FULFILLED' ? t('مكتمل التنفيذ', 'Fulfilled') : t('ملغي', 'Cancelled');
  return <><Field testID="admin-orders-search" label={t('مرجع الطلب أو العميل', 'Order reference or customer')} value={search} onChange={setSearch}/><Field testID="admin-orders-from" label={t('من YYYY-MM-DD بتوقيت الرياض', 'From YYYY-MM-DD in Riyadh')} value={from} onChange={setFrom}/><Field testID="admin-orders-to" label={t('إلى YYYY-MM-DD بتوقيت الرياض', 'To YYYY-MM-DD in Riyadh')} value={to} onChange={setTo}/><Choices testID="admin-orders-status" label={t('الحالة', 'Status')} value={status} onChange={setStatus} options={[{value: 'ALL', label: t('الجميع', 'All')}, ...Object.keys(next).map(value => ({value, label: label(value)}))]}/><Notice error={error || action.error}/>
    <Resource {...data} retry={() => void data.refresh()}>{data.data ? <>
      <Paragraph testID="admin-orders-loaded">{t('تتضمن القراءة أحدث ٢٠٠ طلب. المبالغ قيمة الطلبات حسب حالتها؛ إثبات التحصيل والاسترداد من سجلاتهما الأصلية.', 'The read includes the latest 200 orders. Amounts are order values by status; collection and refund evidence belongs to their original records.')}</Paragraph>
      <Button testID="admin-orders-export" kind="quiet" disabled={Boolean(error)} busy={action.busy} label={t('تصدير الطلبات المعروضة CSV', 'Export displayed orders as CSV')} onPress={() => void action.run(() => sharePrivateBytes(new TextEncoder().encode(orderCsv(orders)), 'csv', () => current(authKey)), '')}/>
      {orders.map(row => <Card key={text(row.id)} title={text(row.id)}><State value={row.status}/><Facts items={[[t('العميل', 'Customer'), [object(object(row.account).person).firstName, object(object(row.account).person).lastName].filter(Boolean).join(' ') || object(row.account).email], [t('قيمة الطلب', 'Order value'), money(row.totalMinor, row.currency, locale)], [t('التاريخ', 'Date'), date(row.createdAt, locale)]]}/>{rows(row.items).map(item => <Paragraph key={text(item.id)}>{text(object(item.product).nameAr) + ' × ' + text(item.quantity)}</Paragraph>)}{next[text(row.status)]?.length ? <Button testID={'admin-order-open-' + row.id} label={t('مراجعة تغيير الحالة', 'Review state change')} onPress={() => setSelected(text(row.id))}/> : null}
        {selected === row.id && next[text(row.status)]?.length ? <WorkflowForm key={text(row.id) + text(row.status)} testID="admin-order-transition" label={t('حفظ الحالة', 'Save state')} fields={[{name: 'status', label: t('الحالة التالية', 'Next state'), options: next[text(row.status)]!.map(value => ({value, label: label(value)}))}]} build={values => ({status: values.status})} submit={body => storeApi.adminOrderStatus(text(row.id), text(body.status))} reload={() => {setSelected(''); void data.refresh();}}><Paragraph>{t('يتحقق الخادم من التحصيل قبل إكمال التنفيذ، ومن حالة الدفع الأصلية قبل الإلغاء وإرجاع المخزون.', 'The server verifies collection before fulfillment and original payment state before cancellation and stock release.')}</Paragraph></WorkflowForm> : null}
      </Card>)}
    </> : null}</Resource></>;
}
function AdminFeedback() {
  const {t} = useProduct(), data = useProductResource(signal => storeApi.adminFeedback(signal));
  return <Resource {...data} retry={() => void data.refresh()}>{rows(data.data).map(row => <WorkflowForm key={text(row.id) + text(row.revision)} testID={'admin-feedback-' + row.id} title={text(object(row.product).nameAr)} label={t('حفظ المراجعة', 'Save review')} fields={[{name: 'reply', label: t('الإجابة أو الرد', 'Answer or reply'), value: text(row.reply, ''), optional: row.kind !== 'QUESTION', multiline: true, maxLength: 1800}, {name: 'published', label: t('النشر', 'Publication'), value: String(row.published === true), options: [{value: 'false', label: t('غير منشور', 'Unpublished')}, {value: 'true', label: t('منشور', 'Published')}]}]} build={values => ({revision: row.revision, published: values.published === 'true', reply: values.reply?.trim() || null})} submit={body => storeApi.adminModerateFeedback(text(row.id), body)} reload={() => void data.refresh()}><Paragraph>{text(row.body)}</Paragraph><Facts items={[[t('التقييم', 'Rating'), row.rating]]}/></WorkflowForm>)}</Resource>;
}
function ActivityPromotions() {
  const {t, locale} = useProduct(), data = useProductResource(signal => storeApi.activityPromotions(signal)), [selected, setSelected] = useState('');
  return <Resource {...data} retry={() => void data.refresh()}>{data.data ? <><Paragraph testID="activity-promotions-loaded">{t('تثبَّت التعديلات على إصدار المصدر الحالي؛ تغيير سعر الرحلة أو الدورة الأساسي يتم من مصدره.', 'Changes are pinned to the current source revision; the base price of a trip or course changes at its source.')}</Paragraph>{rows(data.data).map(row => <Card key={text(row.type) + text(row.id)} title={text(row.title)}><Facts items={[[t('نوع العرض', 'Offer type'), row.type === 'trip' ? t('رحلة', 'Trip') : row.type === 'course' ? t('دورة', 'Course') : t('تأجير', 'Rental')], [t('السعر الأساسي', 'Base price'), money(row.baseMinor, row.currency, locale)]]}/><Button testID={'activity-promotion-' + row.id} label={t('مراجعة العرض والخصم', 'Review offer and sale')} onPress={() => setSelected(text(row.type) + ':' + text(row.id))}/>{selected === text(row.type) + ':' + text(row.id) ? <PromotionEditor key={selected + text(row.revision)} row={row} reload={() => {setSelected(''); void data.refresh();}}/> : null}</Card>)}</> : null}</Resource>;
}
function PromotionEditor({row, reload}: {row: Row; reload: () => void}) {
  const {t} = useProduct(), rental = row.type === 'rental', currency = text(row.currency, 'SAR');
  return <WorkflowForm testID="activity-promotion-save" label={t('حفظ العرض', 'Save offer')} fields={[
    ...(rental ? [{name: 'base', label: t('السعر الأساسي للتأجير', 'Rental base price') + ' · ' + currency, value: decimalMinor(row.baseMinor, currency), keyboard: 'decimal-pad' as const}, {name: 'published', label: t('إتاحة عرض التأجير', 'Rental offer visibility'), value: String(row.published === true), options: [{value: 'false', label: t('غير منشور', 'Unpublished')}, {value: 'true', label: t('منشور', 'Published')}]}] : []),
    ...catalogFields(object(row.sale), currency, t).filter(field => ['sale', 'startsAt', 'endsAt'].includes(field.name)),
  ]} build={values => {const baseMinor = rental ? moneyInput(values.base ?? '', currency) : row.baseMinor; if (typeof baseMinor !== 'number' || !Number.isSafeInteger(baseMinor) || baseMinor < 0 || baseMinor > 2147483647) throw new Error('Invalid base price.'); return {baseMinor, revision: row.revision ?? null, sale: saleInput(values, baseMinor, currency, object(row.sale)), ...(rental ? {published: values.published === 'true'} : {})};}} submit={body => storeApi.activityPromotion(text(row.type), text(row.id), body)} reload={reload}/>;
}
