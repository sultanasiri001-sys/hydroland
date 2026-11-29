import {useEffect, useRef, useState} from 'react';
import {AppState, Linking} from 'react-native';
import * as Crypto from 'expo-crypto';
import {organizationApi} from './product-organization-client';
import {OriginalContract} from './product-checkout';
import {useProduct} from './product-context';
import {useProductAction, useProductResource} from './product-hooks';
import {httpsUrl, money, object, Row, text} from './product-model';
import {Facts, State} from './product-record-ui';
import {Button, Card, Notice, Paragraph, Resource, Toggle} from './product-ui';

/** The original buyer can differ from the current, server-authorized payment delegate. */
export function acceptedOrganizationQuote(value: unknown, organizationId: string, bookingId: string) {
  const quote = object(value), snapshot = object(quote.snapshot), source = object(snapshot.source);
  if (snapshot.kind !== 'TRIP' || source.kind !== 'TRIP_BOOKING' || source.id !== bookingId || snapshot.buyerOrganizationId !== organizationId
    || typeof snapshot.customerAccountId !== 'string' || !snapshot.customerAccountId || snapshot.currency !== 'SAR'
    || !Number.isSafeInteger(snapshot.amountMinor) || Number(snapshot.amountMinor) < 100
    || quote.policyVersion !== '2026-11-21.1' || object(object(snapshot.refundPolicy).snapshot).version !== quote.policyVersion
    || typeof quote.quoteHash !== 'string' || !/^[a-f0-9]{64}$/.test(quote.quoteHash)) throw new Error('تعذر مطابقة الشروط الأصلية بحجز الجهة. / Original terms do not match this organization booking.');
  return {quoteHash: quote.quoteHash, policyVersion: quote.policyVersion as string};
}
export function OrganizationCheckout({organizationId, bookingId}: {organizationId: string; bookingId: string}) {
  const {t, locale, authKey, current, ensureCurrent} = useProduct(), action = useProductAction();
  const data = useProductResource(async signal => {const quote = await organizationApi.quote(organizationId, bookingId, signal); acceptedOrganizationQuote(quote, organizationId, bookingId); return quote;}, [organizationId, bookingId]);
  const [accepted, setAccepted] = useState(''), [payment, setPayment] = useState<Row | null>(null), [submitted, setSubmitted] = useState(false), [returned, setReturned] = useState(false), [requestId, setRequestId] = useState(() => Crypto.randomUUID());
  const active = useRef(true), opened = useRef(false), latest = useRef<() => void>(() => {});
  useEffect(() => {active.current = true; return () => {active.current = false;};}, []);
  function verifyPayment(row: Row) {if (row.bookingId !== bookingId || row.currency !== 'SAR' || !Number.isSafeInteger(row.amountMinor) || Number(row.amountMinor) < 100) throw new Error('تعذرت مطابقة حالة الدفع بالحجز. / Payment status could not be matched to the booking.'); return row;}
  async function refresh() {
    const result = await action.run(async () => verifyPayment(await organizationApi.refreshPayment(organizationId, bookingId)), t('قُرئت حالة الدفع الحالية من الخادم.', 'The current payment status was read from the server.'));
    if (result && active.current) {setPayment(result); setReturned(false);}
  }
  latest.current = () => void refresh();
  useEffect(() => {const subscription = AppState.addEventListener('change', state => {if (state === 'active' && opened.current && active.current && current(authKey)) {opened.current = false; setReturned(true); latest.current();}}); return () => subscription.remove();}, [authKey, current]);
  async function submit() {
    if (!data.data || submitted || action.busy || accepted !== data.data.quoteHash) return;
    setSubmitted(true);
    const quote = data.data;
    const result = await action.run(async () => {
      const acceptance = acceptedOrganizationQuote(quote, organizationId, bookingId), row = verifyPayment(await organizationApi.checkout(organizationId, bookingId, {requestId, ...acceptance}));
      if (row.amountMinor !== object(quote.snapshot).amountMinor) throw new Error('تغيّر مبلغ العملية. / Transaction amount changed.');
      if (row.checkoutUrl && row.status === 'PENDING') {await ensureCurrent(authKey); if (!active.current || !current(authKey)) return null; const url = httpsUrl(row.checkoutUrl); opened.current = true; await Linking.openURL(url);}
      return row;
    }, t('سُجل طلب الدفع. تُراجع نتيجته من الخادم بعد العودة.', 'The payment request was recorded. Its result must be checked with the server after returning.'));
    if (result && active.current) setPayment(result);
    if (!result && active.current) setAccepted('');
  }
  return <Card testID="organization-checkout" title={t('دفع الحجز باسم الجهة', 'Organization booking payment')}><Resource {...data} retry={() => void data.refresh()}>{data.data ? <>
    <OriginalContract snapshot={object(data.data.snapshot)} policyVersion={text(data.data.policyVersion)}/>
    <Toggle testID="organization-checkout-accept" label={t('راجعت الشروط وأطلب الدفع بصفتي المفوض المالي للجهة', 'I reviewed the terms and request payment as the organization financial delegate')} value={accepted === data.data.quoteHash} onChange={value => setAccepted(value ? text(data.data!.quoteHash) : '')} disabled={submitted || action.busy}/>
    <Button testID="organization-checkout-save" label={t('المتابعة إلى مزود الدفع', 'Continue to payment provider')} disabled={submitted || action.busy || accepted !== data.data.quoteHash} busy={action.busy} onPress={() => void submit()}/>
  </> : null}</Resource><Notice error={action.error} message={action.message} testID="organization-checkout-notice"/>
    {payment ? <Card testID="organization-payment-status" title={t('حالة الدفع من الخادم', 'Payment status from server')}><State value={payment.status}/><Facts items={[[t('مرجع الدفعة', 'Payment reference'), payment.paymentId], [t('المبلغ', 'Amount'), money(payment.amountMinor, payment.currency, locale)], [t('المسترد', 'Refunded'), money(payment.refundedAmountMinor, payment.currency, locale)]]}/></Card> : null}
    {returned ? <Paragraph>{t('العودة من المزود لا تثبت نجاح الدفع. يلزم نجاح قراءة حالته الحالية.', 'Returning from the provider does not confirm payment. Its current status must be read successfully.')}</Paragraph> : null}
    <Button testID="organization-checkout-refresh" kind="quiet" label={t('قراءة حالة الدفع', 'Read payment status')} disabled={action.busy} onPress={() => void refresh()}/>
    <Button testID="organization-checkout-reload" kind="quiet" label={t('إعادة قراءة الشروط', 'Read original terms again')} disabled={action.busy} onPress={() => {setAccepted(''); setSubmitted(false); setRequestId(Crypto.randomUUID()); void data.refresh();}}/>
  </Card>;
}
