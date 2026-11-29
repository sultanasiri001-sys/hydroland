# Native acceptance navigation diagnosis — 29 November 2026

The two observed failures occurred while navigating from the home menu to notifications. Builds and the separate native capabilities flow succeeded. This change retains all routes, assertions, authentication steps, and 44 product screenshots. It does not claim a successful rerun or physical-device acceptance.

## Evidence

| Platform | Source | Observed failure |
|---|---|---|
| iOS | Main run `46240402011`, job `141280750407`, artifact `15302927072`; Maestro 2.13.0 | `nav-notifications` bounds were `[39,820][363,868]` on a 402×874 logical display. Its scrolling ancestor ended at y840 (`[0,62][402,840]`). Only 20 of the button's 48 vertical points were within that viewport. Maestro reported 100% visibility using display bounds and tapped its center at `(201,844)`, below the viewport. The subsequent failure hierarchy and screenshot still show `home-screen`. |
| Android | PR736 merge source `6ca45d3722071ca132e45e505b610af528b7e3a1`, run `46242247212`, job `141282479804`, artifact `15303655154` | The 320×640 emulator made nine upward swipes during the 20-second search. The failure screenshot and hierarchy reached documents, research, people and executive menu entries. Notifications had not been reached. The failed command was `scrollUntilVisible`, before a notification navigation tap. |

Artifact ZIP SHA-256 values reported by GitHub:

- Android: `b4bfa043da454680711bec81e7839fcdad9a966f999b20bd0e9df60171637272`
- iOS: `6f37830ac3507fb7d369ed0df729c06671c23231fca442a49d1bae0e7c01a67f`

Downloads and extracted screenshots/hierarchies were inspected locally. There is no evidence in these failures of a notifications API error; neither run established navigation to that screen.

## Change

`apps/mobile/.maestro/product-journeys.yaml` now uses `centerElement: true` for 84 scroll targets followed by interaction, including navigation and return buttons. This moves an interactable target away from the screen edge before tapping instead of trusting a full-display visibility percentage. The 30 searches for `nav-*` entries have a bounded 90-second search budget so the expanded home menu remains traversable on the small emulator. Record visibility checks and screen assertions retain their original conditions and timeouts.

The behavior is the supported Maestro `scrollUntilVisible` option: [official command documentation](https://docs.maestro.dev/reference/commands-available/scrolluntilvisible.md). Its centering option keeps scrolling to move the target more than 30% away from the relevant viewport edge, with bounded attempts if the end of the list prevents further motion.

## Local verification and remaining gate

Both YAML documents parse with the existing `yaml` dependency. A structural comparison of the parsed before/after flows, normalizing only `centerElement` and the 30 navigation timeout values, is identical. All 44 unique Arabic/English product screenshot names and every assertion remain present; no optional command or route bypass was introduced.

The next native CI run must establish the corrected interactions on Android and iOS. These local checks are not a substitute for that gate. No app permission, fixture authority, production record, API, or product navigation was changed.
