# Academy No-Code technical acceptance — 2026-11-29

## Scope and acceptance criterion

HYD-54 requires a verified top administrator to create a new, arbitrary maritime domain and training agency, course, curriculum and examination through the product, then make the reviewed material available to an eligible learner **without editing code or redeploying**. Diving is one supported subject, not a fixed catalog taxonomy.

Local acceptance now covers actual No-Code browser authoring and the original operational course journey with synthetic non-diving navigation material. The latter reaches activation, attendance, signed skills, completion and an independently approved internal certificate through ordinary HTTP commands, without seeding an ACTIVE enrollment or successful session. Remote CI, publication and genuine operational commissioning remain separate gates.

## Components and contracts

All application endpoints below use `/training/academy` under the existing API prefix. Protected reads use access-token authorization and `Cache-Control: private, no-store`.

| Component | Primary contract |
| --- | --- |
| `academy-catalog.*` | `GET/POST admin/catalog`, `PATCH admin/catalog/:id`, `POST admin/catalog/:id/decision`, `GET admin/catalog/:id/history`; supporting admin centers/offers/enrollments, scoped center catalog/enrollments and learner `mine/catalog` |
| Native course offering | `POST admin/catalog/:id/offer`, `POST admin/catalog/:id/offer-status`; creates and changes the original `StoreCourseOffer` |
| `academy-content.*` | Draft/list `center/offers/:offerId/curricula`; center/reviewer curriculum and lesson previews; `review/curricula/:id/decision`; immutable `center/enrollments/:id/binding`; learner lesson, private PDF and acknowledgement routes |
| `academy-media.*` | Private `media` upload/list, `media/:id/decision`, privileged attachment preview and enrolled-learner lesson attachment; media is bound to its center and published training agency |
| `academy-assessment.*` | Versioned center question banks, curriculum examinations and independent decisions; learner exam listing, durable attempt start/resume/submit/results; center results and professional enrollment progress |
| Native operational sources | Existing `/training/standards` author/review/revoke and instructor source-adoption routes; structured No-Code forms and exact course policy source pins |
| `academy-live.*`, `academy-zoom.*` | Plan from an original native `ONLINE` session; provision/synchronize/cancel/reconcile Zoom, scoped join and signed attendance. Local provider acceptance passed; genuine commissioning is pending. |
| Web/native views | Administrator/center authoring, source/content review, learner reader/media/exams/progress, source-bound instructor planning and center scheduling. Responsive web acceptance passed; physical-device acceptance is separate. |

Catalog kinds are `DOMAIN → AGENCY → TRACK → LEVEL → SPECIALTY`; `COURSE` may sit below an agency, track, level or specialty. Stable kind, code, parent and center scope are immutable. Course requirements belong only to `COURSE`; nonempty learning policies on taxonomy ancestors are rejected rather than presented as inherited requirements.

Authoring requests use UUID `requestId` identifiers. Catalog mutations use `expectedRevision`; original offer status uses `expectedUpdatedAt`; content/assessment mutations pin the expected content digest. Unknown authority/control fields are rejected. Catalog hashes canonicalize JSON definition ordering so PostgreSQL JSONB storage cannot change a reviewed digest.

Course policy supports minimum age, completed prerequisite course codes, explicit credential `{issuer,title}` pairs, practical skill codes and examination pass/attempt/time limits. Credential checks reuse `hasTrainingCredential`: verified status, matching issuer/title and current issuance/expiry. Legacy title-only requirements are restricted to the ancestor agency code as issuer. An examination cannot weaken its reviewed course policy.

Operational courses additionally pin the paired `operationalProfileId` and `operationalProfileHash` of an independently approved original training standard. Its agency and program must match the catalog ancestry and course code. Learner eligibility inherits the native source's age and issuer-bound prerequisites alongside catalog requirements. A catalog course without this pair is content-only and cannot substitute for an operational source.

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

The existing `TrainingStandardProfile` supports explicit `ONLINE`, `CLASSROOM` and `SURFACE` contexts alongside its water contexts. Authors and operators omit depth and dive classification for non-water activities; session payloads containing those fields are rejected. An internal zero in the stored supervision shape is a compatibility value, never a claimed depth. Legacy water profile hashes and requirements remain unchanged. Sessions reference compatible original stages; the center scheduler offers only approved source contexts and actual stages.

The same native source review, instructor qualifications, individual consent, availability, attendance, skill signing, completion and independent internal-certificate gates govern these courses. Source adoption invalidates stale consent and requires the ordinary refreshed personal signature/review. Each bound curriculum preserves the learner's old approved native source: publishing or withdrawing a different replacement profile cannot rewrite it; withdrawal of the actual pinned source blocks new authorization. Source authoring/review requires a current verified authorized account and a different reviewer person.

