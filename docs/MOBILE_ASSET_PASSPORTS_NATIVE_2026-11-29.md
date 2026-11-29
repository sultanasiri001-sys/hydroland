# Native asset passports

`/asset-passports?kind=EQUIPMENT|MARINE&sourceId=<actual source ID>` opens the
native source record. Optional `reference` pre-fills a QR reference for an
explicit authenticated verification. `AssetPassportPanel({kind, sourceId})`
is also exported for source workspaces. Shared navigation is integrated
separately; equipment and marine cards link to this route.

The implementation uses the existing `AssetPassportsController` and
`AssetPassportsService` contracts: current source read, first issue, explicit
version update, permanent revocation, and authenticated QR verification.
Commands match `passportCommand` in `asset-passport.domain.ts`, including
request ID, passport version, and native source digest or revocation reason.
Current authority and the source are re-read before every command. The server
retains ownership, account, membership and row-lock enforcement.

The native view presents current identity, source state, equipment inspection
or marine document/readiness evidence, historical snapshots, revision states,
revocation and the latest 100-version history limit. It keeps CURRENT, STALE,
SUPERSEDED and REVOKED distinct. A changed source cannot be issued with a stale
digest, a revoked passport cannot be reactivated, and advisory evidence cannot
be promoted to operational or safety clearance. QR verification presents only
the bounded fields returned by its existing privacy contract.

## Local QR implementation

`product-asset-passport-qr.js` adapts the already vendored web encoder by
exporting its unchanged Boolean matrix and renaming its internal loader for
Metro. The accompanying MIT/Apache-2.0 notices are retained. Native Views render
the exact matrix with black/white modules, a four-module white quiet zone and
explicit left-to-right direction. The selected version alone renders its QR;
historical versions remain selectable. There is no WebView, remote QR service,
new dependency, automatic verification request or invented barcode.

## Verification and limits

`node apps/mobile/scripts/product-asset-passports-ui.test.mjs`: **12/12 passed**.
The real mobile React/API/session tests cover explicit issue/update/revoke,
strict command parsing through the actual backend pure domain, historical
snapshot retention, exact web/native QR matrix equality, quiet zone and RTL
direction, equipment/marine scope, private verification, false-clearance
rejection, concurrent source changes, management withdrawal, changed intent
during a held preflight, and logout. TypeScript validation passed.

Testing used synthetic loopback responses: zero production writes and zero
external QR/provider requests. Matrix parity is not a claim of a physical
camera scan or production-issued passport. Final integrated native build and
device evidence remain separate; no operational or human acceptance follows
from these implementation tests.
