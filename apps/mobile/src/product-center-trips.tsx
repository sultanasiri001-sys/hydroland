import {useState} from 'react';
import * as Crypto from 'expo-crypto';
import {centerOperationsApi} from './product-center-operations-client';
import {CommandNotice, instant, useCenterCommand} from './product-center-command';
import {CenterTripReturn} from './product-center-trip-return';
import {useProduct} from './product-context';
import {useProductResource} from './product-hooks';
import {date, integer, money, moneyInput, object, Row, rows, text} from './product-model';
import {Facts, State} from './product-record-ui';
import {Button, Card, Choices, Field, Paragraph, Resource, Toggle} from './product-ui';

export function CenterTrips() {
  const {t, locale} = useProduct(), [selected, setSelected] = useState(''), data = useProductResource(async signal => ({trips: await centerOperationsApi.trips(signal), vessels: await centerOperationsApi.vessels(signal)}));
  const refresh = () => void data.refresh(), trip = rows(data.data?.trips).find(row => row.id === selected);
  return <><Button testID="center-trips-refresh" kind="quiet" label={t('تحديث الرحلات', 'Refresh trips')} onPress={refresh}/><Resource {...data} retry={refresh}>
    {trip ? <><Button testID="center-trips-all" kind="quiet" label={t('قائمة الرحلات', 'Trip list')} onPress={() => setSelected('')}/><Card title={text(trip.title)}><State value={trip.status}/><Facts items={[[t('البداية', 'Start'), date(trip.startsAt, locale)], [t('النهاية', 'End'), date(trip.endsAt, locale)], [t('السعة', 'Capacity'), trip.capacity], [t('سعر المقعد', 'Seat price'), money(object(trip.price).pricePerSeatMinor, 'SAR', locale)], [t('الموقع', 'Location'), object(trip.location).locationName]]}/></Card>
      {trip.status === 'DRAFT' ? <><TripEditor key={text(trip.updatedAt)} row={trip} refresh={refresh}/><TripPublication key={'publish-' + text(trip.updatedAt)} row={trip} vessels={rows(data.data?.vessels)} refresh={refresh}/></> : trip.status === 'OPEN' && trip.type === 'BOAT' && !trip.marineAssetId ? <TripPublication row={trip} vessels={rows(data.data?.vessels)} refresh={refresh}/> : null}
      <TripLifecycle tripId={selected} refresh={refresh}/><CenterTripReturn tripId={selected}/>
    </> : <><TripEditor refresh={refresh}/>{rows(data.data?.trips).map(row => <Card key={text(row.id)} testID={'center-trip-' + text(row.id)} title={text(row.title)}><State value={row.status}/><Paragraph>{date(row.startsAt, locale)}</Paragraph><Button testID={'center-trip-open-' + text(row.id)} label={t('إدارة الرحلة', 'Manage trip')} onPress={() => setSelected(text(row.id))}/></Card>)}</>}
  </Resource></>;
}
export function TripEditor({row, refresh, save}: {row?: Row; refresh: () => void; save?: (body: Row) => Promise<unknown>}) {
  const {t} = useProduct(), [open, setOpen] = useState(false), command = useCenterCommand(refresh), [requestId] = useState(() => Crypto.randomUUID());
  const [draft, setDraft] = useState<Record<string, string>>(() => ({title: text(row?.title, ''), type: text(row?.type, ''), startsAt: text(row?.startsAt, ''), endsAt: text(row?.endsAt, ''), capacity: text(row?.capacity, ''), price: typeof object(row?.price).pricePerSeatMinor === 'number' ? String(Number(object(row?.price).pricePerSeatMinor) / 100) : '', locationName: text(object(row?.location).locationName, ''), latitude: text(object(row?.location).latitude, ''), longitude: text(object(row?.location).longitude, '')}));
  const [confirmed, setConfirmed] = useState(false), fields = [['title', 'عنوان الرحلة', 'Trip title'], ['startsAt', 'البداية مع المنطقة الزمنية', 'Start including time zone'], ['endsAt', 'النهاية مع المنطقة الزمنية', 'End including time zone'], ['capacity', 'السعة', 'Capacity'], ['price', 'سعر المقعد بالريال', 'Seat price in SAR'], ['locationName', 'اسم الموقع', 'Location name'], ['latitude', 'خط العرض', 'Latitude'], ['longitude', 'خط الطول', 'Longitude']];
  return <Card title={row ? t('تعديل مسودة الرحلة', 'Edit trip draft') : t('إنشاء رحلة', 'Create a trip')}><Button testID="center-trip-editor-open" kind="quiet" label={open ? t('إخفاء النموذج', 'Hide form') : t('فتح نموذج الرحلة', 'Open trip form')} onPress={() => setOpen(!open)}/>{open ? <>
    <Choices testID="center-trip-type" label={t('نوع الرحلة', 'Trip type')} value={draft.type ?? ''} options={[{value: 'BOAT', label: t('قارب', 'Boat')}, {value: 'SHORE', label: t('شاطئ', 'Shore')}]} onChange={value => {if (!command.disabled) {setDraft({...draft, type: value}); setConfirmed(false);}}}/>
    {fields.map(([key, ar, en]) => <Field key={key} testID={'center-trip-' + key} label={t(ar!, en!)} value={draft[key!] ?? ''} onChange={value => {setDraft({...draft, [key!]: value}); setConfirmed(false);}} keyboard={['capacity', 'price', 'latitude', 'longitude'].includes(key!) ? 'decimal-pad' : 'default'} editable={!command.disabled} maxLength={240}/>)}
    <Toggle testID="center-trip-draft-confirm" label={t('راجعت بيانات الرحلة وأطلب حفظ مسودتها', 'I reviewed the trip details and request saving its draft')} value={confirmed} onChange={setConfirmed} disabled={command.disabled}/><CommandNotice command={command} refresh={refresh} testID="center-trip-editor"/>
    <Button testID="center-trip-draft-save" label={t('حفظ مسودة الرحلة', 'Save trip draft')} disabled={command.disabled || !confirmed || Object.values(draft).some(value => !value.trim())} onPress={() => void command.run(() => {
      const latitude = coordinate(draft.latitude!, 90), longitude = coordinate(draft.longitude!, 180), startsAt = instant(draft.startsAt!), endsAt = instant(draft.endsAt!);
      if (Date.parse(startsAt) <= Date.now() || Date.parse(endsAt) <= Date.parse(startsAt)) throw new Error('راجع تاريخ بداية الرحلة ونهايتها. / Review the trip start and end times.');
      const body = {title: draft.title!.trim(), type: draft.type, startsAt, endsAt, capacity: integer(draft.capacity!, 1, 2147483647), pricePerSeatMinor: moneyInput(draft.price!), locationName: draft.locationName!.trim(), latitude, longitude, ...(row ? {expectedUpdatedAt: row.updatedAt} : {requestId})};
      return save ? save(body) : centerOperationsApi.saveTrip(body, row ? text(row.id) : undefined);
    })}/>
  </> : null}</Card>;
}
function coordinate(value: string, maximum: number) {if (!/^-?\d+(?:\.\d+)?$/.test(value.trim()) || !Number.isFinite(Number(value)) || Math.abs(Number(value)) > maximum) throw new Error('راجع إحداثيات الموقع. / Review location coordinates.'); return Number(value);}
function TripPublication({row, vessels, refresh}: {row: Row; vessels: Row[]; refresh: () => void}) {
  const {t} = useProduct(), command = useCenterCommand(refresh), [vessel, setVessel] = useState(''), [publish, setPublish] = useState(false), [remove, setRemove] = useState(false);
  return <Card title={t('فتح الحجز', 'Open booking')}><Paragraph>{t('فتح الحجز لا يعتمد السلامة أو التشغيل أو أهلية المشاركين.', 'Opening bookings does not approve safety, operations or participant eligibility.')}</Paragraph>
    {row.type === 'BOAT' ? <Choices testID="center-trip-vessel" label={t('القارب المرتبط بالمركز', 'Vessel linked to the center')} value={vessel} options={vessels.map(item => ({value: text(item.id), label: text(item.name)}))} onChange={value => {if (!command.disabled) {setVessel(value); setPublish(false);}}}/> : null}
    <Toggle testID="center-trip-publish-confirm" label={t('راجعت بيانات العرض وأطلب فتح الحجز', 'I reviewed the offer and request opening bookings')} value={publish} onChange={setPublish} disabled={command.disabled}/><Button testID="center-trip-publish" label={t('فتح حجز الرحلة', 'Open trip bookings')} disabled={command.disabled || !publish || row.type === 'BOAT' && !vessel} onPress={() => void command.run(() => centerOperationsApi.publishTrip(text(row.id), {expectedUpdatedAt: row.updatedAt, ...(row.type === 'BOAT' ? {marineAssetId: vessel} : {})}))}/>
    {row.status === 'DRAFT' ? <><Toggle testID="center-trip-delete-confirm" label={t('أطلب حذف المسودة إن لم ترتبط بسجلات تشغيل', 'I request deleting this draft if it has no operational records')} value={remove} onChange={setRemove} disabled={command.disabled}/><Button testID="center-trip-delete" kind="danger" label={t('حذف المسودة', 'Delete draft')} disabled={command.disabled || !remove} onPress={() => void command.run(() => centerOperationsApi.deleteTrip(text(row.id), text(row.updatedAt)))}/></> : null}
    <CommandNotice command={command} refresh={refresh} testID="center-trip-publication"/>
  </Card>;
}
function TripLifecycle({tripId, refresh}: {tripId: string; refresh: () => void}) {
  const data = useProductResource(signal => centerOperationsApi.lifecycle(tripId, signal), [tripId]);
  return <Resource {...data} retry={() => void data.refresh()}>{data.data ? <LifecycleForm key={text(data.data.stateToken)} row={data.data} refresh={refresh}/> : null}</Resource>;
}
export function LifecycleForm({row, refresh, save}: {row: Row; refresh: () => void; save?: (body: Row) => Promise<unknown>}) {
  const {t, locale} = useProduct(), command = useCenterCommand(refresh), [action, setAction] = useState(''), [reason, setReason] = useState(''), [confirmed, setConfirmed] = useState(false), [financial, setFinancial] = useState(false), [attended, setAttended] = useState<string[]>([]), [draft, setDraft] = useState<Record<string, string>>({}), [requestId] = useState(() => Crypto.randomUUID()), trip = object(row.trip);
  const labels = [['PUBLISH', 'فتح الحجز', 'Open bookings'], ['REOPEN', 'إعادة فتح الحجز', 'Reopen bookings'], ['CLOSE', 'إغلاق الحجز', 'Close bookings'], ['CANCEL', 'إلغاء الرحلة', 'Cancel trip'], ['COMPLETE', 'تسجيل إتمام الرحلة', 'Record trip completion']];
  const options = labels.filter(([key]) => Array.isArray(row.actions) && row.actions.includes(key)).map(([value, ar, en]) => ({value: value!, label: t(ar!, en!)}));
  return <Card testID="center-trip-lifecycle" title={t('حالة التشغيل والإتمام', 'Operations and completion')}><State value={object(row.clearance).status}/><Facts items={[[t('الحجوزات المعلقة', 'Pending bookings'), object(row.bookings).pending], [t('المقاعد المؤكدة', 'Confirmed seats'), object(row.bookings).confirmedSeats]]}/>
    {rows(row.financial).map((record, i) => <Paragraph key={i}>{text(record.status)} · {money(record.amountMinor, record.currency, locale)}</Paragraph>)}
    {options.length ? <><Choices testID="center-trip-action" label={t('الإجراء', 'Action')} value={action} options={options} onChange={value => {if (!command.disabled) {setAction(value); setConfirmed(false); setFinancial(false);}}}/>
      {action === 'COMPLETE' ? <><Paragraph>{t('حدد من غاص فعليًا من المشاركين المؤكدين بعد توثيق حصر العودة.', 'Select the confirmed participants who actually dived after recording return accountability.')}</Paragraph>{rows(row.participants).map(person => <Toggle key={text(person.id)} testID={'trip-attended-' + text(person.id)} label={text(person.fullName)} value={attended.includes(text(person.id))} disabled={command.disabled} onChange={value => {setAttended(value ? [...attended, text(person.id)] : attended.filter(id => id !== person.id)); setConfirmed(false);}}/>)}
        {[['siteName', 'موقع الغوص الفعلي', 'Actual dive site'], ['regionCode', 'رمز المنطقة', 'Region code'], ['maxDepthM', 'أقصى عمق بالمتر', 'Maximum depth in metres'], ['durationMin', 'مدة الغوص بالدقائق', 'Dive duration in minutes'], ['instructorName', 'اسم المدرب', 'Instructor name'], ['notes', 'ملاحظات السجل', 'Log notes']].map(([key, ar, en]) => <Field key={key} testID={'trip-complete-' + key} label={t(ar!, en!)} value={draft[key!] ?? ''} onChange={value => {setDraft({...draft, [key!]: value}); setConfirmed(false);}} editable={!command.disabled} maxLength={key === 'notes' ? 2000 : 240}/>)}
      </> : null}
      <Field testID="center-trip-action-reason" label={t('سبب الإجراء', 'Action reason')} value={reason} onChange={setReason} multiline maxLength={1000} editable={!command.disabled}/>
      {['CANCEL', 'COMPLETE'].includes(action) ? <Toggle testID="center-trip-financial-confirm" label={t('أفهم أن المبالغ والاستردادات تحتاج إجراءاتها المالية المنفصلة', 'I understand payments and refunds require their separate financial procedures')} value={financial} onChange={setFinancial} disabled={command.disabled}/> : null}
      <Toggle testID="center-trip-action-confirm" label={t('راجعت البيانات الحالية وأطلب تسجيل الإجراء', 'I reviewed the current records and request this action')} value={confirmed} onChange={setConfirmed} disabled={command.disabled}/><CommandNotice command={command} refresh={refresh} testID="center-trip-action"/>
      <Button testID="center-trip-action-save" label={t('تسجيل إجراء الرحلة', 'Record trip action')} disabled={command.disabled || !action || !confirmed || reason.trim().length < 10 || ['CANCEL', 'COMPLETE'].includes(action) && !financial || action === 'COMPLETE' && !attended.length} onPress={() => void command.run(() => {
        const body: Row = {action, requestId, expectedUpdatedAt: trip.updatedAt, expectedState: row.stateToken, reason: reason.trim(), ...(['CANCEL', 'COMPLETE'].includes(action) ? {financialAcknowledged: financial} : {})};
        if (action === 'COMPLETE') {const depth = Number(draft.maxDepthM); if (!draft.siteName?.trim() || !Number.isFinite(depth) || depth <= 0 || depth > 150) throw new Error('راجع موقع الغوص وعمقه. / Review the dive site and depth.'); Object.assign(body, {...draft, siteName: draft.siteName.trim(), maxDepthM: depth, durationMin: integer(draft.durationMin ?? '', 1, 600), attendedParticipantIds: attended});}
        return save ? save(body) : centerOperationsApi.tripAction(text(trip.id), body);
      })}/>
    </> : <Paragraph muted>{t('لا توجد إجراءات دورة حياة متاحة حاليًا.', 'No lifecycle actions are currently available.')}</Paragraph>}
  </Card>;
}
