import {useState} from 'react';
import {Linking} from 'react-native';
import {productApi} from './product-client';
import {professionalApi, diveLogInput} from './product-professional-client';
import {useProduct} from './product-context';
import {useProductAction, useProductResource} from './product-hooks';
import {date, httpsUrl, object, roles, Row, rows, text} from './product-model';
import {sharePrivateJson} from './product-native-files';
import {Facts, FormField, RecordForm, State} from './product-record-ui';
import {Button, Card, Choices, Field, Notice, Paragraph, Resource, Toggle} from './product-ui';

export function ProfessionalProfile() {
  const data = useProductResource(signal => productApi.credentials(signal));
  return <Resource {...data} retry={() => void data.refresh()}>{data.data ? <ProfessionalSources credentials={data.data} saved={() => void data.refresh()}/> : null}</Resource>;
}
function ProfessionalSources({credentials, saved}: {credentials: Row[]; saved: () => void}) {
  const {profile, t, locale, authKey, ensureCurrent, refreshProfile} = useProduct(), action = useProductAction();
  const source = object(profile?.person.professional);
  const [license, setLicense] = useState(text(source.nationalLicenseCredentialId, ''));
  const [qualification, setQualification] = useState(text(source.qualificationCredentialId, ''));
  const [reference, setReference] = useState(text(source.eligibilityEvidenceReference, ''));
  const known = (value: string) => !value || credentials.some(item => item.id === value);
  const options = (value: string) => [{value: '', label: t('بدون ربط', 'No linked credential')}, ...(!known(value) ? [{value, label: t('مرجع محفوظ غير متاح حاليًا — راجعه قبل التغيير', 'Saved reference currently unavailable — review before changing')}] : []), ...credentials.map(item => ({value: text(item.id), label: [text(item.issuer), text(item.title)].join(' · ')}))];
  async function open(credential: Row, document: Row) {
    await action.run(async () => {const access = await productApi.credentialAccess(text(credential.id), text(document.id)); await ensureCurrent(authKey); await Linking.openURL(httpsUrl(access.url)); return true;}, '');
  }
  async function save() {
    const result = await action.run(async () => {
      if (!known(license) || !known(qualification)) throw new Error(t('راجع المرجع غير المتاح أو أزل ربطه قبل الحفظ.', 'Review or unlink the unavailable reference before saving.'));
      await productApi.updateProfile({nationalLicenseCredentialId: license || null, qualificationCredentialId: qualification || null, eligibilityEvidenceReference: reference.trim() || null});
      await refreshProfile(); return true;
    }, t('حُفظت مراجع الأدلة.', 'Evidence references saved.'));
    if (result) saved();
  }
  const selected = credentials.filter(item => item.id === license || item.id === qualification);
  return <><Card testID="professional-sources" title={t('الملف المهني ومصادره', 'Professional profile and sources')}>
    <Facts items={[[t('العنوان المهني', 'Headline'), source.headline], [t('النبذة', 'Biography'), source.bio], [t('المنطقة', 'Region'), source.regionCode]]}/>
    <Choices testID="professional-license" label={t('دليل الرخصة الوطنية', 'National license evidence')} value={license} onChange={setLicense} options={options(license)}/>
    <Choices testID="professional-qualification" label={t('دليل المؤهل', 'Qualification evidence')} value={qualification} onChange={setQualification} options={options(qualification)}/>
    <Field testID="professional-eligibility-reference" label={t('مرجع دليل الأهلية', 'Eligibility evidence reference')} value={reference} onChange={setReference} maxLength={500}/>
    <Paragraph muted>{t('الربط يحدد مصدر الدليل؛ حالة مراجعة الوثيقة وصلاحيتها تبقى كما هي.', 'Linking identifies the evidence source. Its review and expiry status remain unchanged.')}</Paragraph>
    {!known(license) || !known(qualification) ? <Notice testID="professional-source-unavailable" error={t('راجع المرجع غير المتاح أو أزل ربطه قبل الحفظ.', 'Review or unlink the unavailable reference before saving.')}/> : null}
    <Notice error={action.error} message={action.message}/><Button testID="professional-save" busy={action.busy} disabled={!known(license) || !known(qualification)} label={t('حفظ مراجع الأدلة', 'Save evidence references')} onPress={() => void save()}/>
  </Card>{selected.map(item => <Card key={text(item.id)} testID={'professional-credential-' + text(item.id)} title={text(item.title)}>
    <Facts items={[[t('الجهة المانحة', 'Issuer'), item.issuer], [t('الرقم', 'Credential number'), item.credentialNumber], [t('الإصدار', 'Issued'), date(item.issuedAt, locale)], [t('الانتهاء', 'Expires'), date(item.expiresAt, locale)]]}/><State value={item.verificationStatus}/>
    {rows(item.documents).map(document => <Button key={text(document.id)} testID={'professional-document-' + text(document.id)} kind="quiet" busy={action.busy} label={t('عرض الدليل: ', 'View evidence: ') + text(document.originalName)} onPress={() => void open(item, document)}/>)}
  </Card>)}</>;
}

