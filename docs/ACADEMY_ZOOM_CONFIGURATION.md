# Academy Zoom configuration and operational acceptance

Implementation date: 2026-11-29. The adapter and signed webhook are implemented. Automated verification uses a disposable loopback protocol fixture, never a real Zoom account. No official credentials or genuine meeting/attendance acceptance have been supplied; `officialConnectionVerified` remains `false`.

## Secure account setup

An authorized Zoom account administrator creates and activates an official **Server-to-Server OAuth** app for the organization. Select the managed host account that actually conducts these classes. Add the minimum account-level granular scopes used by this adapter:

| Operation | Granular scope |
| --- | --- |
| Create a meeting for the configured host | `meeting:write:meeting:admin` |
| Read the exact mapped meeting | `meeting:read:meeting:admin` |
| Update the mapped meeting schedule | `meeting:update:meeting:admin` |
| Delete the mapped meeting | `meeting:delete:meeting:admin` |
| Participant joined/left subscriptions | `meeting:read:participant:admin` |

Zoom may display its supported classic `meeting:read:admin` / `meeting:write:admin` scopes for older apps. Confirm the granted capabilities in the actual activated app; no list-users, recording, email, payment or certificate permission is needed. Account licenses, meeting authentication policy and simultaneous meeting limits must support the chosen host.

Set these variables through the deployment's secure secret settings. Do not commit, paste into reports or put their values in browser forms:

| Variable | Meaning |
| --- | --- |
| `ZOOM_ACCOUNT_ID` | Account ID from the activated official app |
| `ZOOM_CLIENT_ID` | Server-to-server app client ID |
| `ZOOM_CLIENT_SECRET` | Server-to-server client secret |
| `ZOOM_HOST_USER_ID` | Host user ID or email owned by that account |
| `ZOOM_WEBHOOK_SECRET` | App event-subscription secret token, at least 16 characters |
| `HYDROLAND_ZOOM_ENABLED` | Literal `true` only after approved account setup |
| `HYDROLAND_ZOOM_APPROVAL_REFERENCE` | At least 10 characters identifying the actual operational authorization |

The API uses `POST https://zoom.us/oauth/token` with the `account_credentials` grant and `account_id`, then `https://api.zoom.us/v2`. Origins are fixed, redirects are refused, requests expire after eight seconds and responses are limited to 256 KiB. Tokens stay in server memory. The provider's private host `start_url` is never stored or returned.

`GET /api/v1/training/academy/live/configuration` is authenticated and returns safe status flags only. Missing or disabled configuration is `NOT_CONNECTED`; supplied configuration is `CONFIGURED_NOT_VERIFIED`. A provider response changes the individual class to `PROVIDER_RESPONSE_VERIFIED`; this is a protocol observation, not a signed operational acceptance. Synthetic responses are explicitly `TEST_RESPONSE_VERIFIED`.

## Webhook setup

Configure the public HTTPS event endpoint:

`https://<actual-api-origin>/api/v1/training/academy/live/zoom/webhook`

Subscribe to `meeting.participant_joined` and `meeting.participant_left`. Preserve original JSON request bytes through the reverse proxy. Production Nest runs with `rawBody: true`; parsing or reserializing in a proxy changes the signature. The endpoint returns HTTP 200 on successful challenge/event processing.

The URL-validation challenge returns the original `plainToken` and its SHA-256 HMAC `encryptedToken`. Each delivery verifies `x-zm-request-timestamp` within five minutes and `x-zm-signature` against the exact `v0:<timestamp>:<raw-body>` bytes, using constant-time comparison. The body budget is 256 KiB. Attendance also requires the exact configured account ID, mapped meeting ID and UUID, original class time window, current enrollment/source/role access and a verified participant email matching the canonical student or assigned instructor. Duplicate receipts are protected by a durable unique event hash.

The host must require authenticated Zoom participants and control waiting-room admission. The provider's email-display rules can omit attendee email; such receipts are deliberately rejected rather than guessed from a display name. Validate email visibility and the actual organization's admission policy with the real app before acceptance.

## Original schedule and private access

Plan a live class from an existing future `SCHEDULED` TrainingSession whose **native session evidence** explicitly records `trainingStandardContext.environment: ONLINE`, with an `ONLINE` or `BLENDED` stage and no physical trip, vessel or facility reference. An ONLINE-labeled stage alone is insufficient: water, classroom, surface and missing-environment sessions are rejected. The link is through the original session, stage, record and enrollment; where academy content is bound, the pinned curriculum is checked. Individual lessons are not separate provider meetings.

Every live class, including a catalog course, requires the original reviewed native `trainingStandard` binding, current instructor credentials, source approval, participation and program restrictions. Catalog publication and curriculum access never replace those operational requirements. General programs can use an independently approved native ONLINE profile with no water activity or invented depth. The catalog's operational-profile ID/hash must match the exact approved native source, agency and program.

