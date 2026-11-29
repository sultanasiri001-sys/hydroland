import {ReactNode, useState} from 'react';
import {useProduct, productError} from './product-context';
import {useProductAction} from './product-hooks';
import {Button, Card, Choices, Field, Notice, Paragraph, Toggle} from './product-ui';
import {Row} from './product-model';

export type WorkflowField = {name: string; label: string; value?: string; options?: Array<{value: string; label: string}>; multiline?: boolean; keyboard?: 'default' | 'numeric' | 'decimal-pad'; maxLength?: number; optional?: boolean};
/** A native business form. A failed/uncertain write must be reread, never auto-replayed. */
export function WorkflowForm({testID, title, fields = [], label, confirmLabel, build, submit, reload, after, children}: {
  testID: string; title?: string; fields?: WorkflowField[]; label: string; confirmLabel?: string;
  build: (values: Record<string, string>) => Row; submit: (body: Row) => Promise<unknown>;
  reload: () => void; after?: (result: unknown) => void; children?: ReactNode;
}) {
  const {t, locale} = useProduct(), action = useProductAction();
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(fields.map(f => [f.name, f.value ?? ''])));
  const [confirmed, setConfirmed] = useState(false), [locked, setLocked] = useState(false), [validation, setValidation] = useState('');
  async function save() {
    if (!confirmed || locked || action.busy) return;
    let body: Row;
    try {for (const field of fields) if (!field.optional && !values[field.name]?.trim()) throw new Error(t('أكمل الحقول المطلوبة.', 'Complete the required fields.')); body = build(values);}
    catch (error) {setValidation(error instanceof Error ? error.message : productError(error, locale)); return;}
    setValidation(''); setLocked(true);
    const result = await action.run(() => submit(body), t('حُفظت العملية. راجع البيانات المحدثة.', 'The action was saved. Review the updated records.'));
    setConfirmed(false);
    if (result !== undefined) {after?.(result); reload();}
  }
  return <Card title={title} testID={testID}>{children}{fields.map(field => field.options ? <Choices key={field.name} testID={testID + '-' + field.name} label={field.label} value={values[field.name] ?? ''} options={field.options} onChange={value => {if (!locked) {setValues({...values, [field.name]: value}); setConfirmed(false);}}}/> : <Field key={field.name} testID={testID + '-' + field.name} label={field.label} value={values[field.name] ?? ''} onChange={value => {setValues({...values, [field.name]: value}); setConfirmed(false);}} editable={!locked} multiline={field.multiline} keyboard={field.keyboard} maxLength={field.maxLength ?? 500}/>)}
    <Notice error={validation || action.error} message={action.message}/>
    {locked ? <><Paragraph>{t('حدّث السجل لمعرفة النتيجة قبل إجراء عملية أخرى.', 'Refresh the record to verify the result before another action.')}</Paragraph><Button testID={testID + '-reload'} kind="quiet" busy={action.busy} label={t('إعادة قراءة السجل', 'Read current record')} onPress={reload}/></> : <><Toggle testID={testID + '-confirm'} label={confirmLabel ?? t('راجعت البيانات وأؤكد هذه العملية', 'I reviewed the details and confirm this action')} value={confirmed} onChange={setConfirmed}/><Button testID={testID + '-submit'} label={label} disabled={!confirmed} busy={action.busy} onPress={() => void save()}/></>}
  </Card>;
}
export function requiredNote(value: string, min = 10) {const result = value.trim(); if (result.length < min) throw new Error('اكتب سببًا واضحًا من عشرة أحرف على الأقل. / Enter a clear reason of at least ten characters.'); return result;}
export function isoDay(value: string) {if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value + 'T12:00:00Z')) || new Date(value + 'T12:00:00Z').toISOString().slice(0, 10) !== value) throw new Error('تحقق من التاريخ. / Check the date.'); return value;}