const diveFields: FormField[] = [
  {key: 'siteName', ar: 'موقع الغوص', en: 'Dive site', required: true, maxLength: 200}, {key: 'diveDate', ar: 'تاريخ الغوص YYYY-MM-DD', en: 'Dive date YYYY-MM-DD', required: true, maxLength: 10},
  {key: 'maxDepthM', ar: 'أقصى عمق بالمتر', en: 'Maximum depth in meters', required: true, keyboard: 'decimal-pad', maxLength: 8}, {key: 'durationMin', ar: 'المدة بالدقائق', en: 'Duration in minutes', required: true, keyboard: 'numeric', maxLength: 3},
  {key: 'regionCode', ar: 'المنطقة', en: 'Region', maxLength: 80}, {key: 'buddyName', ar: 'الزميل', en: 'Buddy', maxLength: 200}, {key: 'instructorName', ar: 'المدرب', en: 'Instructor', maxLength: 200}, {key: 'notes', ar: 'الملاحظات', en: 'Notes', multiline: true, maxLength: 2000},
];
export function DiveLogs() {
  const {profile, t} = useProduct();
  const reviewAllowed = roles(profile).some(role => ['ADMIN', 'REVIEWER', 'INSTRUCTOR'].includes(role));
  const [mode, setMode] = useState('MINE');
  return <>{reviewAllowed ? <Choices testID="dive-log-mode" label={t('سجل الغوص', 'Dive log')} value={mode} onChange={setMode} options={[{value: 'MINE', label: t('سجلي', 'My dives')}, {value: 'REVIEW', label: t('المراجعة المخولة', 'Authorized review')}]} /> : null}
    <DiveLogRecords key={mode} review={reviewAllowed && mode === 'REVIEW'}/></>;
}
function DiveLogRecords({review}: {review: boolean}) {
  const {profile, t, authKey, current} = useProduct(), action = useProductAction();
  const data = useProductResource(signal => review ? professionalApi.pendingDiveLogs(signal) : professionalApi.diveLogs(signal), [review]);
  const [creating, setCreating] = useState(false);
  const records = rows(data.data);
  return <><Paragraph muted>{review ? t('تعرض القائمة حتى 100 مسودة ضمن نطاقك الحالي. لا يمكنك مراجعة سجلك الخاص.', 'The queue shows up to 100 drafts within your current scope. You cannot review your own log.') : t('السجل يحفظ الغوصات وحالتها ومصدرها. إضافة غوصة تتركها مسودة حتى المراجعة المستقلة.', 'Your log retains recorded dives, their status and source. A new dive remains a draft until independent review.')}</Paragraph>
    <Resource {...data} retry={() => void data.refresh()}>
      {!records.length ? <Paragraph testID="dive-log-empty">{t('لا توجد غوصات لعرضها.', 'There are no dives to show.')}</Paragraph> : null}
      {records.map(item => <DiveLogRecord key={text(item.id)} item={item} review={review && typeof item.accountId === 'string' && item.accountId !== profile?.id} saved={() => void data.refresh()}/>)}
      {!review ? <><Button testID="dive-log-create" label={creating ? t('إغلاق نموذج الإضافة', 'Close new dive form') : t('إضافة غوصة', 'Add a dive')} onPress={() => setCreating(!creating)}/>
        {creating ? <><Paragraph muted>{t('أدخل تاريخًا ميلاديًا صحيحًا؛ العمق أكبر من صفر وحتى 150 مترًا، والمدة من 1 إلى 600 دقيقة كاملة.', 'Use a valid Gregorian date, depth over zero and at most 150 meters, and duration of 1–600 whole minutes.')}</Paragraph><RecordForm title={t('غوصة جديدة', 'New dive')} testID="dive-log-new" fields={diveFields} save={body => professionalApi.createDiveLog(diveLogInput(body))} onSaved={() => {setCreating(false); void data.refresh();}}/></> : null}
        <Button testID="dive-log-export" kind="quiet" busy={action.busy} disabled={!records.length} label={t('تصدير ومشاركة سجلي', 'Export and share my log')} onPress={() => void action.run(async () => {const logs = await professionalApi.diveLogs(); await sharePrivateJson({scope: 'MY_DIVE_LOGS', exportedAt: new Date().toISOString(), records: logs}, () => current(authKey)); return true;}, t('جُهّز السجل للمشاركة.', 'Your log is ready to share.'))}/><Notice error={action.error} message={action.message}/></> : null}
    </Resource></>;
}
function DiveLogRecord({item, review, saved}: {item: Row; review: boolean; saved: () => void}) {
  const {t, locale} = useProduct(), action = useProductAction();
  const [decision, setDecision] = useState('VERIFIED'), [reason, setReason] = useState(''), [confirmed, setConfirmed] = useState(false);
  const trip = object(item.sourceTrip), participant = object(item.sourceParticipant), account = object(item.account), person = object(account.person);
  return <Card testID={'dive-log-' + text(item.id)} title={text(item.siteName)}><State value={item.status}/>
    <Facts items={[[t('التاريخ', 'Date'), date(item.diveDate, locale)], [t('أقصى عمق بالمتر', 'Maximum depth in meters'), item.maxDepthM], [t('المدة بالدقائق', 'Duration in minutes'), item.durationMin], [t('المنطقة', 'Region'), item.regionCode], [t('الزميل', 'Buddy'), item.buddyName], [t('المدرب', 'Instructor'), item.instructorName], [t('الملاحظات والمراجعة', 'Notes and review'), item.notes], [t('تاريخ التوثيق', 'Verified'), date(item.verifiedAt, locale)], [t('مصدر الرحلة', 'Source trip'), trip.title ?? item.sourceTripId], [t('مرجع المشارك', 'Participant reference'), participant.fullName ?? item.sourceParticipantId], [t('مؤهل المشارك', 'Participant credential'), participant.certificationTitle], [t('أهلية المشارك', 'Participant eligibility'), participant.eligibilityStatus], [t('صاحب السجل', 'Log owner'), [person.firstName, person.lastName].filter(Boolean).join(' ')]]}/>
    {review && item.status === 'DRAFT' ? <><Choices testID={'dive-review-status-' + text(item.id)} label={t('قرار المراجعة', 'Review decision')} value={decision} onChange={value => {setDecision(value); setConfirmed(false);}} options={[{value: 'VERIFIED', label: t('توثيق', 'Verify')}, {value: 'REJECTED', label: t('رفض', 'Reject')}]}/>
      <Field testID={'dive-review-reason-' + text(item.id)} label={t('سبب القرار (مطلوب عند الرفض)', 'Decision reason (required for rejection)')} value={reason} onChange={value => {setReason(value); setConfirmed(false);}} multiline maxLength={2000}/>
      <Toggle testID={'dive-review-confirm-' + text(item.id)} label={t('راجعت السجل وأؤكد قراري ضمن صلاحيتي', 'I reviewed this log and confirm my authorized decision')} value={confirmed} onChange={setConfirmed}/>
      <Button testID={'dive-review-save-' + text(item.id)} busy={action.busy} disabled={!confirmed || (decision === 'REJECTED' && !reason.trim())} label={t('حفظ قرار المراجعة', 'Save review decision')} onPress={() => void action.run(() => professionalApi.reviewDiveLog(text(item.id), decision as 'VERIFIED' | 'REJECTED', reason.trim()), t('حُفظ قرار المراجعة.', 'Review decision saved.')).then(result => {if (result) saved();})}/><Notice error={action.error} message={action.message}/></> : null}
  </Card>;
}
