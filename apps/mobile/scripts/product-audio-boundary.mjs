/** Controlled native bridge for JS/contract tests. This does not simulate microphone fidelity. */
export function audioBoundary() {
  const calls = [], recorders = [], contexts = [];
  const controls = {permission: 'Granted', permissionWait: null, startWait: null, startError: false, stopError: false, decodeWait: null};
  class AudioRecorder {
    constructor() {recorders.push(this); this.samples = null; this.errors = null; this.options = null; this.stops = 0;}
    onAudioReady(options, callback) {this.options = options; this.samples = callback; return {status: 'success'};}
    onError(callback) {this.errors = callback;}
    clearOnAudioReady() {this.samples = null;}
    clearOnError() {this.errors = null;}
    async start() {calls.push('start'); if (controls.startWait) await controls.startWait; return controls.startError ? {status: 'error', message: 'native failure'} : {status: 'success'};}
    async stop() {calls.push('stop'); this.stops++; return controls.stopError ? {status: 'error', message: 'native failure'} : {status: 'success'};}
    feed(values, rate = 16000, channels = 1) {this.samples?.({buffer: {sampleRate: rate, numberOfChannels: channels, length: values.length, getChannelData: () => values}, numFrames: values.length, when: 0});}
    fail() {this.errors?.({message: 'native interruption'});}
  }
  class AudioContext {
    constructor() {contexts.push(this); this.closed = false; this.played = false; this.destination = {};}
    async decodeAudioData(bytes) {calls.push('decode'); this.decoded = Uint8Array.from(new Uint8Array(bytes)); if (controls.decodeWait) await controls.decodeWait; return {};}
    createBufferSource() {const context = this; this.source = {buffer: null, connect() {}, onended: null, start() {context.played = true;}, stop() {context.played = false;}}; return this.source;}
    async resume() {calls.push('resume');}
    async close() {calls.push('close'); this.closed = true; this.played = false;}
  }
  const AudioManager = {
    async requestRecordingPermissions() {calls.push('permission'); if (controls.permissionWait) await controls.permissionWait; return controls.permission;},
    setSystemOptions(options) {calls.push(['options', options]);},
    async setAudioSessionActivity(value) {calls.push(['activity', value]);},
  };
  return {module: {AudioRecorder, AudioContext, AudioManager}, calls, recorders, contexts, controls};
}
