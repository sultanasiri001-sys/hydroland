# Purple3 — verified continuation, 14 December 2026

## Resume point and authority

The latest accepted main is `ac1df2f83ec390a67fc8c65fd0d6842ecefcd7f0`
(PR #779, 5 December). GitHub's current main ref and both current Render live
deploys identify that source. The implementation baseline has not changed.

Resume the closing plan at **Purple3: data, monitoring and recovery**. The
[HYD-5 update](https://linear.app/hydroland/issue/HYD-5) records Blue 4/4 and
Purple 2/4, with Purple3 next. The linked Library plan was not directly readable
with the available file tools in this session; sequencing here follows its dated
Linear records and the accepted PR evidence, rather than reconstructing missing
packages from their numbers.

The author's earlier audit is not a replacement roadmap. Authentication changes
and the later crew-domain drafts are outside this continuation. Blue3 assigns
the crew review/eligibility work to later consumers, including PK11; the
already-applied PK05 migration must not be duplicated or rewritten.

## Preserve completed acceptance

| Area | Latest evidence and scope | Continuation |
| --- | --- | --- |
| Purple2 / PK04 | HYD-5 and PR #778 record final checks and deployment on `4ead1d9b`; the static Purple2 document's authoring-time candidate label is historical | Do not reopen the accepted bounded readiness and public-shell fixes |
| Purple3 data | [PR #779](https://github.com/sultanasiri001-sys/hydroland/pull/779) records 164/164 successful migration names/checksums, four reconciled financial contracts, empty inactive crew tables and 192/192 current templates after deployment | Preserve the receipt's date and limits; do not reseed, repair or change applied SQL |
| A03 recovery | [HYD-6](https://linear.app/hydroland/issue/HYD-6), 17 November, records owner acceptance of the composite restore/file/access evidence and RPO/RTO targets within A03's scope | Do not repeat the accepted restore or request that acceptance again |

The current API deploy is `dep-dc9te5a9lscs739v0npg` (live 5 December 09:21:02 UTC),
and Web is `dep-dc9te5a9lscs739v0ol0` (live 09:20:05 UTC). Their live metadata was
read again in this session. This is deployment identity evidence, not a new
database-ledger inspection. The production database's external allowlist is
empty, so the MCP read-only query path could not connect. No allowlist or
credential change was made. Historical data acceptance remains attributed to
the actual postdeployment inspection in #779.

A03 does not assert an exact measured RPO, an HTTP-login exercise or a production
traffic cutover. Any new PITR or cutover is separate work. The open historical
GitHub recovery issue must not override the later scoped acceptance in HYD-6.

[A04 / HYD-7](https://linear.app/hydroland/issue/HYD-7),
[A10.01 / HYD-15](https://linear.app/hydroland/issue/HYD-15) and
[A12 / HYD-18](https://linear.app/hydroland/issue/HYD-18) also retain their scoped
UAT restore, runtime/login and return/redeploy acceptance. A10.01's accepted UAT
measurements are RPO ≤74.439 seconds and RTO 986.364 seconds; they must not be
substituted for the unknown exact RPO in the earlier, different A03 exercise.

The actual retained receipt for the latest
[Phase11 run 49145766384](https://github.com/sultanasiri001-sys/hydroland/actions/runs/49145766384),
13 December on `ac1df2f`, was read as well: 29/29 logical-restore checks passed,
both isolated targets have matching schema/data digests, and preflight/cleanup
passed. Artifact `16689138940` SHA-256 is
`f6ba042ef2c9ae00b45482cd8bde7b459ca228dc7484cf9c1b4f7226cf870c5a`.
Its separate application-switch receipt is NOT_APPLICABLE because the schema
change requires a migration-aware switch; applicationVersionSwitchTested,
productionRollbackVerified and providerPitrVerified are false. This is not a new
production restore, nor a reason to revoke the earlier scoped recovery acceptance.

## CL-001 — compare the same complete window

Window: **[2026-12-13 09:30 UTC, 2026-12-14 09:30 UTC)**. Both denominators are
96 completed quarter-hour slots; observations are not pooled across monitors.

| Monitor | Verified slots | Missing | Evidence completeness |
| --- | --- | --- | --- |
| Render application observer | 96/96 | 0 | 96 log samples; `hasMore=false`; no duplicates; maximum sample lag 44.839 seconds |
| GitHub original scheduled watch step | 2/96 | 94 | Bounded schedule query returned all 5 repository runs; 2 were provider-monitor runs; both original jobs pages complete |

GitHub counts here are **coverage established within the bounded query**, which
selects runs created from 13 December 09:00 UTC. Complete pagination does not
assess a run created before that cutoff and delayed into the observation window.
The 94 slots therefore have no proved observation in this receipt; this is not
an assertion that no historical run could have executed in them. The broader
latest-100 listing is supporting context, not a replacement completeness proof.

Receipts: [Render](evidence/purple3-render-observation-2026-12-14.json) and
[GitHub](evidence/purple3-github-schedule-2026-12-14.json). Render's telemetry is
the application's observer; it does not replace the separately required external
GitHub observations or prove that the application would report its own outage.

Original GitHub observations:

- [Run 49118147602](https://github.com/sultanasiri001-sys/hydroland/actions/runs/49118147602): 13 December 13:55:24–13:55:28 UTC.
- [Run 49215813084](https://github.com/sultanasiri001-sys/hydroland/actions/runs/49215813084): 14 December 04:57:10–04:57:13 UTC.

The workflow is active, on main, with cron `3,18,33,48 * * * *`. Both original
runs are successful attempt 1 on the accepted source. In those runs, creation
and run start coincide and the actual observation starts 20–23 seconds later.
The inter-observation gap is 15 hours, 1 minute, 46 seconds.

These observations locate the long gap between the sampled runs **before visible workflow execution**.
They do not reveal GitHub's internal schedule-delivery cause. There is no
evidence here that contract tests, OIDC, the observation endpoint, job duration
or concurrency caused the absent deliveries. Changing the minute offset or
re-enabling an already-active workflow is not a supported correction.

## Remaining actions and decision boundary

The companion read-only diagnostic can collect a fresh bounded window using an
already-authenticated GitHub CLI:

```sh
node scripts/a06-schedule-diagnostics.mjs > schedule-diagnostics.json
```

It uses explicit API GET requests, original-attempt job evidence, complete
bounded pagination and the existing observation evaluator. Creation coverage
and observation coverage remain separate. The existing monitor-contract step
also runs its isolated regressions; no live diagnostic, alert writer or dispatch
is added to pull-request execution. It does not repair GitHub schedule delivery.

[HYD-9's CL-001 handoff](https://linear.app/hydroland/issue/HYD-9#comment-3dba9da5-7f46-481b-84da-4846eab2e85e)
requires evidence of the cause and its correction followed by a new complete
original window, **or an explicit owner decision changing the design**.

1. Diagnose schedule delivery with the GitHub owner/provider using the dated
   source, workflow state and original run/job evidence. A support-ready summary
   is included below; no support request was sent.
2. If the existing scheduler is retained, demonstrate the correction with a new
   complete original 96-slot window. Existing missed slots stay missing; manual
   dispatches and reruns do not repair them.
3. If the owner chooses a different external observer, first record its provider,
   schedule, independent execution boundary, credentials/trust, costs if any,
   escalation and acceptance window. This would change the design and cannot
   silently relabel Render samples as original GitHub deliveries.
4. Preserve the existing 15-minute cadence and 30-minute escalation. Provider
   service targets, on-call acknowledgement and approved real/sandbox acceptance
   remain CL-002/CL-003 or Q01 decisions with their actual owners. Historical
   provider availability and successful fixture tests do not satisfy them.

Latest Render samples retain OBJECT_STORAGE AVAILABLE from its **20 November**
observation and UNKNOWN for the other four providers. This session made no
provider test calls and does not claim current provider availability.

**Purple3 remains open.** Do not advance its completion count, adopt a new
monitoring target, close #642, or jump to Purple4/PK11 from this evidence.

## Schedule-delivery investigation summary

Repository: `sultanasiri001-sys/hydroland`; workflow ID `417431120`, path
`.github/workflows/a06-provider-watch.yml`. The workflow is active on the default
branch with a 15-minute off-hour cron. In the complete window above only two
original scheduled run records/observations are visible; both start promptly
and succeed. The independent uptime workflow is sparse in the same window.
The complete bounded-query API results and exact original job/step timestamps are
retained in the GitHub receipt.

Please investigate schedule delivery and the associated scheduling actor's
eligibility, including possible platform delivery suppression. The public API
does not establish a specific internal cause. No credentials, customer data or
secret environment values are required in the investigation response.

This summary is prepared for owner review; it was not submitted to GitHub or
another party.

## Verification of this continuation package

On Node 22.24.0, all 268 targeted monitoring/OIDC/release-policy tests passed,
including nine new diagnostic tests. The first restricted-sandbox release test
attempt could not spawn a fixture child process (`EPERM`); the unchanged checks
passed when run with the required local execution permission. Syntax, whitespace
and receipt consistency checks passed. Product API/Web/mobile code, database
migrations, scheduler timing, trust permissions and release thresholds did not change.

Independent review: `/root/frontend_review` reviewed the diagnostic source,
regressions and workflow integration with no blocking finding;
`/root/project_context` reviewed plan/recovery scope and receipt arithmetic;
`/root/recovery_continuation` inspected the actual Phase11 artifact and preserved
its application-switch limits. These are technical reviews, not owner operational
acceptance of Purple3 or authorization to change the monitoring design.
