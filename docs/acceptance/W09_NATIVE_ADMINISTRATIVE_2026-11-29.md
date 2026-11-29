# W09 — Native administrative affairs and record facts

`/administrative-affairs` covers incoming/outgoing records tied to signed originals, unit and reference/status search, registration, referrals, eligible-member assignment, the independent assignee's reply and decision, requester handover, archive of the pinned original, and the activity log. It also provides the existing administrative-meeting command with selectable actual members and calendar resources where directory access is permitted.

## Scope and command safety

The native UI derives organization actions from membership and explicitly organization-scoped assignments; an unrelated global administrative role does not grant local record authority. The API remains authoritative. Reply/decision are restricted to the independent assignee; requester handover follows the reply/decision; archive waits for completed handovers and existing license review constraints. Original versions/hashes and readable pinned document fields remain visible. The screen does not invent retention periods or executive/financial authority.

Commands preserve the existing HTTP contracts, including bodyless PATCH transitions. A fresh record comparison stops already-stale commands. A lost create response is recovered by the original document/unit/reference; unknown referral responses stop blind retry. The meeting API has no request replay key or dedicated meeting-read endpoint: an uncertain meeting response blocks creation retry and requires calendar/reference reconciliation. No new server permission or endpoint was invented to bypass that limitation.

## Attributed operational evidence

The `workspace=EVIDENCE` tab is limited to the current platform-owner workspace. It implements `RECORD_DELIVERY`, `RECORD_RETENTION` and `RECORD_DISPOSAL` drafts, exact retry keys, independent record/archival transitions, original proof links and history. Record/proof/retention/authorization selectors read actual existing sources. Retention requires an explicit hold choice and approved policy/date. Disposal previews the scoped retained record and blocks a hold, unexpired retention or mismatched record; the existing API rechecks the latest policy and pins authorization/proof versions at recording.

These are owner-recorded facts. They perform no delivery, disposal, external message or operational acceptance. Original administrative record and document links are preserved.

## Verification

- Mobile TypeScript: PASS.
- `node scripts/product-administrative.test.mjs`: **11/11 PASS**.
- Marketing suite after extracting shared component-lifetime replay-key helper: **13/13 PASS**.

Tests mount actual native React screens with controlled feature transport. They execute the API operational-evidence validators. Coverage includes local organization scope, signed-source recovery, unchanged command bodies, stale reads, independent routing roles, handover/archive order, uncertain meeting creation, explicit false retention hold, disposal prerequisites and logout cleanup. No real meeting, human decision, delivery or disposal was performed. Native runtime evidence and shared navigation remain separate root integration work.
