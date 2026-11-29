# W02 — Native professional evidence and dive records

This change implements the professional-profile gap recorded in the 27 November
D05 web/native matrix. It adds **Professional evidence** and **Dive log** sections
to the existing authenticated Account screen. It does not assert completion of
the other W01–W09 areas or replace Q01's real-device and human acceptance.

## Implemented contracts

| Native operation | Existing server contract and boundary |
| --- | --- |
| Select national-license/qualification evidence and retain a written eligibility reference | `GET /credentials` supplies the current account's choices; `PATCH /me` sends only the three source-reference fields. The server verifies credential ownership. Clearing sends explicit `null`; an unavailable saved link is shown and must be reviewed/unlinked explicitly. |
| Read the selected evidence | Credential issuer, number, dates and verification status remain visible. Each original document uses a fresh `GET /credentials/:credentialId/documents/:documentId/access` call and a current-session check before opening its HTTPS URL. A reference link does not change verification or eligibility. |
| Read/create personal dive logs | `GET/POST /dive-logs` resolves the account from its authenticated session. Site, valid Gregorian date, bounded depth and whole-minute duration are validated; new entries remain drafts. Source-trip/participant references, eligibility, verification time and notes are displayed as returned. Creation sends no owner, source-trip, reviewer or verified-status override. |
| Review a dive log | `GET /dive-logs/review` and `PATCH /dive-logs/review/:id` retain the current ADMIN/REVIEWER/assigned-INSTRUCTOR guards. The interface excludes the current account's own log, requires an independent confirmation and requires a rejection reason. The server enforces those boundaries and records the audit event. |
| Export personal logs | Explicit native sharing re-fetches only `/dive-logs`, marks the scope `MY_DIVE_LOGS` and removes the temporary private JSON copy after sharing. Reviewer queues are not exported by this action. |

The views use the existing current-identity, session-generation and role-change
guards. Background masking, language changes and form drafts use the established
native product components. No web page or WebView substitutes for the native
forms. Account replacement or a confirmed role revocation discards held private
responses before display or document opening.

## Executed local checks

- **6/6** new real React + loopback HTTP behavior groups in
  `product-profile-ui.test.mjs`: source selection/unlink, missing reference and
  language/draft handling, late private-document access after account replacement,
  validated draft creation and original-source presentation, independent review,
  revoked review authority and current private export cleanup.
- **26/26** existing native product React/HTTP groups passed unchanged in scope.
  These overlap with the focused groups and are not added as unique acceptance
  scenarios.
- **18/18** actual Nest + PostgreSQL contract groups passed in the extended
  `product-api-http-db.mjs` suite. Three new groups check professional credential
  ownership, owner-scoped draft logs and independent review/audit/revocation. The
  final revocation group now also checks both new dive-log entry points.
- The API was compiled locally from this source with the current generated Prisma
  client. Mobile TypeScript validation passed. Local Node was 24.22.3; API and
  mobile TypeScript were 5.9.3 and 6.0.3 respectively. Canonical CI retains its
  own pinned runtime and must be inspected separately for the merged source.

The database was disposable and loopback-only. All test accounts, source records,
review decisions and provider responses were synthetic. No actual dive, real
license approval, external message, production mutation or human decision was
created by these tests.

## Native evidence gate

The native journey flow now requires four additional screenshots: professional
evidence and dive logs in both Arabic and English. `record-tests` requires all
**21** screenshot files, plus passing native capability and product flows, before
writing its acceptance receipt. The screenshot fixture includes only labelled
synthetic records and does not accept business writes.

This definition is not a claim that a post-change Android/iOS build has already
run. Inspect the matching workflow receipt and images before recording its
virtual-device result. Physical devices, original professional sources and an
authorized human's operational acceptance remain separately recorded.
