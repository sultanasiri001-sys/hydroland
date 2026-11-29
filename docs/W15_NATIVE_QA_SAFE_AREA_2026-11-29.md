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

## Matching iOS simulator evidence reviewed

The post-change image was downloaded from [Mobile validation run 46238372456](https://github.com/sultanasiri001-sys/hydroland/actions/runs/46238372456),
artifact `15301053741` (`native-ios-acceptance-evidence`), and inspected on
2026-11-29. Its archive SHA-256 matches GitHub's artifact digest:
`451c449f7d0ae3af149e310a054fe16f1f16f2cd80dc8d9c300f96820f975455`.
The recorded source is commit `eefa262a54d51c145361d10110a075a4b52cd847`,
tree `97a47393a3561562bd1ecc67223d638f344b22a4`.

On the **iPhone 17 Pro / iOS 26.4 simulator**, the full two-line title sits below
the status bar. The run button and **PASS** result are visible, with no observed
title/status-bar or horizontal-edge overlap. The workflow reports
`nativeUiTestsPassed: 2` (both native flows). This resolves the reported W15 title overlap for
this matching simulator build.

![Matching iOS capability screenshot](evidence/w15-2026-11-29/ios-native-capabilities.png)

The retained [review manifest](evidence/w15-2026-11-29/visual-review.json) binds
the screenshot to the artifact and source. Screenshot SHA-256 is
`745becd003bae660913165f0e68ecf8c119f6051181aa26ee88bf779c3eedb83`.

A physical iPhone/Android check and human device acceptance remain separate
Q01 requirements. No physical device, production signature, store approval,
large-text native run or before-change screenshot is claimed by this evidence.
