import {useEffect, useRef, useState} from 'react';
import {randomUUID} from 'expo-crypto';
import {useProduct} from './product-context';
import {useProductAction} from './product-hooks';
import {date, object, Row, rows, text} from './product-model';
import {Facts} from './product-record-ui';
import {Button, Card, Choices, Field, Notice, Paragraph, Toggle} from './product-ui';
import {sharePrivateJson} from './product-native-files';
import {procurementLabApi as api} from './product-procurement-lab-client';
import {LAB_PROTOCOL, labConnectionFresh, labIntegration} from './product-procurement-lab-model';

export function LabIntegration({integration, contract, reload}: {integration: Row; contract: Row; reload: () => void}) {
  const {t, locale, foreground} = useProduct(), value = labIntegration(integration), action = useProductAction();
  const [name, setName] = useState(text(value.displayName, '')), [endpoint, setEndpoint] = useState(text(value.endpoint, '')), [mode, setMode] = useState(text(value.authMode)), [credential, setCredential] = useState(text(value.credentialRef, ''));
  const [confirmed, setConfirmed] = useState(false), [pending, setPending] = useState<'SAVE' | 'CHECK' | null>(null), [locked, setLocked] = useState(false), [error, setError] = useState(''), [now, setNow] = useState(Date.now);
  const original = JSON.stringify([value.displayName, value.endpoint, value.authMode, value.credentialRef]), changed = original !== JSON.stringify([name.trim(), endpoint.trim() || null, mode, mode === 'NONE' ? null : credential || null]);
  const command = useRef<{kind: 'SAVE' | 'CHECK'; body: Row} | null>(null), live = useRef(foreground); live.current = foreground;
  useEffect(() => {const timer = setTimeout(() => setNow(Date.now()), 15000); return () => clearTimeout(timer);}, [now]);
  useEffect(() => {if (!foreground) setConfirmed(false);}, [foreground]);
  const fresh = labConnectionFresh(value, now);
  const edit = (set: (value: string) => void, next: string) => {if (!locked) {set(next); setConfirmed(false);}};
  async function execute(kind: 'SAVE' | 'CHECK') {
    if (!live.current || !confirmed || action.busy || pending && pending !== kind) return;
    try {
      if (!command.current) {
        if (kind === 'SAVE') {
          if (!name.trim()) throw new Error(t('أدخل اسم الإعداد.', 'Enter the configuration name.'));
          const url = endpoint.trim() ? new URL(endpoint.trim()) : null;
          if (url && (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.port && url.port !== '443')) throw new Error(t('أدخل عنوان HTTPS بلا بيانات دخول أو معاملات سرية.', 'Enter an HTTPS URL without credentials or secret query values.'));
          if (mode !== 'NONE' && credential && !rows(value.credentialOptions).some(row => row.ref === credential)) throw new Error(t('اختر مرجع اعتماد مسجلًا.', 'Choose a registered credential reference.'));
          command.current = {kind, body: {requestId: randomUUID(), expectedRevision: value.revision, displayName: name.trim(), protocol: LAB_PROTOCOL, endpoint: endpoint.trim() || null, authMode: mode, credentialRef: mode === 'NONE' ? null : credential || null}};
        } else {
          if (changed || !value.configHash || !Array.isArray(value.missing) || value.missing.length) return;
          command.current = {kind, body: {requestId: randomUUID(), expectedRevision: value.revision, expectedConfigHash: value.configHash}};
        }
      }
      setLocked(true); setPending(kind); setError(''); const originalCommand = command.current;
      const result = await action.run(async () => {if (!live.current) throw new Error('Review this request in the foreground.'); return labIntegration(await (originalCommand.kind === 'SAVE' ? api.saveIntegration(originalCommand.body) : api.checkIntegration(originalCommand.body)));}, '');
      if (result) reload();
    } catch (error) {setError(error instanceof Error ? error.message : 'Invalid integration settings');}
  }
  return <><Card title={t('إعداد الاتصال الخارجي', 'External connection preparation')} testID="lab-integration-loaded">
    <Paragraph>{t('يمكن استخدام المحاكاة قبل تهيئة الربط. فحص الاتصال يقرأ وصف قدرات المزود فقط؛ تبادل أوامر الشراء والأموال الخارجية غير مفعّل.', 'Simulation is available before integration setup. A connection check reads provider capabilities only; external purchase-order and money exchange remain disabled.')}</Paragraph>
    <Facts items={[[t('آخر فحص', 'Last check'), date(object(value.lastCheck).checkedAt, locale)], [t('نتيجة الفحص', 'Check result'), object(value.lastCheck).status], [t('حالة الصلاحية الحالية', 'Current validity'), fresh ? t('فحص اتصال حديث', 'Fresh connection check') : t('يلزم فحص حالي عند الحاجة إلى الاتصال', 'A current check is required when a connection is needed')], [t('محاولة الاتصال الخارجي', 'External connection attempted'), object(value.lastCheck).externalRequestAttempted === true ? t('نعم', 'Yes') : object(value.lastCheck).externalRequestAttempted === false ? t('لا', 'No') : t('غير معلوم', 'Unknown')]]}/>
    {Array.isArray(value.missing) && value.missing.length ? <Paragraph>{t('توجد بيانات ربط ناقصة؛ راجع العنوان ومرجع الاعتماد المسجل وإعداده لدى الخادم.', 'Integration data is missing; review the endpoint, registered credential reference and its server configuration.')}</Paragraph> : null}
    <Field testID="lab-integration-name" label={t('اسم الإعداد', 'Configuration name')} value={name} onChange={value => edit(setName, value)} maxLength={120} editable={!locked}/>
    <Field testID="lab-integration-endpoint" label={t('عنوان API الاختياري', 'Optional API endpoint')} value={endpoint} onChange={value => edit(setEndpoint, value)} maxLength={1000} editable={!locked}/>
    <Choices testID="lab-integration-auth" label={t('طريقة المصادقة', 'Authentication method')} value={mode} onChange={value => {if (!locked) {setMode(value); if (value === 'NONE') setCredential(''); setConfirmed(false);}}} options={[{value: 'BEARER', label: t('رمز محفوظ في الخادم', 'Server-held bearer token')}, {value: 'API_KEY', label: t('مفتاح محفوظ في الخادم', 'Server-held API key')}, {value: 'NONE', label: t('وصف عام بلا مصادقة', 'Public metadata without authentication')}]}/>
    {mode !== 'NONE' ? <Choices testID="lab-integration-credential" label={t('مرجع الاعتماد المسجل', 'Registered credential reference')} value={credential} onChange={value => edit(setCredential, value)} options={[{value: '', label: t('دون مرجع', 'No reference')}, ...rows(value.credentialOptions).map(row => ({value: text(row.ref), label: text(row.label) + ' · ' + (row.configured ? t('مهيأ', 'Configured') : t('غير مهيأ', 'Not configured'))}))]}/> : null}
    <Paragraph>{t('تستخدم هذه الشاشة مراجع الاعتماد فقط. قيم المفاتيح وكلمات المرور تهيأ لدى الخادم.', 'This screen uses credential references only. Key and password values are configured on the server.')}</Paragraph>
    <Toggle testID="lab-integration-confirm" value={confirmed} onChange={setConfirmed} label={t('راجعت الإعداد؛ حفظه لا يرسل أعمالًا تجارية، وزر الفحص يطلب قراءة قدرات المزود', 'I reviewed the setup; saving sends no business operations, and the check button requests provider capability metadata')}/>
    <Button testID="lab-integration-save" busy={action.busy} disabled={!confirmed || pending === 'CHECK'} label={pending === 'SAVE' ? t('استعادة نتيجة الحفظ نفسه', 'Recover this same save') : t('حفظ الإعداد', 'Save settings')} onPress={() => void execute('SAVE')}/>
    <Button testID="lab-integration-check" busy={action.busy} disabled={!confirmed || pending === 'SAVE' || changed || !value.configHash || Boolean((value.missing as unknown[]).length)} label={pending === 'CHECK' ? t('استعادة نتيجة الفحص نفسه', 'Recover this same check') : t('فحص إعداد الاتصال المحفوظ', 'Check saved connection settings')} onPress={() => void execute('CHECK')}/>
    <Button testID="lab-integration-reread" kind="quiet" busy={action.busy} label={t('قراءة الإعداد الحالي', 'Read current settings')} onPress={reload}/><Notice error={error || action.error}/>
  </Card><ExchangeContract contract={contract}/></>;
}
function ExchangeContract({contract}: {contract: Row}) {
  const {t, authKey, current, foreground} = useProduct(), action = useProductAction(), examples = object(contract.examples);
  const [kind, setKind] = useState('purchaseOrder'), [source, setSource] = useState(JSON.stringify(examples.purchaseOrder, null, 2)), [result, setResult] = useState<Row | null>(null), [error, setError] = useState('');
  const revision = useRef(0), live = useRef(foreground); live.current = foreground;
  const edit = (value: string) => {revision.current++; setSource(value); setResult(null); setError('');};
  useEffect(() => {if (!foreground) {revision.current++; setResult(null);}}, [foreground]);
  return <Card title={t('عقد التبادل والتحقق من الرسائل', 'Exchange contract and message validation')}><Paragraph>{t('فحص صيغة الرسالة فقط؛ لا ينشئ طلبًا أو قيدًا ماليًا، حتى إذا احتوت الرسالة على وضع LIVE.', 'Message validation only; it creates no order or financial entry, including when a message specifies LIVE mode.')}</Paragraph>
    <Button testID="lab-contract-export" kind="quiet" busy={action.busy} label={t('مشاركة عقد التبادل JSON', 'Share exchange contract JSON')} onPress={() => void action.run(() => sharePrivateJson(contract, () => current(authKey)), '')}/>
    <Choices testID="lab-message-example" label={t('مثال الرسالة', 'Message example')} value={kind} onChange={value => {setKind(value); edit(JSON.stringify(examples[value], null, 2));}} options={[{value: 'purchaseOrder', label: t('أمر شراء', 'Purchase order')}, {value: 'invoice', label: t('فاتورة', 'Invoice')}, {value: 'receipt', label: t('استلام', 'Receipt')}, {value: 'reversal', label: t('عكس', 'Reversal')}]}/>
    <Button testID="lab-example-export" kind="quiet" busy={action.busy} label={t('مشاركة المثال الأصلي', 'Share original example')} onPress={() => void action.run(() => sharePrivateJson(examples[kind], () => current(authKey)), '')}/>
    <Field testID="lab-message-json" label={t('رسالة JSON للتحقق', 'JSON message to validate')} value={source} onChange={edit} multiline maxLength={65536}/>
    <Button testID="lab-message-validate" busy={action.busy} label={t('التحقق من الصيغة فقط', 'Validate format only')} onPress={() => {
      try {if (new TextEncoder().encode(source).length > 65536) throw new Error(t('الرسالة أكبر من الحد.', 'Message exceeds the size limit.')); const message = JSON.parse(source), ticket = revision.current; setError(''); setResult(null);
        void action.run(async () => {if (!live.current || ticket !== revision.current) throw new Error('The message changed.'); const response = await api.validate(message); if (typeof response.valid !== 'boolean' || !Array.isArray(response.issues) || response.execution !== 'VALIDATION_ONLY' || response.businessEffects !== false || response.valid && (typeof response.messageDigest !== 'string' || !/^[a-f0-9]{64}$/.test(response.messageDigest))) throw new Error('Unverified validation-only response.'); return response;}, '').then(value => {if (value && live.current && ticket === revision.current) setResult(value);});
      } catch (error) {setError(error instanceof Error ? error.message : t('أدخل JSON صحيحًا.', 'Enter valid JSON.'));}
    }}/><Notice error={error || action.error}/>{result ? <Card testID="lab-validation-result"><Paragraph>{result.valid ? t('الرسالة صالحة وفق عقد التحقق فقط.', 'The message passes the validation contract only.') : t('الرسالة تحتاج تصحيحًا.', 'The message needs correction.')}</Paragraph>{rows(result.issues).map((row, index) => <Paragraph key={index}>{text(row.message)}</Paragraph>)}{result.valid ? <><Paragraph>{text(result.messageDigest)}</Paragraph><Button testID="lab-normalized-export" kind="quiet" label={t('مشاركة نتيجة التحقق', 'Share validation result')} onPress={() => void action.run(() => sharePrivateJson(result, () => current(authKey)), '')}/></> : null}</Card> : null}
  </Card>;
}
