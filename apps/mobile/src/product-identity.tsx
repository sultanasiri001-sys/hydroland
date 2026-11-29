import {useState} from 'react';
import {identityApi, ActivationOutcome, selfServiceRoles, SelfServiceRole} from './product-identity-client';
import {useProduct} from './product-context';
import {useProductAction, useProductResource} from './product-hooks';
import {date, object, roles, Row, rows, text} from './product-model';
import {Facts, State} from './product-record-ui';
import {Button, Card, Choices, Field, Notice, Paragraph, Resource, Toggle} from './product-ui';

const roleNames: Record<string, [string, string]> = {DIVER: ['غواص', 'Diver'], INSTRUCTOR: ['مدرب', 'Instructor'], DIVE_CENTER: ['مركز غوص', 'Dive center'], BOAT_OWNER: ['مالك واسطة بحرية', 'Boat owner'], STAFF: ['موظف', 'Staff'], ORGANIZATION: ['جهة', 'Organization'], ADMIN: ['إدارة', 'Administrator'], REVIEWER: ['مراجع', 'Reviewer']};
function RoleLabel({role}: {role: unknown}) {const {t} = useProduct(), key = text(role), label = roleNames[key]; return <Paragraph>{label ? t(label[0], label[1]) : key}</Paragraph>;}

