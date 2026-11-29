# Expanded native acceptance journeys

The combined native build now requires **47 images**: three guest/capability
images plus 22 product views in each of Arabic and English. The expanded
Maestro flow visits center operations, training management, organization
membership, participation, document records, center finance and refund entry,
store/catalog and local cart, community posts and a private text thread.
The existing account, professional, dive-log, role request, credentials, trips,
bookings, customer training, personal finance and notification views remain.

The private-audio image shows **policy blocked**. It is not evidence of
microphone permission, recording, playback, upload, actual conversation consent
or real-device audio acceptance. No recording or financial command is submitted
by these screenshot journeys. Adding an item to the cart changes only local
screen state; its confirmation is left unchecked and its submit button disabled.

`startNativeProductFixture` enables the expanded read-only views on its loopback
server. The general fixture factory retains its original DIVER-only default for
existing React tests. The expanded server adds explicitly synthetic DIVE_CENTER,
INSTRUCTOR and ORGANIZATION assignments to reach their native screens. These are
not operational roles or production approvals. All private views still require
the fixture session; unsupported writes still fail. Only the existing synthetic
login/refresh/logout and notification read behavior remain writable.

The root's separate `product-commerce-fixture.mjs` supplies commerce/finance
views. `product-expanded-fixture.mjs` supplies center, organization,
participation, community, private-message and document read data. Neither file
is imported by production app or API code.

## Verification before native CI

- **8/8 real React/loopback HTTP groups** rendered the exact expanded fixture
  data against an isolated checkout of the combined product code. These include
  private-session rejection, unconfirmed local cart, unchanged financial input,
  separate document drafts and blocked voice policy.
- **26/26 existing native product React/HTTP groups** passed with the unchanged
  default fixture role model.
- The Maestro file parsed as valid YAML. Its 44 unique product screenshot names
  exactly match the expanded recorder's required names; three guest/capability
  images bring the required total to 47.

The combined source check used `4c1d6a916aca1332f4ec31ac4f29a6eedbc12b05`
plus the document-workspace change `599e026`, with these fixture updates applied
in an isolated validation worktree. Run
`node apps/mobile/scripts/product-expanded-fixture-ui.test.mjs` only with the
combined product source present.

These are preflight checks. The new 47-image Android/iOS run must complete on the
combined head before reporting native acceptance. A source/fixture test does not
replace physical devices, production signing, provider configuration, actual
financial authorization or the separate Q01 acceptance requirements.
