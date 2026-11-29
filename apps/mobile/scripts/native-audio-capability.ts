/** QA only: exercise the real native audio graph without microphone or output hardware. */
export async function probeNativeAudio() {
  // A missing native module must fail this probe; there is no JS audio fallback.
  const {OfflineAudioContext} = await import('react-native-audio-api');
  const sampleRate = 48_000, frames = 2_400, expected = 0.125;
  const context = new OfflineAudioContext(1, frames, sampleRate);
  let source: ReturnType<typeof context.createBufferSource> | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined, started = false, completed = false;
  try {
    const input = context.createBuffer(1, frames, sampleRate);
    input.getChannelData(0).fill(expected);
    source = context.createBufferSource(); source.buffer = input;
    source.connect(context.destination); source.start(0); started = true;
    const output = await Promise.race([
      context.startRendering(),
      new Promise<never>((_, reject) => {timer = setTimeout(() => reject(new Error('Native audio rendering timed out')), 8_000);}),
    ]);
    completed = true;
    if (context.state !== 'closed' || output.numberOfChannels !== 1 || output.sampleRate !== sampleRate || output.length !== frames) throw new Error('Native audio shape mismatch');
    const samples = output.getChannelData(0);
    if (samples.length !== frames || samples.some(sample => !Number.isFinite(sample) || Math.abs(sample - expected) > 0.00001)) throw new Error('Native audio graph mismatch');
    return {scope: 'OFFLINE_NATIVE_GRAPH_ONLY', frames, sampleRate};
  } finally {
    if (timer !== undefined) clearTimeout(timer);
    context.oncomplete = null;
    if (source) {
      source.onended = null;
      if (started && !completed) {try {source.stop(0);} catch { /* Still disconnect if native rendering failed. */ }}
      source.disconnect();
    }
    // OfflineAudioContext closes when rendering finishes and has no close() API.
    // Its short graph has no device session, recorder, microphone, file or URL.
  }
}
