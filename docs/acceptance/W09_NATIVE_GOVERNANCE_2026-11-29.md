# W09 native governance, references and organization summary

The `/governance` route exposes the existing department-reference catalog, owner gap assessment, operational source-matrix links, operational controls and D12 organization summaries. No new authority, department-closure transition or policy is introduced. The current server contracts remain authoritative for every read and write.

## Coverage

| Existing web surface | Native implementation | Existing API |
| --- | --- | --- |
| Department references, operating cycles, source templates and reference metadata | Department selector, source snapshot dates, template versions, policy/source status, HR link and authorized document navigation | `/admin/department-references` |
| Owner gap assessment | All seven criteria; NOT_ASSESSED/BLOCKED only; scoped document discovery; at most three original versions per criterion; validated preview and separate confirmation; immutable history and stale-source reset | `/admin/department-references/:department/assessment*` |
| Operational matrix links | Existing matrix versions and all six source columns; source/version/hash preview; separate review-only confirmation | `/admin/operational-source-links*` |
| Operational controls | Current revision, binding and disable capability; explicit reason/confirmation; conflict/unknown-result lock until reread; reversal uses fresh source revision | `/admin/operational-controls*` |
| D12 | Scoped organization search and date range; original audit counts; exact integer monetary totals; distinct settlement-record/review denominators; explicit unmeasured beneficiary payout | `/admin/d12/organizations*` |

The catalog remains reference-only. A source link cannot activate a policy. A saved gap assessment remains distinct from qualified independent acceptance and a department closure decision. Historical reference versions do not become new legal applicability determinations. Operational-control changes describe their immediate effect and are never executed automatically by this implementation or its tests.

## Executed verification

`node apps/mobile/scripts/product-governance.test.mjs`: **12/12** actual React/isolated HTTP behavior groups. The test executes the repository's actual `assessmentInput` and `sourceLinkInput` validators. It covers guest/non-admin isolation, seven-criterion payloads, original evidence versions, preview invalidation including a delayed response, source conflict, uncertain-write double taps, foreign evidence denial, stale-history handling, mandatory-control protection, current-revision change/reversal, exact large and multi-currency totals and logout/late-read isolation.

`npm run typecheck --workspace=@hydroland/mobile`: passed. All product suites are discovered by the required mobile test runner. Existing API database/browser gates remain required because these tests do not substitute a database or qualified human decision.

These scenarios use synthetic local fixtures. They do not change a production control, record real assessment evidence, establish owner acceptance of A16, certify financial payout, activate a requirement or close any department. Matching native build and virtual-device evidence belong to the final integrated candidate; physical-device/owner acceptance remains separate.
