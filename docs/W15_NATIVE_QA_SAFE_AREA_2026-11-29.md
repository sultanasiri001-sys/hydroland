# W15 — Native capability screen safe area

The QA capability route is installed only in the disposable native acceptance
build. Its previous root `View` placed the title 24 points from the top of the
headerless route without accounting for the status bar or display cutout.

The route now owns a `SafeAreaProvider` and a `SafeAreaView` on all four edges.
Content padding lives inside that safe area. A `ScrollView` keeps the run control
and result reachable when text is enlarged or the available height decreases.
Automatic scroll insets are disabled because the enclosing safe area already
owns them. The title also has the native accessibility header role.

The crypto, SecureStore, file cleanup, run lock and result logic are unchanged.
The existing offline test boundary represents the two safe-area components;
it does not simulate or certify device geometry.

## Verification

- `node apps/mobile/scripts/offline-security.test.mjs`: **28/28** existing groups
  passed, including the actual QA probe code with synthetic native boundaries,
  authenticated encryption checks, removal of its temporary file/key and zero
  HTTP requests. Local Node was 24.22.3 and TypeScript was 5.9.3 for this run.
- `npm --workspace @hydroland/mobile run typecheck`: passed after the exact
  lockfile's mobile dependencies were installed. This is a source/type check,
  not a native layout measurement.

The existing `Mobile validation` workflow builds the source, runs the native
capability check on Android/iOS virtual devices and retains
`native-capabilities.png`. Its matching post-change iOS image must be inspected
before the visual part of W15 is marked accepted. A physical iPhone/Android
check and human visual acceptance remain separate Q01 requirements. No physical
device, production signature, store approval or before/after native screenshot
is claimed by the local checks above.
