import {useState} from 'react';
import * as Crypto from 'expo-crypto';
import {router} from 'expo-router';
import {centerApi} from './product-center-client';
import {StandardEditor} from './product-center-standard-editor';
import {CommandNotice, instant, useCenterCommand} from './product-center-command';
import {useProduct} from './product-context';
import {useProductResource} from './product-hooks';
import {date, integer, object, roles, Row, rows, text} from './product-model';
import {EventHistory, Facts, PolicyNotice, State} from './product-record-ui';
import {Button, Card, Choices, Field, Paragraph, Resource, Screen, SignIn, Toggle} from './product-ui';

export default function CenterTraining() {
  const {profile, authKey, t} = useProduct();
  return <Screen testID="center-training-screen" title={t('تدريب المركز والمراجعة', 'Center training and review')}>
    <Button testID="center-training-participation" kind="quiet" label={t('أهلية المشاركة والموافقة', 'Participation eligibility and consent')} onPress={() => router.push('/participation')}/>
    {profile ? <TrainingWorkspace key={authKey}/> : <SignIn returnTo="/center-training"/>}
  </Screen>;
}
function TrainingWorkspace() {
  const {profile, t} = useProduct(), available = roles(profile), reviewer = available.some(role => ['REVIEWER', 'ADMIN'].includes(role));
  const tabs = [
    ...(available.includes('DIVE_CENTER') ? [{value: 'ASSIGNMENTS', label: t('التكليفات والجلسات', 'Assignments and sessions')}] : []),
    ...(reviewer || available.includes('INSTRUCTOR') ? [{value: 'STANDARDS', label: t('معايير البرامج', 'Program standards')}] : []),
    ...(reviewer ? [{value: 'CERTIFICATES', label: t('مراجعة الشهادات', 'Certificate review')}] : []),
  ];
  const [selected, setSelected] = useState(tabs[0]?.value || '');
  if (!tabs.length) return <Card><Paragraph>{t('لا تتوفر صلاحية إدارة التدريب أو مراجعته لحسابك الحالي.', 'Your current account has no center training or reviewer role.')}</Paragraph></Card>;
  return <>{available.includes('DIVE_CENTER') ? <Button testID="center-training-offers" kind="quiet" label={t('عروض الدورات والأسعار والتسجيل', 'Course offers, pricing and enrollment')} onPress={() => router.push('/provider-courses')}/> : null}<Choices testID="center-training-view" label={t('مساحة التدريب', 'Training workspace')} value={selected} options={tabs} onChange={setSelected}/>
    {selected === 'ASSIGNMENTS' ? <Assignments/> : selected === 'STANDARDS' ? <Standards reviewer={reviewer}/> : <Certificates/>}</>;
}
function Assignments() {
  const {t} = useProduct(), [cursor, setCursor] = useState('');
  const data = useProductResource(signal => centerApi.training(cursor || undefined, signal), [cursor]);
  const items = rows(data.data?.enrollments), instructors = rows(data.data?.instructors);
  return <><Button testID="center-training-refresh" kind="quiet" label={t('تحديث التدريب', 'Refresh training')} onPress={() => void data.refresh()}/>
    <Resource {...data} retry={() => void data.refresh()} empty={!items.length}>{items.map(row => <Enrollment key={text(row.id) + text(row.updatedAt)} row={row} instructors={instructors} refresh={() => void data.refresh()}/>)}</Resource>
    {data.data?.nextCursor ? <Button testID="center-training-next" label={t('الصفحة التالية', 'Next page')} onPress={() => setCursor(text(data.data?.nextCursor, ''))}/> : null}
    {cursor ? <Button testID="center-training-first" label={t('أول صفحة', 'First page')} kind="quiet" onPress={() => setCursor('')}/> : null}</>;
}
function Enrollment({row, instructors, refresh}: {row: Row; instructors: Row[]; refresh: () => void}) {
  const {t} = useProduct(), [opened, setOpened] = useState(false);
  return <Card testID={'center-enrollment-' + text(row.id)} title={text(row.courseCode)}><Facts items={[[t('المتدرب', 'Student'), object(row.student).displayName], [t('المدرب', 'Instructor'), object(row.instructor).displayName]]}/><State value={row.status}/>
    <Button testID={'center-enrollment-open-' + text(row.id)} kind="quiet" label={opened ? t('إخفاء التفاصيل', 'Hide details') : t('التكليف والجلسات', 'Assignment and sessions')} onPress={() => setOpened(!opened)}/>
    {opened ? <>{row.canAssign === true ? <InstructorAssignment row={row} instructors={instructors} enrollment refresh={refresh}/> : null}
      {row.canCreateSession === true ? <SessionSchedule row={row} instructors={instructors} create refresh={refresh}/> : null}
      {rows(object(row.record).sessions).map(session => <TrainingSession key={text(session.id) + text(session.updatedAt)} row={session} instructors={instructors} refresh={refresh}/>)}</> : null}</Card>;
}
function InstructorAssignment({row, instructors, enrollment = false, refresh}: {row: Row; instructors: Row[]; enrollment?: boolean; refresh: () => void}) {
  const {t} = useProduct(), command = useCenterCommand(refresh), [selected, setSelected] = useState(''), [reason, setReason] = useState(''), [transfer, setTransfer] = useState(false);
  const prefix = (enrollment ? 'assign-enrollment-' : 'assign-session-') + text(row.id);
  return <Card title={t('تكليف المدرب', 'Assign instructor')}>
    <Choices testID={prefix + '-instructor'} label={t('المدربون النشطون في المركز', 'Active center instructors')} value={selected} options={instructors.map(item => ({value: text(item.accountId), label: text(item.displayName)}))} onChange={value => {if (!command.disabled) setSelected(value);}}/>
    <Field testID={prefix + '-reason'} label={t('سبب التكليف', 'Assignment reason')} value={reason} onChange={setReason} editable={!command.disabled} maxLength={1000}/>
    {enrollment ? <Toggle testID={prefix + '-transfer'} label={t('نقل الجلسات القادمة التي تسمح حالتها', 'Transfer eligible upcoming sessions')} value={transfer} onChange={setTransfer} disabled={command.disabled}/> : null}
    <CommandNotice command={command} refresh={refresh} testID={prefix}/>
    <Button testID={prefix + '-save'} busy={command.busy} disabled={command.disabled || !selected || !reason.trim()} label={t('حفظ التكليف', 'Save assignment')} onPress={() => void command.run(() => enrollment ? centerApi.assignEnrollment(text(row.id), {instructorAccountId: selected, reason: reason.trim(), expectedUpdatedAt: text(row.updatedAt), transferUpcomingSessions: transfer}) : centerApi.assignSession(text(row.id), {instructorAccountId: selected, reason: reason.trim(), expectedUpdatedAt: text(row.updatedAt)}))}/>
  </Card>;
}
function SessionSchedule({row, instructors, create = false, refresh}: {row: Row; instructors: Row[]; create?: boolean; refresh: () => void}) {
  const {t} = useProduct(), command = useCenterCommand(refresh), [requestId] = useState(() => Crypto.randomUUID());
  const [instructor, setInstructor] = useState(''), [startsAt, setStartsAt] = useState(text(row.startsAt, '')), [endsAt, setEndsAt] = useState(text(row.endsAt, '')), [reason, setReason] = useState('');
  const [environment, setEnvironment] = useState(''), [depth, setDepth] = useState(''), [diveKind, setDiveKind] = useState(''), [qualifyingNumber, setQualifyingNumber] = useState('');
  const prefix = (create ? 'create-session-' : 'schedule-session-') + text(row.id);
  const dateFields: Array<[string, string, (value: string) => void, string, string]> = [['start', startsAt, setStartsAt, 'بداية الجلسة مع المنطقة الزمنية', 'Start with time zone'], ['end', endsAt, setEndsAt, 'نهاية الجلسة مع المنطقة الزمنية', 'End with time zone']];
  return <Card title={create ? t('جدولة جلسة', 'Schedule session') : t('تعديل الموعد', 'Reschedule')}>
    {create ? <Choices testID={prefix + '-instructor'} label={t('المدرب', 'Instructor')} value={instructor} options={instructors.map(item => ({value: text(item.accountId), label: text(item.displayName)}))} onChange={value => {if (!command.disabled) setInstructor(value);}}/> : null}
    {dateFields.map(([key, value, change, ar, en]) => <Field key={key} testID={prefix + '-' + key} label={t(ar, en)} placeholder="2026-12-01T09:00:00+03:00" value={value} onChange={change} editable={!command.disabled} maxLength={40}/>)}
    {create ? <><Choices testID={prefix + '-environment'} label={t('بيئة التدريب بحسب البرنامج', 'Training environment under the program')} value={environment} options={[{value: 'POOL', label: t('مسبح', 'Pool')}, {value: 'CONFINED_WATER', label: t('مياه محصورة', 'Confined water')}, {value: 'OPEN_WATER', label: t('مياه مفتوحة', 'Open water')}]} onChange={value => {if (!command.disabled) setEnvironment(value);}}/>
      <Field testID={prefix + '-depth'} label={t('العمق الأقصى المخطط بالمتر', 'Planned maximum depth in metres')} value={depth} onChange={setDepth} keyboard="decimal-pad" editable={!command.disabled}/>
      {environment === 'OPEN_WATER' ? <><Choices testID={prefix + '-dive-kind'} label={t('نوع الغوصة', 'Dive kind')} value={diveKind} options={[{value: 'QUALIFYING', label: t('تأهيلية', 'Qualifying')}, {value: 'EXPERIENCE', label: t('خبرة', 'Experience')}]} onChange={value => {if (!command.disabled) setDiveKind(value);}}/>
        {diveKind === 'QUALIFYING' ? <Field testID={prefix + '-dive-number'} label={t('رقم الغوصة في تسلسل البرنامج', 'Dive number in the program sequence')} value={qualifyingNumber} onChange={setQualifyingNumber} keyboard="numeric" editable={!command.disabled}/> : null}</> : null}</> : null}
    <Field testID={prefix + '-reason'} label={t('سبب الجدولة', 'Scheduling reason')} value={reason} onChange={setReason} editable={!command.disabled} maxLength={1000}/>
    <CommandNotice command={command} refresh={refresh} testID={prefix}/>
    <Button testID={prefix + '-save'} busy={command.busy} disabled={command.disabled || !startsAt || !endsAt || !reason.trim() || (create && (!instructor || !environment || depth === '' || (environment === 'OPEN_WATER' && (!diveKind || (diveKind === 'QUALIFYING' && !qualifyingNumber)))))} label={t('حفظ موعد الجلسة', 'Save session schedule')} onPress={() => void command.run(async () => {
      const common = {startsAt: instant(startsAt), endsAt: instant(endsAt), reason: reason.trim(), expectedUpdatedAt: text(row.updatedAt)};
      if (Date.parse(common.endsAt) <= Date.parse(common.startsAt)) throw new Error('نهاية الجلسة تلي بدايتها. / End must follow start.');
      if (!create) return centerApi.scheduleSession(text(row.id), common);
      const metres = Number(depth); if (!Number.isFinite(metres) || metres < 0 || metres > 200) throw new Error('العمق غير صالح. / Invalid depth.');
      return centerApi.createSession(text(row.id), {...common, instructorAccountId: instructor, requestId, environment, plannedMaximumDepthMetres: metres,
        ...(environment === 'OPEN_WATER' ? {diveKind, ...(diveKind === 'QUALIFYING' ? {qualifyingNumber: integer(qualifyingNumber, 1, 10000)} : {})} : {})});
    })}/>
  </Card>;
}
const sessionLabels: Record<string, [string, string]> = {OPEN: ['فتح الحضور', 'Open attendance'], INSTRUCTOR_CHECK_IN: ['تسجيل حضور المدرب', 'Record instructor attendance'], STUDENT_CHECK_IN: ['تسجيل حضور المتدرب', 'Record student attendance'], START: ['بدء الجلسة', 'Start session'], COMPLETE: ['إكمال الجلسة', 'Complete session'], CANCEL: ['إلغاء الجلسة', 'Cancel session']};
function TrainingSession({row, instructors, refresh}: {row: Row; instructors: Row[]; refresh: () => void}) {
  const {t, locale} = useProduct(), command = useCenterCommand(refresh), [reason, setReason] = useState(''), [confirmed, setConfirmed] = useState(false), prefix = 'session-' + text(row.id);
  const actions = Array.isArray(row.actions) ? row.actions.filter((value): value is string => typeof value === 'string' && Object.hasOwn(sessionLabels, value)) : [];
  return <Card title={t('جلسة التدريب', 'Training session')}><State value={row.status}/><Facts items={[[t('البداية', 'Start'), date(row.startsAt, locale)], [t('النهاية', 'End'), date(row.endsAt, locale)], [t('المدرب', 'Instructor'), object(row.instructor).displayName]]}/>
    <Paragraph>{t('حضور المدرب', 'Instructor attendance')}: {object(row.attendance).instructorCheckedIn === true ? t('مسجل', 'Recorded') : t('غير مسجل', 'Not recorded')}</Paragraph>
    <Paragraph>{t('حضور المتدرب', 'Student attendance')}: {object(row.attendance).studentCheckedIn === true ? t('مسجل', 'Recorded') : t('غير مسجل', 'Not recorded')}</Paragraph>
    {row.canAssign === true ? <InstructorAssignment row={row} instructors={instructors} refresh={refresh}/> : null}
    {row.canReschedule === true ? <SessionSchedule row={row} instructors={instructors} refresh={refresh}/> : null}
    {actions.length ? <><Field testID={prefix + '-reason'} label={t('سبب الإجراء ومرجعه', 'Action reason and reference')} value={reason} onChange={setReason} editable={!command.disabled} maxLength={1000}/>
      <Toggle testID={prefix + '-confirm'} label={t('راجعت الحالة وأؤكد الإجراء الذي سأختاره', 'I reviewed the current record and confirm my selected action')} value={confirmed} onChange={setConfirmed} disabled={command.disabled}/>
      <CommandNotice command={command} refresh={refresh} testID={prefix}/>{actions.map(action => <Button key={action} testID={prefix + '-' + action} kind={action === 'CANCEL' ? 'danger' : 'primary'} label={t(sessionLabels[action]![0], sessionLabels[action]![1])} disabled={command.disabled || !confirmed || !reason.trim()} busy={command.busy} onPress={() => void command.run(() => centerApi.sessionAction(text(row.id), {action, reason: reason.trim(), expectedUpdatedAt: text(row.updatedAt)}))}/>)}</> : null}
  </Card>;
}
function Standards({reviewer}: {reviewer: boolean}) {
  const {t} = useProduct(), data = useProductResource(signal => centerApi.standards(signal));
  return <><Button testID="standards-refresh" kind="quiet" label={t('تحديث المعايير', 'Refresh standards')} onPress={() => void data.refresh()}/>
    <Paragraph>{t('مصادر البرنامج وإصداراته محفوظة. اعتماد البرنامج لا يصدر ترخيصًا أو شهادة جهة خارجية.', 'Program sources and editions are retained. Program approval does not issue a licence or an external agency certificate.')}</Paragraph>
    <Resource {...data} retry={() => void data.refresh()}>{reviewer ? <StandardEditor refresh={() => void data.refresh()}/> : null}{rows(data.data?.profiles).map(row => <Standard key={text(row.id) + text(row.updatedAt)} row={row} reviewer={reviewer} refresh={() => void data.refresh()}/>)}</Resource></>;
}
function Standard({row, reviewer, refresh}: {row: Row; reviewer: boolean; refresh: () => void}) {
  const {t, locale} = useProduct(), command = useCenterCommand(refresh), profile = object(row.profile), requirements = object(profile.requirements);
  const [reason, setReason] = useState(''), [validUntil, setValidUntil] = useState(''), [reviewed, setReviewed] = useState(false), prefix = 'standard-' + text(row.id);
  return <Card title={[text(profile.agencyCode), text(profile.programCode), text(profile.edition)].join(' · ')}><State value={row.state}/>
    <Facts items={[[t('المستوى', 'Level'), profile.level], [t('بصمة المصدر', 'Source digest'), row.contentHash], [t('الحد الأدنى للعمر', 'Minimum age'), requirements.minimumAge], [t('الجلسات المطلوبة', 'Required sessions'), requirements.minimumCompletedSessions], [t('الغوصات التأهيلية', 'Qualifying dives'), requirements.minimumOpenWaterDives], [t('نهاية اعتماد المصدر', 'Source approval expiry'), date(object(row.approval).validUntil, locale)]]}/>
    {rows(profile.sources).map((source, index) => <Card key={index} title={text(source.authority)}><Facts items={[[t('المرجع', 'Reference'), source.reference], [t('الإصدار', 'Edition'), source.edition], [t('موضع المصدر', 'Source locator'), source.locator]]}/></Card>)}
    <Paragraph>{t('المهارات', 'Skills')}: {Array.isArray(requirements.requiredSkillCodes) ? requirements.requiredSkillCodes.join(', ') : '—'}</Paragraph>
    {reviewer && ['REVIEW', 'APPROVED'].includes(text(row.state)) ? <><Field testID={prefix + '-reference'} label={t('مرجع المراجعة', 'Review reference')} value={reason} onChange={setReason} editable={!command.disabled} maxLength={1000}/>
      {row.state === 'REVIEW' ? <Field testID={prefix + '-valid-until'} label={t('انتهاء الاعتماد مع المنطقة الزمنية', 'Approval expiry with time zone')} value={validUntil} onChange={setValidUntil} editable={!command.disabled} maxLength={40}/> : null}
      <Toggle testID={prefix + '-reviewed'} label={t('راجعت المصدر والانطباق وحدود البرنامج بمسؤوليتي', 'I reviewed the source, applicability and program limits')} value={reviewed} onChange={setReviewed} disabled={command.disabled}/>
      <CommandNotice command={command} refresh={refresh} testID={prefix}/><Button testID={prefix + '-decide'} kind={row.state === 'APPROVED' ? 'danger' : 'primary'} label={row.state === 'REVIEW' ? t('اعتماد المصدر بمراجعة مستقلة', 'Approve source after independent review') : t('سحب اعتماد المصدر', 'Revoke source approval')} disabled={command.disabled || !reviewed || reason.trim().length < 5 || (row.state === 'REVIEW' && !validUntil)} onPress={() => void command.run(() => centerApi.decideStandard(text(row.id), {outcome: row.state === 'REVIEW' ? 'APPROVE' : 'REVOKE', reviewed: true, expectedUpdatedAt: text(row.updatedAt), approvalReference: reason.trim(), ...(row.state === 'REVIEW' ? {validUntil: instant(validUntil)} : {})}))}/></> : null}
  </Card>;
}
function Certificates() {
  const {t} = useProduct(), [status, setStatus] = useState('RECOMMENDED'), [cursor, setCursor] = useState('');
  const data = useProductResource(signal => centerApi.certificates(status, cursor || undefined, signal), [status, cursor]);
  return <><Choices testID="certificates-review-filter" label={t('حالة الطلب', 'Request status')} value={status} options={[{value: 'RECOMMENDED', label: t('بانتظار المراجعة', 'Awaiting review')}, {value: 'APPROVED', label: t('معتمد', 'Approved')}, {value: 'REJECTED', label: t('مرفوض', 'Rejected')}, {value: 'REVOKED', label: t('مسحوب', 'Revoked')}]} onChange={value => {setStatus(value); setCursor('');}}/>
    <Button testID="certificates-review-refresh" kind="quiet" label={t('تحديث طلبات الشهادات', 'Refresh certificate requests')} onPress={() => void data.refresh()}/>
    <Resource {...data} empty={!rows(data.data).length} retry={() => void data.refresh()}>{rows(data.data).map(row => <CertificateReview key={text(row.id) + text(row.updatedAt)} row={row} refresh={() => void data.refresh()}/>)}</Resource>
    {data.data?.nextCursor ? <Button testID="certificates-review-next" label={t('الصفحة التالية', 'Next page')} onPress={() => setCursor(text(data.data?.nextCursor, ''))}/> : null}</>;
}
function CertificateReview({row, refresh}: {row: Row; refresh: () => void}) {
  const {t, locale} = useProduct(), command = useCenterCommand(refresh), [outcome, setOutcome] = useState(''), [reason, setReason] = useState(''), [reviewed, setReviewed] = useState(false);
  const prefix = 'certificate-review-' + text(row.id), record = object(row.record), readiness = object(row.completionReadiness);
  const canApprove = row.canApprove === true && readiness.ready === true;
  return <Card testID={prefix} title={text(row.courseCode)}><State value={row.status}/><Facts items={[[t('المتدرب', 'Student'), object(row.student).displayName], [t('المدرب', 'Instructor'), object(row.instructor).displayName], [t('المركز', 'Center'), row.centerName], [t('رقم الشهادة الداخلية', 'Internal certificate number'), row.certificateNumber]]}/>
    {Array.isArray(row.reviewReasons) ? row.reviewReasons.map((reason, index) => <Paragraph key={index}>{String(reason)}</Paragraph>) : null}
    {rows(record.stages).map((stage, index) => <Card key={index} title={text(stage.stageType)}>{rows(stage.skills).map(skill => <Card key={text(skill.skillCode)} title={text(skill.name)}><State value={skill.status}/><Paragraph>{skill.signed === true ? t('توقيع موثق', 'Verified signature') : t('لا توقيع موثق', 'No verified signature')}</Paragraph></Card>)}</Card>)}
    {rows(record.sessions).map(session => <Card key={text(session.id)}><Facts items={[[t('موعد الجلسة', 'Session time'), date(session.startsAt, locale)]]}/><State value={session.status}/></Card>)}
    <PolicyNotice value={row.operationalPolicy}/><EventHistory items={rows(row.history)}/>
    {row.canDecideReconsideration === true || row.canRevoke === true ? <CertificateLifecycle row={row} refresh={refresh}/> : null}
    {row.canReview === true ? <><Choices testID={prefix + '-outcome'} label={t('قرار المراجعة', 'Review decision')} value={outcome} options={[...(canApprove ? [{value: 'APPROVED', label: t('اعتماد شهادة داخلية', 'Approve internal certificate')}] : []), {value: 'REJECTED', label: t('رفض التوصية', 'Reject recommendation')}]} onChange={value => {if (!command.disabled) setOutcome(value);}}/>
      <Field testID={prefix + '-reason'} label={t('سبب القرار', 'Decision reason')} value={reason} onChange={setReason} multiline maxLength={1000} editable={!command.disabled}/>
      <Toggle testID={prefix + '-reviewed'} label={t('راجعت المهارات والجلسات بصفتي مراجعًا مستقلًا', 'I reviewed skills and sessions as an independent reviewer')} value={reviewed} onChange={setReviewed} disabled={command.disabled}/>
      <CommandNotice command={command} refresh={refresh} testID={prefix}/><Button testID={prefix + '-save'} label={t('حفظ قرار الشهادة', 'Save certificate decision')} busy={command.busy} disabled={command.disabled || !reviewed || reason.trim().length < 5 || !['APPROVED', 'REJECTED'].includes(outcome) || (outcome === 'APPROVED' && !canApprove)} onPress={() => void command.run(() => centerApi.decideCertificate(text(row.id), {outcome: outcome as 'APPROVED' | 'REJECTED', reason: reason.trim(), reviewed: true, expectedUpdatedAt: text(row.updatedAt)}))}/></> : null}
  </Card>;
}
function CertificateLifecycle({row, refresh}: {row: Row; refresh: () => void}) {
  const {t} = useProduct(), command = useCenterCommand(refresh), [requestId] = useState(() => Crypto.randomUUID()), [reason, setReason] = useState(''), [reviewed, setReviewed] = useState(false), [outcome, setOutcome] = useState('');
  const actions = row, prefix = 'certificate-lifecycle-' + text(row.id);
  return <Card title={t('إعادة النظر وسحب الشهادة', 'Reconsideration and revocation')}>
    <Facts items={[[t('طلب إعادة النظر', 'Reconsideration request'), object(row.reconsideration).reason]]}/>
    {actions.canDecideReconsideration === true ? <Choices testID={prefix + '-outcome'} label={t('قرار إعادة النظر', 'Reconsideration decision')} value={outcome} options={[{value: 'REOPEN', label: t('إعادة فتح المراجعة', 'Reopen review')}, {value: 'DISMISS', label: t('رفض طلب إعادة النظر', 'Dismiss reconsideration')}]} onChange={value => {if (!command.disabled) setOutcome(value);}}/> : null}
    <Field testID={prefix + '-reason'} label={t('سبب القرار ومرجعه', 'Decision reason and reference')} value={reason} onChange={setReason} multiline editable={!command.disabled} maxLength={1000}/>
    <Toggle testID={prefix + '-reviewed'} label={t('راجعت الأصل بصفتي مراجعًا مستقلًا', 'I independently reviewed the original record')} value={reviewed} onChange={setReviewed} disabled={command.disabled}/>
    <CommandNotice command={command} refresh={refresh} testID={prefix}/>
    {actions.canDecideReconsideration === true ? <Button testID={prefix + '-reconsider'} label={t('حفظ قرار إعادة النظر', 'Save reconsideration decision')} disabled={command.disabled || !outcome || !reviewed || reason.trim().length < 5} onPress={() => void command.run(() => centerApi.certificateLifecycle(text(row.id), 'reconsideration-decision', {requestId, expectedUpdatedAt: text(row.updatedAt), reason: reason.trim(), reviewed: true, outcome}))}/> : null}
    {actions.canRevoke === true ? <Button testID={prefix + '-revoke'} kind="danger" label={t('سحب الشهادة الداخلية', 'Revoke internal certificate')} disabled={command.disabled || !reviewed || reason.trim().length < 5} onPress={() => void command.run(() => centerApi.certificateLifecycle(text(row.id), 'revoke', {requestId, expectedUpdatedAt: text(row.updatedAt), reason: reason.trim(), reviewed: true}))}/> : null}
  </Card>;
}
