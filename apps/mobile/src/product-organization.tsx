import {useState} from 'react';
import * as Crypto from 'expo-crypto';
import {organizationApi} from './product-organization-client';
import {productApi} from './product-client';
import {CommandNotice, useCenterCommand} from './product-center-command';
import {useProduct} from './product-context';
import {useProductResource} from './product-hooks';
import {date, integer, object, roles, Row, rows, text} from './product-model';
import {Facts, State} from './product-record-ui';
import {Button, Card, Choices, Field, Paragraph, Resource, Screen, SignIn, Toggle} from './product-ui';
import {OrganizationProcurement} from './product-organization-procurement';
import {OrganizationCheckout} from './product-organization-checkout';
import {OrganizationReview} from './product-organization-review';

export default function Organization() {
  const {profile, authKey, t} = useProduct();
  return <Screen testID="organization-screen" title={t('جهاتي وحجوزاتها', 'My organizations and bookings')}>{profile ? <OrganizationSections key={authKey}/> : <SignIn returnTo="/organization"/>}</Screen>;
}
function OrganizationSections() {
  const {profile, t} = useProduct(), reviewer = roles(profile).some(role => ['ADMIN', 'REVIEWER'].includes(role)), [view, setView] = useState('MINE');
  return <>{reviewer ? <Choices testID="organizations-section" label={t('مساحة الجهات', 'Organization workspace')} value={view} options={[{value: 'MINE', label: t('جهاتي', 'My organizations')}, {value: 'REVIEW', label: t('مراجعة الجهات', 'Organization review')}]} onChange={setView}/> : null}{reviewer && view === 'REVIEW' ? <OrganizationReview/> : <Organizations/>}</>;
}
function Organizations() {
  const {t} = useProduct(), [selected, setSelected] = useState(''), data = useProductResource(signal => organizationApi.mine(signal));
  const memberships = rows(data.data), member = memberships.find(row => object(row.organization).id === selected);
  return <><Button testID="organizations-refresh" kind="quiet" label={t('تحديث الجهات', 'Refresh organizations')} onPress={() => void data.refresh()}/>
    <Resource {...data} retry={() => void data.refresh()}>{member && member.status === 'ACTIVE' ? <><Button testID="organizations-all" kind="quiet" label={t('كل جهاتي', 'All my organizations')} onPress={() => setSelected('')}/><OrganizationWorkspace key={selected + text(member.updatedAt)} member={member} refreshOrganizations={() => void data.refresh()}/></> : <>
      {memberships.map(row => <Membership key={text(row.id) + text(row.updatedAt)} row={row} refresh={() => void data.refresh()} select={setSelected}/>)}
      <OrganizationForm refresh={() => void data.refresh()}/>
    </>}</Resource></>;
}
function Membership({row, select, refresh}: {row: Row; select: (id: string) => void; refresh: () => void}) {
  const {t} = useProduct(), organization = object(row.organization), command = useCenterCommand(refresh), [confirmed, setConfirmed] = useState(false), prefix = 'organization-' + text(organization.id);
  return <Card testID={prefix} title={text(organization.displayName)}><State value={organization.status}/><Facts items={[[t('نوع الجهة', 'Organization type'), organization.kind], [t('دور العضوية', 'Membership role'), row.role]]}/><State value={row.status}/>
    {row.status === 'PENDING' ? <><Toggle testID={prefix + '-confirm'} label={t('راجعت الجهة والدور المعروض', 'I reviewed the organization and offered role')} value={confirmed} onChange={setConfirmed} disabled={command.disabled}/><CommandNotice command={command} refresh={refresh} testID={prefix}/>
      <Button testID={prefix + '-accept'} label={t('قبول الدعوة', 'Accept invitation')} disabled={command.disabled || !confirmed} onPress={() => void command.run(() => organizationApi.respond(text(organization.id), true, text(row.updatedAt)))}/>
      <Button testID={prefix + '-decline'} kind="quiet" label={t('رفض الدعوة', 'Decline invitation')} disabled={command.disabled || !confirmed} onPress={() => void command.run(() => organizationApi.respond(text(organization.id), false, text(row.updatedAt)))}/></> : row.status === 'ACTIVE' ? <Button testID={prefix + '-open'} label={t('فتح مساحة الجهة', 'Open organization workspace')} onPress={() => select(text(organization.id))}/> : null}</Card>;
}
function OrganizationForm({row, refresh}: {row?: Row; refresh: () => void}) {
  const {t} = useProduct(), command = useCenterCommand(refresh), [opened, setOpened] = useState(false), [draft, setDraft] = useState<Record<string, string>>(() => Object.fromEntries(['displayName', 'legalName', 'kind', 'registrationNumber', 'regionCode'].map(key => [key, text(row?.[key], '')])));
  const fields = [['displayName', 'اسم الجهة', 'Organization name'], ['legalName', 'الاسم القانوني', 'Legal name'], ['registrationNumber', 'رقم التسجيل', 'Registration number'], ['regionCode', 'رمز المنطقة', 'Region code']];
  return <Card title={row ? t('بيانات الجهة', 'Organization details') : t('تسجيل جهة', 'Register an organization')}><Button testID="organization-form-open" kind="quiet" label={opened ? t('إخفاء النموذج', 'Hide form') : t('فتح النموذج', 'Open form')} onPress={() => setOpened(!opened)}/>{opened ? <>
    {fields.map(([key, ar, en]) => <Field key={key} testID={'organization-form-' + key} label={t(ar!, en!)} value={draft[key!] ?? ''} onChange={value => setDraft({...draft, [key!]: value})} editable={!command.disabled} maxLength={200}/>)}
    <Choices testID="organization-form-kind" label={t('نوع الجهة', 'Organization type')} value={draft.kind ?? ''} options={[{value: 'ORGANIZATION', label: t('جهة', 'Organization')}, {value: 'DIVE_CENTER', label: t('مركز غوص', 'Dive center')}, {value: 'MARINE_OPERATOR', label: t('مشغل بحري', 'Marine operator')}]} onChange={value => {if (!command.disabled) setDraft({...draft, kind: value});}}/>
    <CommandNotice command={command} refresh={refresh} testID="organization-form"/><Button testID="organization-form-save" label={t('حفظ بيانات الجهة', 'Save organization details')} disabled={command.disabled || !draft.displayName?.trim() || !draft.kind} busy={command.busy} onPress={() => void command.run(() => row ? organizationApi.update(text(row.id), draft) : organizationApi.create(draft))}/>
  </> : null}</Card>;
}
function OrganizationWorkspace({member, refreshOrganizations}: {member: Row; refreshOrganizations: () => void}) {
  const {profile, t} = useProduct(), organization = object(member.organization), manager = ['OWNER', 'ADMIN'].includes(text(member.role)), [view, setView] = useState('BOOKINGS');
  const tabs = [{value: 'BOOKINGS', label: t('الحجوزات الجماعية', 'Group bookings')}, {value: 'PROCUREMENT', label: t('المشتريات', 'Procurement')}, ...(manager ? [{value: 'MEMBERS', label: t('الأعضاء والدعوات', 'Members and invitations')}, {value: 'FINANCIAL', label: t('بيانات الجهة المالية', 'Financial profile')}] : []), ...(roles(profile).includes('ADMIN') ? [{value: 'MANDATE', label: t('مراجعة تفويض مالي', 'Review financial mandate')}] : [])];
  return <><Card title={text(organization.displayName)}><State value={organization.status}/><Facts items={[[t('العضوية', 'Membership'), member.role]]}/></Card><Choices testID="organization-view" label={t('القسم', 'Section')} value={view} options={tabs} onChange={setView}/>
    {view === 'BOOKINGS' ? <OrganizationBookings organizationId={text(organization.id)} memberRole={text(member.role)}/> : view === 'PROCUREMENT' ? <OrganizationProcurement organizationId={text(organization.id)}/> : view === 'MEMBERS' ? <Members organizationId={text(organization.id)}/> : view === 'MANDATE' ? <Mandate organizationId={text(organization.id)}/> : <FinancialProfile organization={organization} refreshOrganizations={refreshOrganizations}/>}</>;
}
function Members({organizationId}: {organizationId: string}) {
  const {t} = useProduct(), data = useProductResource(signal => organizationApi.members(organizationId, signal), [organizationId]);
  return <Resource {...data} retry={() => void data.refresh()}>{rows(data.data).map(row => <Card key={text(row.id)} title={text(object(row.account).email)}><Facts items={[[t('الدور', 'Role'), row.role]]}/><State value={row.status}/></Card>)}<Invite organizationId={organizationId} refresh={() => void data.refresh()}/></Resource>;
}
function Invite({organizationId, refresh}: {organizationId: string; refresh: () => void}) {
  const {t} = useProduct(), command = useCenterCommand(refresh), [email, setEmail] = useState(''), [role, setRole] = useState(''), [confirmed, setConfirmed] = useState(false);
  return <Card title={t('دعوة عضو', 'Invite a member')}><Field testID="organization-invite-email" label={t('بريد الحساب المراد دعوته', 'Invited account email')} value={email} onChange={setEmail} keyboard="email-address" editable={!command.disabled}/>
    <Choices testID="organization-invite-role" label={t('دور الدعوة', 'Invitation role')} value={role} options={[['ADMIN', 'مدير', 'Administrator'], ['OPERATOR', 'مشغل', 'Operator'], ['INSTRUCTOR', 'مدرب', 'Instructor'], ['STAFF', 'موظف', 'Staff'], ['VIEWER', 'مشاهد', 'Viewer']].map(([value, ar, en]) => ({value: value!, label: t(ar!, en!)}))} onChange={value => {if (!command.disabled) setRole(value);}}/>
    <Toggle testID="organization-invite-confirm" label={t('تحققت من البريد والدور وأطلب الدعوة', 'I verified the email and role and request this invitation')} value={confirmed} onChange={setConfirmed} disabled={command.disabled}/><CommandNotice command={command} refresh={refresh} testID="organization-invite"/>
    <Button testID="organization-invite-save" label={t('إنشاء الدعوة', 'Create invitation')} disabled={command.disabled || !confirmed || !role || !email.includes('@')} onPress={() => void command.run(() => organizationApi.invite(organizationId, email.trim(), role))}/></Card>;
}
function OrganizationBookings({organizationId, memberRole}: {organizationId: string; memberRole: string}) {
  const {t, locale} = useProduct(), [page, setPage] = useState(1), [selected, setSelected] = useState('');
  const data = useProductResource(async signal => ({bookings: await organizationApi.bookings(organizationId, page, signal), trips: await productApi.trips(signal)}), [organizationId, page]);
  const canBook = ['OWNER', 'ADMIN', 'OPERATOR'].includes(memberRole), manager = ['OWNER', 'ADMIN'].includes(memberRole);
  return <><Button testID="organization-bookings-refresh" kind="quiet" label={t('تحديث الحجوزات', 'Refresh bookings')} onPress={() => void data.refresh()}/>
    <Resource {...data} retry={() => void data.refresh()}>{canBook ? <GroupBooking organizationId={organizationId} trips={rows(data.data?.trips)} refresh={() => void data.refresh()}/> : null}
      {rows(data.data?.bookings).map(row => <Card key={text(row.id) + text(row.updatedAt)} title={text(object(row.trip).title)}><State value={row.status}/><Facts items={[[t('الموعد', 'Departure'), date(object(row.trip).startsAt, locale)], [t('المقاعد', 'Seats'), row.seats]]}/>
        {rows(row.participants).map(participant => canBook && row.status === 'PENDING' ? <OrganizationParticipant key={text(participant.id)} organizationId={organizationId} booking={row} row={participant} refresh={() => void data.refresh()}/> : <Card key={text(participant.id)} title={text(participant.fullName)}><State value={participant.eligibilityStatus}/></Card>)}
        <Button testID={'organization-booking-open-' + text(row.id)} kind="quiet" label={t('الدفع وتفاصيل الحجز', 'Payment and booking details')} onPress={() => setSelected(selected === row.id ? '' : text(row.id))}/>
        {selected === row.id ? <OrganizationBookingDetail organizationId={organizationId} bookingId={text(row.id)} manager={manager} pending={row.status === 'PENDING'} refresh={() => void data.refresh()}/> : null}
      </Card>)}
      {page > 1 ? <Button testID="organization-bookings-previous" kind="quiet" label={t('السابق', 'Previous')} onPress={() => setPage(page - 1)}/> : null}
      {page < Number(object(data.data?.bookings).totalPages) ? <Button testID="organization-bookings-next" label={t('التالي', 'Next')} onPress={() => setPage(page + 1)}/> : null}
    </Resource></>;
}
function GroupBooking({organizationId, trips, refresh}: {organizationId: string; trips: Row[]; refresh: () => void}) {
  const {t, locale} = useProduct(), command = useCenterCommand(refresh), [open, setOpen] = useState(false), [trip, setTrip] = useState(''), [seats, setSeats] = useState(''), [names, setNames] = useState(''), [confirmed, setConfirmed] = useState(false), [requestKey] = useState(() => Crypto.randomUUID());
  return <Card title={t('طلب حجز باسم الجهة', 'Request an organization booking')}><Button testID="group-booking-open" kind="quiet" label={open ? t('إخفاء الطلب', 'Hide request') : t('طلب مقاعد', 'Request seats')} onPress={() => setOpen(!open)}/>{open ? <>
    <Choices testID="group-booking-trip" label={t('الرحلة', 'Trip')} value={trip} options={trips.map(row => ({value: text(row.id), label: text(row.title) + ' · ' + date(row.startsAt, locale)}))} onChange={value => {if (!command.disabled) {setTrip(value); setConfirmed(false);}}}/>
    <Field testID="group-booking-seats" label={t('عدد المقاعد', 'Number of seats')} value={seats} onChange={value => {setSeats(value); setConfirmed(false);}} keyboard="numeric" editable={!command.disabled}/>
    <Field testID="group-booking-names" label={t('أسماء المشاركين، اسم لكل سطر، أو تترك لإكمالها لاحقًا', 'Participant names, one per line, or complete them later')} value={names} onChange={setNames} multiline maxLength={5000} editable={!command.disabled}/>
    <Toggle testID="group-booking-confirm" label={t('أطلب المقاعد المحددة باسم الجهة', 'I request the selected seats for this organization')} value={confirmed} onChange={setConfirmed} disabled={command.disabled}/><CommandNotice command={command} refresh={refresh} testID="group-booking"/>
    <Button testID="group-booking-save" label={t('حفظ طلب الحجز', 'Save booking request')} disabled={command.disabled || !trip || !seats || !confirmed} onPress={() => void command.run(() => {const count = integer(seats, 1, 100), participantNames = names.split('\n').map(name => name.trim()).filter(Boolean); if (participantNames.length && participantNames.length !== count) throw new Error('أدخل اسمًا لكل مقعد. / Enter one name per seat.'); return organizationApi.createBooking(organizationId, {tripId: trip, seats: count, requestKey, participantNames});})}/>
  </> : null}</Card>;
}
function OrganizationParticipant({organizationId, booking, row, refresh}: {organizationId: string; booking: Row; row: Row; refresh: () => void}) {
  const {t} = useProduct(), command = useCenterCommand(refresh), [name, setName] = useState(text(row.fullName, '')), [credential, setCredential] = useState(text(row.certificationTitle, '')), prefix = 'organization-participant-' + text(row.id);
  return <Card title={t('بيانات المشارك', 'Participant details')}><State value={row.eligibilityStatus}/><Field testID={prefix + '-name'} label={t('الاسم', 'Name')} value={name} onChange={setName} editable={!command.disabled} maxLength={160}/><Field testID={prefix + '-credential'} label={t('المؤهل المصرح به', 'Declared credential')} value={credential} onChange={setCredential} editable={!command.disabled} maxLength={160}/>
    <CommandNotice command={command} refresh={refresh} testID={prefix}/><Button testID={prefix + '-save'} label={t('حفظ بيانات المشارك', 'Save participant details')} disabled={command.disabled || !name.trim()} onPress={() => void command.run(() => organizationApi.participant(organizationId, text(booking.id), text(row.id), {expectedUpdatedAt: text(booking.updatedAt), fullName: name.trim(), certificationTitle: credential.trim() || null}))}/></Card>;
}
function OrganizationBookingDetail({organizationId, bookingId, manager, pending, refresh}: {organizationId: string; bookingId: string; manager: boolean; pending: boolean; refresh: () => void}) {
  const data = useProductResource(signal => organizationApi.booking(organizationId, bookingId, signal), [organizationId, bookingId]);
  return <Resource {...data} retry={() => void data.refresh()}>{data.data ? <>{pending ? <OrganizationCheckout organizationId={organizationId} bookingId={bookingId}/> : null}{manager && data.data.canCancel === true ? <CancelGroupBooking organizationId={organizationId} row={data.data} refresh={refresh}/> : null}</> : null}</Resource>;
}
function CancelGroupBooking({organizationId, row, refresh}: {organizationId: string; row: Row; refresh: () => void}) {
  const {t} = useProduct(), command = useCenterCommand(refresh), [requestId] = useState(() => Crypto.randomUUID()), [reason, setReason] = useState(''), [confirmed, setConfirmed] = useState(false);
  return <Card title={t('إلغاء الحجز', 'Cancel booking')}><Field testID="group-cancel-reason" label={t('سبب الإلغاء', 'Cancellation reason')} value={reason} onChange={setReason} multiline editable={!command.disabled} maxLength={1000}/><Toggle testID="group-cancel-confirm" label={t('أطلب الإلغاء وأفهم أن هذا الإجراء لا ينفذ استردادًا ماليًا', 'I request cancellation and understand it does not execute a refund')} value={confirmed} onChange={setConfirmed} disabled={command.disabled}/><CommandNotice command={command} refresh={refresh} testID="group-cancel"/>
    <Button testID="group-cancel-save" kind="danger" label={t('إلغاء الحجز', 'Cancel booking')} disabled={command.disabled || !confirmed || reason.trim().length < 10} onPress={() => void command.run(() => organizationApi.cancelBooking(organizationId, text(object(row.booking).id), {requestId, expectedState: text(row.stateToken), reason: reason.trim()}))}/></Card>;
}
function FinancialProfile({organization, refreshOrganizations}: {organization: Row; refreshOrganizations: () => void}) {
  const data = useProductResource(signal => organizationApi.financialProfile(text(organization.id), signal), [organization.id]);
  return <Resource {...data} retry={() => void data.refresh()}>{data.data ? <><OrganizationForm row={organization} refresh={refreshOrganizations}/><FinancialForm organizationId={text(organization.id)} row={data.data} refresh={() => void data.refresh()}/></> : null}</Resource>;
}
function FinancialForm({organizationId, row, refresh}: {organizationId: string; row: Row; refresh: () => void}) {
  const {t} = useProduct(), command = useCenterCommand(refresh), [tax, setTax] = useState(text(row.taxStatus)), [registration, setRegistration] = useState(text(row.registrationStatus)), [procurement, setProcurement] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(object(row.procurement)).map(([k, v]) => [k, text(v, '')])));
  const fields = [['method', 'طريقة المشتريات', 'Procurement method'], ['system', 'نظام المشتريات', 'Procurement system'], ['representativeRole', 'صفة الممثل', 'Representative role'], ['representativeName', 'اسم الممثل', 'Representative name'], ['contractReference', 'مرجع العقد', 'Contract reference'], ['acceptanceMethod', 'طريقة قبول التوريد', 'Supply acceptance method']];
  return <Card title={t('البيانات المالية المصرح بها', 'Declared financial profile')}><Paragraph>SAR</Paragraph>
    <Choices testID="organization-tax" label={t('الحالة الضريبية', 'Tax status')} value={tax} options={[['UNDECLARED', 'غير مصرح', 'Undeclared'], ['EXEMPT', 'معفى', 'Exempt'], ['TAXABLE', 'خاضع', 'Taxable']].map(([value, ar, en]) => ({value: value!, label: t(ar!, en!)}))} onChange={value => {if (!command.disabled) setTax(value);}}/>
    <Choices testID="organization-registration" label={t('حالة التسجيل', 'Registration status')} value={registration} options={[['UNDECLARED', 'غير مصرح', 'Undeclared'], ['REGISTERED', 'مسجل', 'Registered'], ['IN_PROGRESS', 'قيد التسجيل', 'In progress'], ['NOT_REGISTERED', 'غير مسجل', 'Not registered'], ['EXPIRED', 'منتهي', 'Expired']].map(([value, ar, en]) => ({value: value!, label: t(ar!, en!)}))} onChange={value => {if (!command.disabled) setRegistration(value);}}/>
    {fields.map(([key, ar, en]) => <Field key={key} testID={'organization-procurement-' + key} label={t(ar!, en!)} value={procurement[key!] ?? ''} onChange={value => setProcurement({...procurement, [key!]: value})} maxLength={200} editable={!command.disabled}/>)}
    <CommandNotice command={command} refresh={refresh} testID="organization-financial"/><Button testID="organization-financial-save" label={t('حفظ الإقرار', 'Save declaration')} disabled={command.disabled} onPress={() => void command.run(() => organizationApi.saveFinancialProfile(organizationId, {currency: 'SAR', taxStatus: tax, registrationStatus: registration, expectedRevision: row.revision, procurement}))}/></Card>;
}
function Mandate({organizationId}: {organizationId: string}) {
  const {t} = useProduct(), [draft, setDraft] = useState(''), [documentId, setDocumentId] = useState('');
  return <Card title={t('مراجعة تفويض مالي موقع', 'Review a signed financial mandate')}><Field testID="organization-mandate-document" label={t('معرّف مستند التفويض الموقع', 'Signed mandate document reference')} value={draft} onChange={setDraft}/><Button testID="organization-mandate-read" label={t('قراءة النسخة الموقعة', 'Read signed version')} disabled={!draft.trim()} onPress={() => setDocumentId(draft.trim())}/>{documentId ? <MandateReview key={documentId} organizationId={organizationId} documentId={documentId}/> : null}</Card>;
}
function MandateReview({organizationId, documentId}: {organizationId: string; documentId: string}) {
  const data = useProductResource(signal => organizationApi.mandate(organizationId, documentId, signal), [organizationId, documentId]);
  return <Resource {...data} retry={() => void data.refresh()}>{data.data ? <MandateDecision organizationId={organizationId} row={data.data} refresh={() => void data.refresh()}/> : null}</Resource>;
}
function MandateDecision({organizationId, row, refresh}: {organizationId: string; row: Row; refresh: () => void}) {
  const {t, locale} = useProduct(), command = useCenterCommand(refresh), [reviewed, setReviewed] = useState(false), terms = object(row.terms);
  return <Card><Facts items={[[t('المرجع', 'Reference'), row.referenceNumber], [t('الإصدار', 'Version'), row.version], [t('بصمة المحتوى', 'Content digest'), row.contentHash], [t('القرار الموقع', 'Signed decision'), terms.decision], [t('الحساب المفوض', 'Delegate account'), terms.accountId], [t('حد التفويض بالهللات', 'Mandate limit in minor units'), terms.limitMinor], [t('بداية النفاذ', 'Valid from'), date(terms.validFrom, locale)], [t('نهاية النفاذ', 'Valid until'), date(terms.validUntil, locale)]]}/>
    <Toggle testID="organization-mandate-reviewed" label={t('راجعت المستند والتكليف بصفتي المراجع المستقل المخول', 'I reviewed the document and mandate as the authorized independent reviewer')} value={reviewed} onChange={setReviewed} disabled={command.disabled}/><CommandNotice command={command} refresh={refresh} testID="organization-mandate"/>
    <Button testID="organization-mandate-approve" label={t('تسجيل اعتماد التفويض', 'Record mandate approval')} disabled={command.disabled || !reviewed} onPress={() => void command.run(() => organizationApi.approveMandate(organizationId, text(row.documentId), {expectedVersion: Number(row.version), expectedContentHash: text(row.contentHash)}))}/></Card>;
}
