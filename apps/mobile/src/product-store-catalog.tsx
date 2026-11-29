import {useRef, useState} from 'react';
import {randomUUID} from 'expo-crypto';
import {useProduct} from './product-context';
import {useProductAction, useProductResource} from './product-hooks';
import {integer, money, moneyInput, object, Row, rows, text} from './product-model';
import {Facts, State} from './product-record-ui';
import {Button, Card, Choices, Field, Notice, Paragraph, Resource, Toggle} from './product-ui';
import {WorkflowField, WorkflowForm} from './product-workflow-form';
import {storeApi} from './product-store-client';
import {catalogColumns, catalogCsv, catalogInput, catalogLabels, csvText, decimalMinor, parseCatalogCsv, riyadhInput, saleState} from './product-store-catalog-model';
import {pickCatalogCsv} from './product-store-files';
import {sharePrivateBytes} from './product-native-files';

type Mode = 'admin' | 'provider';
export function ManagedCatalog({mode}: {mode: Mode}) {
  const {t, locale, authKey, current} = useProduct(), action = useProductAction();
  const data = useProductResource<Row>(async signal => mode === 'admin' ? {products: await storeApi.adminProducts(signal)} : storeApi.providerCatalog(signal), [mode]);
  const [edit, setEdit] = useState<{row: Row | null; variant: boolean} | null>(null), [search, setSearch] = useState(''), [filter, setFilter] = useState('ALL'), [importing, setImporting] = useState(false);
  const products = rows(data.data?.products), reload = () => {setEdit(null); void data.refresh();};
  const visible = products.filter(row => [row.sku, row.nameAr, row.nameEn, ...Object.values(object(row.catalogDetails))].some(value => text(value, '').toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())) && (filter === 'ALL' || filter === 'OUT' ? filter !== 'OUT' || row.stockQuantity === 0 : saleState(row) === filter));
  return <Resource {...data} retry={reload}>{data.data ? <>
    <Paragraph testID={mode + '-catalog-loaded'}>{text(object(data.data.organization).displayName, t('كتالوج المنصة', 'Platform catalog'))}</Paragraph>
    <Field testID={mode + '-catalog-search'} label={t('البحث بالاسم أو الرمز أو التصنيف', 'Search by name, SKU or category')} value={search} onChange={setSearch} maxLength={200}/>
    <Choices testID={mode + '-catalog-filter'} label={t('حالة الخصم والمخزون', 'Sale and stock status')} value={filter} onChange={setFilter} options={[{value: 'ALL', label: t('الجميع', 'All')}, {value: 'ACTIVE', label: t('خصم سارٍ', 'On sale')}, {value: 'SCHEDULED', label: t('خصم مجدول', 'Scheduled sale')}, {value: 'ENDED', label: t('خصم منتهٍ', 'Ended sale')}, {value: 'NONE', label: t('بدون خصم', 'No sale')}, {value: 'OUT', label: t('نفد المخزون', 'Out of stock')}]}/>
    <Button testID={mode + '-product-new'} label={t('إضافة صنف', 'Add product')} onPress={() => setEdit({row: null, variant: false})}/>
    <Button testID={mode + '-catalog-export'} kind="quiet" busy={action.busy} label={t('تصدير الأصناف المعروضة CSV', 'Export displayed products as CSV')} onPress={() => void action.run(() => sharePrivateBytes(new TextEncoder().encode(catalogCsv(visible)), 'csv', () => current(authKey)), '')}/>
    <Button testID={mode + '-catalog-import-open'} kind="quiet" label={t('استيراد ملف كتالوج', 'Import catalog file')} onPress={() => setImporting(!importing)}/>
    {importing ? <CatalogImport mode={mode} reload={() => {setImporting(false); reload();}}/> : null}
    {visible.map(row => <Card key={text(row.id)} title={text(row.nameAr)}><State value={row.status}/><Facts items={[[t('الرمز', 'SKU'), row.sku], [t('السعر الأساسي', 'Base price'), money(row.priceMinor, row.currency, locale)], [t('سعر الخصم', 'Sale price'), money(object(row.catalogDetails).salePriceMinor, row.currency, locale)], [t('المخزون', 'Stock'), row.stockQuantity], [t('المقاس واللون', 'Size and color'), [object(row.catalogDetails).size, object(row.catalogDetails).color].filter(Boolean).join(' · ')]]}/><Button testID={mode + '-product-edit-' + row.id} label={t('تعديل الصنف', 'Edit product')} onPress={() => setEdit({row, variant: false})}/><Button testID={mode + '-product-variant-' + row.id} kind="quiet" label={t('إضافة مقاس أو لون مستقل', 'Add a separate size or color')} onPress={() => setEdit({row, variant: true})}/></Card>)}
    {edit ? <CatalogEditor key={JSON.stringify([edit.row?.id, edit.row?.updatedAt, edit.variant])} mode={mode} row={edit.row} variant={edit.variant} reload={reload}/> : null}<Notice error={action.error}/>
  </> : null}</Resource>;
}
export function catalogFields(details: Row, currency: string, t: (ar: string, en: string) => string): WorkflowField[] {
  return [...catalogLabels.map(([name, ar, en]) => ({name, label: t(ar, en), value: text(details[name], ''), maxLength: 100, optional: true})),
    {name: 'sale', label: t('سعر الخصم الاختياري', 'Optional sale price') + ' · ' + currency, value: decimalMinor(details.salePriceMinor, currency), optional: true, keyboard: 'decimal-pad'},
    {name: 'startsAt', label: t('بداية الخصم بتوقيت الرياض YYYY-MM-DDTHH:mm', 'Sale starts in Riyadh YYYY-MM-DDTHH:mm'), value: riyadhInput(details.startsAt), optional: true},
    {name: 'endsAt', label: t('نهاية الخصم بتوقيت الرياض YYYY-MM-DDTHH:mm', 'Sale ends in Riyadh YYYY-MM-DDTHH:mm'), value: riyadhInput(details.endsAt), optional: true}];
}
function CatalogEditor({mode, row, variant, reload}: {mode: Mode; row: Row | null; variant: boolean; reload: () => void}) {
  const {t} = useProduct(), [requestId] = useState(randomUUID), updating = Boolean(row && !variant), currency = text(row?.currency, 'SAR');
  const details = {...object(row?.catalogDetails), ...(variant ? {family: text(object(row?.catalogDetails).family, text(row?.sku)), size: '', color: '', barcode: ''} : {})};
  return <><WorkflowForm testID={mode + '-product'} title={variant ? t('خيار مستقل للمقاس أو اللون', 'Separate size or color option') : updating ? t('تعديل الصنف الحالي', 'Edit current product') : t('صنف جديد', 'New product')} label={t('حفظ الصنف', 'Save product')} fields={[
    {name: 'sku', label: t('رمز الصنف المستقل', 'Unique SKU'), value: variant ? '' : text(row?.sku, ''), maxLength: 80}, {name: 'nameAr', label: t('اسم الصنف', 'Product name'), value: text(row?.nameAr, ''), maxLength: 240},
    {name: 'description', label: t('الوصف', 'Description'), value: text(row?.description, ''), multiline: true, optional: true, maxLength: 4000},
    ...(mode === 'provider' ? [{name: 'kind', label: t('نوع الصنف', 'Product type'), value: text(row?.kind, 'GOODS'), options: [{value: 'GOODS', label: t('سلعة', 'Goods')}, {value: 'SERVICE', label: t('خدمة', 'Service')}]}] : []),
    {name: 'price', label: t('السعر الأساسي', 'Base price') + ' · ' + currency, value: decimalMinor(row?.priceMinor, currency), keyboard: 'decimal-pad'},
    {name: 'stock', label: t('المخزون', 'Stock'), value: variant ? '0' : text(row?.stockQuantity, '0'), keyboard: 'numeric'},
    {name: 'status', label: t('حالة النشر', 'Publication status'), value: variant ? 'DRAFT' : text(row?.status, 'DRAFT'), options: [{value: 'DRAFT', label: t('مسودة', 'Draft')}, {value: 'ACTIVE', label: t('منشور', 'Active')}, {value: 'INACTIVE', label: t('موقوف', 'Inactive')}]}, ...catalogFields(details, currency, t),
  ]} build={values => {
    const priceMinor = moneyInput(values.price ?? '', currency); if (priceMinor > 2147483647) throw new Error(t('السعر خارج النطاق.', 'Price is out of range.'));
    return {sku: values.sku!.trim(), nameAr: values.nameAr!.trim(), description: (values.description ?? '').trim(), priceMinor, stockQuantity: integer(values.stock ?? '', 0, 2147483647), status: values.status,
      catalogDetails: catalogInput(values, priceMinor, currency, object(row?.catalogDetails)), ...(mode === 'provider' ? {kind: values.kind, ...(updating ? {expectedUpdatedAt: row!.updatedAt} : {requestId})} : updating ? {expectedUpdatedAt: row!.updatedAt} : variant ? {variantOf: row!.id} : {})};
  }} submit={body => mode === 'admin' ? storeApi.adminProduct(body, updating ? text(row?.id) : undefined) : storeApi.providerProduct(body, updating ? text(row?.id) : undefined)} reload={reload}>
    {variant ? <Paragraph>{t('رمز مستقل لكل خيار؛ تبقى مجموعة المقاسات مشتركة ويبدأ مخزونه من صفر.', 'Each option has a unique SKU, shares the variant group, and starts with zero stock.')}</Paragraph> : null}
  </WorkflowForm>{mode === 'provider' && updating ? <WorkflowForm testID="provider-product-remove" title={t('إيقاف العرض أو حذفه وفق ارتباطاته', 'Retire or remove the offer according to its records')} label={t('طلب حذف العرض', 'Request offer removal')} build={() => ({expectedUpdatedAt: row!.updatedAt})} submit={body => storeApi.providerProductStatus(text(row?.id), body, true)} reload={reload}/> : null}</>;
}
function CatalogImport({mode, reload}: {mode: Mode; reload: () => void}) {
  const {t, locale, authKey, current} = useProduct(), action = useProductAction(), [source, setSource] = useState(''), [statuses, setStatuses] = useState(false), [preview, setPreview] = useState<Row[]>([]), [error, setError] = useState(''), [confirmed, setConfirmed] = useState(false);
  const [pending, setPending] = useState(false), request = useRef<{requestId: string; rows: Row[]} | null>(null);
  const prepare = (csv: string, applyStatuses: boolean) => {setSource(csv); setStatuses(applyStatuses); setConfirmed(false); setPreview([]); setError(''); try {setPreview(parseCatalogCsv(csv, applyStatuses, mode === 'provider'));} catch (error) {setError(error instanceof Error ? error.message : 'Invalid CSV');}};
  return <Card title={t('معاينة الاستيراد', 'Import preview')}><Paragraph>{t('حتى ٢٠٠ صنف جديد، بحد أقصى ٢ ميغابايت. تحفظ كمسودات ما لم تختَر تطبيق حالات النشر من الملف. أرقام المنتجات المتكررة ترفض الملف كله.', 'Up to 200 new products and 2 MB. Products are saved as drafts unless you select publication statuses from the file. Duplicate SKUs reject the whole file.')}</Paragraph>
    <Button testID="catalog-template" kind="quiet" busy={action.busy} label={t('قالب CSV', 'CSV template')} onPress={() => void action.run(() => sharePrivateBytes(new TextEncoder().encode(csvText([catalogColumns.map(column => column[0])])), 'csv', () => current(authKey)), '')}/>
    <Button testID="catalog-file" disabled={pending} busy={action.busy} label={t('اختيار ملف CSV', 'Choose CSV file')} onPress={() => void action.run(() => pickCatalogCsv(() => current(authKey)), '').then(result => {if (typeof result === 'string') prepare(result, statuses);})}/>
    <Toggle testID="catalog-statuses" label={t('تطبيق حالات النشر الواردة في الملف', 'Apply publication statuses from the file')} value={statuses} disabled={pending} onChange={value => {if (!pending) {if (source) prepare(source, value); else setStatuses(value);}}}/>
    <Paragraph testID="catalog-preview-count">{preview.length + ' · ' + t('أصناف في هذه المعاينة', 'products in this preview')}</Paragraph>
    {preview.map(row => <Card key={text(row.sku)} title={text(row.nameAr)}><Facts items={[[t('الرمز', 'SKU'), row.sku], [t('السعر', 'Price'), money(row.priceMinor, row.currency, locale)], [t('الكمية', 'Quantity'), row.stockQuantity]]}/><State value={row.status}/></Card>)}
    <Toggle testID="catalog-import-confirm" label={t('راجعت الأصناف والأسعار وحالات النشر المعروضة', 'I reviewed the displayed products, prices and publication statuses')} value={confirmed} disabled={pending} onChange={setConfirmed}/>
    <Button testID="catalog-import-save" label={pending ? t('استعادة نتيجة الاستيراد نفسه', 'Recover the same import') : t('حفظ الاستيراد', 'Save import')} disabled={!confirmed || !preview.length} busy={action.busy} onPress={() => {
      if (!confirmed || !preview.length) return;
      const original = request.current ?? {requestId: randomUUID(), rows: preview}; request.current = original; setPending(true);
      void action.run(() => storeApi.importCatalog(mode, original), t('حُفظ الكتالوج.', 'Catalog saved.')).then(result => {if (result) reload();});
    }}/>{pending ? <Paragraph>{t('تبقى تفاصيل هذه المحاولة ومرجعها ثابتة حتى تتأكد النتيجة. أعد قراءة الكتالوج قبل اختيار ملف آخر.', 'This attempt retains its original details and reference until the result is confirmed. Read the catalog before choosing another file.')}</Paragraph> : null}<Notice error={error || action.error}/>
  </Card>;
}
