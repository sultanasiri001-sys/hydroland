# Native technology and security workflows

## Implemented route and source contracts

`/technology` provides two native workspaces. `view=REQUESTS` is the default;
`requestId` opens an existing request. `view=AGENT_ACCESS` opens the bounded
security recommendation adapter for an administrator; the API independently
requires the verified platform owner.

| Workspace | Existing source contracts | Native implementation |
| --- | --- | --- |
| Technology requests | `technology-request.controller.ts`, `technology-request.domain.ts`, `technology-request.service.ts`, web `hydroland-technology-requests.js` | ACCESS / CHANGE / INCIDENT / RISK drafts; current document and employee selectors; independent release-owner assignment where required; expiry; execution/test/rollback plans; source-bound actions; original evidence and IAM audit selection; request history |
| Security recommendations | `technology-agent-access.controller.ts`, `technology-agent-access.service.ts`, web `hydroland-agent-access.js` | Existing source and completed-agent-output selectors; bounded proposal; separate explicit execution approval; original verification; failed test, rollback, revocation and verified closure; current state and expiry constraints |

The mobile files are `product-technology-client.ts`, `product-technology.tsx`,
`product-technology-requests.tsx`, `product-technology-access.tsx`, and
`app/technology.tsx`. There is no WebView or generic JSON editing surface.
Navigation registration is owned by the central integration branch.

Request actions come from the authenticated detail response. Request creation
pins the original document ID, version and content hash; registered control
changes also pin the intended state and control revision. The training-session
window requires an independent selected release owner. A fresh detail read and
session check precede each request action. The server remains responsible for
current identity, independent authority, proof integrity and transaction locks.

The security adapter's legacy list does not expose action capabilities. Its
native action mapping follows the exact current server/web state machine, then
re-reads the proposal, revision and digest before a command. Verification lists
are filtered to the original request reference and are rechecked before submit.
These API lists have a limit of 50 without paging, which the screen states.

## Explicit operational boundaries

- Recording an ordinary ACCESS execution links an existing IAM audit; the
  screen does not fabricate an account change or session-revocation result.
- The approved-control execution and rollback endpoints really change a
  control. Their buttons and confirmation text identify that effect.
- The security adapter's execute and rollback endpoints can change account
  status or pause/restore the security agent. Proposal creation is separate.
  Viewing the route never invokes these mutations or starts an agent task.
- Revoking a proposal does not silently roll back an earlier execution.
- Risk acceptance remains the verified owner's explicit decision with an
  expiry/review date, not a decision inferred from the agent recommendation.
- A conflict retains review input and requires a read before another command.
  A rejected authority check clears the private resource; stale results after
  logout or authority change are not rendered or used for a command.

## Verification

`node apps/mobile/scripts/product-technology-ui.test.mjs`: **16/16 passed**.
The suite uses the actual mobile React renderer and API/session code against
authenticated synthetic loopback responses. It covers both role surfaces,
source/revision binding, the independent release owner, current-action limits,
concurrent changes, IAM proof selection, explicit control effects, security
proposal/execution separation, verification reference filtering, rollback,
expiry/revocation, authority withdrawal before sending and stale logout reads.
Native drafts for all four request kinds are additionally parsed by the actual
strict backend `technologyCreate` function; extra authority fields are rejected.

`node_modules/.bin/tsc --noEmit -p apps/mobile/tsconfig.json`: passed.

These checks made **zero production writes and zero external provider calls**.
They are implementation evidence, not physical-device or actual human,
operational, independent legal, or full W09 acceptance. Native build and device
evidence must be pinned to the final integrated commit. The broader W09 matrix
still separately tracks departmental references, operational controls, agent
operations/reporting, administrative correspondence, legal/contract workflows,
routine owner-decision evidence and the D12 aggregate dashboard.

## Native agent administration and departmental reporting

`/agents` adds the current web administration workflows as native screens:
`view=CATALOG|TASKS|REVIEWS|SOURCES|REPORTS`, with optional `agentKey`,
`taskId` (governance source task) and `cycleId`. Active ADMIN authority is
required before the mobile screen reads private data; the API independently
enforces platform-owner authority on owner-scoped reporting and source reads.

| Workspace | Source contract | Implemented behavior |
| --- | --- | --- |
| Catalog | `agent-runtime.controller.ts`, `agent-runtime.service.ts`, `section-head-appointments.ts`, `agent-performance.ts` | Current catalog and hierarchy, counts, recorded performance, read-only cost reservation and limits, paused initialization, version-bound section-head appointments, explicit pause/enable control |
| Provider | `agent-provider-policy.ts`, runtime provider endpoints | Saved readiness and request gate; explicit model-access check without generation; revision-bound recovery of confirmed rejected requests; no budget editing |
| Tasks | Runtime task endpoints and `governance-draft-correction.ts` | Agent/action/language selection, explicit task request, optional permitted textual correction, paged task history, original results and cost uncertainty, state/revision-bound cancellation, acknowledgement, confirmed provider retry, deferred governance and correction continuation |
| Governance review | `governance-review-inbox.service.ts` | Paged inbox and complete six-stage advisory chain, original source and operations evidence, findings and evidence gaps, separate linked correction; READY_FOR_OWNER remains unapproved |
| Department sources | `department-source.domain.ts`, `department-directors.ts` | Fourteen canonical department snapshots, actual source counters, source scope and gaps, and links to native source workspaces; no fabricated operational acceptance |
| Reports | `department-reporting.controller.ts` and service | Catalog and latest twenty cycles, explicit creation of a fourteen-director reporting cycle, original source links and coordinator output, email opt-in defaulting to false, provider acceptance displayed separately from inbox delivery and human approval |

The client validates the six supported department-source versions (2–7)
against the exact metric keys, canonical director mapping, catalog digest and
declared coverage. `product-agents-source-catalog.ts` stores this finite source
schema and the existing Arabic/English metric labels; it contains no runtime
API import or operational evidence. Reporting and preview responses cannot
silently promote partial source coverage or advisory output to accepted work.

Controls use a fresh source read and the current revision before sending. A
workspace change, changed reviewed brief, account change or withdrawn ADMIN
authority during the final read prevents a late command. Stale worker
measurements hide operational counts and prevent enablement. Rejected
authority clears private resources; concurrent changes retain review input
and require another read. Opening the route never initializes agents, enables
them, probes an external provider, starts tasks or sends email.

`node apps/mobile/scripts/product-agents-ui.test.mjs`: **19/19 passed**.
The React/API/session tests cover role boundaries, fresh and stale metrics,
paused initialization, appointment defaults, provider scope and recovery,
task continuation limits, concurrent revisions, the six-stage review chain,
all 84 department/version schema combinations against the actual backend
domain, report source integrity and email defaults, changed scope during a
held read, authority withdrawal and logout. The suite uses synthetic loopback
responses and reports **zero production writes, external provider calls and
emails sent**. TypeScript validation passed. These results are not physical
device execution, actual owner approval, operational acceptance or full W09
acceptance. Shared navigation and final integrated native build evidence remain
owned by the integration branch.
