import {useRef, useState} from 'react';
import {randomUUID} from 'expo-crypto';
import {productApi} from './product-client';
import {useProduct} from './product-context';
import {useProductAction, useProductResource} from './product-hooks';
import {date, object, rows, Row, text} from './product-model';
import {Facts, State} from './product-record-ui';
import {AcademyProfessionalLearning} from './product-academy-learning';
import {Button, Card, Choices, Field, Notice, Paragraph, Resource, Toggle} from './product-ui';

export function ProfessionalTraining() {
  const {t} = useProduct(), [tab, setTab] = useState('assignments'), [selected, setSelected] = useState('');
  return <><Choices testID="professional-tab" label={t('عملي كمدرب', 'My instructor work')} value={tab} onChange={value => {setTab(value); setSelected('');}} options={[{value: 'assignments', label: t('الدورات والخطط', 'Courses and plans')}, {value: 'schedule', label: t('الجدول والحضور', 'Schedule and attendance')}, {value: 'skills', label: t('تقييم المهارات', 'Skill assessments')}, {value: 'certificates', label: t('توصيات الشهادات', 'Certificate recommendations')}]}/>
    {selected ? <><Button testID="plan-back" kind="quiet" label={t('العودة للدورات', 'Back to courses')} onPress={() => setSelected('')}/><Plan enrollmentId={selected}/></> : <ProfessionalList key={tab} section={tab as 'assignments' | 'schedule' | 'skills' | 'certificates'} select={setSelected}/>}
  </>;
}
function ProfessionalList({section, select}: {section: 'assignments' | 'schedule' | 'skills' | 'certificates'; select: (id: string) => void}) {
  const {t, locale} = useProduct(), data = useProductResource(signal => productApi.professional(section, signal), [section]), action = useProductAction();
  const [confirm, setConfirm] = useState('');
  function save(operation: () => Promise<unknown>) {void action.run(async () => {await operation(); return true;}, t('تم حفظ الإجراء.', 'Action saved.')).then(result => {if (result) {setConfirm(''); void data.refresh();}});}
  return <><Notice error={action.error} message={action.message}/><Resource {...data} empty={!rows(data.data).length} retry={() => void data.refresh()}>{rows(data.data).map(row => {
    const key = text(row.id ?? row.enrollmentId ?? row.trainingRecordId), student = object(row.student), readiness = object(row.completionReadiness), certificate = object(row.certificate);
    return <Card key={key} title={text(row.courseCode)}><Facts items={[[t('المتدرب', 'Student'), student.displayName], [t('المهارة', 'Skill'), row.name], [t('المرحلة', 'Stage'), row.stageType], [t('الموعد', 'Schedule'), row.startsAt ? date(row.startsAt, locale) : null], [t('التقدم', 'Progress'), object(row.record).progressPercent]]}/><State value={row.status ?? certificate.status}/>
      {section === 'assignments' ? <Button testID={'professional-plan-' + key} label={t('الخطة والمعايير والإتمام', 'Plan, standards and completion')} onPress={() => select(text(row.enrollmentId))}/> : null}
      {section === 'skills' && row.canAssess === true ? <><Toggle testID={'skill-reviewed-' + key} label={t('راجعت دليل المهارة لهذا المتدرب', 'I reviewed this student’s skill evidence')} value={confirm === key} onChange={value => setConfirm(value ? key : '')}/>{(['IN_PROGRESS', 'COMPETENT', 'NEEDS_REVIEW'] as const).map(status => <Button key={status} testID={'skill-' + status + '-' + key} kind={status === 'COMPETENT' ? 'primary' : 'quiet'} busy={action.busy} disabled={confirm !== key} label={status === 'COMPETENT' ? t('توثيق الإتقان', 'Record competence') : status === 'IN_PROGRESS' ? t('قيد التقييم', 'In progress') : t('يحتاج مراجعة', 'Needs review')} onPress={() => save(() => productApi.assessSkill(text(row.id), status))}/>)}</> : null}
      {section === 'schedule' ? <><Facts items={[[t('حضور المدرب', 'Instructor attendance'), object(row.attendance).instructorCheckedIn ? t('مسجل', 'Recorded') : t('غير مسجل', 'Not recorded')], [t('حضور المتدرب', 'Student attendance'), object(row.attendance).studentCheckedIn ? t('مسجل', 'Recorded') : t('غير مسجل', 'Not recorded')]]}/>{(Array.isArray(row.actions) ? row.actions : []).filter(value => ['OPEN', 'INSTRUCTOR_CHECK_IN'].includes(String(value))).map(value => <Button key={String(value)} testID={'attendance-' + String(value) + '-' + key} busy={action.busy} label={value === 'OPEN' ? t('فتح الحضور', 'Open check-in') : t('تسجيل حضوري كمدرب', 'Record my instructor attendance')} onPress={() => save(() => productApi.attendance(text(row.id), String(value), text(row.updatedAt)))}/>)}</> : null}
      {section === 'certificates' ? <><Paragraph>{t('التوصية تخضع لمراجعة مستقلة. لا تصدر هذه الخطوة شهادة جهة خارجية.', 'Recommendations require independent review. This step does not issue an external agency certificate.')}</Paragraph>{Array.isArray(readiness.reasonCodes) ? readiness.reasonCodes.map(value => <Paragraph key={String(value)}>{String(value)}</Paragraph>) : null}
        {row.readyForRecommendation === true ? <><Toggle testID={'certificate-ready-' + key} label={t('راجعت السجل والأدلة وأوصي بالنتيجة الداخلية', 'I reviewed the record and evidence and recommend the internal result')} value={confirm === key} onChange={value => setConfirm(value ? key : '')}/><Button testID={'certificate-recommend-' + key} busy={action.busy} disabled={confirm !== key} label={t('إرسال توصية للمراجعة', 'Send recommendation for review')} onPress={() => save(() => productApi.recommendCertificate(text(row.trainingRecordId)))}/></> : null}</> : null}
    </Card>;
  })}</Resource></>;
}
function Plan({enrollmentId}: {enrollmentId: string}) {
  const {t} = useProduct(), data = useProductResource(async signal => ({plan: await productApi.professionalPlan(enrollmentId, signal), standards: await productApi.standardOptions(enrollmentId, signal)}), [enrollmentId]), action = useProductAction();
  const [stageId, setStageId] = useState(''), [stageType, setStageType] = useState(''), [mode, setMode] = useState('THEORY'), [skillCode, setSkillCode] = useState(''), [name, setName] = useState(''), [reason, setReason] = useState(''), [reviewed, setReviewed] = useState(false);
  const command = useRef<{fingerprint: string; requestId: string} | null>(null), plan = object(data.data?.plan), record = object(plan.record), stages = rows(plan.stages);
  const revision = record.updatedAt ?? plan.updatedAt;
  async function add() {
    const body = {expectedUpdatedAt: revision, reason: reason.trim(), name: name.trim(), skillCode: skillCode.trim(), ...(stageId ? {stageId} : {stageType: stageType.trim(), deliveryMode: mode})};
    const fingerprint = JSON.stringify(body); if (command.current?.fingerprint !== fingerprint) command.current = {fingerprint, requestId: randomUUID()};
    const result = await action.run(() => productApi.addPlanSkill(enrollmentId, {...body, requestId: command.current!.requestId}), t('حُفظت المهارة في الخطة.', 'Skill added to the plan.'));
    if (result) {setName(''); setSkillCode(''); setReason(''); setReviewed(false); void data.refresh();}
  }
  return <Resource {...data} retry={() => void data.refresh()}><Card title={text(plan.courseCode)}><State value={plan.enrollmentStatus}/><Facts items={[[t('التقدم من المهارات', 'Skill progress'), text(record.progressPercent, '0') + '%']]}/>
    {stages.map(stage => <Card key={text(stage.id)} title={text(stage.stageType)}><Paragraph>{text(stage.deliveryMode)}</Paragraph>{rows(stage.skills).map(skill => <Card key={text(skill.id)} title={text(skill.name)}><State value={skill.status}/></Card>)}</Card>)}
    {Array.isArray(plan.completionReasons) ? plan.completionReasons.map(value => <Paragraph key={String(value)}>{String(value)}</Paragraph>) : null}
  </Card>
    <Standards key={text(data.data?.standards.updatedAt, enrollmentId)} enrollmentId={enrollmentId} data={object(data.data?.standards)} refresh={() => void data.refresh()}/>
    <AcademyProfessionalLearning enrollmentId={enrollmentId}/>
    <Notice error={action.error} message={action.message}/>
    {plan.canEdit === true ? <Card title={t('إضافة مهارة للخطة', 'Add a plan skill')}>
      <Choices testID="plan-stage" label={t('المرحلة', 'Stage')} value={stageId} onChange={setStageId} options={[{value: '', label: t('مرحلة جديدة', 'New stage')}, ...stages.map(stage => ({value: text(stage.id), label: text(stage.stageType)}))]}/>
      {!stageId ? <><Field testID="plan-stage-name" label={t('اسم المرحلة', 'Stage name')} value={stageType} onChange={setStageType} maxLength={80}/><Choices testID="plan-mode" label={t('طريقة التدريب', 'Delivery mode')} value={mode} onChange={setMode} options={[{value: 'THEORY', label: t('نظري', 'Theory')}, {value: 'PRACTICAL', label: t('عملي', 'Practical')}, {value: 'ONLINE', label: t('إلكتروني', 'Online')}, {value: 'BLENDED', label: t('مدمج', 'Blended')}]}/></> : null}
      <Field testID="plan-skill-code" label={t('رمز المهارة', 'Skill code')} value={skillCode} onChange={setSkillCode} maxLength={80}/><Field testID="plan-skill-name" label={t('اسم المهارة', 'Skill name')} value={name} onChange={setName} maxLength={200}/>
      <Field testID="plan-reason" label={t('ملاحظة الخطة', 'Plan note')} value={reason} onChange={setReason} multiline maxLength={1000}/>
      <Button testID="plan-add-skill" busy={action.busy} disabled={!name.trim() || !skillCode.trim() || !reason.trim() || (!stageId && !stageType.trim())} label={t('حفظ المهارة', 'Save skill')} onPress={() => void add()}/>
    </Card> : null}
    {plan.canComplete === true ? <Card title={t('إتمام السجل التدريبي', 'Complete training record')}><Paragraph>{t('إتمام السجل لا يصدر شهادة. التوصية والمراجعة المستقلة خطوتان منفصلتان.', 'Completing the record does not issue a certificate. Recommendation and independent review are separate steps.')}</Paragraph><Field testID="plan-complete-reason" label={t('ملاحظات الإتمام', 'Completion note')} value={reason} onChange={setReason} multiline maxLength={1000}/><Toggle testID="plan-complete-reviewed" label={t('راجعت المهارات الموقعة والجلسات المكتملة', 'I reviewed signed-off skills and completed sessions')} value={reviewed} onChange={setReviewed}/><Button testID="plan-complete" busy={action.busy} disabled={!reviewed || !reason.trim()} label={t('إتمام السجل', 'Complete record')} onPress={() => void action.run(() => productApi.completeTraining(enrollmentId, {expectedUpdatedAt: revision, reason, reviewed: true}), t('أُتم السجل وفق قرار الخادم.', 'The server completed the record.')).then(result => {if (result) void data.refresh();})}/></Card> : null}
  </Resource>;
}
function Standards({data, enrollmentId, refresh}: {data: Row; enrollmentId: string; refresh: () => void}) {
  const {t} = useProduct(), action = useProductAction(), [profileId, setProfile] = useState(''), [environment, setEnvironment] = useState(''), [depth, setDepth] = useState(''), [reason, setReason] = useState(''), [reviewed, setReviewed] = useState(false);
  const profiles = rows(data.profiles), selected = profiles.find(row => row.id === profileId), profile = object(selected?.profile), requirements = object(profile.requirements), binding = object(data.binding);
  if (data.binding) return <Card title={t('معايير المنظمة المرتبطة', 'Bound agency standards')}><Facts items={[[t('المنظمة', 'Agency'), binding.agencyCode], [t('البرنامج', 'Program'), binding.programCode], [t('المستوى', 'Level'), binding.level], [t('الإصدار', 'Edition'), binding.edition]]}/><Paragraph muted>{t('الإصدار مثبت لهذه الدورة؛ لا يتغير تلقائيًا ولا يتجاوز المتطلبات السعودية.', 'This edition is fixed for the course. It does not change automatically or override Saudi requirements.')}</Paragraph></Card>;
  if (data.canSelect !== true || !profiles.length) return <Card><Paragraph>{t('لم يُربط إصدار معتمد متاح لهذه الدورة. يحتاج بدء التدريب أو استكماله إلى معالجة متطلبات المصدر والتأهيل.', 'No available approved edition is bound to this course. Source and qualification requirements must be resolved before training begins or completes.')}</Paragraph></Card>;
  return <Card title={t('ربط معايير برنامج التدريب', 'Bind a training standard')}><Choices testID="standard-profile" label={t('المنظمة والبرنامج والإصدار', 'Agency, program and edition')} value={profileId} onChange={value => {setProfile(value); setEnvironment(''); setDepth(''); setReviewed(false);}} options={profiles.map(row => {const item = object(row.profile); return {value: text(row.id), label: [item.agencyCode, item.programCode, item.level, item.edition].map(value => text(value)).join(' · ')};})}/>
    {selected ? <><Facts items={[[t('الحد الأدنى للعمر', 'Minimum age'), requirements.minimumAge], [t('الجلسات المطلوبة', 'Required sessions'), requirements.minimumCompletedSessions], [t('غوصات المياه المفتوحة', 'Open-water dives'), requirements.minimumOpenWaterDives], [t('دقائق المياه المفتوحة', 'Open-water minutes'), requirements.minimumOpenWaterMinutes]]}/><Paragraph>{t('المهارات: ', 'Skills: ') + (Array.isArray(requirements.requiredSkillCodes) ? requirements.requiredSkillCodes.join('، ') : '—')}</Paragraph><Paragraph>{t('النماذج: ', 'Forms: ') + (Array.isArray(requirements.requiredFormCodes) ? requirements.requiredFormCodes.join('، ') : '—')}</Paragraph>
      <Choices testID="standard-environment" label={t('بيئة التدريب', 'Training environment')} value={environment} onChange={setEnvironment} options={[...new Set(rows(requirements.supervision).map(row => text(row.environment)))].map(value => ({value, label: ({POOL: t('مسبح', 'Pool'), CONFINED_WATER: t('مياه محصورة', 'Confined water'), OPEN_WATER: t('مياه مفتوحة', 'Open water')} as Record<string, string>)[value] ?? value}))}/>
      <Field testID="standard-depth" label={t('أقصى عمق مخطط بالمتر', 'Planned maximum depth in metres')} value={depth} onChange={setDepth} keyboard="decimal-pad" maxLength={8}/>
      <Field testID="standard-reason" label={t('سبب اختيار الإصدار', 'Reason for choosing this edition')} value={reason} onChange={setReason} multiline maxLength={1000}/>
      <Toggle testID="standard-reviewed" label={t('راجعت البرنامج وحدود الإشراف والإصدار الثابت', 'I reviewed the program, supervision limits and fixed edition')} value={reviewed} onChange={setReviewed}/>
      <Notice error={action.error} message={action.message}/><Button testID="standard-bind" busy={action.busy} disabled={!reviewed || !environment || !depth.trim() || !Number.isFinite(Number(depth)) || Number(depth) < 0 || Number(depth) > 200 || reason.trim().length < 5} label={t('ربط الإصدار بالدورة', 'Bind edition to course')} onPress={() => void action.run(() => productApi.bindStandard(enrollmentId, {profileId, environment, plannedMaximumDepthMetres: Number(depth), expectedUpdatedAt: data.updatedAt, reason}), t('تم ربط الإصدار وفق التحقق من الخادم.', 'Edition bound after server validation.')).then(result => {if (result) refresh();})}/>
    </> : null}
  </Card>;
}
