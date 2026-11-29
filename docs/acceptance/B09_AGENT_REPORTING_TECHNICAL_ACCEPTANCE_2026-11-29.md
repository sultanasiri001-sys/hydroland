# B09 agent reporting technical acceptance — 29 November 2026

## Scope and current result

B09.01 requires execution records for each agent's permitted action, identity,
scope, cost, failure and delegation. A catalog of agent names is not execution
evidence, and a report cannot approve itself or invent authority.

The existing runtime and reporting lifecycle are exercised from the
`e73c7056e540175c6a26fe407d9088b7408cb66b` source baseline with the narrow
delivery correction below. Local acceptance passed. The combined release
still requires its normal Node 22 CI, merge and deployment evidence; this local
record is not a production receipt.

## Delivered correction

The owner view already renders historical reports from their verified captured
review bundle. The email worker previously used the historical task's saved
generated prose as its body, even when the recorded department statuses in the
same email contradicted that prose. An old pending draft could therefore send
incorrect totals or imply blanket approval.

The worker now applies the same deterministic renderer to the revalidated
bundle when claiming delivery. Original task text, revision and usage remain
unchanged. Current reports retain the same behavior; historical pending reports
receive source-derived department totals, findings, missing evidence and owner
decision boundaries. Owner-only recipient resolution, one durable notification,
the dispatch lock, revision checks, ambiguity handling and existing provider
limits remain in force.

No role, budget, source policy, schedule, database schema or external provider
configuration changes are included.

## Requirement-to-evidence mapping

| Requirement | Implementation and exercised evidence |
| --- | --- |
| Distinct identities and scoped actions | The existing runtime catalog retains 103 identities, including 14 department directors, 83 section heads and six office reviewers. Native acceptance checks initialization, current administrator authority, forbidden action rejection and retained per-agent task history. The catalog count itself is not a claim that all identities performed real work. |
| Traceable execution, cost and failure | `agent-runtime-http-e2e.mjs` exercises persisted queue/control decisions, per-task claims and audit, one dispatch, token and daily-budget limits, failures, revoked requesters, crashes, late results and explicit provider recovery. Historical performance derives actual counts, duration denominators and known/unknown cost from stored tasks without inferring acceptance. |
| Current department data and preserved history | The native cycle supplies all 14 directors with their own V7 source packet. It checks owner/department isolation, scalar allowlists, captured-source immutability and historical V2/V3/V4/V6 compatibility. The original C08 connections are mapped in [the C08 acceptance record](../C08_CROSS_DEPARTMENT_ACCEPTANCE_2026-11-27.md). |
| Independent office route before Abdullah | The existing runtime executes linked office reviews, including an explicit correction. Pending, malformed, conflicting and unavailable sources cannot become an approved director report. The tested cycle reaches Abdullah with 13 ready recommendations and one correction. Abdullah does not restart the review chain or create a final owner approval. |
| Consistent report presentation and delivery | The new regression first failed on the old worker because the email contained incorrect historical prose. After correction, the unit case derives exact 9/5 totals and the actual HTTP/PostgreSQL cycle derives exact 13/1 totals, retaining the original task and revision in both cases. |
| Authorized, bounded email | Native acceptance races two workers against one durable notification, asserts one injected delivery to the verified owner, isolates a stale earlier outbox row and retains `PROVIDER_ACCEPTED` separately from inbox delivery. Unit checks cover ownership/revision changes, uncertain delivery, bounded transient retries and escaping. All test delivery uses a stub. |

## Local verification

The tests use Node **24.22.3**, PostgreSQL **17.12**, and `Asia/Riyadh`.
Production Node 22 verification belongs to the final release gate and is not
inferred from this local runtime.

| Check | Observed result |
| --- | --- |
| Targeted historical email regression before the fix | Failed as expected: the body contained the original incorrect generated summary and lacked `READY_FOR_OWNER: 9`. |
| API build | Passed. |
| `node --test apps/api/scripts/department-reporting.test.cjs` | 16 passed, zero failed or skipped. Includes owner/recipient isolation, revision/bundle integrity, pending and adverse review states, deterministic delivery, retries and immutable historical drafts. |
| `node apps/api/scripts/executive-report-renderer-check.mjs` | Passed exact totals, all fourteen entries, all review statuses, literal untrusted text and invalid structure rejection. |
| `node apps/api/scripts/agent-runtime-http-e2e.mjs` | Passed the existing complete API/PostgreSQL runtime fixture in 39.809 seconds, including all fourteen current V7 director inputs, governance and provider recovery, plus the new historical email regression. Model transport was loopback and email was an injected stub. |
| Browser coverage | No browser source changed in this correction. Existing main browser evidence is retained; this local run did not repeat the browser suite. Final combined Web CI remains required. |
| Source whitespace check | Passed for the three changed implementation/test files. |

The [local evidence summary](../evidence/B09_2026-11-29/acceptance-summary.json)
pins implementation and test hashes. The complete local fixture logs retain
the failed-before and passing-after evidence. No actual email or paid model call
was made during this acceptance.

## Real-operation boundary

Source packets deliberately retain `coverage=PARTIAL` and
`operationalAcceptance=NOT_ASSESSED`. Warehouse/procurement and marketing
evidence counts remain observations of their approved recorded sources; they
do not certify a physical stock balance, supplier performance, publication or
measured marketing outcome. Maintenance and legal source links retain their
original inspection and issuer acceptance conditions.

Actual operation requires valid current source records and the relevant human
decisions. A real report email additionally needs the verified owner recipient,
the requested email choice and the configured provider's allowed limits.
Provider acceptance does not establish inbox receipt. This change does not
execute such a live cycle, activate paused agents or introduce a reporting
schedule. Q01 remains the final owner acceptance step.
