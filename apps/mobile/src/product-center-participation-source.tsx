import {useEffect, useRef, useState} from 'react';
import * as Crypto from 'expo-crypto';
import * as DocumentPicker from 'expo-document-picker';
import {File, Paths} from 'expo-file-system';
import {participationApi} from './product-center-participation-client';
import {CommandNotice, instant, useCenterCommand} from './product-center-command';
import {useProduct} from './product-context';
import {useProductAction} from './product-hooks';
import {date, integer, object, Row, rows, text} from './product-model';
import {sharePrivateBytes} from './product-native-files';
import {Facts, State} from './product-record-ui';
import {Button, Card, Choices, Field, Notice, Paragraph, Toggle} from './product-ui';

type Draft = Record<string, string>;
type Attachment = {filename: string; mimeType: string; base64: string};
export const sourceLabels: Array<[string, string, string]> = [['POLICY', 'سياسة المشاركة', 'Participation policy'], ['IDENTITY', 'هوية المشارك', 'Participant identity'], ['GUARDIAN', 'صلاحية ولي الأمر', 'Guardian authority'], ['MEDICAL', 'المصدر الطبي', 'Medical source']];
export const sourceUsable = (row: Row) => row.status === 'SIGNED' && !row.revoked && !row.integrityReason && typeof row.hash === 'string' && /^[a-f0-9]{64}$/.test(row.hash);
export function sourcesForSubject(sources: Row[], subject: Row, kind: string) {
  const service = object(subject.service);
  return sources.filter(row => {
    const p = object(row.payload);
    return sourceUsable(row) && row.kind === kind && row.organizationId === subject.organizationId && (kind === 'POLICY'
      ? p.serviceId === service.id && p.serviceType === service.type && p.activityCode === service.activityCode && ['ALL', subject.subjectId].includes(p.subjectId)
      : p.subjectType === subject.subjectType && p.subjectId === subject.subjectId);
  });
}
const required = (value: string | undefined, max = 1000) => {if (!value?.trim() || value.trim().length > max) throw new Error('استكمل حقول المصدر الأصلي. / Complete the original source fields.'); return value.trim();};
const oneOf = (value: string | undefined, allowed: string[]) => {if (!value || !allowed.includes(value)) throw new Error('اختر قيمة صريحة من المصدر. / Choose an explicit source value.'); return value;};
const day = (value: string | undefined) => {const result = required(value, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(result) || !Number.isFinite(Date.parse(result)) || new Date(result).toISOString().slice(0, 10) !== result) throw new Error('تاريخ الميلاد غير صالح. / Invalid date of birth.'); return result;};
export function compileParticipationSource(kind: string, draft: Draft, subject: Row, sources: Row[], verifiedAccount?: Row | null): Row {
  const service = object(subject.service), binding = {subjectType: subject.subjectType, subjectId: subject.subjectId};
  if (!['BOOKING_PARTICIPANT', 'TRAINING_ENROLLMENT'].includes(text(subject.subjectType)) || !subject.subjectId || !subject.organizationId || !service.id) throw new Error('اختر مشاركًا ونشاطًا من السجل الحالي. / Choose a current participant and activity.');
  if (kind === 'POLICY') {
    const effectiveFrom = instant(required(draft.effectiveFrom)), validUntil = instant(required(draft.validUntil));
    if (validUntil <= effectiveFrom) throw new Error('نهاية السياسة تلي بداية نفاذها. / Policy expiry must follow its effective time.');
    return {purpose: 'D01_POLICY_V1', serviceType: service.type, serviceId: service.id, subjectId: oneOf(draft.policyScope, ['SUBJECT', 'ALL']) === 'ALL' ? 'ALL' : subject.subjectId, activityCode: service.activityCode,
      effectiveFrom, validUntil, minimumAge: integer(draft.minimumAge ?? '', 0, 120), guardianBelowAge: integer(draft.guardianBelowAge ?? '', 0, 120),
      consentRequirement: oneOf(draft.consentRequirement, ['REQUIRED', 'NOT_APPLICABLE']), medicalRequirement: oneOf(draft.medicalRequirement, ['REQUIRED', 'NOT_APPLICABLE']),
      consentTextAr: required(draft.consentTextAr, 8000), consentTextEn: required(draft.consentTextEn, 8000), sourceAuthority: required(draft.sourceAuthority, 500), sourceReference: required(draft.sourceReference), sourceVersion: required(draft.sourceVersion, 100), sourceClause: required(draft.sourceClause), applicabilityReason: required(draft.applicabilityReason, 2000)};
  }
  const common = {issuerName: required(draft.issuerName, 500), sourceReference: required(draft.sourceReference), issuedAt: instant(required(draft.issuedAt)), validUntil: instant(required(draft.validUntil))};
  if (common.issuedAt > new Date().toISOString() || common.validUntil <= common.issuedAt) throw new Error('راجع وقت إصدار المصدر وانتهائه. / Review source issue and expiry times.');
  if (kind === 'IDENTITY') {
    const dateOfBirth = day(draft.dateOfBirth); if (dateOfBirth > common.issuedAt.slice(0, 10)) throw new Error('تاريخ الميلاد يلي إصدار الهوية. / Birth date follows the identity issue date.');
    const participantAccountId = subject.accountId || (draft.accountBinding === 'VERIFIED' ? verifiedAccount?.id : draft.accountBinding === 'UNBOUND' ? null : undefined);
    if (participantAccountId === undefined) throw new Error('حدد ربط الحساب الموثق أو عدم وجود ربط. / Choose a verified account binding or no account binding.');
    return {purpose: 'D01_IDENTITY_V1', ...binding, ...common, participantAccountId, fullName: required(draft.fullName, 160), dateOfBirth};
  }
  const identity = sourcesForSubject(sources, subject, 'IDENTITY').find(row => row.id === draft.identityDocumentId);
  if (!identity) throw new Error('اختر مصدر الهوية الموقع الحالي. / Choose the current signed identity source.');
  const validFrom = instant(required(draft.validFrom)); if (validFrom < common.issuedAt || validFrom >= common.validUntil) throw new Error('راجع فترة انطباق المصدر. / Review the source effective range.');
  const linked = {...binding, ...common, serviceType: service.type, serviceId: service.id, identityDocumentId: identity.id, identityDocumentHash: identity.hash, validFrom};
  if (kind === 'GUARDIAN') {
    if (!verifiedAccount?.id) throw new Error('تحقق من حساب ولي الأمر أولًا. / Verify the guardian account first.');
    return {purpose: 'D01_GUARDIAN_V1', ...linked, guardianAccountId: verifiedAccount.id, relationshipKind: oneOf(draft.relationshipKind, ['PARENT', 'LEGAL_GUARDIAN']), authorityScope: 'PARTICIPATION_CONSENT'};
  }
  if (kind !== 'MEDICAL' || draft.limitations === undefined || draft.limitations.length > 2000) throw new Error('سجل القيود الواردة في الأصل، أو اختر عدم وجود قيود. / Record original limitations or explicitly select none.');
  return {purpose: 'D01_MEDICAL_V1', ...linked, activityCode: service.activityCode, issuerReference: required(draft.issuerReference, 500), outcome: oneOf(draft.outcome, ['CLEARED_FOR_ACTIVITY', 'NOT_CLEARED', 'REQUIRES_REVIEW']), limitations: draft.limitations.trim()};
}
export function ParticipationSourceEditor({workspace, refresh}: {workspace: Row; refresh: () => void}) {
  const {t} = useProduct(), [kind, setKind] = useState(''), [subjectId, setSubjectId] = useState('');
  const subjects = rows(workspace.subjects), subject = subjects.find(row => row.subjectId === subjectId);
  return <Card title={t('إعداد مصدر موثق', 'Prepare a verified source')}><Choices testID="participation-source-kind" label={t('نوع المصدر', 'Source kind')} value={kind} options={sourceLabels.map(([value, ar, en]) => ({value, label: t(ar, en)}))} onChange={setKind}/>
    <Choices testID="participation-source-subject" label={t('المشارك والنشاط', 'Participant and activity')} value={subjectId} options={subjects.map(row => ({value: text(row.subjectId), label: text(row.participantName) + ' · ' + text(object(row.service).title)}))} onChange={setSubjectId}/>
    {kind && subject ? <SourceForm key={kind + subjectId} kind={kind} subject={subject} sources={rows(workspace.sources)} refresh={refresh}/> : null}</Card>;
}
function SourceForm({kind, subject, sources, refresh}: {kind: string; subject: Row; sources: Row[]; refresh: () => void}) {
  const {t, authKey, current, ensureCurrent} = useProduct(), command = useCenterCommand(refresh), auxiliary = useProductAction(), alive = useRef(true);
  const [requestId] = useState(() => Crypto.randomUUID()), [draft, setDraft] = useState<Draft>({}), [attachment, setAttachment] = useState<Attachment | null>(null), [confirmed, setConfirmed] = useState(false), [account, setAccount] = useState<Row | null>(null), [email, setEmail] = useState('');
  useEffect(() => {alive.current = true; return () => {alive.current = false;};}, []);
  const live = () => alive.current && current(authKey), disabled = command.disabled || auxiliary.busy;
  const change = (key: string, value: string) => {if (!disabled) {setDraft({...draft, [key]: value}); setConfirmed(false);}};
  const field = (key: string, ar: string, en: string, maxLength = 1000, multiline = false) => <Field key={key} testID={'participation-source-' + key} label={t(ar, en)} value={draft[key] ?? ''} onChange={value => change(key, value)} editable={!disabled} maxLength={maxLength} multiline={multiline}/>;
  const choose = (key: string, ar: string, en: string, options: Array<[string, string, string]>) => <Choices key={key} testID={'participation-source-' + key} label={t(ar, en)} value={draft[key] ?? ''} options={options.map(([value, a, e]) => ({value, label: t(a, e)}))} onChange={value => change(key, value)}/>;
  async function pick() {
    const file = await auxiliary.run(async () => {
      const selected = await DocumentPicker.getDocumentAsync({type: 'application/pdf', multiple: false, copyToCacheDirectory: true});
      if (selected.canceled || !selected.assets[0]) return null; const asset = selected.assets[0], source = new File(asset.uri);
      try {if (!live()) return null; if (!source.exists || source.size < 5 || source.size > 10_000_000 || !asset.name.toLowerCase().endsWith('.pdf') || /[\\/\u0000-\u001f]/.test(asset.name)) throw new Error('اختر الأصل PDF حتى 10 ميغابايت. / Choose the original PDF up to 10 MB.'); const bytes = await source.bytes(); if (new TextDecoder().decode(bytes.slice(0, 5)) !== '%PDF-') throw new Error('الملف ليس PDF. / The file is not a PDF.'); const base64 = await source.base64(); return live() ? {filename: asset.name, mimeType: 'application/pdf', base64} : null;} finally {if (asset.uri.startsWith(Paths.cache.uri) && source.exists) source.delete();}
    }, ''); if (file && live()) {setAttachment(file); setConfirmed(false);}
  }
  return <Card><Facts items={[[t('المشارك', 'Participant'), subject.participantName], [t('النشاط', 'Activity'), object(subject.service).title]]}/>
    {field('title', 'عنوان المصدر', 'Source title', 180)}
    {kind === 'POLICY' ? <>{choose('policyScope', 'انطباق السياسة', 'Policy scope', [['SUBJECT', 'هذا المشارك', 'This participant'], ['ALL', 'جميع المشاركين في هذا النشاط', 'All participants in this activity']])}
      {field('effectiveFrom', 'بداية النفاذ مع المنطقة الزمنية', 'Effective time including time zone')}{field('validUntil', 'نهاية النفاذ مع المنطقة الزمنية', 'Expiry including time zone')}{field('minimumAge', 'أقل عمر بحسب المصدر', 'Minimum age in the source', 3)}{field('guardianBelowAge', 'سن اشتراط ولي الأمر بحسب المصدر', 'Guardian age boundary in the source', 3)}
      {choose('consentRequirement', 'انطباق الموافقة', 'Consent applicability', [['REQUIRED', 'مطلوبة', 'Required'], ['NOT_APPLICABLE', 'لا تنطبق بحسب المصدر', 'Not applicable under the source']])}{choose('medicalRequirement', 'انطباق المصدر الطبي', 'Medical source applicability', [['REQUIRED', 'مطلوب', 'Required'], ['NOT_APPLICABLE', 'لا ينطبق بحسب المصدر', 'Not applicable under the source']])}
      {field('consentTextAr', 'نص الموافقة العربي الأصلي', 'Original Arabic consent wording', 8000, true)}{field('consentTextEn', 'نص الموافقة الإنجليزي الأصلي', 'Original English consent wording', 8000, true)}{field('sourceAuthority', 'جهة إصدار السياسة', 'Policy issuing authority', 500)}{field('sourceReference', 'مرجع الأصل', 'Original reference')}{field('sourceVersion', 'إصدار المصدر', 'Source edition', 100)}{field('sourceClause', 'البند المرجعي', 'Source clause')}{field('applicabilityReason', 'سبب الانطباق على النشاط', 'Reason this applies to the activity', 2000, true)}</> : <>
      {field('issuerName', 'الجهة المصدرة', 'Issuing authority', 500)}{field('sourceReference', 'مرجع الأصل', 'Original reference')}{field('issuedAt', 'وقت الإصدار مع المنطقة الزمنية', 'Issue time including time zone')}{field('validUntil', 'وقت الانتهاء مع المنطقة الزمنية', 'Expiry including time zone')}
      {kind === 'IDENTITY' ? <>{field('fullName', 'الاسم المطابق لمصدر الهوية', 'Name on the identity source', 160)}{field('dateOfBirth', 'الميلاد (YYYY-MM-DD)', 'Date of birth (YYYY-MM-DD)', 10)}{subject.accountId ? <Paragraph>{t('سيُربط المصدر بحساب المشارك الموجود في النشاط.', 'This source will bind the participant account already recorded for the activity.')}</Paragraph> : choose('accountBinding', 'ربط المشارك بالحساب', 'Participant account binding', [['VERIFIED', 'حساب موثق', 'Verified account'], ['UNBOUND', 'لا يوجد حساب مرتبط', 'No account binding']])}</> : <><Choices testID="participation-source-identityDocumentId" label={t('مصدر الهوية الموقع', 'Signed identity source')} value={draft.identityDocumentId ?? ''} options={sourcesForSubject(sources, subject, 'IDENTITY').map(row => ({value: text(row.id), label: text(row.referenceNumber) + ' · ' + text(row.title)}))} onChange={value => change('identityDocumentId', value)}/>{field('validFrom', 'بداية السريان مع المنطقة الزمنية', 'Valid from including time zone')}</>}
      {kind === 'GUARDIAN' ? choose('relationshipKind', 'صفة الولاية المثبتة', 'Evidenced guardian relationship', [['PARENT', 'والد أو والدة', 'Parent'], ['LEGAL_GUARDIAN', 'ولي قانوني', 'Legal guardian']]) : null}
      {kind === 'MEDICAL' ? <><Paragraph>{t('انقل نتيجة المختص من الأصل دون إضافة تشخيص أو اتخاذ قرار طبي.', 'Record the professional outcome from the original without adding diagnoses or making a clinical decision.')}</Paragraph>{field('issuerReference', 'مرجع المختص المهني', 'Professional issuer reference', 500)}{choose('outcome', 'النتيجة الواردة في الأصل', 'Outcome recorded in the original', [['CLEARED_FOR_ACTIVITY', 'مسموح له بالنشاط', 'Cleared for the activity'], ['NOT_CLEARED', 'غير مسموح له', 'Not cleared'], ['REQUIRES_REVIEW', 'تحتاج مراجعة', 'Requires review']])}{field('limitations', 'قيود النشاط المذكورة في الأصل', 'Activity limitations recorded in the source', 2000, true)}<Toggle testID="participation-source-no-limitations" label={t('الأصل لا يتضمن قيودًا', 'The original includes no limitations')} value={draft.limitations === ''} onChange={value => {if (value) change('limitations', ''); else {const next = {...draft}; delete next.limitations; setDraft(next); setConfirmed(false);}}} disabled={disabled}/></> : null}
    </>}
    {kind === 'GUARDIAN' || kind === 'IDENTITY' && !subject.accountId && draft.accountBinding === 'VERIFIED' ? <Card title={t('التحقق من الحساب', 'Verify account')}><Field testID="participation-source-email" label={t('البريد الكامل للحساب', 'Exact account email')} value={email} onChange={value => {setEmail(value); setAccount(null); setConfirmed(false);}} editable={!disabled} keyboard="email-address" maxLength={254}/><Button testID="participation-source-lookup" label={t('التحقق من الحساب', 'Verify account')} disabled={disabled || !email.trim()} onPress={() => void auxiliary.run(() => participationApi.account(text(subject.organizationId), email.trim()), '').then(result => {if (result && live()) setAccount(object(result.account));})}/>{account ? <Paragraph testID="participation-source-verified-account">{text(account.name)}</Paragraph> : null}</Card> : null}
    <Button testID="participation-source-pdf" label={attachment?.filename || t('إرفاق الأصل PDF', 'Attach original PDF')} disabled={disabled} kind="quiet" onPress={() => void pick()}/><Notice error={auxiliary.error}/>
    <Toggle testID="participation-source-confirm" label={t('نقلت بيانات الأصل وراجعت انطباقها', 'I transcribed the original and reviewed its applicability')} value={confirmed} onChange={setConfirmed} disabled={disabled}/><CommandNotice command={command} refresh={refresh} testID="participation-source"/>
    <Button testID="participation-source-save" label={t('حفظ المصدر للمراجعة المستقلة', 'Save source for independent review')} disabled={disabled || !confirmed || !attachment} busy={command.busy} onPress={() => void command.run(async () => {const payload = compileParticipationSource(kind, draft, subject, sources, account); await ensureCurrent(authKey); if (!live()) return; const saved = await participationApi.createSource({requestId, organizationId: subject.organizationId, kind, title: required(draft.title, 180), payload, attachment}); if (saved.organizationId !== subject.organizationId || saved.kind !== kind || object(saved.command).requestId !== requestId) throw new Error('تعذر التحقق من ربط المصدر المحفوظ. / Saved source binding could not be verified.');})}/>
  </Card>;
}
const sourceFieldLabels: Array<[string, string, string]> = [
  ['sourceAuthority', 'جهة السياسة', 'Policy authority'], ['sourceReference', 'مرجع المصدر', 'Source reference'], ['sourceVersion', 'إصدار المصدر', 'Source edition'], ['sourceClause', 'البند', 'Source clause'], ['applicabilityReason', 'سبب الانطباق', 'Applicability reason'], ['serviceType', 'نوع النشاط', 'Activity type'], ['activityCode', 'النشاط', 'Activity'], ['minimumAge', 'أقل عمر', 'Minimum age'], ['guardianBelowAge', 'حد عمر الولاية', 'Guardian age boundary'], ['consentRequirement', 'اشتراط الموافقة', 'Consent requirement'], ['medicalRequirement', 'اشتراط المصدر الطبي', 'Medical requirement'], ['fullName', 'اسم المشارك', 'Participant name'], ['dateOfBirth', 'تاريخ الميلاد', 'Date of birth'], ['issuerName', 'الجهة المصدرة', 'Issuer'], ['issuerReference', 'مرجع المختص', 'Professional reference'], ['relationshipKind', 'الولاية', 'Guardian relationship'], ['authorityScope', 'نطاق الولاية', 'Authority scope'], ['outcome', 'نتيجة الأصل', 'Original outcome'], ['limitations', 'قيود النشاط', 'Activity limitations'],
];
export function ParticipationSource({row, refresh}: {row: Row; refresh: () => void}) {
  const {t, locale, authKey, current, ensureCurrent} = useProduct(), command = useCenterCommand(refresh), download = useProductAction(), alive = useRef(true), [opened, setOpened] = useState(false), [reason, setReason] = useState(''), [confirmed, setConfirmed] = useState(false), p = object(row.payload), prefix = 'participation-source-' + text(row.id);
  useEffect(() => {alive.current = true; return () => {alive.current = false;};}, []); const live = () => alive.current && current(authKey);
  const actions = [['SUBMIT', 'إرسال للمراجعة', 'Submit for review'], ['APPROVE', 'اعتماد مستقل', 'Independent approval'], ['SIGN', 'توقيع إداري مستقل', 'Independent administrative signature'], ['REVOKE', 'سحب المصدر', 'Revoke source']].filter(([key]) => object(object(row.actions)[key!]).allowed === true);
  return <Card testID={prefix} title={text(row.title)}><State value={row.status}/><Facts items={[[t('المرجع', 'Reference'), row.referenceNumber], [t('الإصدار', 'Version'), row.version], [t('سبب تعذر التحقق', 'Integrity issue'), row.integrityReason]]}/><Button testID={prefix + '-open'} kind="quiet" label={opened ? t('إخفاء المصدر', 'Hide source') : t('قراءة المصدر وأصله', 'Read source and original')} onPress={() => setOpened(!opened)}/>
    {opened ? <><Facts items={sourceFieldLabels.map(([key, ar, en]) => [t(ar, en), p[key]])}/><Facts items={['effectiveFrom', 'issuedAt', 'validFrom', 'validUntil'].map(key => [t(key === 'validUntil' ? 'ينتهي' : key === 'issuedAt' ? 'صدر' : 'يبدأ السريان', key), p[key] ? date(p[key], locale) : null])}/>
      {p.consentTextAr ? <Paragraph>{text(p.consentTextAr)}</Paragraph> : null}{p.consentTextEn ? <Paragraph>{text(p.consentTextEn)}</Paragraph> : null}
      {rows(row.attachments).map(file => <Button key={text(file.id)} testID={prefix + '-pdf-' + text(file.id)} kind="quiet" label={t('فتح الأصل: ', 'Open original: ') + text(file.filename)} disabled={download.busy} onPress={() => void download.run(async () => {const bytes = await participationApi.attachment(text(row.id), text(file.id)); await ensureCurrent(authKey); if (live()) await sharePrivateBytes(new Uint8Array(bytes), 'pdf', live);}, '')}/>)}<Notice error={download.error}/>
      {actions.length ? <><Paragraph>{t('هذه مراجعة إدارية للمصدر. الموافقة على المشاركة تُراجع في ملف المشارك.', 'This is administrative source verification. Participation eligibility is reviewed in the participant case.')}</Paragraph><Field testID={prefix + '-reason'} label={t('سبب الإجراء ومرجعه', 'Action reason and reference')} value={reason} onChange={value => {setReason(value); setConfirmed(false);}} editable={!command.disabled} maxLength={1000}/><Toggle testID={prefix + '-confirm'} label={t('قرأت المصدر وأصله وأتحمل مسؤولية الإجراء المختار', 'I read the source and original and take responsibility for my selected action')} value={confirmed} onChange={setConfirmed} disabled={command.disabled}/><CommandNotice command={command} refresh={refresh} testID={prefix}/>{actions.map(([action, ar, en]) => <Button key={action} testID={prefix + '-' + action} label={t(ar!, en!)} kind={action === 'REVOKE' ? 'danger' : 'primary'} disabled={command.disabled || !confirmed || !reason.trim()} onPress={() => void command.run(() => participationApi.sourceAction(text(row.id), {requestId: Crypto.randomUUID(), expectedVersion: row.version, expectedHash: row.hash, action, reason: reason.trim()}))}/>)}</> : null}
    </> : null}</Card>;
}
