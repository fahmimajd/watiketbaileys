# Lawet Kebumen — Phase 5A validation

## Baseline and first browser gate

The before build came from the approved, already modified Phase 4 worktree. Its entry HTML, JS and CSS matched the [Phase 4 candidate manifest](phase-4/after/bundle.json) byte for byte. Node 24.13.0 and Vite 8.4.1 built both sides. Vitest passed 3 tests in 2 files on each side. [Before checks](phase-5a/before/frontend-checks.txt) · [After checks](phase-5a/after/frontend-checks.txt).

Threshold-triggered maintenance ran **first on both builds**. [Before](phase-5a/before/maintenance.json), [after](phase-5a/after/maintenance.json) and seven accepted references match exactly after removing only top-level `browser`. The clock was `2025-01-15T13:00:00.000Z`; cutoff `12:00:00.000Z` at a one-hour threshold. Only tickets 101 and 104, both 1ms older than cutoff, closed. Tickets 102, 103, 105 and 106 stayed unchanged. Ordered 200 responses: unread list, open page 1 (`showAll=false`, queue 11), pending page 1 (queue 11, no `showAll`), `PUT /tickets/101` (closed, user 21), `PUT /tickets/104` (closed, null user), `GET /tickets/102`. Layout-only REST, socket and unexpected arrays were empty. The auth driver sets the threshold to zero.

## Unchanged acceptance replay

| Check | Before | After |
| --- | --- | --- |
| Historical browser parity | [12/12](phase-5a/before/parity/browser-parity.json) | [12/12](phase-5a/after/parity/browser-parity.json) |
| Focused checks, including native zoom | [14/14](phase-5a/before/refinement/measurements.json) | [14/14](phase-5a/after/refinement/measurements.json) |
| Shell | [Pass](phase-5a/before/shell/measurements.json) | [Pass](phase-5a/after/shell/measurements.json) |
| Inbox | [Pass](phase-5a/before/inbox/measurements.json) | [Pass](phase-5a/after/inbox/measurements.json) |
| Conversation | [Both roles](phase-5a/before/conversation/measurements.json) | [Both roles](phase-5a/after/conversation/measurements.json) |
| Composer | [Both roles](phase-5a/before/composer/composer.json) | [Both roles](phase-5a/after/composer/composer.json) |
| Inspector | [Pass](phase-5a/before/inspector/inspector.json) | [Pass](phase-5a/after/inspector/inspector.json) |
| Send reliability | [15/15](phase-5a/before/submission/submissions.json) | [15/15](phase-5a/after/submission/submissions.json) |
| Scroll reliability | [19/19](phase-5a/before/scroll/measurements.json) | [19/19](phase-5a/after/scroll/measurements.json) |
| Sign/theme and phone composer menu | [Pass](phase-5a/before/visual/visual.json) | [Pass](phase-5a/after/visual/visual.json) |

The [candidate comparator](phase-5a/after/comparison.json) equals Phase 4's accepted JSON. The 12 journeys recorded 118 REST / 101 Socket.IO events, versus the original 122 / 101. The same four premature read receipts were absent: ticket 102 in current/off-thread incoming; tickets 101/102 in tab switching; ticket 102 in staged attachment/rapid switches. Valid read-after-first-page and failed-page/socket fallback still passed. The only accepted behavior delta against original Phase 2 remains `failedDraftRetained: false → true`. The comparator checks per-journey causal order; it does not require every independent request or animation frame to interleave identically.

## Controlled authentication

[Before](phase-5a/before/auth.json) · [After](phase-5a/after/auth.json) · [Exact comparison](phase-5a/after/auth-comparison.txt). Scenario outcomes, ordered redacted submit attempts, and ordered session requests matched exactly. The browser uses a fresh profile per run, a loopback server, synthetic accounts, CSP, CDP interception and a deny-by-default proxy. No app-page request reached an external service. The fixture compares synthetic values in memory; reports record only field names, match flags and redacted request metadata. Screenshots hide typed and autofilled glyphs, including passwords. The driver records CDP's rejected continue calls for already-invalid IDs separately; off-origin page traffic, unknown fixture routes, or any other interception failure fail the run.

