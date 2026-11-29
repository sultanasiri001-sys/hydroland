# Academy No-Code technical acceptance — 2026-11-29

## Scope and acceptance criterion

HYD-54 requires a verified top administrator to create a new, arbitrary maritime domain and training agency, course, curriculum and examination through the product, then make the reviewed material available to an eligible learner **without editing code or redeploying**. Diving is one supported subject, not a fixed catalog taxonomy.

The completed native HTTP/PostgreSQL evidence proves the data/API portion with synthetic non-diving navigation material. Final browser acceptance, Zoom acceptance, CI and publication remain pending in this handover; the release owner must update those statuses from final evidence.

## Components and contracts

All application endpoints below use `/training/academy` under the existing API prefix. Protected reads use access-token authorization and `Cache-Control: private, no-store`.

| Component | Primary contract |
| --- | --- |
| `academy-catalog.*` | `GET/POST admin/catalog`, `PATCH admin/catalog/:id`, `POST admin/catalog/:id/decision`, `GET admin/catalog/:id/history`; supporting admin centers/offers/enrollments, scoped center catalog/enrollments and learner `mine/catalog` |
| Native course offering | `POST admin/catalog/:id/offer`, `POST admin/catalog/:id/offer-status`; creates and changes the original `StoreCourseOffer` |
| `academy-content.*` | Draft/list `center/offers/:offerId/curricula`; center/reviewer curriculum and lesson previews; `review/curricula/:id/decision`; immutable `center/enrollments/:id/binding`; learner lesson, private PDF and acknowledgement routes |
| `academy-media.*` | Private `media` upload/list, `media/:id/decision`, privileged attachment preview and enrolled-learner lesson attachment; media is bound to its center and published training agency |
| `academy-assessment.*` | Versioned center question banks, curriculum examinations and independent decisions; learner exam listing, durable attempt start/resume/submit/results; center results and professional enrollment progress |
| `academy-live.*`, `academy-zoom.*` | Plan from an original `TrainingSession`; provision/synchronize/cancel/reconcile Zoom; scoped join and signed provider webhook attendance. Final provider acceptance is pending. |
| Web/native views | Administrator/center authoring, reviewer decisions, learner reader/media/exams/progress and professional progress views. Final browser/device status is pending below. |

Catalog kinds are `DOMAIN → AGENCY → TRACK → LEVEL → SPECIALTY`; `COURSE` may sit below an agency, track, level or specialty. Stable kind, code, parent and center scope are immutable. Course requirements belong only to `COURSE`; nonempty learning policies on taxonomy ancestors are rejected rather than presented as inherited requirements.

Authoring requests use UUID `requestId` identifiers. Catalog mutations use `expectedRevision`; original offer status uses `expectedUpdatedAt`; content/assessment mutations pin the expected content digest. Unknown authority/control fields are rejected. Catalog hashes canonicalize JSON definition ordering so PostgreSQL JSONB storage cannot change a reviewed digest.

Course policy supports minimum age, completed prerequisite course codes, explicit credential `{issuer,title}` pairs, practical skill codes and examination pass/attempt/time limits. Credential checks reuse `hasTrainingCredential`: verified status, matching issuer/title and current issuance/expiry. Legacy title-only requirements are restricted to the ancestor agency code as issuer. An examination cannot weaken its reviewed course policy.

## Roles, lifecycle and version pins

- Current active, email-verified `ADMIN` accounts manage global taxonomy and may author course material. Current authorized center members author only within their active center. Learners access only their own eligible active enrollment.
- Publication requires a different **person** from the author, with current verified administrator authority. A managing member of the authoring center cannot independently approve its course/content/media/assessment. Source account, role, membership and organization rows are checked under transaction locks.
- Catalog entries use `DRAFT / PUBLISHED / SUSPENDED / ARCHIVED`; immutable revisions use `DRAFT / REVIEW / PUBLISHED / SUPERSEDED`. Editing creates a revision; explicit submission precedes independent publication. Decisions have audit records and optimistic concurrency checks.
- Curricula and media use `DRAFT / PUBLISHED / REVOKED / ARCHIVED`. Questions and examinations likewise preserve distinct versions and withdrawal evidence. Published payloads have no editing endpoint; revisions are new records.
- A curriculum pins `catalogCourseId` and reviewed `catalogHash`. New publication/binding requires the current course policy. Existing bound learners retain their reviewed superseded policy revision while the current course and every ancestor remain published. Suspension, archive or expired/revoked content rights blocks current access without deleting historical evidence.
- Enrollment bindings are immutable. A new curriculum does not silently replace an existing learner's version. Lesson/media hashes, curriculum manifests, exam source snapshots and attempt hashes are revalidated. Assessment attempts use `IN_PROGRESS / SUBMITTED / EXPIRED`; server expiry consumes an attempt and cannot pass it.
- Private books/clips must match the lesson's exact media hash, center and ancestor training agency. A center's ownership of a file alone does not authorize reuse under another agency.

`AcademyContentService` exposes transaction-scoped `authorScope`, `currentCurriculum`, `currentPolicy`, `learningAccess`, `learningScope`, `learningManifest` and `learningLesson` for shared authorization and source validation. `learningAccess` preserves current account/enrollment/center, catalog, rights, original collection and participation gates; there is no non-diving bypass flag.

