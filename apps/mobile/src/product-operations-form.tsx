import {ComponentProps, useEffect, useRef} from 'react';
import {useProduct} from './product-context';
import {WorkflowForm} from './product-workflow-form';
import {Paragraph} from './product-ui';

/** A confirmed operational write is fenced again after the account refresh.
 * Backgrounding destroys the confirmation and any pending, not-yet-sent callback.
 * The existing form locks attempted writes and never automatically retries them. */
export function OperationsForm(props: ComponentProps<typeof WorkflowForm>) {
  const {foreground, authKey, t} = useProduct();
  return foreground ? <ForegroundForm key={authKey} {...props}/> : <Paragraph>{t('عند العودة راجع البيانات وأكد الإجراء من جديد.', 'Review and confirm the action again after returning.')}</Paragraph>;
}
function ForegroundForm(props: ComponentProps<typeof WorkflowForm>) {
  const alive = useRef(true);
  useEffect(() => () => {alive.current = false;}, []);
  return <WorkflowForm {...props} submit={body => {
    if (!alive.current) throw new Error('انتهى تأكيد الإجراء. / Action confirmation expired.');
    return props.submit(body);
  }}/>;
}

export function operationText(value: unknown, min = 1, max = 2000) {
  if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(value)) throw new Error('تحقق من النص المطلوب وطوله. / Check the required text and its length.');
  return value.trim();
}
export function operationInteger(value: string, min = 0, max = 2147483647) {
  if (!/^\d+$/.test(value.trim())) throw new Error('أدخل عددًا صحيحًا. / Enter a whole number.');
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < min || number > max) throw new Error('القيمة العددية خارج النطاق. / The number is out of range.');
  return number;
}
export function operationDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) throw new Error('أدخل التاريخ والوقت مع المنطقة الزمنية. / Enter a date and time with its time zone.');
  const date = new Date(value), day = value.slice(0, 10), clock = value.slice(11, 19);
  if (!Number.isFinite(date.getTime()) || new Date(day + 'T12:00:00Z').toISOString().slice(0, 10) !== day || Number(clock.slice(0, 2)) > 23 || Number(clock.slice(3, 5)) > 59 || clock.length >= 8 && Number(clock.slice(6, 8)) > 59) throw new Error('التاريخ أو الوقت غير صحيح. / The date or time is invalid.');
  return date.toISOString();
}
