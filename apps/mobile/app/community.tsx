import {useState} from 'react';
import {communityApi} from '../src/product-community-client';
import {CommunityAdmin} from '../src/product-community-admin';
import {CommunityPrograms, ProgramTerms, programConsent} from '../src/product-community-programs';
import {useProduct} from '../src/product-context';
import {useProductAction, useProductResource} from '../src/product-hooks';
import {date, object, roles, rows, Row, text} from '../src/product-model';
import {EventHistory, Facts, State} from '../src/product-record-ui';
import {Button, Card, Choices, Field, Notice, Paragraph, Resource, Screen, SignIn, Toggle} from '../src/product-ui';

export default function Community() {
  const {profile, authKey, locale, t} = useProduct(), [tab, setTab] = useState('POSTS');
  const policy = useProductResource(signal => communityApi.policy(signal), [], {public: true});
  const admin = roles(profile).includes('ADMIN'), active = policy.data?.active === true;
  return <Screen testID="community-screen" title={t('المجتمع', 'Community')}>
    <Resource {...policy} retry={() => void policy.refresh()}>{active ? <Card title={t('سياسة المجتمع', 'Community policy')}><Paragraph>{text(locale === 'ar' ? policy.data?.noticeAr : policy.data?.noticeEn)}</Paragraph></Card> : <Paragraph testID="community-unavailable">{t('المجتمع ينتظر سياسة معتمدة ومفعلة. تبقى إمكانية متابعة سجلاتك وسحبها وفق صلاحيتك.', 'Community participation awaits an approved, active policy. You can still review and withdraw your own records where permitted.')}</Paragraph>}</Resource>
    <Choices testID="community-tab" label={t('أقسام المجتمع', 'Community sections')} value={tab} onChange={setTab} options={[
      {value: 'POSTS', label: t('المنشورات', 'Posts')}, {value: 'EVENTS', label: t('الفعاليات والتطوع', 'Events and volunteering')},
      {value: 'PROGRAMS', label: t('البرامج والرفقاء', 'Programs and buddies')}, {value: 'MINE', label: t('منشوراتي', 'My posts')}, {value: 'REQUESTS', label: t('الاستشارات واللقاءات', 'Consultations and meetings')},
      ...(admin ? [{value: 'ADMIN', label: t('الإشراف', 'Moderation')}] : []),
    ]}/>
    {tab === 'POSTS' ? <Posts key={authKey}/> : tab === 'EVENTS' ? <Events key={authKey} active={active}/> : tab === 'PROGRAMS' ? <CommunityPrograms key={authKey}/> : !profile ? <SignIn returnTo="/community"/> : tab === 'MINE' ? <MyPosts key={authKey} active={active}/> : tab === 'REQUESTS' ? <Engagement key={authKey} active={active}/> : admin ? <CommunityAdmin key={authKey} policyChanged={() => void policy.refresh()}/> : null}
  </Screen>;
}
function Posts() {
  const {profile, locale, t} = useProduct(), data = useProductResource(signal => communityApi.posts(signal), [], {public: true});
  return <Resource {...data} empty={!data.data?.length} retry={() => void data.refresh()}>{data.data?.map(post => <Card key={text(post.id)} title={text(post.title)}><Paragraph>{text(post.body)}</Paragraph><Facts items={[[t('الكاتب', 'Author'), [object(object(post.author).person).firstName, object(object(post.author).person).lastName].filter(Boolean).join(' ')], [t('نُشر', 'Published'), date(post.publishedAt, locale)]]}/>{profile ? <ReportPost postId={text(post.id)}/> : null}</Card>)}</Resource>;
}
function ReportPost({postId}: {postId: string}) {
  const {t} = useProduct(), action = useProductAction(), [reason, setReason] = useState(''), [show, setShow] = useState(false);
  return <>{show ? <><Field testID={'post-report-reason-' + postId} label={t('سبب البلاغ', 'Report reason')} value={reason} onChange={setReason} multiline maxLength={2000}/><Notice error={action.error} message={action.message}/><Button testID={'post-report-send-' + postId} busy={action.busy} disabled={reason.trim().length < 5} label={t('إرسال البلاغ للمراجعة', 'Submit report for review')} onPress={() => void action.run(() => communityApi.reportPost(postId, reason.trim()), t('تم تسجيل البلاغ للمراجعة.', 'Report submitted for review.')).then(result => {if (result) setReason('');})}/></> : null}<Button testID={'post-report-' + postId} kind="quiet" label={show ? t('إغلاق البلاغ', 'Close report') : t('الإبلاغ عن المنشور', 'Report post')} onPress={() => setShow(!show)}/></>;
}
function PostEditor({post, changed}: {post?: Row; changed: () => void}) {
  const {t} = useProduct(), action = useProductAction(), [title, setTitle] = useState(text(post?.title, '')), [body, setBody] = useState(text(post?.body, ''));
  return <Card title={post ? t('تعديل المنشور', 'Edit post') : t('منشور جديد', 'New post')}>
    <Field testID="post-title" label={t('العنوان', 'Title')} value={title} onChange={setTitle} maxLength={160}/><Field testID="post-body" label={t('المحتوى', 'Content')} value={body} onChange={setBody} multiline maxLength={5000}/>
    <Paragraph muted>{t('يُعرض المنشور للجمهور بعد المراجعة. يعيد التعديل المنشور إلى انتظار المراجعة.', 'Posts are public after review. Editing returns a post to review.')}</Paragraph><Notice error={action.error} message={action.message}/>
    <Button testID="post-save" busy={action.busy} disabled={title.trim().length < 3 || body.trim().length < 3} label={t('إرسال للمراجعة', 'Submit for review')} onPress={() => void action.run(() => post ? communityApi.editPost(text(post.id), {title: title.trim(), body: body.trim(), expectedUpdatedAt: text(post.updatedAt)}) : communityApi.createPost({title: title.trim(), body: body.trim()}), t('تم إرسال المنشور للمراجعة.', 'Post submitted for review.')).then(result => {if (result) {setTitle(''); setBody(''); changed();}})}/>
  </Card>;
}
function MyPosts({active}: {active: boolean}) {
  const {t} = useProduct(), data = useProductResource(signal => communityApi.myPosts(signal)), action = useProductAction(), [editing, setEditing] = useState(''), [withdraw, setWithdraw] = useState('');
  const chosen = data.data?.find(post => post.id === editing);
  return <>{active ? <PostEditor key={chosen ? text(chosen.id) + text(chosen.updatedAt) : 'new'} post={chosen} changed={() => {setEditing(''); void data.refresh();}}/> : null}<Notice error={action.error} message={action.message}/>
    <Resource {...data} empty={!data.data?.length} retry={() => void data.refresh()}>{data.data?.map(post => <Card key={text(post.id)} title={text(post.title)}><State value={post.status}/><Paragraph>{text(post.body)}</Paragraph>{post.reviewNotes ? <Paragraph>{text(post.reviewNotes)}</Paragraph> : null}
      {active ? <Button testID={'post-edit-' + text(post.id)} kind="quiet" label={t('تعديل', 'Edit')} onPress={() => setEditing(text(post.id))}/> : null}
      <Toggle testID={'post-withdraw-confirm-' + text(post.id)} label={t('أريد سحب هذا المنشور من العرض', 'I want to withdraw this post from view')} value={withdraw === post.id} onChange={value => setWithdraw(value ? text(post.id) : '')}/>
      <Button testID={'post-withdraw-' + text(post.id)} kind="danger" busy={action.busy} disabled={withdraw !== post.id} label={t('سحب المنشور', 'Withdraw post')} onPress={() => void action.run(() => communityApi.withdrawPost(text(post.id)), t('سُحب المنشور وفق سياسة الاحتفاظ.', 'Post withdrawn under the retention policy.')).then(result => {if (result) {setWithdraw(''); setEditing(''); void data.refresh();}})}/>
    </Card>)}</Resource></>;
}
function Events({active}: {active: boolean}) {
  const {profile, locale, t} = useProduct(), data = useProductResource(signal => communityApi.events(signal), [], {public: true}), action = useProductAction();
  const [confirmed, setConfirmed] = useState(''), [refreshKey, setRefreshKey] = useState(0);
  return <><Notice error={action.error} message={action.message}/><Resource {...data} empty={!data.data?.length} retry={() => void data.refresh()}>{data.data?.map(event => {
    const program = object(event.program), key = text(event.id) + ':' + text(program.sourceHash, '');
    return <Card key={key} title={text(event.title)}><Paragraph>{text(event.description)}</Paragraph><Facts items={[[t('الموقع', 'Location'), event.locationName], [t('البداية', 'Starts'), date(event.startsAt, locale)], [t('النهاية', 'Ends'), date(event.endsAt, locale)], [t('السعة', 'Capacity'), event.capacity], [t('عدد المسجلين', 'Registrations'), object(event._count).volunteerRegistrations]]}/>
      {program.sourceHash ? <ProgramTerms program={program}/> : null}
      {profile ? <><Toggle testID={'volunteer-consent-' + text(event.id)} label={program.sourceHash ? t('قرأت شروط البرنامج والخصوصية والسلامة وأوافق عليها', 'I read and accept the program, privacy and safety terms') : t('أطلب التسجيل متطوعًا لهذه الفعالية', 'I request to volunteer for this event')} value={confirmed === key} onChange={value => setConfirmed(value ? key : '')}/>
        <Button testID={'volunteer-register-' + text(event.id)} busy={action.busy} disabled={!active || confirmed !== key} label={t('التسجيل متطوعًا', 'Register as volunteer')} onPress={() => void action.run(() => communityApi.registerVolunteer(text(event.id), program.sourceHash ? programConsent(program) : undefined), t('تم التسجيل. الحضور والدقائق يعتمدان بعد المراجعة.', 'Registered. Attendance and minutes require review.')).then(result => {if (result) {setConfirmed(''); setRefreshKey(value => value + 1); void data.refresh();}})}/></> : <SignIn returnTo="/community"/>}
    </Card>;
  })}</Resource>{profile ? <MyVolunteerWork key={refreshKey}/> : null}</>;
}
function MyVolunteerWork() {
  const {t, locale} = useProduct(), data = useProductResource(signal => communityApi.volunteers(signal)), action = useProductAction(), [cancel, setCancel] = useState('');
  return <Card title={t('سجل تطوعي', 'My volunteering')}><Resource {...data} retry={() => void data.refresh()}><Facts items={[[t('الدقائق المعتمدة', 'Approved minutes'), data.data?.approvedMinutes]]}/>{rows(data.data?.registrations).map(row => <Card key={text(row.id)} title={text(object(row.event).title)}><State value={row.status}/><Facts items={[[t('البداية', 'Starts'), date(object(row.event).startsAt, locale)], [t('دقائق معتمدة', 'Approved minutes'), row.approvedMinutes], [t('ملاحظة المراجعة', 'Review note'), row.reviewNotes]]}/>
      {row.status === 'REGISTERED' ? <><Toggle testID={'volunteer-cancel-confirm-' + text(row.id)} label={t('أطلب إلغاء التسجيل', 'I request cancellation')} value={cancel === row.id} onChange={value => setCancel(value ? text(row.id) : '')}/><Button testID={'volunteer-cancel-' + text(row.id)} disabled={cancel !== row.id} busy={action.busy} kind="danger" label={t('إلغاء التسجيل', 'Cancel registration')} onPress={() => void action.run(() => communityApi.cancelVolunteer(text(row.id)), t('ألغي التسجيل.', 'Registration cancelled.')).then(result => {if (result) {setCancel(''); void data.refresh();}})}/></> : null}
    </Card>)}<EventHistory items={rows(data.data?.history)}/></Resource><Notice error={action.error} message={action.message}/></Card>;
}
function Engagement({active}: {active: boolean}) {
  const {t, locale} = useProduct(), data = useProductResource(signal => communityApi.requests(signal)), action = useProductAction();
  const [type, setType] = useState<'CONSULTATION' | 'MEETING'>('CONSULTATION'), [subject, setSubject] = useState(''), [description, setDescription] = useState(''), [requestedFor, setRequestedFor] = useState(''), [cancel, setCancel] = useState('');
  return <>{active ? <Card title={t('طلب استشارة أو لقاء', 'Request a consultation or meeting')}><Choices testID="engagement-type" label={t('نوع الطلب', 'Request type')} value={type} onChange={value => setType(value as typeof type)} options={[{value: 'CONSULTATION', label: t('استشارة', 'Consultation')}, {value: 'MEETING', label: t('لقاء', 'Meeting')}]}/><Field testID="engagement-subject" label={t('الموضوع', 'Subject')} value={subject} onChange={setSubject} maxLength={160}/><Field testID="engagement-description" label={t('التفاصيل', 'Details')} value={description} onChange={setDescription} multiline maxLength={5000}/><Field testID="engagement-date" label={t('الموعد المقترح مع المنطقة الزمنية (اختياري)', 'Proposed date with time zone (optional)')} placeholder="2026-12-15T15:00:00+03:00" value={requestedFor} onChange={setRequestedFor} maxLength={40}/><Button testID="engagement-create" busy={action.busy} disabled={subject.trim().length < 3 || description.trim().length < 3 || Boolean(requestedFor && !validDate(requestedFor))} label={t('إرسال الطلب', 'Submit request')} onPress={() => void action.run(() => communityApi.createRequest({type, subject: subject.trim(), description: description.trim(), ...(requestedFor ? {requestedFor: new Date(requestedFor).toISOString()} : {})}), t('تم إرسال الطلب.', 'Request submitted.')).then(result => {if (result) {setSubject(''); setDescription(''); setRequestedFor(''); void data.refresh();}})}/></Card> : null}<Notice error={action.error} message={action.message}/>
    <Resource {...data} empty={!data.data?.length} retry={() => void data.refresh()}>{data.data?.map(row => <Card key={text(row.id)} title={text(row.subject)}><State value={row.status}/><Paragraph>{text(row.description)}</Paragraph><Facts items={[[t('الموعد المقترح', 'Proposed date'), date(row.requestedFor, locale)], [t('الموعد المحدد', 'Scheduled date'), date(row.scheduledAt, locale)], [t('ملاحظات القرار', 'Decision notes'), row.decisionNotes]]}/>{['PENDING', 'UNDER_REVIEW', 'SCHEDULED'].includes(text(row.status)) ? <><Toggle testID={'engagement-cancel-confirm-' + text(row.id)} label={t('أطلب إلغاء الطلب', 'I request cancellation')} value={cancel === row.id} onChange={value => setCancel(value ? text(row.id) : '')}/><Button testID={'engagement-cancel-' + text(row.id)} kind="danger" disabled={cancel !== row.id} busy={action.busy} label={t('إلغاء الطلب', 'Cancel request')} onPress={() => void action.run(() => communityApi.cancelRequest(text(row.id)), t('ألغي الطلب.', 'Request cancelled.')).then(result => {if (result) {setCancel(''); void data.refresh();}})}/></> : null}</Card>)}</Resource></>;
}
export function validDate(value: string) {return /(?:Z|[+-]\d{2}:\d{2})$/.test(value) && Number.isFinite(Date.parse(value));}
