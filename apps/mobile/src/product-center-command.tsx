import {useState} from 'react';
import {useProduct} from './product-context';
import {useProductAction} from './product-hooks';
import {Button, Notice, Paragraph} from './product-ui';

/** A server read must follow a submitted command before another command is sent. */
export function useCenterCommand(refresh: () => void) {
  const action = useProductAction(), [submitted, setSubmitted] = useState(false);
  const run = async (operation: () => Promise<unknown>) => {
    if (submitted || action.busy) return;
    setSubmitted(true);
    const result = await action.run(async () => {await operation(); return true;}, '');
    if (result) refresh();
  };
  return {...action, submitted, disabled: submitted || action.busy, run};
}
export function CommandNotice({command, refresh, testID}: {command: ReturnType<typeof useCenterCommand>; refresh: () => void; testID: string}) {
  const {t} = useProduct();
  return <><Notice testID={testID + '-notice'} error={command.error}/>{command.submitted && !command.busy && command.error ? <>
    <Paragraph>{t('أعد قراءة الحالة قبل إرسال إجراء آخر. بقيت مدخلاتك ظاهرة للمراجعة.', 'Read the current record before sending another action. Your entered values remain visible for review.')}</Paragraph>
    <Button testID={testID + '-reread'} kind="quiet" label={t('إعادة قراءة الحالة', 'Read current record')} onPress={refresh}/>
  </> : null}</>;
}
export function instant(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(value.trim()) || !Number.isFinite(Date.parse(value))) throw new Error('أدخل التاريخ والوقت مع المنطقة الزمنية. / Enter a date and time including its time zone.');
  return new Date(value).toISOString();
}
