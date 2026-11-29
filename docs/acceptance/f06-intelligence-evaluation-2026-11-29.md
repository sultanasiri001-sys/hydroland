# F06 intelligence evaluation — 29 November 2026

## Delivered technical correction

The executive advisory projection previously matched an issued decision to any
current mandate owned by its issuer. A mandate in another organization, without
a source, or covering unrelated actions could suppress the missing-authority
alert. The projection now checks the decision's current human source and every
action against current, sourced mandates for the same person and organization.
Each covered action retains its own original authority. The count remains a
read-only observation; native execution still uses its existing authority gate.

The existing `validate:executive-governance` command now exercises 18 named
synthetic coverage cases, including exact expiry, future and inactive mandates,
missing sources, empty scope, foreign organization/person, partial scope,
multiple valid action sources, AI recommendations and closed decisions. It
checks the resulting alert and follow-up signal and verifies that neither
source is changed. Existing independent approval and execution checks remain.

Run from the repository root:

```bash
F06_EVIDENCE_FILE=/absolute/path/f06-evaluation.json npm run validate:executive-governance --workspace=@hydroland/api
node --test scripts/d12-audit-summary.test.mjs
```

The optional receipt records the current commit/tree, whether the tested
sources actually match that commit, individual source hashes, runtime, dated
fixture and results. Local working-source results must not be described as
results from an unchanged commit. CI supplies the candidate-specific receipt.

## Existing controls retained

| Required property | Native implementation and validation |
| --- | --- |
| Separate event counts from distinct business records, retain source and reporting interval | `scripts/d12-audit-summary.mjs` and its six native command/domain tests. They exclude unrelated organizations and unmapped financial categories, reject conflicting source identities and do not output private record details. |
| Retain known zero cost and unknown cost as different observations | `agent-runtime-http-e2e.mjs`, historical-performance HTTP/PostgreSQL checks. The known-cost sum, unknown dispatched estimates and duration denominator remain separate. |
| Refuse execution or executive authority from an AI recommendation | `executive-governance-validation.cjs` executes the actual workflow and operational services. A recommendation is not a human decision source. |
| Preserve original source identity and independent review | Existing department V7 packets, governance review receipts and C07 internal-research proposal/result review. Historical V2–V6 inputs remain versioned. |
| Fail when the model budget/provider or authority is unavailable | Existing isolated agent-runtime and provider-recovery acceptance. No budget or allowed agent action changes in this delivery. |

## What this evaluation establishes

This is a reproducible test of deterministic advisory and evidence boundaries.
The test makes no model calls, sends no messages, writes no production records
and does not score an incident-prediction model. Passing the cases supplies no
estimate of production accuracy, data coverage or operational safety. Synthetic
fixture outcomes are not independently adjudicated real incidents.

**F06's real incident evaluation remains pending D19.** A complete technical
receipt and a valid operational evaluation are different evidence. The
completion record must retain that remaining condition.

## Concrete evaluation record required for D19

Use the existing internal research proposal/result workflow. Attach the
versioned evidence to the native research documents, assign the actual eligible
reviewer and preserve their original decision; this document creates no task,
role or approval. The submission must contain all of the following:

| Field | Required value from the authorized source |
| --- | --- |
| Data owner and permitted use | Named data owner, exact dataset/export version, documented permitted-use basis, consent or other applicable basis, and approved fields. No real personal data are included in this technical fixture. |
| Sample identity | Dated inclusion/exclusion rules, independent case identities, frozen sample digest, time window, missing-data handling and the separate evaluation split. |
| Model and baseline | Selected model/version or deterministic rules, prompt/tool version, comparison baseline and provider limits. An evaluation does not authorize a paid provider call. |
| Reviewed reference outcomes | Per-case expected outcomes, the qualified reviewer's original evidence, and explicit unresolved or disputed outcomes. Unknown labels are not scored as success. |
| Acceptance criterion | Named metrics, numerator/denominator, severity-sensitive error categories, minimum acceptable result and reviewer-approved acceptance rule before evaluating. No acceptance percentage is invented in this delivery. |
| Cost and authority | Existing task permission, cost ceiling, actual/estimated/unknown cost distinction and provider configuration. The D12 decision gate for agent budget/actions is separate from the completed D12 analytics item. |
| Result and independent decision | Exact sample/model/source hashes, successful and failed cases, uncertainty and gaps, qualified independent review receipt and decision. Existing C07 source-drift, revision and reviewer-authority controls remain applicable. |

Until these facts and the review exist, the real evaluation must remain
`NOT_RUN` / `NOT_ACCEPTED`. Q01 remains the final user acceptance step.