Zoom always requires the native source, exact original `ONLINE` context, an `ONLINE`/`BLENDED` stage and no physical references. Water, classroom and surface sessions cannot become Zoom meetings merely by changing a stage label.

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

API build, TypeScript and full source ESLint passed locally. The following commands reproduce academy checks from the repository root on Node 22:

```sh
npm run typecheck -w @hydroland/api
npm run validate:training -w @hydroland/api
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
export ACADEMY_OPERATIONAL_EVIDENCE_FILE=artifacts/academy-complete-operational.json
export ACADEMY_LIVE_EVIDENCE_FILE=artifacts/academy-complete-live.json
mkdir -p artifacts
node apps/api/scripts/academy-assessment-migration-native-qa.mjs
node apps/api/scripts/academy-operational-http-db-e2e.mjs
node apps/api/scripts/academy-complete-http-db-e2e.mjs
node apps/api/scripts/academy-live-http-db-e2e.mjs
npx playwright test --config apps/web/e2e/academy-complete-live.config.js
```

| Evidence inspected for this handover | Observed result |
| --- | --- |
| `/workspace/academy-complete-http-evidence.json` | **19 passed, 0 failed**; actual Nest/HTTP/PostgreSQL authoring, independent review, original offer/enrollment, source-consent gates, private reading/media, examinations, concurrency/idempotency, withdrawal, audit rollback and credential issuer/current-source rejection |
| Runtime fingerprint in HTTP and both browser receipts | Before and after: `51eeca22de702942a7960d3a3c4a7ffba993645d3bcb6e69ef3dd52cf64c6b12`; academy, native training and relevant web runtime unchanged during each scenario |
| `/workspace/academy-migration-native-evidence.json` | **10 passed, 0 failed** across TEXT and UUID historical identities; all 25 academy foreign keys, retained evidence, rejected malformed references/reviews/results and successful migration replay |
| `/workspace/academy-operational-evidence.json` | **14 passed, 0 failed** through original source adoption, renewed consent, activation, session, attendance, skills, completion and independent internal certificate; no successful operational states seeded |
| `/workspace/academy-live-evidence.json` | **9 passed, 0 failed**, 32 guarded loopback provider calls; native approved source/ONLINE session, signed receipts, withdrawal, lifecycle, idempotency and reviewed recovery; no real Zoom |
| `/workspace/academy-complete-browser-evidence.json` and `/workspace/academy-source-profile-browser-evidence.json` | **2 actual browser journeys passed**; zero mocked API responses; Arabic/English desktop/mobile-web authoring, review, real PDF/video playback, grading, version preservation, source pinning and withdrawal |
| Focused Chromium regressions | **24** admin/source/center cases, **7** learner/reader cases, **8** source-selection cases and **2** pending-provider cases passed |
| Native React/HTTP and web checks | Native academy privacy/context/pending cases, **26** existing product groups, native TypeScript, **165** web tests and six validators passed; no physical-device acceptance inferred |
| Original and new operational contracts | New **6/6**; training profile **127/127**, core **32/32** and dive progression **173/173** passed |

The core HTTP suite includes `academy-assessment-native-qa.mjs` and `academy-catalog-native-qa.mjs`. It rejects absent, wrong-issuer, future-issued, expired and unverified prerequisite credentials before binding and on current learner reads/acknowledgements/exams. Its isolated learning tests use a synthetic ACTIVE precondition; the separate operational suite proves activation through original HTTP. Both remain synthetic, not genuine operational admission.

`.github/workflows/academy-validation.yml` repeats actual forward migrations, all three native suites and both browser journeys on dedicated PostgreSQL 18, retaining source identity and receipts. This mandatory work runs separately from broad API validation to preserve its time budget. Existing API, web and mobile validation remain required.

## Release owner updates still required

| Item | Status at this handover |
| --- | --- |
| Actual browser flow, Arabic/English and responsive web evidence | **Passed locally: 2/2** |
| Zoom local/native provider-contract acceptance | **Passed locally: 9 native groups and 6 contract groups** |
| Real delegated Zoom account, meeting and attendance | **Not accepted; no real provider proof** |
| Physical iOS/Android device acceptance | **Not performed** |
| Remote CI on the final change | **Pending final commit checks**; dedicated workflow and artifact retention implemented |
| PR review, merge, production migrations and deployment | **Pending; no publication claimed** |
| Real content rights, official agency/certificate approval and operational training acceptance | **Not established by synthetic evidence** |

All acceptance domains, agencies, identities, documents, credentials, rights references, answers and source approvals described here are synthetic. This handover does not establish a real content license, official accreditation, issued certificate, real Zoom connection or physical-device acceptance.
