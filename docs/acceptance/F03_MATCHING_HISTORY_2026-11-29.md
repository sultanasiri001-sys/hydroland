# F03 matching request history pagination

The personal F03 endpoint previously rejected its entire response once an account
had more than 200 matching requests, including resolved history. This removed the
current membership and request withdrawal controls from the community interface.

`GET /community/f03/mine` now returns up to 200 requests and a nullable
`nextRequestCursor`. Supply the cursor as `beforeRequestId` to read the next
page. The native timestamp and ID are compared inside PostgreSQL, preserving
sub-millisecond timestamps and deterministic ordering for simultaneous records.
The cursor lookup and result query both retain the current account scope.
Unknown, malformed and repeated query fields are rejected. Existing guards,
current source/consent checks and `private, no-store` remain in effect on every
page. The Arabic/English interface replaces the current page, exposes older and
latest navigation, and retains its existing session and request-generation fences.

## Local verification

- Node 22.23.5, disposable PostgreSQL 17.12, actual additive F03 migration and
  append-only audit protection: 22/22 existing and new native HTTP groups passed,
  with no failures or skips. The new group uses 205 historical requests sharing
  a native timestamp and an older real pending request. It verifies complete,
  nonduplicated pagination, withdrawal through the second page, current membership,
  account isolation, strict query validation and suspended-account denial.
- Built web, system Chromium, existing F03 Playwright suite: 14/14 passed,
  including older-page withdrawal, bilingual navigation, delayed-page authority
  revocation, and the existing Arabic/English 320/1024px views.
- JavaScript syntax and whitespace checks passed. Integration typecheck, build,
  lint, CI and publication remain the responsibility of the release change.

The regression is wired into the existing `community-f03-http-checks.mjs` and
`community-f03.spec.js` suites, which are already included in the project CI.

This fixes request-history growth only. The separate 100-membership and program
catalog bounds remain unchanged. It creates no real program adoption, participant
consent, field operation or external certificate, and does not close HYD-50's
remaining operational acceptance.
