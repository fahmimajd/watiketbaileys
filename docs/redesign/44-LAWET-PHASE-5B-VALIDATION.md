# Lawet Kebumen: Phase 5B validation

Phase 5A was approved. The [frozen build provenance](phase-5b/before/source.txt) records the worktree used for the baseline. Node `24.13.0`, npm `11.6.2` and Vite `8.4.1` built both sides. Vitest passed 3/3 in two files on each build. [Before checks](phase-5b/before/frontend-checks.txt) · [After checks](phase-5b/after/frontend-checks.txt).

## Maintenance first

Threshold-triggered maintenance was the first browser suite on each build. [Before](phase-5b/before/maintenance.json) and [after](phase-5b/after/maintenance.json) match seven accepted references after excluding only top-level `browser`. [Candidate comparison](phase-5b/after/maintenance-comparison.txt).

At `2025-01-15T13:00:00.000Z` with a one-hour threshold, only tickets 101 and 104, both 1 ms older than cutoff, closed. Tickets 102, 103, 105 and 106 at or after cutoff did not. The ordered requests were unread list, open page 1 (`showAll=false`, queue 11), pending page 1 (queue 11, no `showAll`), `PUT /tickets/101` (closed, assigned to 21), `PUT /tickets/104` (closed, explicit null assignee), and `GET /tickets/102` with no query. All six returned HTTP 200 with a synthetic bearer. Layout-only REST, socket and unexpected arrays were empty.

## Dashboard parity

[Before](phase-5b/before/dashboard/dashboard.json) · [After](phase-5b/after/dashboard/dashboard.json) · [Exact comparison](phase-5b/dashboard-comparison.txt). Both builds passed four fresh-profile sessions: populated operator, populated admin at native 200% zoom, successful empty, and held then partially failed responses. Each anonymous `/` visit returned to `/login`. Both authenticated roles landed on `/tickets` after login and could open the dashboard. There were zero dashboard filter controls.

Exactly five dashboard GETs arrived in the same order in each session:

| Order | Request | Query |
| --- | --- | --- |
| 1 | `/dashboard/metrics` | None |
| 2 | `/tickets` | `date=2025-01-15T13:00:00.000Z` only |
| 3–5 | `/tickets` | `status=open`, then `pending`, then `closed`; `showAll=true`, `withUnreadMessages=false`, `queueIds=[11]` for operator / `[11,12]` for admin; no `pageNumber` |

All used the synthetic bearer. In the retained matched pair, ordered dashboard requests (including status), seven surrounding REST records and seven Socket.IO events per session matched exactly, without sorting or dropping events. Layout-only REST, dashboard and socket deltas were empty. Populated counts were `12345 / 63 / 274`; the chart title total was `22` (returned list length, not API `count=84` or the sum of visible bins). UTC and `Africa/Lagos` had matching before/after hourly bars independently, with different local bins and identical ISO query. Four operator rows kept the same identity order and values; relative time, absolute time shifted by timezone, missing dates, and invalid primary dates with a fallback present were covered.

Empty responses still produce three numeric zero counts. The candidate replaces the empty chart and table with explicit empty states. The held session returned three planned HTTP 500 responses (metrics, chart and pending) and two HTTP 200 responses (open and closed). The candidate shows pending/error copy instead of zero for unresolved or failed results; unaffected counts and the existing error toast remain. No retry was observed. No unexpected fixture route, off-origin app-page traffic, uncaught exception or unexplained interception fault was observed in the passing dashboard sessions.

## Entry assets

[Before](phase-5b/before/bundle.json) matches the [approved Phase 5A manifest](phase-5a/after/bundle.json) exactly. [After](phase-5b/after/bundle.json) lists the SHA-256s. Counts are for entry assets referenced by `index.html`, compressed with Node's default `gzipSync`.

| Entry | Before bytes | After bytes | Delta |
| --- | ---: | ---: | ---: |
| JavaScript | 2,275,895 | 2,275,926 | +31 |
| JavaScript, gzip | 578,269 | 578,380 | +111 |
| CSS | 14,821 | 14,821 | 0 |
| CSS, gzip | 3,089 | 3,089 | 0 |

The CSS hash is unchanged. The dashboard styles use existing JSS; the JS delta is the net change from new state copy, icons and presentation replacing the prior dashboard markup. The existing Vite large-chunk warning remains. These counts do not measure runtime speed.

## Accepted regression replay

| Check | Before | After |
| --- | --- | --- |
| Historical parity | [12/12](phase-5b/before/parity/browser-parity.json) | [12/12](phase-5b/after/parity/browser-parity.json) |
| Focused refinement | [14/14](phase-5b/before/refinement/measurements.json) | [14/14](phase-5b/after/refinement/measurements.json) |
| Shell and Inbox | [Shell](phase-5b/before/shell/measurements.json) · [Inbox](phase-5b/before/inbox/measurements.json) | [Shell](phase-5b/after/shell/measurements.json) · [Inbox](phase-5b/after/inbox/measurements.json) |
| Conversation and Composer, both roles | [Conversation](phase-5b/before/conversation/measurements.json) · [Composer](phase-5b/before/composer/composer.json) | [Conversation](phase-5b/after/conversation/measurements.json) · [Composer](phase-5b/after/composer/composer.json) |
| Inspector | [Pass](phase-5b/before/inspector/inspector.json) | [Pass](phase-5b/after/inspector/inspector.json) |
| Submission and scroll reliability | [15/15](phase-5b/before/submission/submissions.json) · [19/19](phase-5b/before/scroll/measurements.json) | [15/15](phase-5b/after/submission/submissions.json) · [19/19](phase-5b/after/scroll/measurements.json) |
| Sign theme and phone composer actions | [Pass](phase-5b/before/visual/visual.json) | [Pass](phase-5b/after/visual/visual.json) |
| Auth | [28 viewport cases, 12 redacted calls](phase-5b/before/auth.json) | [28 viewport cases, 12 redacted calls](phase-5b/after/auth.json) |

