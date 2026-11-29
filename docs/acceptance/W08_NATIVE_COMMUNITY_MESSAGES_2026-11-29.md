# W08 native community and private messages — source receipt

Date: 2026-11-29. Base: `751230beee03e00fd77141b088969c49d7a7e624`.

## Implemented behavior

The Expo app now has native `/community` and `/messages` routes. They use React Native fields, choices, cards and controls; they do not embed the web application or display raw response JSON.

Community includes published posts and events, reviewed post creation/editing with the existing `expectedUpdatedAt` conflict pin, withdrawal and reporting, volunteer registration/cancellation/history, consultation and meeting requests, moderator post/event/attendance/engagement decisions, restricted report evidence and retention release/purge controls. F03 includes approved program terms, explicit source-bound membership and volunteer consent, opted-in buddy aliases/regions, stable-key buddy requests and decision history. Policy/program authoring creates document drafts; adoption/activation sends the selected approved document version and hash. No policy is activated by mounting a screen or by the tests.

Private messages include conversation creation/list/history/cursor pagination, text sending, explicit read marking, withdrawal and abuse reports for two-person conversations. An uncertain non-idempotent text/create response requires history/list review before another send. Private audio uses the existing authenticated byte endpoint and the existing stable-key upload endpoint. Existing legacy external media links remain explicit external-source actions and never receive an authorization token from the native client.

## Audio format and privacy

`react-native-audio-api@1.0.1` supplies the actual native recorder and playback context. Capture uses its native resampled/remixed 16 kHz mono callback. The client verifies that callback format, bounds the samples to 120 seconds, and constructs canonical PCM16 WAV bytes. It never enables file output. The existing server limits remain 120 seconds and 4 MiB; a full 120-second 16 kHz mono recording is 3,840,044 bytes.

The microphone is requested only after the user reads and accepts the displayed audio notice and explicitly presses record. D16 is checked again before recording and before upload; changed/off policy invalidates the draft and consent. Upload retries keep the same bytes and request key. Backgrounding, route departure, identity replacement and explicit deletion stop the native recorder/context and zero the retained draft/chunks. Pending permission/start/decode results cannot revive discarded work. No background recording/playback mode or Android foreground audio service is enabled.

Official compatibility and configuration sources checked for this implementation:

- [Software Mansion compatibility table](https://docs.swmansion.com/react-native-audio-api/docs/other/compatibility/) — 1.0.x supports RN 0.86 with Fabric/New Architecture.
- [Getting started and Expo native plugin](https://docs.swmansion.com/react-native-audio-api/docs/fundamentals/getting-started/) — requires a native development/production build, not Expo Go.
- [Audio recorder](https://docs.swmansion.com/react-native-audio-api/docs/inputs/audio-recorder/) — native PCM callback, permission and recording APIs.
- The installed 1.0.1 package's `AudioRecorderCallback.h/.cpp` confirms callback resampling/remixing. `AudioRecorder.ts`, `AudioManager.ts` and plugin types were checked against the imports/options used here.

Expo 57 config introspection ran successfully using the real plugin: iOS microphone explanation present; no iOS audio background mode; Android RECORD_AUDIO and MODIFY_AUDIO_SETTINGS present; no audio foreground service. New Architecture compatibility is documented by the library; this receipt does not substitute for a native binary/device test.

## Verification actually performed

- Mobile TypeScript compile: pass.
- Native community React component/transport-contract groups: 11/11 pass.
- Native messaging/audio React component, recorder lifecycle and API-parser contract groups: 13/13 pass.
- Existing native product React/HTTP groups: 26/26 pass.
- Expo plugin config introspection: pass.
- `git diff --check`: pass.

The audio test executes the real API `inspectPrivateAudio` parser against client-generated WAV bytes, including exactly 120 seconds, signed PCM extrema, canonical base64, overflow and tampered-header rejection. Lifecycle tests cover denied permission, failed start/stop, native recording error, overlapping starts, late permission/start/decode completion, background cleanup, deletion/zeroing, authenticated playback, policy-off behavior, policy changes and stable replay payloads. Community tests cover source-bound consent, stale-edit conflicts, moderation revision pins, independent confirmations, and late private data after identity revocation.

These are real React-rendered native component tests with controlled OS/audio bridge boundaries and isolated transport contracts; session/bootstrap uses the existing loopback fixture. They do not prove microphone hardware quality, Android/iOS packaging, Bluetooth routing, real-device foreground/background behavior, production message delivery, policy approval or human acceptance. No production account data, provider send, actual user message, policy activation or human decision was performed.

## Integration boundaries

The work intentionally leaves shared index/navigation and shared fixtures to the coordinating agent. Tests depend on the `productWorld({nativeModules})` extension and query capture supplied by W02/W01 (`a45c666` / `9425fc9`); that borrowed harness is not part of this commit. The root coordinator generates the combined package lock once alongside Google Sign-In. Do not hand-edit the lock.

`/documents?documentId=…&organizationId=…` and `/customer-service?caseId=…` are agreed W09 destinations. Publish the combined native navigation only when those routes are present. This source receipt does not change the action ledger into operational acceptance or mark D16/D19/X90 passed.