export function AccountRoles() {
  const {profile, t} = useProduct(), active = roles(profile);
  const [view, setView] = useState('MINE');
  const canReview = active.some(role => ['ADMIN', 'REVIEWER'].includes(role)), canAdmin = active.includes('ADMIN');
  return <><Choices testID="identity-view" label={t('الأدوار والحسابات', 'Roles and accounts')} value={view} onChange={setView} options={[{value: 'MINE', label: t('طلباتي وأدواري', 'My requests and roles')}, ...(canReview ? [{value: 'REVIEW', label: t('مراجعة طلبات التفعيل', 'Review activation requests')}] : []), ...(canAdmin ? [{value: 'ACCOUNTS', label: t('إدارة الحسابات', 'Manage accounts')}] : [])]}/>
    {view === 'ACCOUNTS' && canAdmin ? <AccountAdministration/> : view === 'REVIEW' && canReview ? <ActivationReview/> : <MyActivations/>}</>;
}
function MyActivations() {
  const {profile, t, locale, refreshProfile} = useProduct(), action = useProductAction();
  const data = useProductResource(signal => identityApi.activationRequests(signal));
  const [role, setRole] = useState<SelfServiceRole>('DIVER'), [confirmed, setConfirmed] = useState(false);
  const pending = rows(data.data).some(row => object(row.roleAssignment).role === role && ['DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'MORE_INFORMATION_REQUIRED', 'RESUBMITTED'].includes(text(row.status)));
  const alreadyActive = roles(profile).includes(role);
  const label = (key: string) => {const names = roleNames[key]; return names ? t(names[0], names[1]) : key;};
  return <><Card title={t('أدواري الحالية', 'My current roles')} testID="identity-roles">{profile?.roleAssignments.map(item => <Card key={item.id}><RoleLabel role={item.role}/><State value={item.status}/></Card>)}</Card>
    <Resource {...data} retry={() => void data.refresh()}><Card title={t('طلب تفعيل دور', 'Request role activation')}>
      <Choices testID="activation-role" label={t('الدور المطلوب', 'Requested role')} value={role} onChange={value => {setRole(value as SelfServiceRole); setConfirmed(false);}} options={selfServiceRoles.map(value => ({value, label: label(value)}))}/>
      {alreadyActive ? <Paragraph>{t('هذا الدور نشط في حسابك.', 'This role is already active on your account.')}</Paragraph> : pending ? <Paragraph>{t('يوجد طلب جارٍ لهذا الدور؛ تابع حالته أدناه.', 'A request for this role is already in progress. Follow its status below.')}</Paragraph> : null}
      <Toggle testID="activation-request-confirm" label={t('أطلب مراجعة تفعيل هذا الدور', 'I request review of this role activation')} value={confirmed} onChange={setConfirmed}/>
      <Button testID="activation-request-submit" busy={action.busy} disabled={!confirmed || alreadyActive || pending} label={t('إرسال الطلب للمراجعة', 'Submit for review')} onPress={() => void action.run(() => identityApi.requestActivation(role), t('استُلم الطلب للمراجعة.', 'Request received for review.')).then(result => {if (result) {setConfirmed(false); void refreshProfile(); void data.refresh();}})}/>
      <Notice error={action.error} message={action.message}/></Card>
      {rows(data.data).map(item => <Card key={text(item.id)} testID={'activation-request-' + text(item.id)} title={label(text(object(item.roleAssignment).role))}><State value={item.status}/>
        <Facts items={[[t('مرجع الطلب', 'Request reference'), item.id], [t('التقديم', 'Submitted'), date(item.submittedAt, locale)], [t('القرار', 'Decided'), date(item.decidedAt, locale)]]}/>
        {rows(item.decisions).map((decision, index) => <Card key={text(decision.id, String(index))}><State value={decision.outcome}/><Facts items={[[t('السبب', 'Reason'), decision.reason], [t('التاريخ', 'Date'), date(decision.createdAt, locale)]]}/></Card>)}
        {item.status === 'MORE_INFORMATION_REQUIRED' ? <ResubmitActivation row={item} saved={() => void data.refresh()}/> : null}
      </Card>)}
      <Button testID="activation-refresh" kind="quiet" label={t('تحديث حالة الطلبات', 'Refresh request status')} onPress={() => void data.refresh()}/>
    </Resource></>;
}
function ResubmitActivation({row, saved}: {row: Row; saved: () => void}) {
  const {t} = useProduct(), action = useProductAction(); const [confirmed, setConfirmed] = useState(false);
  return <><Toggle testID={'activation-resubmit-confirm-' + text(row.id)} label={t('راجعت سبب طلب المعلومات واستكملت بياناتي وأدلتي', 'I reviewed the information request and updated my profile and evidence')} value={confirmed} onChange={setConfirmed}/>
    <Button testID={'activation-resubmit-' + text(row.id)} disabled={!confirmed} busy={action.busy} label={t('إعادة الطلب للمراجعة', 'Resubmit for review')} onPress={() => void action.run(() => identityApi.resubmitActivation(text(row.id)), '').then(result => {if (result) saved();})}/><Notice error={action.error}/></>;
}
function ActivationReview() {
  const {profile, t} = useProduct(), data = useProductResource(signal => identityApi.activationQueue(signal));
  return <><Paragraph muted>{t('تعرض القائمة حتى 200 طلب قابل للمراجعة. قرار الطلب مستقل عن مقدمه.', 'The queue shows up to 200 reviewable requests. The decision must be independent of its applicant.')}</Paragraph>
    <Resource {...data} empty={!rows(data.data).length} retry={() => void data.refresh()}>{rows(data.data).map(row => <ActivationDecision key={text(row.id)} row={row} own={row.applicantId === profile?.id || object(row.applicant).id === profile?.id} saved={() => void data.refresh()}/>)}</Resource></>;
}
function ActivationDecision({row, own, saved}: {row: Row; own: boolean; saved: () => void}) {
  const {t, locale} = useProduct(), action = useProductAction();
  const [outcome, setOutcome] = useState<ActivationOutcome>('MORE_INFORMATION_REQUIRED'), [reason, setReason] = useState(''), [confirmed, setConfirmed] = useState(false);
  const applicant = object(row.applicant), person = object(applicant.person);
  return <Card testID={'activation-review-' + text(row.id)} title={[person.firstName, person.lastName].filter(Boolean).join(' ')}><RoleLabel role={object(row.roleAssignment).role}/><State value={row.status}/>
    <Facts items={[[t('البريد', 'Email'), applicant.email], [t('التقديم', 'Submitted'), date(row.submittedAt, locale)]]}/>
    {own ? <Paragraph>{t('لا يمكنك مراجعة طلبك الخاص.', 'You cannot review your own request.')}</Paragraph> : <>
      <Choices testID={'activation-outcome-' + text(row.id)} label={t('قرار المراجعة', 'Review decision')} value={outcome} onChange={value => {setOutcome(value as ActivationOutcome); setConfirmed(false);}} options={[{value: 'MORE_INFORMATION_REQUIRED', label: t('معلومات إضافية', 'More information')}, {value: 'APPROVED', label: t('موافقة', 'Approve')}, {value: 'REJECTED', label: t('رفض', 'Reject')}]}/>
      <Field testID={'activation-reason-' + text(row.id)} label={t('السبب (5 أحرف على الأقل للرفض أو طلب المعلومات)', 'Reason (at least 5 characters for rejection or more information)')} value={reason} onChange={value => {setReason(value); setConfirmed(false);}} multiline maxLength={1000}/>
      <Toggle testID={'activation-confirm-' + text(row.id)} label={t('راجعت الطلب وأدلته وأؤكد قراري', 'I reviewed the request and its evidence and confirm my decision')} value={confirmed} onChange={setConfirmed}/>
      <Button testID={'activation-decide-' + text(row.id)} busy={action.busy} disabled={!confirmed || (outcome !== 'APPROVED' && reason.trim().length < 5)} label={t('تسجيل القرار', 'Record decision')} onPress={() => void action.run(() => identityApi.decideActivation(text(row.id), outcome, reason.trim()), '').then(result => {if (result) saved();})}/><Notice error={action.error}/>
    </>}
  </Card>;
}
function AccountAdministration() {
  const {t} = useProduct(), [search, setSearch] = useState(''), [applied, setApplied] = useState(''), [cursors, setCursors] = useState<string[]>(['']);
  const cursor = cursors[cursors.length - 1] ?? '';
  const data = useProductResource(signal => identityApi.accounts(applied, cursor, signal), [applied, cursor]);
  return <><Card title={t('البحث في الحسابات', 'Find accounts')}><Field testID="accounts-search" label={t('الاسم أو البريد', 'Name or email')} value={search} onChange={setSearch} maxLength={120}/><Button testID="accounts-search-submit" label={t('بحث', 'Search')} onPress={() => {setCursors(['']); setApplied(search.trim());}}/></Card>
    <Resource {...data} retry={() => void data.refresh()}>{rows(data.data).map(row => <AccountStatus key={text(row.id) + ':' + text(row.updatedAt)} row={row} saved={() => void data.refresh()}/>)}
      {cursors.length > 1 ? <Button testID="accounts-previous" kind="quiet" label={t('الصفحة السابقة', 'Previous page')} onPress={() => setCursors(cursors.slice(0, -1))}/> : null}
      {typeof data.data?.nextCursor === 'string' && data.data.nextCursor ? <Button testID="accounts-next" kind="quiet" label={t('الصفحة التالية', 'Next page')} onPress={() => setCursors([...cursors, String(data.data!.nextCursor)])}/> : null}
      <Button testID="accounts-refresh" kind="quiet" label={t('تحديث الحسابات', 'Refresh accounts')} onPress={() => void data.refresh()}/>
    </Resource></>;
}
function AccountStatus({row, saved}: {row: Row; saved: () => void}) {
  const {profile, t, locale} = useProduct(), action = useProductAction();
  const [reason, setReason] = useState(''), [confirmed, setConfirmed] = useState(false), person = object(row.person);
  const next = row.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
  const eligible = row.id !== profile?.id && row.isCurrentAccount !== true && Boolean(row.emailVerifiedAt) && ['ACTIVE', 'SUSPENDED'].includes(text(row.status)) && typeof row.updatedAt === 'string';
  return <Card testID={'managed-account-' + text(row.id)} title={[person.firstName, person.lastName].filter(Boolean).join(' ')}><State value={row.status}/><Facts items={[[t('البريد', 'Email'), row.email], [t('آخر دخول', 'Last sign-in'), date(row.lastLoginAt, locale)], [t('آخر تحديث', 'Updated'), date(row.updatedAt, locale)]]}/>
    {rows(row.roleAssignments).map((role, index) => <Card key={text(role.role, String(index))}><RoleLabel role={role.role}/><State value={role.status}/></Card>)}
    {eligible ? <><Paragraph muted>{t('التعليق وإعادة التنشيط يبطلان الجلسات السابقة، ويحتاج صاحب الحساب إلى دخول جديد.', 'Suspension and reactivation revoke existing sessions. The account holder must sign in again.')}</Paragraph>
      <Field testID={'account-status-reason-' + text(row.id)} label={t('سبب القرار (5–1000 حرف)', 'Decision reason (5–1000 characters)')} value={reason} onChange={value => {setReason(value); setConfirmed(false);}} maxLength={1000} multiline/>
      <Toggle testID={'account-status-confirm-' + text(row.id)} label={t('راجعت الحساب الحالي وأؤكد تغيير حالته', 'I reviewed this account and confirm its status change')} value={confirmed} onChange={setConfirmed}/>
      <Button testID={'account-status-save-' + text(row.id)} kind={next === 'SUSPENDED' ? 'danger' : 'primary'} busy={action.busy} disabled={!confirmed || reason.trim().length < 5} label={next === 'SUSPENDED' ? t('تعليق الحساب', 'Suspend account') : t('إعادة تنشيط الحساب', 'Reactivate account')} onPress={() => void action.run(() => identityApi.setAccountStatus(text(row.id), next, reason.trim(), text(row.updatedAt)), '').then(result => {if (result) saved();})}/><Notice error={action.error}/></> : null}
  </Card>;
}