| Scenario | Evidence |
| --- | --- |
| Login rejection | Missing, malformed, invalid credentials, and connection failure each produced existing feedback and no token. One POST per explicit submission; no automatic login retry. |
| Login while pending | A second pointer attempt sent 0 additional POSTs; another Enter sent 1. The existing backdrop intercepts pointer input without changing keyboard submission. |
| Signup | Invalid short name/password and malformed email produced three associated field errors and no POST. Empty password reached the fixture, which rejected it. Two explicit clicks while pending produced two POSTs. Synthetic success returned to `/login` without a token. |
| Operator/admin and session | Both signed in and landed on `/tickets`. The existing admin navigation was visible only to admin. An authenticated `/signup` visit redirected to `/`. Successful refresh, logout with synthetic bearer, and rejected refresh with token removal passed. The existing 403-refresh-retry path also passed in the unchanged historical replay. |
| Theme and viewport | Saved appearance survived reload and a theme switch made in the workspace survived logout. Both forms, both themes and seven viewport sizes were sampled. See [visual review](42-LAWET-PHASE-5A-VISUAL-REVIEW.md). |

## Bundle

[Before](phase-5a/before/bundle.json) · [After](phase-5a/after/bundle.json). Byte counts use the entry assets referenced by `index.html` and Node's default `gzipSync`.

| Entry | Before bytes | After bytes | Delta |
| --- | ---: | ---: | ---: |
| JavaScript | 2,273,856 | 2,275,895 | +2,039 |
| JavaScript, gzip | 577,456 | 578,269 | +813 |
| CSS | 14,821 | 14,821 | 0 |
| CSS, gzip | 3,089 | 3,089 | 0 |

CSS hash is unchanged. Vite's existing large-chunk warning remains.

## Reproduce

Build the approved baseline before making source changes; retain it as `beforeBuild`. Use a separate absolute path for `afterBuild`. Run from the repository root on Node 24 with installed dependencies and Chromium/Edge (`PARITY_BROWSER` can select the executable).

```bash
build="$afterBuild"  # Repeat with beforeBuild and mode=before.
mode=after
out="docs/redesign/phase-5a/$mode"
p=frontend/parity
r=docs/redesign/phase-2
(cd frontend && npm test -- --reporter=verbose && npm run build -- --outDir "$build" --bypass-lock)
export PARITY_MOTION=no-preference
node "$p/maintenance.mjs" "$build" "$out/maintenance.json" --lawet-shell
# Gate: deep-equal against the historical maintenance references, excluding only browser.
node "$p/run.mjs" "$build" "$out/parity" "$r/parity/browser-parity.json" --lawet-reliability
node "$p/refinement.mjs" "$build" "$out/refinement"
node "$p/compare-phase2.mjs" "$r" "$out" --lawet-reliability
node "$p/lawet-shell.mjs" "$build" "$out/shell"
node "$p/inbox.mjs" "$build" "$out/inbox"
node "$p/conversation.mjs" "$build" "$out/conversation" docs/redesign/phase-3a/fixtures after
node "$p/composer.mjs" "$build" "$out/composer" after --reliability
node "$p/inspector.mjs" "$build" "$out/inspector" after
node "$p/reliability-submit.mjs" "$build" "$out/submission"
node "$p/reliability-scroll.mjs" "$build" "$out/scroll"
node "$p/reliability-visual.mjs" "$build" "$out/visual"
node "$p/auth.mjs" "$build" "$out" "$mode"
```

Maintenance references: `phase-1-6/maintenance.json`, `phase-2/maintenance.json`, `phase-2-6/final/maintenance.json`, `phase-3a/validation/maintenance.json`, `phase-3b/validation/maintenance.json`, `phase-3c/after-validation/maintenance.json`, `phase-4/after/maintenance.json`, all relative to `docs/redesign`. Compare the auth reports' `cases`, `attempts` and `session` by deep equality; geometry and hints are intentional presentation changes.

## Decision

**Go to Phase 5A review. Phase 5B can be considered after approval; it has not started. No-go for production rollout with public signup enabled until server-side authorization is verified and corrected.** No live authentication, cookie issuance, server-side enforcement, actual WhatsApp delivery or production configuration was tested. See the [existing findings](40-LAWET-PHASE-5A-IMPLEMENTATION.md#existing-findings--not-fixed-here).
