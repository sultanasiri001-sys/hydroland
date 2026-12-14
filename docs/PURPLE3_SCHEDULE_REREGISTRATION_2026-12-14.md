# Purple3 — one-time schedule re-registration proposal

Status: **local source proposal; independent review, protected-branch checks and
owner merge approval pending**. This record does not claim that the change is on
main, that scheduling is repaired, or that Purple3/CL-001 is closed.

Source base: `b48762e8b6bfb300e2526dc71081cff55eb44d19`, the
[PR #780](https://github.com/sultanasiri001-sys/hydroland/pull/780) candidate.
This is a stacked two-file delta; PR #780 is not claimed merged. Reconcile its
accepted source before considering this proposal for main.

## Evidence and hypothesis

The existing provider workflow is active on main. Its previous cron was
`3,18,33,48 * * * *`, already away from the start of each hour. The sampled
original scheduled runs succeeded, with short creation-to-execution delays,
while long intervals had no visible newly created run records. The bounded
collection and its limitations are retained in
[the continuation record](PURPLE3_CONTINUATION_2026-12-14.md) and its linked
evidence. Older-created delayed runs outside a creation-bounded query remain
unassessed; missing records do not establish GitHub's internal root cause.

The latest original run's actor and triggering actor were
`sultanasiri001-sys`, ID `326666007`, matching the authenticated connector user;
repository metadata reported admin permission. These facts do not prove that
the historical actor was suspended or that actor binding caused the gaps. The
public GitHub status snapshot reviewed on 14 December reported Actions
operational with no open incident; that is not a diagnosis of this repository.

[GitHub's scheduling documentation][schedule] describes cron changes by a user
with write access reactivating a deactivated schedule and associating the actor
with that user. It also documents possible schedule delays/drops. This workflow
is currently active, so the documented reactivation case is not established here.
The proposed **hypothesis experiment** is to perform one syntactic cron edit to
attempt re-registration under an active writer and observe its actual actor and
subsequent original executions. GitHub may normalize equivalent expressions;
this proposal does not establish that an equivalent edit will re-register the
schedule or change its actor. It is not an asserted actor repair or a proven
load-related fix.

## Exact source change

Only the provider cron representation changes to `3-59/15 * * * *`. GitHub
supports cron ranges and step values; this expands to the exact original UTC
minutes **3, 18, 33, 48**. Four observations per hour, the cyclic 15-minute
interval and the existing minute phase are preserved. The remaining workflow
bytes are preserved. No jobs, conditions, permissions, OIDC trust,
concurrency, probes, retries, runners or incident actions are added or changed.

The adopted 15-minute cadence, 30-minute escalation and 96-slot measurement
remain unchanged. This proposal introduces no resource, provider integration,
credential, network-access, SLO or cost-policy change. It does not change the
separate Render observer or accepted recovery evidence.

## Execution and acceptance sequence

1. Independently review this two-file proposal and run its existing applicable
   checks. Follow the protected main path and the actual owner merge approval;
   local tests or a green PR do not authorize or prove publication.
2. Use an active, write-authorized GitHub identity for the schedule change.
   Capture the accepted main commit, its actual workflow bytes and merge time.
   Author names/emails in commit metadata alone do not establish the scheduler's
   actor identity.
3. For the first subsequent **original** `event=schedule`, `run_attempt=1`
   execution, retain run ID, source SHA, branch/path, actor and triggering-actor
   login/ID, creation/start times, and the actual watch-job/observation-step
   outcome. Verify the actual actor's authority/status; do not substitute an
   assumed owner identity. A manual dispatch or rerun is not this observation.
4. Measure a fresh, complete UTC-quarter-aligned 24-hour window strictly after
   the accepted change. Verify **96/96 original scheduled observation slots**
   through the existing evidence rules, including the exact successful job and
   observation step. Retain pagination/source identity and every missing or
   duplicate slot. Record any later accepted source changes explicitly.
5. Only after the required original window and applicable owner acceptance may
   schedule recovery be accepted. A single fresh success, workflow-level green
   status, manual dispatch, rerun or Render's 96/96 cannot replace that window.
   This experiment alone does not close the remaining service-target, on-call
   acknowledgement or operational acceptance inputs in Purple3/Q01.

All historical gaps, failed attempts and prior acceptance records remain intact.
The production liveness evaluator and its existing incident behavior are not
changed by this proposal; its `CURRENT` status alone is not CL-001 acceptance.

## Stop and rollback rule

If the new source introduces an adverse effect, restore the original list
representation `3,18,33,48 * * * *` once through the same reviewed, protected
path and retain the dated evidence. Do not erase the experiment or backfill
its slots.

If scheduling remains sparse without a new adverse effect, record the experiment
as unsuccessful and stop changing cron representations or offsets. Further
action requires provider-side diagnosis or an explicit owner decision on an
independently reviewed alternative design. No support message, workflow dispatch,
redesign or new resource is executed by preparing this proposal.

[schedule]: https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule
