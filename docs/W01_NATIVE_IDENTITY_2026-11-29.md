# W01 — Native sign-in, activation and account administration

## Implemented native workflows

The existing Account screen now includes **Roles and accounts**. The native UI
uses the existing server routes without accepting a client-supplied actor or
granting a role locally:

| Workflow | Contract and retained boundary |
| --- | --- |
| Submit/follow a role request | `POST /activation-requests` accepts one of the six existing self-service roles. `GET /activation-requests/mine` shows status and decision history. A request remains pending; an active role or an already-pending request cannot be submitted again through the UI. |
| Resubmit additional information | `POST /activation-requests/:id/resubmit` retains the original request and is offered only for `MORE_INFORMATION_REQUIRED`, with confirmation that the profile/evidence has been updated. |
| Independent activation review | `GET /activation-requests/review-queue` and `POST /activation-requests/:id/decision` require current ADMIN/REVIEWER authority. Own requests have no decision control. Rejection/more-information requires a reason of at least five characters, and changing the decision/reason resets its confirmation. |
| Account search and paging | `GET /admin/accounts?search=...&cursor=...` retains server-only verified-admin authorization and the returned page cursor. Secrets are not returned by the existing server projection. |
| Suspend/reactivate an account | `PATCH /admin/accounts/:id/status` sends the exact displayed `expectedUpdatedAt`, bounded reason and explicit `reviewed:true`. The server retains self/last-admin guards, current authority checks, audit recording and session revocation. Unverified, archived and own accounts are not exposed as editable targets in this UI. |

All private views retain the established current-account/session-generation and
role-change guards. Held review output is discarded after revocation. Status and
form controls have authored Arabic/English labels.

## Google sign-in

`@react-native-google-signin/google-signin` is pinned to **17.0.0**. The native
SDK obtains an ID token for the web client ID returned by the current
`GET /auth/google/config`. That credential is sent only to the existing
`POST /auth/google`. The server's signature, audience and verified Google
identity policy is unchanged. No Google profile object is trusted as the app's
account identity.

The result enters the same application-session adoption code as password login:
current `/me` validation, durable SecureStore persistence, revocation of a
replaced session, cancellation fencing and the existing ephemeral MFA challenge.
Only a verified application session can complete the protected native return.
No Google ID/access token is persisted by the app, placed in a URL or logged.
The SDK sign-in state is cleared after the interactive result; no offline Google
access or additional Google API scopes are requested.

The button is unavailable when the server is unconfigured, in the isolated QA
build, on a non-native platform, or on iOS without the build's public iOS client
ID. `HYDROLAND_GOOGLE_IOS_CLIENT_ID` derives the registered callback scheme through
the package's Expo config plugin; malformed IDs and any such setting in an
acceptance build are rejected. Android's package/signing fingerprint and iOS's
bundle/client must be registered in the owner's Google project before a real
provider journey can succeed. This work does not create those project records or
alter production provider configuration.

Implementation references:

- [Expo Google authentication](https://docs.expo.dev/guides/google-authentication/)
- [Google Sign-In native configuration](https://react-native-google-signin.github.io/docs/original)
- [Google Sign-In Expo plugin setup](https://react-native-google-signin.github.io/docs/setting-up/expo)

## Executed evidence

- **10/10** new real React + loopback HTTP groups: pending activation, resubmission,
  independent decision/confirmation, exact account-status revision/paging,
  role revocation, Google credential exchange, duplicate taps, late cancellation,
  provider cancellation, MFA boundary and refusal by the application server.
- The full mobile test command passed, including the existing **28** offline,
  **26** product and **6** W02 profile groups. They overlap and are not summed as
  independent acceptance scenarios.
- **22/22** actual Nest/PostgreSQL mobile contract groups passed. Four added
  identity groups check role request scope, independent review/resubmission,
  verified-admin search/status/audit/session invalidation, and denial of Google
  login without provider configuration. No request reached Google or another
  actual provider.
- **5/5** native configuration tests passed, including safe derivation of the
  public iOS callback and refusal to connect it in QA. The installed Expo
  prebuild-config command also resolved the Google plugin with a labelled
  synthetic public client identifier. This was configuration evaluation, not an
  iOS binary build or Google project registration.
- Mobile TypeScript validation passed. Local Node was 24.22.3; the canonical CI
  runtime and matching source-bound native build remain separate evidence.

The native flow additionally requires Arabic/English role-request screenshots,
for **23** images in the current complete recorder. Its QA Google provider is
disabled. Passing a synthetic SDK boundary does not claim an actual Google
account login, physical device acceptance, production signing, operational role
assignment, real independent human decision or store acceptance.