The live adapter consumes an existing original schedule; it does not create a parallel schedule. The original native workflow adopts the approved ONLINE source, renews personal consent for that exact source, activates the enrollment, and creates the canonical ONLINE stage/session through ordinary training endpoints. The live acceptance fixture exercises those HTTP commands; only synthetic identity, membership and qualification evidence are supplied as prerequisites. It does not insert an ACTIVE enrollment or successful session directly.

Current verified administrators, current center operators and the currently assigned instructor with center access can manage the plan. The original TrainingSession remains authoritative for date, instructor and cancellation. Changing its schedule suppresses stale joining until an explicit provider synchronization; cancel it before deleting the provider meeting. Each mutation carries the current revision and a stable UUID request identifier.

Only the canonical student and currently assigned instructor can retrieve the private joining URL during the class window, starting 30 minutes before the original time. List and management responses never contain that URL. Reads check current account, enrollment, center, assignment, eligibility, content/finance and curriculum scope. Suspended access or a changed source immediately prevents a new private URL read. Already-issued Zoom URLs are controlled by Zoom: they are not app-issued expiring tokens. The join result therefore declares `expiresAt: null` and `urlExpiryEnforcedByProvider: false`. Real waiting-room/authentication behavior and already-issued link revocation must be accepted operationally; do not claim instant revocation inside Zoom.

Provider receipts are separate observed evidence. They do not mark original session attendance, completion or skills; do not issue a certificate; and do not modify enrollment or payment state. In-app schedule notifications use existing notification storage. The adapter sends no outside email or text messages.

## Ambiguous operations and recovery

Provider calls run once outside retrying database transactions. A durable reservation precedes the call. The current actor, source, configuration fingerprint and revision are checked again before finalization. Any uncertain response or failed database finalization marks the operation `UNCERTAIN` and blocks automatic creation/retry and private joining. A reservation abandoned for two minutes is also exposed for recovery.

An active verified administrator reviews the actual Zoom account, then submits:

`POST /api/v1/training/academy/live/classes/<class-id>/reconcile`

The body contains a new `requestId`, `expectedRevision`, optional numeric `meetingId` when creation never persisted its mapping, `reviewed: true`, and a meaningful `reviewReference` of 10–300 characters. Recovery performs an exact provider GET. It matches the mapped UUID and the unguessable class/source agenda recorded in durable reservation evidence, then adopts the verified old/new source. The source fingerprint includes the original native binding and session context. A canonical source mismatch continues blocking joining until synchronization. A provider 404 resolves only an exact mapped cancellation after the original session is cancelled. An arbitrary missing ID cannot clear ambiguous creation or synchronization. No reconciliation operation automatically creates another meeting or deletes an unrelated one. Cleanup may inspect an older or changed source solely to reconcile/cancel its mapped provider meeting; that scope never authorizes joining, provisioning, synchronization or attendance receipt ingestion.

## Actual commissioning required

1. Securely configure the approved official app, host, scopes and webhook secret; confirm configured status without displaying secret values.
2. Validate the signed URL challenge through the public reverse proxy and verify challenge/event HTTP 200 delivery in Zoom's app logs.
3. Run one approved real class from its original session. Verify Arabic/English management views, private learner/instructor joining, authenticated waiting-room admission and the organization/account match.
4. Confirm real joined/left receipts include the canonical participant email, retain one receipt per event on redelivery and never grant competence or certificates.
5. Reschedule, synchronize and cancel the original session and provider meeting. Exercise uncertain-response recovery and confirm stale/unauthorized joining is blocked.
6. Explicitly verify provider-side handling of already-issued links, account/role suspension, host limits, privacy/retention and support ownership. Record evidence and actual operational approval separately from automated synthetic tests.

No application setting in this implementation can manufacture that acceptance or change `officialConnectionVerified` to true.

## Disposable automated checks

`academy-zoom-contract.test.mjs` compiles and exercises the actual provider with native loopback HTTP. `academy-live-http-db-e2e.mjs` uses the real Nest controllers and a fresh disposable PostgreSQL schema. Both use synthetic identities and provider payloads.

The synthetic provider override requires **all** of `NODE_ENV=test`, `ACADEMY_ZOOM_TEST_CONFIRM=DISPOSABLE_LOOPBACK_ONLY` and `ACADEMY_ZOOM_TEST_ORIGIN=http://127.0.0.1:<ephemeral-port>` (or exact IPv6 loopback). Paths, credentials, query strings, public hosts and production mode are refused. Test-mode client operations without that guarded override are also refused. Never configure these variables in a deployed service.

Official references reviewed: [Server-to-server OAuth](https://developers.zoom.us/docs/internal-apps/s2s-oauth/), [granular scopes](https://developers.zoom.us/docs/internal-apps/oauth-scopes-granular/), [Meetings API](https://developers.zoom.us/docs/api/meetings/), [Meetings events](https://developers.zoom.us/docs/api/meetings/events/), [webhook protocol](https://developers.zoom.us/docs/api/webhooks/).
