import {useRef, useState} from 'react';
import {randomUUID} from 'expo-crypto';
import {useProduct, productError} from './product-context';
import {useProductAction, useProductResource} from './product-hooks';
import {integer, money, object, roles, Row, rows, text} from './product-model';
import {Facts, State} from './product-record-ui';
import {Button, Card, Choices, Field, Notice, Paragraph, Resource, Screen, SignIn, Toggle} from './product-ui';
import {StoreKind, storeApi} from './product-store-client';
import {cartLine, CartLine} from './product-store-contract';
import {StoreOrder} from './product-store-order';
import {StoreProvider} from './product-store-provider';
import {StoreAdmin} from './product-store-admin';
import {StoreRentals} from './product-store-rentals';
import {StoreRewards} from './product-store-rewards';
import {WorkflowForm} from './product-workflow-form';
import {ApiError} from './api';

export default function StoreScreen() {
  const {t, authKey} = useProduct();
  return <Screen testID="store-screen" title={t('المتجر والخدمات', 'Store and services')}><StoreWorkspace key={authKey}/></Screen>;
}
function StoreWorkspace() {
  const {t, locale, profile, authKey, current} = useProduct(), action = useProductAction();
  const [tab, setTab] = useState('CATALOG'), [kind, setKind] = useState<StoreKind>('GOODS'), [cart, setCart] = useState<CartLine[]>([]), [orderId, setOrderId] = useState('');
  const [confirmed, setConfirmed] = useState(false), [pending, setPending] = useState<{requestId: string; items: Row[]} | null>(null);
  const pendingRequest = useRef<{requestId: string; items: Row[]} | null>(null), sending = useRef(false);
  const uncertainOutcome = useRef(false);
  async function submit() {
    if (!profile || !confirmed || !cart.length || sending.current) return;
    sending.current = true;
    const request = pendingRequest.current ?? {requestId: randomUUID(), items: cart.map(line => line.item)};
    pendingRequest.current = request;
    setPending(request);
    let rejected = false;
    const result = await action.run(async () => {
      try {return await storeApi.createUnified(request.requestId, request.items);}
      catch (error) {
        rejected = error instanceof ApiError && [400, 403, 404, 409, 422].includes(error.status);
        if (!rejected) uncertainOutcome.current = true;
        throw error;
      }
    }, t('حُفظ الطلب؛ يمكنك مراجعة كل بند والدفع من مصدره.', 'The order was saved; review and pay each original line.'));
    if (!current(authKey)) {sending.current = false; return;}
    if (result?.id) {pendingRequest.current = null; uncertainOutcome.current = false; setOrderId(text(result.id)); setCart([]); setPending(null); setConfirmed(false); setTab('ORDERS');}
    else if (rejected && !uncertainOutcome.current) {pendingRequest.current = null; setPending(null); setConfirmed(false);}
    else uncertainOutcome.current = true;
    sending.current = false;
  }
  return <><Choices testID="store-tab" label={t('أقسام المتجر', 'Store sections')} value={tab} options={[
    {value: 'CATALOG', label: t('العروض', 'Offers')}, {value: 'CART', label: t('السلة', 'Cart') + ' (' + cart.length + ')'}, {value: 'ORDERS', label: t('طلباتي', 'My orders')}, {value: 'RENTALS', label: t('التأجير', 'Rentals')}, {value: 'REWARDS', label: t('الولاء', 'Rewards')}, {value: 'DIRECTORY', label: t('المراكز', 'Centers')},
    ...(roles(profile).includes('DIVE_CENTER') ? [{value: 'PROVIDER', label: t('إدارة المتجر', 'Manage store')}] : []),
    ...(roles(profile).includes('ADMIN') ? [{value: 'ADMIN', label: t('متجر المنصة', 'Platform store')}] : []),
  ]} onChange={setTab}/>
    {tab === 'CATALOG' ? <><Choices testID="store-kind" label={t('نوع العرض', 'Offer type')} value={kind} options={[{value: 'GOODS', label: t('السلع', 'Goods')}, {value: 'TRIP', label: t('الرحلات', 'Trips')}, {value: 'COURSE', label: t('الدورات', 'Courses')}, {value: 'RENTAL', label: t('تأجير المعدات', 'Equipment rental')}]} onChange={value => setKind(value as StoreKind)}/><StoreCatalog key={kind} kind={kind} locked={Boolean(pending)} add={line => {if (cart.length >= 50 && !cart.some(item => item.key === line.key)) throw new Error(t('الحد الأقصى ٥٠ عرضًا في الطلب.', 'An order supports up to 50 offers.')); setCart(previous => [...previous.filter(item => item.key !== line.key), line]); setConfirmed(false);}}/></> : null}
    {tab === 'CART' ? !profile ? <SignIn returnTo="/store"/> : <Card title={t('راجع سلتك', 'Review your cart')}>
      {cart.map(line => <Card key={line.key} title={line.title}><Facts items={[[t('الكمية', 'Quantity'), line.item.quantity ?? line.item.seats ?? 1], [t('المبلغ المعروض', 'Displayed amount'), money(line.amountMinor, 'SAR', locale)]]}/><Button testID={'store-remove-' + line.key} kind="quiet" label={t('إزالة', 'Remove')} disabled={Boolean(pending)} onPress={() => {setCart(cart.filter(item => item.key !== line.key)); setConfirmed(false);}}/></Card>)}
      <Paragraph>{t('يُعاد التحقق من السعر والمخزون والأهلية عند الحفظ. إنشاء الطلب لا يحصّل دفعًا ولا يمنح أهلية مشاركة.', 'Price, stock and eligibility are checked again when saving. Creating an order does not collect payment or grant participation eligibility.')}</Paragraph>
      <Toggle testID="store-cart-confirm" label={t('راجعت الأصناف والكميات والمواعيد', 'I reviewed items, quantities and dates')} value={confirmed} onChange={setConfirmed} disabled={Boolean(pending)}/>
      <Button testID="store-cart-submit" label={pending ? t('التحقق من نتيجة الطلب نفسه', 'Recover this same order') : t('إنشاء الطلب', 'Create order')} disabled={!confirmed || !cart.length} busy={action.busy} onPress={() => void submit()}/>
      {pending ? <Paragraph>{t('تُحفظ تفاصيل هذه المحاولة كما هي؛ إعادة التحقق تستخدم مرجع الطلب نفسه حتى لا يتكرر.', 'This attempt keeps the same details and request reference when recovering the result, preventing duplicate orders.')}</Paragraph> : null}
      <Notice error={action.error} message={action.message}/>
    </Card> : null}
    {tab === 'ORDERS' ? profile ? <OrderList selected={orderId} select={setOrderId}/> : <SignIn returnTo="/store"/> : null}
    {tab === 'RENTALS' ? profile ? <StoreRentals/> : <SignIn returnTo="/store"/> : null}
    {tab === 'REWARDS' ? profile ? <StoreRewards/> : <SignIn returnTo="/store"/> : null}
    {tab === 'PROVIDER' && profile && roles(profile).includes('DIVE_CENTER') ? <StoreProvider/> : null}
    {tab === 'ADMIN' && profile && roles(profile).includes('ADMIN') ? <StoreAdmin/> : null}
    {tab === 'DIRECTORY' ? <StoreDirectory/> : null}
  </>;
}
function StoreCatalog({kind, locked, add}: {kind: StoreKind; locked: boolean; add: (line: CartLine) => void}) {
  const {t} = useProduct(), data = useProductResource(signal => storeApi.catalog(kind, signal), [kind], {public: true});
  return <Resource {...data} empty={data.data?.length === 0} retry={() => void data.refresh()}>{rows(data.data).filter(row => kind !== 'GOODS' || row.kind === 'GOODS').map(row => <Offer key={text(row.id)} row={row} kind={kind} locked={locked} add={add}/>)}<Paragraph muted>{t('الأسعار المعروضة تخضع لإعادة التحقق عند إنشاء الطلب.', 'Displayed prices are checked again when creating the order.')}</Paragraph></Resource>;
}
function Offer({row, kind, locked, add}: {row: Row; kind: StoreKind; locked: boolean; add: (line: CartLine) => void}) {
  const {t, locale, profile} = useProduct(), [quantity, setQuantity] = useState('1'), [start, setStart] = useState(''), [end, setEnd] = useState(''), [error, setError] = useState(''), [added, setAdded] = useState(false), [feedback, setFeedback] = useState(false);
  const price = kind === 'TRIP' ? object(row.price).pricePerSeatMinor : row.priceMinor;
  return <Card title={text(row.nameAr ?? row.title ?? row.name)}><Paragraph>{text(row.description, '')}</Paragraph><Facts items={[[t('السعر', 'Price'), money(price, row.currency ?? 'SAR', locale)], [t('المورد', 'Supplier'), object(row.organization).displayName ?? row.supplier], [t('المخزون', 'Stock'), row.stockQuantity], [t('المقاعد المتبقية', 'Remaining seats'), row.remainingSeats]]}/>
    {kind === 'GOODS' || kind === 'TRIP' ? <Field testID={'store-quantity-' + row.id} label={t('العدد', 'Quantity')} keyboard="numeric" value={quantity} onChange={setQuantity}/> : null}
    {kind === 'RENTAL' ? <><Field testID={'store-start-' + row.id} label={t('التسليم بتوقيت السعودية YYYY-MM-DDTHH:mm', 'Saudi handover time YYYY-MM-DDTHH:mm')} value={start} onChange={setStart}/><Field testID={'store-end-' + row.id} label={t('الإرجاع بتوقيت السعودية YYYY-MM-DDTHH:mm', 'Saudi return time YYYY-MM-DDTHH:mm')} value={end} onChange={setEnd}/></> : null}
    {profile ? <Button testID={'store-add-' + row.id} label={t('إضافة أو تحديث السلة', 'Add or update cart')} disabled={locked} onPress={() => {try {add(cartLine(kind, row, quantity, start, end)); setError(''); setAdded(true);} catch (e) {setError(e instanceof Error ? e.message : productError(e, locale));}}}/> : <SignIn returnTo="/store"/>}
    <Notice error={error} message={added ? t('حُفظ الصنف في السلة.', 'Item saved in the cart.') : ''}/>
    {kind === 'GOODS' ? <><Button testID={'store-feedback-' + row.id} label={t('الأسئلة والتقييمات والتفضيلات', 'Questions, reviews and preferences')} kind="quiet" onPress={() => setFeedback(!feedback)}/>{feedback ? <StoreFeedback product={row}/> : null}</> : null}
  </Card>;
}
function OrderList({selected, select}: {selected: string; select: (id: string) => void}) {
  const {t, locale} = useProduct(), data = useProductResource(signal => storeApi.orders(signal));
  return <><Resource {...data} retry={() => void data.refresh()}>{rows(data.data).map(row => <Card key={text(row.id)}><Facts items={[[t('المرجع', 'Reference'), row.id], [t('الإجمالي', 'Total'), money(row.totalMinor, row.currency, locale)]]}/><Button testID={'store-order-' + row.id} label={t('فتح الطلب', 'Open order')} onPress={() => select(text(row.id))}/></Card>)}</Resource>{selected ? <StoreOrder key={selected} orderId={selected}/> : null}</>;
}
function StoreFeedback({product}: {product: Row}) {
  const {t, profile} = useProduct(), publicData = useProductResource(signal => storeApi.feedback(text(product.id), signal), [product.id], {public: true});
  return <><Resource {...publicData} retry={() => void publicData.refresh()}>{rows(publicData.data).map(row => <Card key={text(row.id)}><Paragraph>{text(row.body)}</Paragraph><Facts items={[[t('التقييم', 'Rating'), row.rating], [t('إجابة المتجر', 'Store reply'), row.reply]]}/></Card>)}</Resource>{profile ? <PrivateFeedback key={text(product.id)} product={product}/> : null}</>;
}
function PrivateFeedback({product}: {product: Row}) {
  const {t} = useProduct(), data = useProductResource(async signal => ({own: await storeApi.ownFeedback(text(product.id), signal), preferences: await storeApi.preferences(signal)}), [product.id]);
  const [requestId, setRequestId] = useState(randomUUID), [edit, setEdit] = useState<Row | null>(null), preference = rows(data.data?.preferences).find(row => row.productId === product.id);
  return <Resource {...data} retry={() => void data.refresh()}>{data.data ? <>
    <WorkflowForm testID="store-preferences" label={t('حفظ التفضيلات', 'Save preferences')} fields={[{name: 'favorite', label: t('المفضلة', 'Favorite'), value: String(preference?.favorite === true), options: [{value: 'true', label: t('نعم', 'Yes')}, {value: 'false', label: t('لا', 'No')}]}, {name: 'stockAlert', label: t('إشعار توفر الصنف', 'Restock alert'), value: String(preference?.stockAlert === true), options: [{value: 'true', label: t('نعم، عند نفاد المخزون', 'Yes, when out of stock')}, {value: 'false', label: t('لا', 'No')}]}]} build={v => ({favorite: v.favorite === 'true', stockAlert: v.stockAlert === 'true'})} submit={async body => {await storeApi.preference(text(product.id), 'favorite', body.favorite === true); return storeApi.preference(text(product.id), 'stock-alert', body.stockAlert === true);}} reload={() => void data.refresh()}/>
    {rows(data.data.own).map(row => <Card key={text(row.id)}><Paragraph>{text(row.body)}</Paragraph><State value={row.published ? 'ACTIVE' : 'PENDING_REVIEW'}/><Button testID={'store-edit-feedback-' + row.id} label={t('تعديل مشاركتي', 'Edit my contribution')} onPress={() => setEdit(row)}/></Card>)}
    <WorkflowForm key={text(edit?.id, 'new')} testID="store-feedback-save" label={t('حفظ للمراجعة', 'Save for review')} fields={[...(edit ? [] : [{name: 'kind', label: t('نوع المشاركة', 'Contribution type'), options: [{value: 'QUESTION', label: t('سؤال', 'Question')}, {value: 'REVIEW', label: t('تقييم بعد الاستلام', 'Review after receipt')}]}]), {name: 'body', label: t('المشاركة', 'Contribution'), value: text(edit?.body, ''), multiline: true, maxLength: 1800}, {name: 'rating', label: t('التقييم من ١ إلى ٥، اتركه فارغًا للسؤال', 'Rating from 1 to 5; leave blank for a question'), value: text(edit?.rating, ''), optional: true, keyboard: 'numeric'}]} build={v => {const kind = text(edit?.kind, v.kind ?? ''); return {id: edit?.id ?? requestId, kind, body: (v.body ?? '').trim(), rating: kind === 'REVIEW' ? integer(v.rating ?? '', 1, 5) : null, ...(edit ? {revision: edit.revision} : {})};}} submit={body => storeApi.saveFeedback(text(product.id), body)} after={() => setRequestId(randomUUID())} reload={() => {setEdit(null); void data.refresh();}}/>
  </> : null}</Resource>;
}
function StoreDirectory() {
  const {t} = useProduct(), [q, setQ] = useState(''), [query, setQuery] = useState(''), [after, setAfter] = useState(''), [selected, setSelected] = useState('');
  const data = useProductResource(signal => storeApi.storefronts(query, after, signal), [query, after], {public: true});
  return <><Field testID="store-directory-query" label={t('اسم المركز', 'Center name')} value={q} onChange={setQ} maxLength={120}/><Button testID="store-directory-search" label={t('بحث', 'Search')} onPress={() => {setAfter(''); setQuery(q); setSelected('');}}/><Resource {...data} retry={() => void data.refresh()}>{rows(data.data).map(row => <Button key={text(row.id)} testID={'storefront-' + row.id} label={text(row.displayName)} onPress={() => setSelected(text(row.id))}/>)}{rows(data.data).length === 50 ? <Button testID="storefront-next" label={t('التالي', 'Next')} onPress={() => setAfter(text(rows(data.data).at(-1)?.id, ''))}/> : null}</Resource>{selected ? <Storefront key={selected} id={selected}/> : null}</>;
}
function Storefront({id}: {id: string}) {
  const {t} = useProduct(), data = useProductResource(signal => storeApi.storefront(id, signal), [id], {public: true});
  return <Resource {...data} retry={() => void data.refresh()}>{data.data ? <Card title={text(data.data.displayName)}><Paragraph>{text(data.data.description)}</Paragraph><Facts items={[[t('ساعات العمل', 'Opening hours'), data.data.hours]]}/>{rows(data.data.faqs).map((row, i) => <Card key={i} title={text(row.question)}><Paragraph>{text(row.answer)}</Paragraph></Card>)}</Card> : null}</Resource>;
}
