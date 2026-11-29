import {useState} from 'react';
import {randomUUID} from 'expo-crypto';
import {useProduct} from './product-context';
import {useProductResource} from './product-hooks';
import {date, money, Row, rows, text} from './product-model';
import {Facts, State} from './product-record-ui';
import {Button, Card, Field, Paragraph, Resource} from './product-ui';
import {storeApi} from './product-store-client';
import {WorkflowForm} from './product-workflow-form';

export function StoreRewards() {
  const {t, locale} = useProduct(), data = useProductResource(async signal => ({balance: await storeApi.rewards(signal), entries: await storeApi.rewardEntries(signal)})), [center, setCenter] = useState(''), [selected, setSelected] = useState('');
  return <><Resource {...data} retry={() => void data.refresh()}>{data.data ? <Card title={t('نقاطي', 'My points')}><Facts items={[[t('الرصيد', 'Balance'), data.data.balance.points]]}/>{rows(data.data.entries).map(row => <Card key={text(row.id)}><State value={row.type}/><Facts items={[[t('النقاط', 'Points'), row.points], [t('الرصيد بعد الحركة', 'Balance after entry'), row.balanceAfter], [t('التاريخ', 'Date'), date(row.createdAt, locale)]]}/></Card>)}</Card> : null}</Resource>
    <Field testID="rewards-center" label={t('مرجع المركز المقدم للعرض', 'Supplying center reference')} value={center} onChange={setCenter}/><Button testID="rewards-load" label={t('عروض المركز المعتمدة', 'Approved center offers')} disabled={!center.trim()} onPress={() => setSelected(center.trim())}/>{selected ? <RewardOffers key={selected} centerId={selected}/> : null}
  </>;
}
function RewardOffers({centerId}: {centerId: string}) {
  const {t, locale} = useProduct(), data = useProductResource(signal => storeApi.offers(centerId, signal), [centerId]), [selected, setSelected] = useState<Row | null>(null);
  return <><Resource {...data} retry={() => void data.refresh()}>{rows(data.data).map(row => <Card key={text(row.id)} title={text(row.title)}><Facts items={[[t('قيمة العرض', 'Offer value'), money(row.priceMinor, 'SAR', locale)], [t('النقاط المطلوبة', 'Required points'), row.pointsCost]]}/><Button testID={'reward-offer-' + row.id} label={t('عرض تكلفة الاستبدال الحالية', 'Current redemption quote')} onPress={() => setSelected(row)}/></Card>)}</Resource>{selected ? <RewardQuote key={text(selected.id)} offer={selected}/> : null}</>;
}
function RewardQuote({offer}: {offer: Row}) {
  const {t, locale} = useProduct(), [requestKey, setRequestKey] = useState(randomUUID);
  const data = useProductResource(async signal => ({quote: await storeApi.rewardQuote(text(offer.id), signal), pending: await storeApi.pendingRewards(text(offer.id), signal)}), [offer.id]);
  const quote = data.data?.quote;
  return <Resource {...data} retry={() => void data.refresh()}>{quote ? <Card title={text(offer.title)}><Facts items={[[t('النقاط المحجوزة', 'Points to reserve'), quote.heldPoints], [t('الدفع النقدي المطلوب', 'Cash due'), money(quote.cashDueMinor, 'SAR', locale)]]}/>
    {rows(data.data?.pending).length === 0 ? <WorkflowForm testID="reward-reserve" label={t('حجز الاستبدال بالشروط المعروضة', 'Reserve redemption on these terms')} build={() => {if (!Number.isSafeInteger(quote.heldPoints) || Number(quote.heldPoints) < 0 || !Number.isSafeInteger(quote.cashDueMinor) || Number(quote.cashDueMinor) < 0) throw new Error('Original reward quote required.'); return {requestKey, points: quote.heldPoints, cashDueMinor: quote.cashDueMinor};}} submit={body => storeApi.reserveReward(text(offer.id), body)} after={() => setRequestKey(randomUUID())} reload={() => void data.refresh()}/> : null}
    {rows(data.data?.pending).map(row => <Card key={text(row.id)}><State value={row.status}/><Facts items={[[t('المرجع', 'Reference'), row.id], [t('النقاط', 'Points'), row.heldPoints], [t('المبلغ', 'Amount'), money(row.topUpMinor, 'SAR', locale)]]}/>
      {row.status === 'HELD' && Number(row.topUpMinor) > 0 ? <WorkflowForm testID={'reward-payment-' + row.id} label={t('بدء إجراء سداد المبلغ المتبقي', 'Begin remaining payment process')} build={() => ({})} submit={() => storeApi.rewardPayment(text(row.id))} reload={() => void data.refresh()}/> : null}
      {row.status === 'HELD' && row.topUpMinor === 0 ? <WorkflowForm testID={'reward-complete-' + row.id} label={t('إتمام الاستبدال بالنقاط', 'Complete points redemption')} build={() => ({})} submit={() => storeApi.completeReward(text(row.id))} reload={() => void data.refresh()}/> : null}
      {row.status === 'HELD' ? <WorkflowForm testID={'reward-cancel-' + row.id} label={t('إلغاء الحجز', 'Cancel reservation')} build={() => ({})} submit={() => storeApi.cancelReward(text(row.id))} reload={() => void data.refresh()}/> : <Paragraph>{t('بانتظار مطابقة السداد بدليله المالي؛ هذه الحالة لا تثبت التحصيل.', 'Payment must be reconciled against its financial evidence; this status does not prove collection.')}</Paragraph>}
    </Card>)}
  </Card> : null}</Resource>;
}
