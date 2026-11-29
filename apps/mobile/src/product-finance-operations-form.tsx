import {ReactNode, useEffect, useRef, useState} from 'react';
import * as DocumentPicker from 'expo-document-picker';
import {File, Paths} from 'expo-file-system';
import {useProduct} from './product-context';
import {useProductAction} from './product-hooks';
import {Row} from './product-model';
import {SessionChangedError} from './session';
import {Button, Card, Choices, Field, Notice, Paragraph, Toggle} from './product-ui';

export type FinanceField = {name: string; label: string; value?: string; options?: Array<{value: string; label: string}>; optional?: boolean; multiline?: boolean; maxLength?: number; keyboard?: 'default' | 'decimal-pad'};
export function financeReference(value = '') {const result = value.trim(); if (!result || result.length > 200 || /[\u0000-\u001f\u007f]/.test(result)) throw new Error('تحقق من المرجع. / Check the reference.'); return result;}
export function financeNote(value = '') {const result = value.trim(); if (result.length < 5 || result.length > 1000) throw new Error('اكتب سببًا واضحًا بين ٥ و١٠٠٠ حرف. / Explain the decision in 5–1000 characters.'); return result;}
/** Explicit timezone and Gregorian date; financial timestamps must never be silently normalized. */
export function financeTime(value = '', past = true) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:Z|[+-]\d{2}:\d{2})$/.test(value)) throw new Error('أدخل التاريخ والوقت والمنطقة الزمنية مثل 2026-11-28T12:30:00+03:00. / Include the date, time and time zone, e.g. 2026-11-28T12:30:00+03:00.');
  const [year, month, day, hour, minute, second] = value.slice(0, 19).split(/[-T:]/).map(Number) as [number, number, number, number, number, number], calendar = new Date(Date.UTC(year, month - 1, day));
  const offset = value.endsWith('Z') ? null : value.slice(-6), milliseconds = Date.parse(value);
  if (calendar.getUTCFullYear() !== year || calendar.getUTCMonth() !== month - 1 || calendar.getUTCDate() !== day || hour > 23 || minute > 59 || second > 59 || (offset && (Number(offset.slice(1, 3)) > 14 || Number(offset.slice(4)) > 59 || Number(offset.slice(1, 3)) === 14 && Number(offset.slice(4)) !== 0)) || !Number.isFinite(milliseconds) || past && milliseconds > Date.now()) throw new Error('تحقق من التاريخ والوقت. / Check the date and time.');
  return value;
}
async function originalPdf(current: () => boolean) {
  const assertCurrent = () => {if (!current()) throw new SessionChangedError();}; assertCurrent();
  const selection = await DocumentPicker.getDocumentAsync({type: 'application/pdf', multiple: false, copyToCacheDirectory: true});
  if (selection.canceled || !selection.assets[0]) return null;
  const asset = selection.assets[0], file = new File(asset.uri);
  try {
    assertCurrent();
    if (!file.exists || file.size < 5 || file.size > 5 * 1024 * 1024 || asset.mimeType && asset.mimeType !== 'application/pdf') throw new Error('أرفق PDF أصليًا حتى ٥ ميغابايت. / Attach an original PDF up to 5 MB.');
    const bytes = await file.bytes(); assertCurrent();
    if (String.fromCharCode(...bytes.slice(0, 5)) !== '%PDF-') throw new Error('محتوى الملف ليس PDF. / File content is not PDF.');
    const base64 = await file.base64(); assertCurrent(); return {name: asset.name, base64};
  } finally {if (asset.uri.startsWith(Paths.cache.uri) && file.exists) file.delete();}
}
/** One explicit attempt; network failure is not authority to replay a financial action. */
export function FinanceForm({testID, title, fields = [], label, build, submit, reload, after, pdf, children}: {
  testID: string; title?: string; fields?: FinanceField[]; label: string;
  build: (values: Record<string, string>, documentBase64: string | null) => Row;
  submit: (body: Row) => Promise<Row>; reload?: () => void; after?: (result: Row, body: Row) => void;
  pdf?: (values: Record<string, string>) => boolean; children?: ReactNode;
}) {
  const {t, current, authKey} = useProduct(), action = useProductAction(), pickerAction = useProductAction();
  const mounted = useRef(true); useEffect(() => {mounted.current = true; return () => {mounted.current = false;};}, []);
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(fields.map(field => [field.name, field.value ?? ''])));
  const [confirmed, setConfirmed] = useState(false), [attempted, setAttempted] = useState(false), [error, setError] = useState('');
  const [document, setDocument] = useState<{name: string; base64: string} | null>(null);
  const needsPdf = pdf?.(values) === true;
  const alive = () => mounted.current && current(authKey);
  const update = (name: string, value: string) => {if (!attempted) {setValues({...values, [name]: value}); setConfirmed(false); setError('');}};
  async function pick() {
    setConfirmed(false); setDocument(null);
    const result = await pickerAction.run(() => originalPdf(alive), '');
    if (alive() && result) setDocument(result);
  }
  async function save() {
    if (attempted || action.busy || !confirmed || needsPdf && !document) return;
    let body: Row;
    try {for (const field of fields) if (!field.optional && !values[field.name]?.trim()) throw new Error(t('أكمل الحقول المطلوبة.', 'Complete the required fields.')); body = build(values, needsPdf ? document!.base64 : null);}
    catch (issue) {setError(issue instanceof Error ? issue.message : t('تحقق من البيانات.', 'Check the details.')); return;}
    setError(''); setAttempted(true); setConfirmed(false);
    const result = await action.run(() => submit(body), '');
    if (!alive()) return;
    setDocument(null);
    if (result !== undefined) {after?.(result, body); reload?.();}
  }
  return <Card testID={testID} title={title}>{children}{fields.map(field => field.options ? <Choices key={field.name} testID={testID + '-' + field.name} label={field.label} value={values[field.name] ?? ''} onChange={value => update(field.name, value)} options={field.options}/> : <Field key={field.name} testID={testID + '-' + field.name} label={field.label} value={values[field.name] ?? ''} onChange={value => update(field.name, value)} editable={!attempted} multiline={field.multiline} maxLength={field.maxLength ?? 200} keyboard={field.keyboard}/>)}
    {needsPdf && !attempted ? <><Button testID={testID + '-document'} kind="quiet" label={t('اختيار أصل الإثبات PDF', 'Choose original PDF evidence')} busy={pickerAction.busy} onPress={() => void pick()}/>{document ? <Paragraph>{document.name}</Paragraph> : null}</> : null}
    <Notice error={error || action.error || pickerAction.error}/>
    {attempted ? <><Paragraph testID={testID + '-attempted'}>{t('أُرسلت محاولة واحدة. راجع النتيجة والسجل قبل أي عملية أخرى.', 'One attempt was sent. Review its outcome and the current record before another action.')}</Paragraph>{reload ? <Button testID={testID + '-reload'} kind="quiet" busy={action.busy} label={t('تحديث السجل', 'Refresh record')} onPress={reload}/> : null}</> : <><Toggle testID={testID + '-confirm'} label={t('راجعت الأصل والمبلغ والصلاحية وأؤكد العملية', 'I reviewed the original evidence, amount and authority and confirm this action')} value={confirmed} onChange={setConfirmed}/><Button testID={testID + '-submit'} label={label} disabled={!confirmed || needsPdf && !document} busy={action.busy || pickerAction.busy} onPress={() => void save()}/></>}
  </Card>;
}