The [candidate comparator](phase-5b/after/comparison.json) deep-equals the [frozen baseline](phase-5b/before/comparison.json) and [accepted Phase 4 comparison](phase-4/after/comparison.json): 118 REST / 101 Socket.IO, with the same four premature reads absent and the same approved draft-retention difference against Phase 2. Auth `cases`, `attempts` and `session` deep-equal the baseline and Phase 5A. [Before log](phase-5b/before/regression-replay.txt) · [Candidate start](phase-5b/after/regression-replay.txt) · [Candidate continuation](phase-5b/after/regression-continuation.txt).

## Retained attempts

- The [expected pre-change RED](phase-5b/attempts/dashboard-red-3.log) reached the held state without the three loading messages. Earlier driver attempts had setup failures. The [populated diagnostic](phase-5b/attempts/dashboard-diagnostic/dashboard.json) exposed the fixture clock returning an ISO string from `Date.now()`, which date-fns rejected when formatting relative last-active data. Correcting the dashboard driver's clock to return epoch milliseconds left production source untouched. The [subsequent before](phase-5b/attempts/before-dashboard-v2/replay.txt) and [after](phase-5b/attempts/after-dashboard-v2/replay.txt) attempts exposed test navigation at native zoom and keyboard traversal assumptions. Both corrected replays passed.
- The [first candidate historical comparison](phase-5b/attempts/after-regression-v1/regression-replay.txt) failed: one read receipt shifted from the failed-then-successful send journey into the next journey. This ran while a dashboard suite was also active; contention is a possible cause, not established. The isolated replay's journey and refinement output passed, but its comparator could not find the same build's maintenance report in the new directory. The candidate start log retains that error. After supplying the existing maintenance report, the unchanged comparator and remaining suites passed. No request filter, comparison rule, app code, or frozen reference was changed between those attempts.
- A supplemental replay on the same builds verified keyboard access to the final column, the missing-email marker, and the two unaffected counts in the partial failure case. Both runs passed their driver assertions. The [strict supplemental comparison](phase-5b/attempts/dashboard-v4/comparison.txt) did not match surrounding REST order in two sessions: the current-user GET and second WhatsApp GET appeared in opposite orders during login bootstrap. Their requests and statuses are retained in both traces. Dashboard request order, values, geometry and Socket.IO still matched. This is an observed independent interleaving, not a change to the acceptance comparator or a claim that every surrounding REST order is identical across runs.

## Reproduce

Freeze the approved build before changing dashboard sources. Use separate absolute paths for the builds and separate evidence directories. Run from repository root using installed dependencies and a Chromium/Edge binary (`PARITY_BROWSER` can select it). Use a fresh output directory and keep each failed attempt.

```bash
set -e
set -o pipefail
export PARITY_MOTION=no-preference
# Repeat for approved before and Phase 5B after builds; set mode accordingly.
(cd frontend && npm test -- --reporter=verbose && npm run build -- --outDir "$build" --bypass-lock)
mkdir -p "$out"
node frontend/parity/maintenance.mjs "$build" "$out/maintenance.json" --lawet-shell
# Stop here unless maintenance matches the seven references, excluding only browser.
node frontend/parity/dashboard.mjs "$build" "$out/dashboard" "$mode"
```

Run the accepted suites in the [Phase 5A reproduction sequence](41-LAWET-PHASE-5A-VALIDATION.md#reproduce) after maintenance, using `after` for auth on both Phase 5B builds because both include Phase 5A styling. Deep-compare the candidate historical `comparison.json` with the frozen approved build and Phase 4. Deep-compare auth `cases`, `attempts` and `session` with the frozen build and Phase 5A. For the dashboard reports, deep-compare ordered `contracts`, `states.operator`, `states.admin`, `states.layoutOnly`, `states.empty.counts` and `states.heldError.toast`. Other visual and state differences are intentional; see the [visual review](45-LAWET-PHASE-5B-VISUAL-REVIEW.md).

See [implementation](43-LAWET-PHASE-5B-IMPLEMENTATION.md) for changed scope. The [production release blockers](REGRESSION-GATE.md#production-release-blockers) remain in effect: public signup authorization, live HTTPS/cookies/session, deployment routing/runtime configuration and backend/integration validation. The default role and signup configuration findings are source findings, not evidence of production settings.

## Decision

- **Phase 5B:** Go to human review. The regression gate passed on the unchanged candidate build. The independent code-review job did not return a verdict; this is not approval.
- **Phase 5C:** Do not start; it remains unstarted.
- **Production:** No-go. Synthetic fixtures do not establish backend policy, effective cookie attributes, live sessions or real WhatsApp delivery. Do not roll out with public signup enabled until server-side authorization is verified and corrected.
