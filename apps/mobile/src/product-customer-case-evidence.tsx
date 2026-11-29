import {useEffect, useRef, useState} from 'react';
import {useProduct} from './product-context';
import {useProductAction} from './product-hooks';
import {messagesApi} from './product-messages-client';
import {Row, text} from './product-model';
import {usePrivateAudioSession} from './product-private-audio-ui';
import {Button, Card, Field, Notice, Paragraph, Toggle} from './product-ui';
import {supportText} from './product-customer-service-model';

/** Each private read is explicit, authenticated, audited by the server and discarded on background. */
export function CaseMessageEvidence({caseId, closed, usable, reload}: {caseId: string; closed: boolean; usable: () => boolean; reload: () => void}) {
  const {t, foreground} = useProduct(), action = useProductAction(), audio = usePrivateAudioSession();
  const [evidence, setEvidence] = useState<Row | null>(null), [release, setRelease] = useState<Row | null>(null);
  const [reason, setReason] = useState(''), [confirmed, setConfirmed] = useState(false), [attempted, setAttempted] = useState(false);
  const readEpoch = useRef(0), visible = useRef(foreground); visible.current = foreground;
  useEffect(() => {if (!foreground) {readEpoch.current++; setEvidence(null); setRelease(null); setConfirmed(false);}}, [foreground]);
  return <Card title={t('دليل الرسالة المبلّغ عنها', 'Reported message evidence')}>
    <Paragraph>{t('يتيح الخادم الدليل لمالك المنصة أو المراجع المكلّف فقط، ويسجل الاطلاع في سجل التدقيق.', 'The server allows evidence only for the platform owner or assigned reviewer and audits each access.')}</Paragraph>
    <Button testID="support-evidence-read" kind="quiet" busy={action.busy} label={t('قراءة الدليل المصرح به', 'Read authorized evidence')} onPress={() => {const ticket = ++readEpoch.current; setEvidence(null); audio.clear(); void action.run(() => messagesApi.evidence(caseId), '').then(result => {if (result && visible.current && ticket === readEpoch.current) setEvidence(result);});}}/>
    {evidence ? <><Paragraph testID="support-evidence-body">{text(evidence.body, '')}</Paragraph>
      {evidence.privateAudio === true ? <><Paragraph>{t('صوت خاص محفوظ كدليل؛ لا يُحفظ ملف على الجهاز.', 'Private audio retained as evidence; no file is saved on this device.')}</Paragraph>
        <Button testID="support-evidence-play" busy={action.busy} label={t('تشغيل دليل الصوت', 'Play audio evidence')} onPress={() => void action.run(async () => {await audio.play(signal => messagesApi.evidenceAudio(caseId, signal)); return true;}, '')}/>
        <Button testID="support-evidence-stop" kind="quiet" label={t('إيقاف وإخفاء الدليل', 'Stop and hide evidence')} onPress={() => {readEpoch.current++; audio.clear(); setEvidence(null);}}/>
        {audio.state.error ? <Notice error={t('تعذر تشغيل الدليل أو تغيرت صلاحية الوصول.', 'Evidence could not be played or access changed.')}/> : null}</> : null}
      <Button testID="support-evidence-hide" kind="quiet" label={t('إخفاء الدليل', 'Hide evidence')} onPress={() => {readEpoch.current++; audio.clear(); setEvidence(null);}}/>
    </> : null}
    <Notice error={action.error}/>
    {closed ? <Card title={t('مراجعة تجميد الدليل', 'Review evidence hold')}>
      <Paragraph>{t('رفع التجميد يتطلب تأكيد شخصين مخولين. لا يعني التأكيد الأول أن الدليل أُطلق.', 'Release requires two authorized people. The first confirmation does not release the evidence.')}</Paragraph>
      <Field testID="support-evidence-release-reason" label={t('سبب زوال الحاجة إلى الاحتفاظ', 'Reason retention is no longer needed')} value={reason} multiline maxLength={1000} editable={!attempted} onChange={value => {setReason(value); setConfirmed(false);}}/>
      <Toggle testID="support-evidence-release-confirm" label={t('راجعت سبب رفع التجميد وأؤكد تسجيله', 'I reviewed the release reason and confirm recording it')} value={confirmed} disabled={attempted || !usable()} onChange={setConfirmed}/>
      <Button testID="support-evidence-release-submit" label={t('تسجيل تأكيد رفع التجميد', 'Record hold release confirmation')} disabled={!confirmed || attempted || !usable() || reason.trim().length < 5} busy={action.busy} onPress={() => {if (!usable() || attempted || !confirmed) return; setAttempted(true); void action.run(() => {if (!usable()) return Promise.reject(new Error('Refresh current case.')); return messagesApi.releaseEvidence(caseId, supportText(reason, 1000, 5));}, '').then(result => {setConfirmed(false); if (result) {setRelease(result); setEvidence(null); audio.clear();}});}}/>
      {attempted ? <><Paragraph>{t('حدّث الحالة قبل إجراء عملية أخرى؛ لم تُعد المحاولة تلقائيًا.', 'Refresh the case before another action; no automatic retry occurred.')}</Paragraph><Button testID="support-evidence-release-reload" kind="quiet" busy={action.busy} label={t('قراءة الحالة الحالية', 'Read current case')} onPress={reload}/></> : null}
    </Card> : null}
    {release ? <Paragraph testID="support-evidence-release-result">{release.released === true ? t('أكد الخادم رفع التجميد.', 'The server confirmed hold release.') : t('سُجل التأكيد؛ ينتظر مراجعًا مخولًا آخر.', 'Confirmation recorded; another authorized reviewer must confirm.')}</Paragraph> : null}
  </Card>;
}
