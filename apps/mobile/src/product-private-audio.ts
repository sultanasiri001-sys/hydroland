import {AudioContext, AudioManager, AudioRecorder} from 'react-native-audio-api';

export const PRIVATE_AUDIO_MAX_BYTES = 4 * 1024 * 1024;
export const PRIVATE_AUDIO_MAX_SECONDS = 120;
const sampleRate = 16000, maxFrames = sampleRate * PRIVATE_AUDIO_MAX_SECONDS;
export type AudioState = {status: 'idle' | 'requesting' | 'recording' | 'stopping' | 'ready' | 'playing' | 'error'; seconds: number; error: 'permission' | 'recording' | 'format' | 'playback' | ''};
const idle: AudioState = {status: 'idle', seconds: 0, error: ''};

/** Canonical PCM16 mono WAV, matching the server's strict 44-byte RIFF header. */
export function encodePrivateWav(chunks: readonly Float32Array[]): Uint8Array {
  const frames = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  if (frames < 1 || frames > maxFrames || 44 + frames * 2 > PRIVATE_AUDIO_MAX_BYTES) throw new Error('Audio duration is outside the allowed range.');
  const bytes = new Uint8Array(44 + frames * 2), view = new DataView(bytes.buffer);
  const tag = (offset: number, value: string) => {for (let i = 0; i < value.length; i++) bytes[offset + i] = value.charCodeAt(i);};
  tag(0, 'RIFF'); view.setUint32(4, bytes.length - 8, true); tag(8, 'WAVE'); tag(12, 'fmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  tag(36, 'data'); view.setUint32(40, frames * 2, true);
  let offset = 44;
  for (const chunk of chunks) for (const value of chunk) {if (!Number.isFinite(value)) throw new Error('Invalid audio sample.'); const bounded = Math.max(-1, Math.min(1, value)); view.setInt16(offset, Math.round(bounded * (bounded < 0 ? 32768 : 32767)), true); offset += 2;}
  return bytes;
}
export function inspectPrivateWav(bytes: Uint8Array): number {
  if (bytes.byteLength < 46 || bytes.byteLength > PRIVATE_AUDIO_MAX_BYTES) throw new Error('Invalid audio size.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), tag = (offset: number) => String.fromCharCode(...bytes.subarray(offset, offset + 4));
  const channels = view.getUint16(22, true), rate = view.getUint32(24, true), align = channels * 2, size = view.getUint32(40, true);
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE' || tag(12) !== 'fmt ' || tag(36) !== 'data' || view.getUint32(4, true) !== bytes.length - 8 || view.getUint32(16, true) !== 16 || view.getUint16(20, true) !== 1 || ![1, 2].includes(channels) || rate < 8000 || rate > 48000 || view.getUint16(34, true) !== 16 || view.getUint16(32, true) !== align || view.getUint32(28, true) !== rate * align || size !== bytes.length - 44 || size % align || size < align || Math.ceil(size / (rate * align) * 1000) > PRIVATE_AUDIO_MAX_SECONDS * 1000) throw new Error('Invalid audio format.');
  return size / (rate * align);
}
/** No Buffer, filesystem, object URL or platform-dependent btoa is needed. */
export function privateAudioBase64(bytes: Uint8Array): string {
  inspectPrivateWav(bytes);
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', parts: string[] = [];
  for (let start = 0; start < bytes.length; start += 12288) {
    let part = '';
    for (let i = start; i < Math.min(bytes.length, start + 12288); i += 3) {
      const a = bytes[i]!, b = bytes[i + 1], c = bytes[i + 2], triple = (a << 16) | ((b ?? 0) << 8) | (c ?? 0);
      part += alphabet[(triple >>> 18) & 63]! + alphabet[(triple >>> 12) & 63]! + (b === undefined ? '=' : alphabet[(triple >>> 6) & 63]) + (c === undefined ? '=' : alphabet[triple & 63]);
    }
    parts.push(part);
  }
  return parts.join('');
}

/** A foreground, identity-bound recorder/player. Audio never enters persistent storage. */
export class PrivateAudioSession {
  private epoch = 0;
  private recorder: AudioRecorder | null = null;
  private context: AudioContext | null = null;
  private chunks: Float32Array[] = [];
  private frames = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private starting = false;
  private draft: Uint8Array | null = null;
  private state: AudioState = idle;
  constructor(private readonly current: () => boolean, private readonly changed: (state: AudioState) => void) {}
  get bytes(): Uint8Array | null {return this.draft;}
  get status(): AudioState {return this.state;}
  private publish(state: AudioState) {this.state = state; this.changed(state);}
  private wipe() {for (const chunk of this.chunks) chunk.fill(0); this.chunks = []; this.frames = 0; this.draft?.fill(0); this.draft = null;}
  private stopTimer() {if (this.timer) clearTimeout(this.timer); this.timer = null;}
  private detach(recorder: AudioRecorder) {recorder.clearOnAudioReady(); recorder.clearOnError();}
  async discard() {
    this.epoch++; this.stopTimer(); this.wipe();
    const recorder = this.recorder, context = this.context; this.recorder = null; this.context = null;
    this.publish(idle);
    if (recorder) {this.detach(recorder); await recorder.stop().catch(() => undefined);}
    if (context) await context.close().catch(() => undefined);
    await AudioManager.setAudioSessionActivity(false).catch(() => undefined);
  }
  private async fail(error: AudioState['error']) {await this.discard(); if (this.current()) this.publish({...idle, status: 'error', error});}
  async start() {
    if (this.starting || !this.current() || ['requesting', 'recording', 'stopping'].includes(this.state.status)) return;
    this.starting = true;
    try {await this.discard();} catch {this.starting = false; return;}
    if (!this.current()) {this.starting = false; return;}
    const epoch = this.epoch; const alive = () => epoch === this.epoch && this.current();
    this.publish({...idle, status: 'requesting'});
    try {
      const permission = await AudioManager.requestRecordingPermissions();
      if (!alive()) return;
      if (permission !== 'Granted') {await this.fail('permission'); return;}
      AudioManager.setSystemOptions({ios: {category: 'playAndRecord', mode: 'default', options: [], notifyOthersOnDeactivation: true}});
      await AudioManager.setAudioSessionActivity(true);
      if (!alive()) {await AudioManager.setAudioSessionActivity(false); return;}
      const recorder = new AudioRecorder(); this.recorder = recorder;
      const callback = recorder.onAudioReady({sampleRate, bufferLength: 1600, channelCount: 1}, ({buffer, numFrames}) => {
        if (!alive() || this.recorder !== recorder) return;
        // The native library remixes/resamples to the requested callback format. Fail closed if it cannot.
        if (buffer.sampleRate !== sampleRate || buffer.numberOfChannels !== 1 || !Number.isInteger(numFrames) || numFrames < 1 || numFrames > buffer.length) {void this.fail('format'); return;}
        const source = buffer.getChannelData(0), count = Math.min(numFrames, maxFrames - this.frames);
        if (count > 0) {this.chunks.push(source.slice(0, count)); this.frames += count;}
        if (this.state.status === 'recording') this.publish({status: 'recording', seconds: this.frames / sampleRate, error: ''});
        if (this.frames === maxFrames && this.state.status !== 'stopping') void this.stop();
      });
      if (callback.status !== 'success') throw new Error('Recorder callback unavailable.');
      recorder.onError(() => {if (alive()) void this.fail('recording');});
      const result = await recorder.start();
      if (!alive()) {this.detach(recorder); await recorder.stop().catch(() => undefined); return;}
      if (result.status !== 'success') throw new Error('Recorder unavailable.');
      this.publish({status: 'recording', seconds: this.frames / sampleRate, error: ''});
      this.timer = setTimeout(() => {if (alive()) void this.stop();}, PRIVATE_AUDIO_MAX_SECONDS * 1000);
    } catch {if (alive()) await this.fail('recording');}
    finally {this.starting = false;}
  }
  async stop() {
    const recorder = this.recorder, epoch = this.epoch;
    if (!recorder || this.state.status !== 'recording') return;
    this.stopTimer(); this.publish({...this.state, status: 'stopping'});
    try {
      const result = await recorder.stop(); this.detach(recorder);
      if (epoch !== this.epoch || !this.current()) return;
      this.recorder = null;
      if (result.status !== 'success') throw new Error('Recording failed.');
      this.draft = encodePrivateWav(this.chunks); const seconds = inspectPrivateWav(this.draft);
      for (const chunk of this.chunks) chunk.fill(0); this.chunks = []; this.frames = 0;
      await AudioManager.setAudioSessionActivity(false);
      if (epoch === this.epoch && this.current()) this.publish({status: 'ready', seconds, error: ''});
    } catch {if (epoch === this.epoch) await this.fail('recording');}
  }
  async play(bytes: Uint8Array) {
    if (!this.current() || ['requesting', 'recording', 'stopping'].includes(this.state.status)) return;
    const seconds = inspectPrivateWav(bytes), epoch = this.epoch;
    const previous = this.context; this.context = null; if (previous) await previous.close().catch(() => undefined);
    if (epoch !== this.epoch || !this.current()) return;
    try {
      AudioManager.setSystemOptions({ios: {category: 'playback', mode: 'spokenAudio', options: [], notifyOthersOnDeactivation: true}});
      const context = new AudioContext(); this.context = context;
      const buffer = await context.decodeAudioData(bytes.slice().buffer);
      if (epoch !== this.epoch || !this.current() || this.context !== context) {await context.close().catch(() => undefined); return;}
      const source = context.createBufferSource(); source.buffer = buffer; source.connect(context.destination);
      source.onended = () => {if (this.context === context) {this.context = null; void context.close().catch(() => undefined); if (this.current()) this.publish({status: this.draft ? 'ready' : 'idle', seconds: this.draft ? inspectPrivateWav(this.draft) : 0, error: ''});}};
      await context.resume();
      if (epoch !== this.epoch || !this.current() || this.context !== context) {await context.close().catch(() => undefined); return;}
      this.publish({status: 'playing', seconds, error: ''}); source.start();
    } catch {if (epoch === this.epoch) await this.fail('playback');}
  }
  async stopPlayback() {
    const context = this.context; this.context = null;
    if (context) await context.close().catch(() => undefined);
    if (this.current()) this.publish({status: this.draft ? 'ready' : 'idle', seconds: this.draft ? inspectPrivateWav(this.draft) : 0, error: ''});
  }
}
