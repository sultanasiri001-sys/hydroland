# F04 — Current customer-case follow-up and safe action recovery

Date: 29 November 2026, Asia/Riyadh.
Base: `e73c7056e540175c6a26fe407d9088b7408cb66b`.
Scope: the existing customer-service inbox and its native case workflow.
Status: implementation and local isolated acceptance complete; final release CI,
merge identity and live deployment are recorded by the black-group release.

## Gap addressed

The inbox previously kept staff actions available after a connection loss and
could submit an action using an older case view. Its existing transaction and
role checks did not bind that action to the version actually read by the staff
member. A customer reply could arrive without changing the case row timestamp.

The same inbox now shows the source read time, case change time and reviewing
account. Detail reads issue a signed, two-minute review receipt. This is a
technical screen freshness limit, not a response SLA or an operational safety
threshold. Case assignment, waiting for a customer, escalation and resolution
require that receipt. Existing direct API callers must first GET the case in
the same authenticated session and send `reviewToken` from its `review` object.

## Controls and evidence

| F04 concern | Implemented behavior | Verification |
| --- | --- | --- |
| Current source | The receipt binds a nonce to the actor, real session, case, source digest and administrator/account revisions. The source includes interactions as well as the case row. | Native HTTP/PostgreSQL verifies source metadata, changed replies, actor/session/case substitution and withdrawal followed by re-grant of the administrator role. |
| Stale or invalid reading | HMAC purpose separation, strict base64url validation, fixed expiry and live source/authority comparison reject missing, altered, expired or stale receipts with 409. | Valid, tampered, non-ASCII signature, expired, cross-session and stale-source requests are exercised; rejected attempts preserve case state and audit counts. |
| Safe screen stop | Offline, elapsed freshness and an uncertain save response disable staff actions. A local pause is also available. No queued action is sent on reconnection. | Arabic/English browser cases cover offline/online, manual pause, expiry, failed refresh, uncertain save and explicit recovery. |
| Deliberate recovery | Returning online leaves the screen paused. The user explicitly refreshes the source to resume. A same-case draft survives this refresh; the source and permissions are rechecked. | Actual built UI → real API → PostgreSQL: disconnect, reconnect, refresh, assign, new customer reply, rejected stale resolution, refresh and one accepted resolution. |
| Authority and atomicity | Real session and verified ADMIN authority are rechecked under the serializable transaction; account identities are locked in deterministic order. The action and review metadata share the mandatory audit transaction. | Existing lifecycle fixture covers assignment restrictions, customer-only resolution acceptance, tenant isolation, simultaneous commands, audit failure rollback and provider-appeal separation. |
| Cache and privacy | Inbox, assignee and detail GET responses use `Cache-Control: private, no-store`; UI requests use `cache: no-store`. Receipts contain source/authority digests, not messages or case text. Session IDs and receipt tokens are absent from action audit metadata. | HTTP headers and receipt/audit shapes are checked. Browser logout and role/session changes clear private case controls and content. |
| Navigation and safety boundary | A safety-concern case explains that support follow-up cannot grant trip or navigation clearance. No map, marine clearance, provider entitlement, trip release or safety override is created. | Both localized views and the native browser flow verify the boundary. Existing A14/D04 and D19 acceptance remain independent. |

## Local runs

- API and web builds passed on Node `v24.22.3` available in this workspace.
- The existing customer-case browser suite passed **25/25** scenarios, including
  eight new F04 cases across Arabic and English. Its API fixtures are simulated;
  this count is not a production operations measure.
- The extended native lifecycle fixture passed against disposable PostgreSQL
  **17.12**, with the database and browser in **Asia/Riyadh**. It also executed
  the shipped static app in Chromium with real login sessions and native case
  endpoints. A same-origin loopback proxy forwarded real responses without API
  mocks. Requests to external hosts were blocked.
- The native run was repeated after the malformed-signature and cache-control
  corrections. State, interactions and audit were checked independently of the
  UI. It ended with `RESOLVED`, preserving the customer's separate acceptance
  step before `CLOSED`.
- Existing CI already builds the web application and installs Chromium before
  `customer-case-lifecycle-http-e2e.mjs`; the native browser scenario runs from
  that existing step. CI uses the repository's Node 22 target. Local Node 24
  evidence does not replace the final Node 22 release gate.

The focused form-library workflow replays that same grouped API step. Its first
candidate run exposed missing browser preparation in that separate job. It now
builds the web application and installs Chromium before the replay. The native
browser scenario remains mandatory; missing dependencies or browser failures
are not converted into a skipped or passing result.

The modified private-message review fixture obtains the same fresh review token
before its existing assignment/resolution actions. Its separate native
HTTP/PostgreSQL regression passed against a disposable `a15test` database,
including the 30-day boundary, case-scoped review, mandatory audit, two-person
hold release and purge. Its evidence-hold release workflow and the customer
reply/acceptance endpoints are unchanged.

## Remaining acceptance boundary

This verifies the technical case-follow-up workflow with synthetic actors and
records in an isolated environment. It does not assert an actual customer
service operation, marine navigation approval, operational SLA, D19 provider or
data entitlement, external message delivery, payment, or owner UAT. Final real
operations and owner acceptance remain in Q01 on the deployed release.
