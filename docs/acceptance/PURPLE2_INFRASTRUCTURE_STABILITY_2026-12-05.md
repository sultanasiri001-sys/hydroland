# Purple2 — infrastructure stability and release preparation

Status at authoring: **candidate; final CI, publication and runtime evidence pending**.
This record describes the approved PK04 technical scope and the defects reproduced
on `668d08f6ef40d148c294117366f4ebe63f544380`. It does not close the wider platform,
Q07 operational acceptance, Purple3 monitoring/data recovery, or a new uptime SLO.

## Runtime baseline and the first request after idle

Read-only provider observations on 5 December 2026 found the existing API and Web
services LIVE on that same commit, using native Node, branch `main`, and automatic
deployment after CI checks pass. The API health path was `/api/v1/health/ready`;
Web used `/`. The API's paid compute and Web's free compute were unchanged.
The historical Docker-only `render.yaml` is not the live inventory and is not
applied by this change.

At 02:55:43 UTC, the first public Web GET after an instance-metric gap coincided
with a new Web process starting at 02:55:55. The actual HYDROLAND page returned
HTTP 200 after 17.034 seconds. The following Web GET returned the same page in
4.268 seconds, of which 4.003 seconds were connection/TLS setup. API readiness
returned HTTP 200, `ready`, `database: ok`, and the exact commit in both probes.
Public round-trip time is not Render's internal health-check duration.

The observed Web wake is consistent with Render's documented free-instance idle
spin-down. No HTTP 503 was reproduced in these four public GETs, so this record
does not attribute every historical 503 to idle. The approved Purple2 scope does
not set a numerical first-response budget or require always-on compute. These
observations therefore neither invent a new threshold nor authorize a hosting
migration, additional recurring charges, or keep-alive traffic.

## Reproduced defects and bounded fixes

1. **Database-readiness stall.** On the original controller, 20 simultaneous
   readiness calls with an unresolved query produced 20 queries and no completed
   response after 5515 ms. Readiness now shares one query and a four-second
   deadline. It returns a sanitized 503 while unavailable; liveness stays separate.
   The deadline does not cancel Prisma. The pending query remains tracked so
   repeated probes cannot fill the pool; its eventual success or rejection allows
   a fresh readiness check. No database error details are returned to the caller.
2. **Public-shell recovery.** The original Service Worker returned a host's HTTP
   503 without trying an available public cache, although it recovered from a
   thrown network error. It now handles 502/503/504 from its own public UI cache.
   It preserves the real HTTP outcome when nothing usable is cached, and never
   replaces 401/403/404/500 with a cached success. A bodyless persistent denial
   marker also prevents a later outage or worker restart from reviving content
   denied with 401/403/404, including the index fallback. A fresh successful
   network response is required to clear that denial. API, other origins and
   non-GET requests remain excluded. Cache write failures do not break healthy
   responses; an unpersisted denial disables cached recovery in the active worker.

The Service Worker change helps an already-installed public UI. It cannot remove
first-visit startup delay before a free host is running. Neither fix retries
business writes, changes roles, alters migrations, changes credentials, or changes
the accepted dependency versions.

## Required verification

The existing release workflow now executes the actual controller contract through
Nest HTTP with a synthetic database dependency. A separate, explicitly confirmed
loopback-only check uses real Prisma/PostgreSQL and pauses its TCP transport,
verifies bounded 503 plus independent liveness, restores transport, and verifies
a fresh 200 readiness result. The latter is isolated fault evidence, not a
production outage drill or a database restore.

Web's existing test command includes the actual-source Service Worker contracts.
A dedicated browser case enables Service Workers only for its own loopback
fixture and exercises installation, activation, control, HTTP failures and
recovery. The normal browser-suite policy is unchanged.

Local results are supporting evidence. Final acceptance requires these tests on
the reviewed Node 22 CI source, the existing required PR and main gates, independent
source review, both existing services LIVE on the intended release, and dated
public readiness/asset checks after deployment. A successful build or a cached
HTTP 200 alone is not full closure. Failed or incomplete runs remain failures in
the release evidence; nested test groups are never added into a platform percentage.

## References

- [Existing A02 record](https://linear.app/hydroland/issue/HYD-5/a02-mtabqh-render-walshh-walnshr-altlqaey-walshbkh)
- [API service](https://dashboard.render.com/web/srv-dakelt142hec73aavvsg)
- [Web service](https://dashboard.render.com/web/srv-daknr0tbvr0c73ea69a0)
- [Free service behavior](https://render.com/docs/free)
- [Health checks](https://render.com/docs/health-checks)
- [Deployment lifecycle](https://render.com/docs/deploys)
