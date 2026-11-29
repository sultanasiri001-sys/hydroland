import {useState} from 'react';
import * as Crypto from 'expo-crypto';
import {centerOperationsApi} from './product-center-operations-client';
import {CommandNotice, instant, useCenterCommand} from './product-center-command';
import {useProduct} from './product-context';
import {useProductResource} from './product-hooks';
import {date, object, Row, rows, text} from './product-model';
import {Facts} from './product-record-ui';
import {Button, Card, Choices, Field, Paragraph, Resource, Toggle} from './product-ui';

export function CenterTripReturn({tripId}: {tripId: string}) {
  const {t} = useProduct(), [open, setOpen] = useState(false);
  return <Card title={t('حصر عودة المشاركين والطاقم', 'Participant and crew return accountability')}><Button testID="trip-return-open" kind="quiet" label={open ? t('إخفاء الحصر', 'Hide accountability') : t('قراءة الحصر الحالي', 'Read current roster')} onPress={() => setOpen(!open)}/>{open ? <ReturnResource tripId={tripId}/> : null}</Card>;
}
function ReturnResource({tripId}: {tripId: string}) {
  const data = useProductResource(signal => centerOperationsApi.returnRoster(tripId, signal), [tripId]);
  return <Resource {...data} retry={() => void data.refresh()}>{data.data ? <ReturnForm key={text(data.data.stateToken)} tripId={tripId} row={data.data} refresh={() => void data.refresh()}/> : null}</Resource>;
}
function ReturnForm({tripId, row, refresh}: {tripId: string; row: Row; refresh: () => void}) {
  const {t, locale} = useProduct(), command = useCenterCommand(refresh), roster = rows(row.roster), [entries, setEntries] = useState<Record<string, Row>>(() => Object.fromEntries(rows(object(row.saved).entries).map(entry => [text(entry.kind) + ':' + text(entry.id), entry]))), [observed, setObserved] = useState(''), [reason, setReason] = useState(''), [confirmed, setConfirmed] = useState(false), [requestId] = useState(() => Crypto.randomUUID());
  const states = [['RETURNED', 'عاد', 'Returned'], ['NOT_BOARDED', 'لم يشارك في الرحلة', 'Did not board'], ['ASSISTANCE_REQUIRED', 'يحتاج مساعدة', 'Assistance required'], ['TRANSFERRED', 'نُقلت مسؤوليته', 'Transferred']];
  function change(key: string, field: string, value: string) {setEntries({...entries, [key]: {...entries[key], [field]: value}}); setConfirmed(false);}
  return <Card testID="trip-return-loaded"><Facts items={[[t('المقاعد المؤكدة', 'Confirmed seats'), row.confirmedSeats], [t('أسماء المشاركين', 'Named participants'), row.participantCount], [t('آخر رصد', 'Last observation'), date(object(row.saved).observedAt, locale)]]}/><Paragraph>{t('هذا حصر واقعي داخل النظام. حالات المساعدة تتطلب إجراء المساعدة الفعلي؛ تسجيلها لا يرسل نداء استغاثة خارجيًا.', 'This records factual accountability in the system. Assistance cases require actual assistance; recording one does not send an external distress message.')}</Paragraph>
    {roster.map(person => {const key = text(person.kind) + ':' + text(person.id), entry = object(entries[key]); return <Card key={key} title={text(person.name)}>{person.historical === true ? <Paragraph>{t('بقي الشخص في الحصر بسبب سجل سابق.', 'Retained in accountability because of a previous record.')}</Paragraph> : null}<Choices testID={'return-state-' + text(person.id)} label={t('الحالة المرصودة', 'Observed status')} value={text(entry.status, '')} options={states.map(([value, ar, en]) => ({value: value!, label: t(ar!, en!)}))} onChange={value => {if (!command.disabled && row.canRecord === true) change(key, 'status', value);}}/>
      {['TRANSFERRED', 'ASSISTANCE_REQUIRED'].includes(text(entry.status)) ? <Field testID={'return-incident-' + text(person.id)} label={t('مرجع بلاغ المساعدة (مطلوب عند نقل المسؤولية)', 'Assistance incident reference (required for transfer)')} value={text(entry.incidentId, '')} onChange={value => change(key, 'incidentId', value)} editable={!command.disabled && row.canRecord === true}/> : null}
      {entry.status === 'TRANSFERRED' ? <Field testID={'return-handover-' + text(person.id)} label={t('مرجع التسليم الفعلي', 'Actual handover reference')} value={text(entry.handoverReference, '')} onChange={value => change(key, 'handoverReference', value)} maxLength={240} editable={!command.disabled && row.canRecord === true}/> : null}
    </Card>;})}
    {row.canRecord === true ? <><Field testID="trip-return-observed" label={t('وقت الرصد الفعلي مع المنطقة الزمنية', 'Actual observation time including time zone')} value={observed} onChange={setObserved} editable={!command.disabled}/><Field testID="trip-return-reason" label={t('تفاصيل التحقق والحصر', 'Verification and accountability details')} value={reason} onChange={setReason} multiline maxLength={2000} editable={!command.disabled}/><Toggle testID="trip-return-confirm" label={t('راجعت حالة كل شخص بحسب الرصد الفعلي', 'I reviewed each person according to actual observation')} value={confirmed} onChange={setConfirmed} disabled={command.disabled}/><CommandNotice command={command} refresh={refresh} testID="trip-return"/>
      <Button testID="trip-return-save" label={t('حفظ حصر العودة', 'Save return accountability')} disabled={command.disabled || !confirmed || !observed || reason.trim().length < 10 || !roster.length || roster.some(person => !object(entries[text(person.kind) + ':' + text(person.id)]).status)} onPress={() => void command.run(() => centerOperationsApi.saveReturn(tripId, {requestId, expectedRevision: row.revision, expectedState: row.stateToken, observedAt: instant(observed), reason: reason.trim(), entries: roster.map(person => {const entry = object(entries[text(person.kind) + ':' + text(person.id)]), assistance = ['TRANSFERRED', 'ASSISTANCE_REQUIRED'].includes(text(entry.status)); if (entry.status === 'TRANSFERRED' && (!text(entry.incidentId, '').trim() || text(entry.handoverReference, '').trim().length < 3)) throw new Error('أكمل مرجع البلاغ وتسليم المسؤولية. / Complete the incident and handover references.'); return {kind: person.kind, id: person.id, status: entry.status, ...(assistance && text(entry.incidentId, '').trim() ? {incidentId: text(entry.incidentId).trim()} : {}), ...(assistance && text(entry.handoverReference, '').trim() ? {handoverReference: text(entry.handoverReference).trim()} : {})};})}))}/>
    </> : <Paragraph muted>{t('يتاح تسجيل الرصد بعد بداية الرحلة.', 'Observations can be recorded after the trip begins.')}</Paragraph>}
  </Card>;
}