## Original operational boundaries and storage

The catalog provisions the existing `StoreCourseOffer`; enrollment continues through the original `POST /store/courses/:offerId/enroll` workflow. No second sales, payment, enrollment or financial engine was introduced. A free offering still follows the original collection contract. The existing participation gate accepts a non-diving activity code through matching signed sources, identity, consent and independent review.

Reading acknowledgements, automatic exam grades and Zoom attendance do **not** complete a `TrainingRecord`, grant a `TrainingSkill`, mark an operational session complete, issue an official certificate or post a financial entry. Existing practical assessment, instructor authority, training standards, medical/guardian/participation and certificate controls remain in the original workflows.

The original migration `20261129190000_academy_private_curriculum` remains intact. Additive `20261129210000_academy_full_learning` adds catalog/media/assessment/live tables and nullable legacy content bindings. Native foreign keys adapt new references to historical TEXT or UUID source identities without changing those source columns. Database checks enforce publication/closure metadata and valid attempt/result shapes; API hashes and mutation contracts enforce payload integrity and application immutability.

## Supported limits

| Area | Current limit |
| --- | --- |
| Curriculum | 1–20 ordered lessons; plain text up to 16,000 characters per lesson |
| Inline PDF | 2 MiB per PDF; 5 MiB total PDF bytes per curriculum |
| Private library | 8 MiB per asset; PDF, MP4 or WebM; private authenticated attachments |
| Questions | Single-choice and true/false only; no essay/manual-marking engine |
| Examination | 1–100 questions; 1–20 attempts; 1–240 minutes; server-controlled scoring and expiry, subject to stricter course policy |
| Catalog/read lists | Bounded administrative/learner listings; media supports cursor pagination. This change does not establish large-catalog performance acceptance. |

File parsing/container checks and an independently recorded file-safety reference are required. They are not evidence of an external malware scanner or of legal permission to use real material.

## Verification and evidence

The API TypeScript check and catalog/content contract checks passed locally. The following commands reproduce the relevant checks from the repository root, using Node 22 and existing installed dependencies:

```sh
npm run typecheck -w @hydroland/api
node --experimental-strip-types --test apps/api/scripts/academy-catalog-contract.test.mjs apps/api/scripts/academy-content-contract.test.mjs
```

For native suites, use only an explicitly disposable loopback PostgreSQL database named `participation_test_d01_academy_complete` or an allowed suffixed variant. Build the API and web first. The test helper creates isolated schemas and refuses other database targets.

```sh
npm run build -w @hydroland/api
npm run build -w @hydroland/web
export CI=true NODE_ENV=test
export ACADEMY_COMPLETE_DB_CONFIRM=DISPOSABLE_LOOPBACK_ONLY
# Set DATABASE_URL to the dedicated disposable loopback test database.
export ACADEMY_MIGRATION_EVIDENCE_FILE=artifacts/academy-complete-migrations.json
export ACADEMY_COMPLETE_EVIDENCE_FILE=artifacts/academy-complete-http.json
mkdir -p artifacts
node apps/api/scripts/academy-assessment-migration-native-qa.mjs
node apps/api/scripts/academy-complete-http-db-e2e.mjs
```

| Evidence inspected for this handover | Observed result |
| --- | --- |
| `/workspace/academy-complete-http-evidence.json` | **19 passed, 0 failed**; actual Nest/HTTP/PostgreSQL authoring, independent review, original offer/enrollment, source-consent gates, private reading/media, examinations, concurrency/idempotency, withdrawal, audit rollback and credential issuer/current-source rejection |
| Runtime fingerprint in that HTTP evidence | Before and after: `c8a2d69bfc3d6e18603f3241e119111bacaed4e0ed5819aec6e705b2bb6b9128`; runtime code unchanged during No-Code API acceptance |
| `/workspace/academy-migration-native-evidence.json` | **10 passed, 0 failed** across TEXT and UUID historical identities; all 25 academy foreign keys, retained evidence, rejected malformed references/reviews/results and successful migration replay |

The HTTP suite includes `academy-assessment-native-qa.mjs` and `academy-catalog-native-qa.mjs`. It rejects absent, wrong-issuer, future-issued, expired and unverified prerequisite credentials before binding and on current learner reads/acknowledgements/exams. Its `ACTIVE` enrollment is an explicitly synthetic precondition; the test does not claim genuine operational admission.

## Release owner updates still required

| Item | Status at this handover |
| --- | --- |
| Final actual browser flow, Arabic/English and responsive evidence | **Pending final run/review** |
| Zoom local/native provider-contract acceptance | **Pending final evidence** |
| Real delegated Zoom account, meeting and attendance | **Not accepted; no real provider proof** |
| Physical iOS/Android device acceptance | **Not performed** |
| Remote CI on the final change | **Pending**; workflow commands/artifact retention are being wired |
| PR review, merge, production migrations and deployment | **Pending; no publication claimed** |
| Real content rights, official agency/certificate approval and operational training acceptance | **Not established by synthetic evidence** |

All acceptance domains, agencies, identities, documents, credentials, rights references, answers and source approvals described here are synthetic. This handover does not establish a real content license, official accreditation, issued certificate, real Zoom connection or physical-device acceptance.
