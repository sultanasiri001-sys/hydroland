# QA-only native audio graph probe

The disposable native-capability route now calls
`scripts/native-audio-capability.ts` after its existing encrypted-file and
SecureStore checks. The probe dynamically loads the pinned
`react-native-audio-api` and runs a real `OfflineAudioContext` when the compiled
QA app is executed. Missing native registration has no JavaScript fallback.

The input is one channel, 2,400 sample frames at 48 kHz, containing the constant
sample value 0.125. The native graph connects one buffer source to the offline
destination, starts it at zero, and waits for `startRendering()`. It checks the
closed state, channel count, length, sample rate and every returned sample.
An eight-second timeout fails the capability screen visibly as
`FAIL offline-audio-graph`; it does not silently skip this check. The source is
disconnected and callbacks/timer cleared in `finally`; an unfinished source is
stopped. OfflineAudioContext has no close API and closes after rendering.

The Android emulator workflow uses `-noaudio`. Offline rendering therefore
checks native module registration and graph processing without depending on a
host output device. This agrees with the SDK's
[OfflineAudioContext contract](https://docs.swmansion.com/react-native-audio-api/docs/core/offline-audio-context/)
and the local 1.0.1 implementation in `src/core/OfflineAudioContext.ts` and
`src/core/AudioScheduledSourceNode.ts`.

No microphone, recorder, recording permission, audio-session activation, HTTP,
message, user audio file or speaker playback is used. The production D16 audio
policy remains enforced in its own native UI. The probe does not activate it.

## Verification and claim limits

- **30/30** existing and expanded offline/source groups passed. The unit audio
  boundary is explicitly synthetic; it verifies probe success, missing native
  registration, rejected rendering, corrupted output, timeout and cleanup.
- The combined product TypeScript check passed using the installed 1.0.1 SDK
  types in an isolated validation checkout.
- The native acceptance source receipt now records the SDK version and the
  helper's SHA-256 separately from the generated route SHA-256.

The next matching Android/iOS QA run must execute this graph before native
runtime evidence is claimed. The earlier W15 screenshot from run 46238372456
predates this probe and proves the safe-area fix only. Even a successful native
graph run does not certify audible playback, microphone behavior, interruptions,
recording permission, real device acoustics or Q01 physical-device acceptance.
