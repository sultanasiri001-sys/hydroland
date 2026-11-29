import {useCallback, useEffect, useRef, useState} from 'react';
import {AppState} from 'react-native';
import {useFocusEffect} from 'expo-router';
import {randomUUID} from 'expo-crypto';
import {communityApi} from './product-community-client';
import {useProduct} from './product-context';
import {useProductAction, useProductResource} from './product-hooks';
import {messagesApi} from './product-messages-client';
import {Row, text} from './product-model';
import {AudioState, PrivateAudioSession, privateAudioBase64} from './product-private-audio';
import {Button, Card, Notice, Paragraph, Resource, Toggle} from './product-ui';

/** Immediate native app-state cleanup also covers permission/start/decode promises in flight. */
export function usePrivateAudioSession() {
  const context = useProduct(), latest = useRef(context); latest.current = context;
  const key = context.authKey, mounted = useRef(true), foreground = useRef(true), abort = useRef<AbortController | null>(null);
  const [state, setState] = useState<AudioState>({status: 'idle', seconds: 0, error: ''});
  const [session] = useState(() => new PrivateAudioSession(() => mounted.current && foreground.current && latest.current.current(key), next => {if (mounted.current) setState(next);}));
  const clear = useCallback(() => {abort.current?.abort(); abort.current = null; void session.discard();}, [session]);
  useEffect(() => {
    mounted.current = true;
    const listener = AppState.addEventListener('change', status => {foreground.current = status === 'active'; if (!foreground.current) clear();});
    return () => {mounted.current = false; listener.remove(); clear();};
  }, [clear]);
  useEffect(() => {if (!context.foreground || context.authKey !== key) clear();}, [context.foreground, context.authKey, key, clear]);
  useFocusEffect(useCallback(() => () => clear(), [clear]));
  const play = async (load: (signal: AbortSignal) => Promise<ArrayBuffer>) => {
    abort.current?.abort(); const controller = new AbortController(); abort.current = controller;
    let bytes: Uint8Array | null = null;
    try {
      bytes = new Uint8Array(await load(controller.signal));
      if (!controller.signal.aborted && mounted.current && foreground.current && latest.current.current(key)) await session.play(bytes);
    } finally {bytes?.fill(0); if (abort.current === controller) abort.current = null;}
  };
  return {session, state, clear, play};
}
const policyIdentity = (row: Row | null) => JSON.stringify([row?.documentId, row?.version]);
export function VoiceComposer({conversationId, audio, sent}: {conversationId: string; audio: ReturnType<typeof usePrivateAudioSession>; sent: () => void}) {
  const {t, locale} = useProduct(), policy = useProductResource(signal => communityApi.audioPolicy(signal), [], {public: true}), action = useProductAction();
  const [recordConsent, setRecordConsent] = useState(false), [sendConsent, setSendConsent] = useState(false);
  const command = useRef<{bytes: Uint8Array; key: string} | null>(null), previous = useRef<Uint8Array | null>(null);
  useEffect(() => {if (audio.session.bytes !== previous.current) {previous.current = audio.session.bytes; setSendConsent(false); if (!audio.session.bytes) command.current = null;}}, [audio.state.status, audio.session]);
  useEffect(() => {setRecordConsent(false); setSendConsent(false); if (policy.data?.active !== true) audio.clear();}, [policy.data?.active, policy.data?.documentId, policy.data?.version, audio.clear]);
  const verifyPolicy = async () => {
    const current = await communityApi.audioPolicy();
    if (current.active !== true || policyIdentity(current) !== policyIdentity(policy.data)) {audio.clear(); setRecordConsent(false); setSendConsent(false); void policy.refresh(); throw new Error('Read the current audio policy before recording or uploading.');}
  };
  const error = audio.state.error === 'permission' ? t('لم يُمنح إذن الميكروفون. يمكنك تمكينه من إعدادات الجهاز ثم إعادة المحاولة.', 'Microphone permission was not granted. You can enable it in device settings and try again.') : audio.state.error === 'format' ? t('صيغة التسجيل غير متوافقة. أُتلف التسجيل ولم يُرفع.', 'The recording format is incompatible. Recording was discarded and was not uploaded.') : audio.state.error === 'recording' ? t('تعذر التسجيل. أُتلفت المسودة؛ يمكنك المحاولة مجددًا.', 'Recording failed. The draft was discarded; you can try again.') : audio.state.error === 'playback' ? t('تعذر تشغيل الصوت.', 'Audio could not be played.') : '';
  const busy = ['requesting', 'recording', 'stopping'].includes(audio.state.status);
  return <Card title={t('رسالة صوتية خاصة', 'Private voice message')}><Resource {...policy} retry={() => void policy.refresh()}>{policy.data?.active === true ? <>
    <Paragraph>{text(locale === 'ar' ? policy.data.noticeAr : policy.data.noticeEn)}</Paragraph><Paragraph muted>{t('حتى دقيقتين و4 MiB. التسجيل يبقى في الذاكرة حتى الإرسال، ويُتلف عند مغادرة المحادثة أو وضع التطبيق في الخلفية.', 'Up to two minutes and 4 MiB. Recording stays in memory until sent and is discarded when leaving this conversation or backgrounding the app.')}</Paragraph>
    {!audio.session.bytes && !busy ? <><Toggle testID="voice-record-consent" label={t('قرأت إشعار الصوت وأوافق على بدء التسجيل عند الضغط', 'I read the audio notice and consent to recording when I press start')} value={recordConsent} onChange={setRecordConsent}/><Button testID="voice-start" busy={action.busy} disabled={!recordConsent} label={t('بدء التسجيل', 'Start recording')} onPress={() => void action.run(async () => {await verifyPolicy(); await audio.session.start(); return true;}, '')}/></> : null}
    {busy ? <><Paragraph testID="voice-duration">{t('مدة التسجيل: ', 'Recording duration: ') + Math.floor(audio.state.seconds) + t(' ثانية', ' seconds')}</Paragraph><Button testID="voice-stop" disabled={audio.state.status !== 'recording'} busy={audio.state.status === 'stopping'} label={t('إيقاف ومراجعة التسجيل', 'Stop and review recording')} onPress={() => void audio.session.stop()}/></> : null}
    {audio.session.bytes ? <><Paragraph testID="voice-ready">{t('التسجيل جاهز للمراجعة: ', 'Recording ready to review: ') + Math.ceil(audio.state.seconds) + t(' ثانية', ' seconds')}</Paragraph><Button testID="voice-preview" kind="quiet" disabled={audio.state.status === 'playing'} label={t('الاستماع قبل الإرسال', 'Listen before sending')} onPress={() => void action.run(async () => {if (audio.session.bytes) await audio.session.play(audio.session.bytes); return true;}, '')}/><Toggle testID="voice-send-consent" label={t('راجعت التسجيل وأوافق على إرساله لهذا الطرف وفق السياسة', 'I reviewed this recording and consent to sending it to this participant under the policy')} value={sendConsent} onChange={setSendConsent}/><Button testID="voice-send" busy={action.busy} disabled={!sendConsent || audio.state.status === 'playing'} label={t('إرسال الصوت الخاص', 'Send private voice message')} onPress={() => void action.run(async () => {
      await verifyPolicy(); const bytes = audio.session.bytes; if (!bytes) throw new Error('Recording unavailable.');
      if (command.current?.bytes !== bytes) command.current = {bytes, key: randomUUID().replace(/-/g, '')};
      const result = await messagesApi.sendAudio(conversationId, privateAudioBase64(bytes), command.current.key);
      await audio.session.discard(); return result;
    }, t('أُرسلت الرسالة الصوتية.', 'Voice message sent.')).then(result => {if (result) {setRecordConsent(false); setSendConsent(false); sent();}})}/></> : null}
  </> : <Paragraph testID="voice-policy-blocked">{t('التسجيل والرفع الصوتي ينتظران سياسة الصوت الخاصة المعتمدة والمفعلة.', 'Voice recording and upload await an approved, active private-audio policy.')}</Paragraph>}</Resource>
    {audio.state.status === 'playing' ? <Button testID="voice-playback-stop" kind="quiet" label={t('إيقاف الاستماع', 'Stop playback')} onPress={() => void audio.session.stopPlayback()}/> : null}
    {audio.session.bytes || busy ? <Button testID="voice-discard" kind="danger" label={t('إتلاف التسجيل من الجهاز', 'Discard recording from device')} onPress={() => {audio.clear(); setSendConsent(false); setRecordConsent(false);}}/> : null}<Notice error={action.error || error} message={action.message}/>
  </Card>;
}
