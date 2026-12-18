# 51: Lawet Kebumen, Phase 6A validation

[Implementation](50-LAWET-PHASE-6A-IMPLEMENTATION.md) · [Visual review](52-LAWET-PHASE-6A-VISUAL-REVIEW.md) · [Evidence archive](phase-6a/)

## Baseline and first browser gate

The baseline was rebuilt before product edits from approved Phase 5C, including the [recorded uncommitted changes](phase-6a/before/source.txt) on HEAD `a60d3d1477574404fb3c1df056cf2f19b6e46d15`. Its entry hashes match [approved Phase 5C](47-LAWET-PHASE-5C-VALIDATION.md#final-candidate). The baseline and candidate both passed Vitest 3/3 and Vite ([baseline build log](phase-6a/before/build.txt), [candidate build log](phase-6a/after/build.txt)). The [baseline localization check](phase-6a/before/localization-red-final.txt) reproduced the defect: fresh visit `Login` with `lang=en`, not `Masuk` with `lang=id`.

Maintenance ran first on each build. Both drivers exited 0 and both reports have `status: "pass"`. Each matched [all seven frozen references](REGRESSION-GATE.md#1-run-maintenance-first) by exact deep equality after removing only top-level `browser`: [baseline report](phase-6a/before/maintenance.json) and [comparison](phase-6a/before/maintenance-comparison.txt); [candidate report](phase-6a/after/maintenance.json) and [comparison](phase-6a/after/maintenance-comparison.txt). At the fixed 13:00 UTC clock and one-hour threshold, only tickets 101 and 104 closed, in that order. Ticket 104 still sent `userId: null`. Tickets 102, 103, 105 and 106 stayed unchanged. Query and payload distinctions, event order and layout-only silence matched. All ordinary journeys used threshold zero.

## Regression and targeted checks

| Check | Candidate result and evidence |
| --- | --- |
| Reliability and refinement | [12/12 journeys, 118 REST / 101 Socket.IO](phase-6a/after/parity/browser-parity.json); [strict Phase 2 comparison](phase-6a/after/comparison.json) accepted only the four previously approved premature-read removals and failed-send draft retention, apart from allowed scroll measurements. [Refinement](phase-6a/after/refinement/measurements.json) 14/14. |
| Workspace | [Shell](phase-6a/after/shell/measurements.json), [Inbox](phase-6a/after/inbox/measurements.json), [Conversation](phase-6a/after/conversation/measurements.json), [Composer](phase-6a/after/composer/composer.json) and [Inspector](phase-6a/after/inspector/inspector.json) passed, including both roles where applicable. |
| Reliability follow-on | [Submit](phase-6a/after/submission/submissions.json) 15/15, [scroll](phase-6a/after/scroll/measurements.json) 19/19, [reliability visual](phase-6a/after/visual/visual.json) 12/12. |
| Auth | [28 viewport cases and 12 redacted calls](phase-6a/after/auth.json). [Exact match](phase-6a/after/auth-comparison.txt) for `cases`, `attempts` and `session` against the rebuilt baseline and the [approved 5C report](phase-5c/final/auth.json). |
| Management and Dashboard | [Checkpoint 1](phase-6a/after/functional/management-1.json), [2](phase-6a/after/functional/management-2.json) and [3](phase-6a/after/functional/management-3.json) passed four journeys each. [Management visual](phase-6a/after/management/management-visual.json) passed 64 captures across three sessions. [Dashboard](phase-6a/after/dashboard/dashboard.json) passed four sessions and 15 geometry samples. [Compared to baseline](phase-6a/after/contract-comparison.txt): ordered management and Dashboard REST and Socket.IO matched, as did management journey outcomes, role visibility and capture conditions, and Dashboard states, metrics, clock/timezone, route guard and request arrivals. |
| Localization | [Seven browser cases](phase-6a/after/localization/localization.json): fresh visit with English navigator, reload, `pt-BR` query, Spanish cookie, unsupported query with English local preference, Portuguese session preference, and unsupported values only. Eight Indonesian destinations, connection states with the stored name unchanged, 320 px validation and Escape, 390 px error notices in both themes and conditional overflow hint passed. [Static catalog check](phase-6a/after/catalog.txt): 387 Indonesian leaves match English shape; interpolation checked in all four catalogs; 334 used literal and dynamic keys present in each. |
| Settings containment | Backend `tsc` and [guarded verifier](phase-6a/settings-security-diagnostic.txt) exited 0. Anonymous REST and socket denied; operator REST denied and no Settings delivery after joins/reconnect; allowlisted synchronization to verified administrators; private keys never emit; writes persist; API token check scoped to the token key. No fixture values in the verified logs. No backend test lifecycle or application database used. |

## Reruns and evidence handling

- The first refinement run hit Delete while Reply was still moving; the [second](phase-6a/attempts/refinement-toast-exit.txt) sampled the startup toast during its exit transform. The [driver](../../frontend/parity/refinement.mjs) now waits for the popover to settle, requires the quote state and waits until the startup toast clears. The [early-click log](phase-6a/attempts/refinement-early-click.txt) and both failures are separate from the passing report.
- Reliability's [first trace](phase-6a/attempts/shifted-receipt.json) attributed the outgoing read receipt to the next journey. The [driver](../../frontend/parity/run.mjs) now waits for that feature's existing receipt after the successful send, before advancing. Totals stayed 118 / 101; the [rerun](phase-6a/after/reliability-comparison-replay.txt) matched causal order and scenario outcomes under the existing comparator. No comparator, maintenance driver or frozen reference was changed.
- Dashboard keyboard scroll offsets varied by frame ([initial comparison](phase-6a/attempts/dashboard-scroll-sampling.txt)). Both moved on key input and exposed the last column at the right edge, within 1 CSS px of max. The final cross-build check kept focus, scroll maximum and last-column visibility, not the raw offsets. The localized screenshot replay waited for the login success toast to clear before settled captures. The first Settings invocation exited 1 with filtered child diagnostics; the disposable migration guard was checked and the unchanged verifier reran successfully. No backend fix was applied.
- The [archive](phase-6a/) retains 12 byte-identical native PNGs, not all driver captures. It replaces two synthetic Inspector email values and workstation paths in diagnostic logs with redacted markers; neither change affects the original assertions or frozen traces. The archive scan checked JSON parsing and known credential, token, QR marker and local-path patterns. Independent automated code review did not finish because of service limits; the passing checks are not independent sign-off.

## Entry bundle

Measured entries linked by `index.html`. Gzip uses default Node `zlib.gzipSync`; see SHA-256 and sizes in the [baseline manifest](phase-6a/before/entry-assets.json) and [candidate manifest](phase-6a/after/entry-assets.json).

| Entry | Baseline raw / gzip bytes | Candidate raw / gzip bytes | Delta raw / gzip bytes |
| --- | ---: | ---: | ---: |
| JS: `index-C7h9zYhd.js` → `index-CS5iSTEr.js` | 2,278,003 / 579,137 | 2,293,259 / 582,031 | +15,256 / +2,894 |
| CSS: `index-K4Ut7HWN.css` | 14,821 / 3,089 | 14,821 / 3,089 | 0 / 0 |

The JS diff includes the Indonesian catalog, keys for the other locales and component changes; CSS is byte-identical. The >500 kB Vite warning predates this phase. No runtime speed measurement.

## Reproduce

Use Node 24, installed dependencies and a supported Chromium browser (`PARITY_BROWSER` can select it). From the repo root, build the approved Phase 5C worktree for the baseline and the Phase 6A worktree for the candidate. Use a fresh absolute `out` directory and its `build` subdirectory. For **each** fresh build, run these commands before any other browser suite. If any exits nonzero, retain that build and its evidence and stop its browser sequence.

```bash
set -e
mkdir -p "$out"
build="$out/build"
(cd frontend && npm test -- --reporter=verbose && npm run build -- --outDir "$build" --bypass-lock)
export PARITY_MOTION=no-preference
node frontend/parity/maintenance.mjs "$build" "$out/maintenance.json" --lawet-shell
node - "$out/maintenance.json" <<'NODE'
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const read = file => { const { browser, ...report } = JSON.parse(readFileSync(file)); return report; };
const actual = read(process.argv[2]);
assert.equal(actual.status, 'pass');
for (const ref of ['phase-1-6', 'phase-2', 'phase-2-6/final', 'phase-3a/validation',
  'phase-3b/validation', 'phase-3c/after-validation', 'phase-4/after']) {
  assert.deepEqual(actual, read(`docs/redesign/${ref}/maintenance.json`), ref);
}
NODE
```

After the gate, run the [standard replay commands](41-LAWET-PHASE-5A-VALIDATION.md#reproduce) from `run.mjs` onward with `mode=after` for auth on both builds. Keep the Phase 6A drivers for both replays. Compare auth `cases`, `attempts` and `session` with deep equality. Add these loopback fixture checks with the same `build` and `out`:

```bash
p=frontend/parity
for checkpoint in 1 2 3; do
  node "$p/management.mjs" "$build" "$out/functional" "$checkpoint" after
done
node "$p/management-visual.mjs" "$build" "$out/management" after
node "$p/dashboard.mjs" "$build" "$out/dashboard" after
node "$p/localization.mjs" "$build" "$out/localization"  # baseline expected to fail
```

Run the Settings check separately using the [5C-S1 disposable database protocol](49-LAWET-SETTINGS-SECURITY-CONTAINMENT.md#resumed-validation), not `.env.test` or backend `npm test`.

## Decisions

| Decision | Status | Condition |
| --- | --- | --- |
| Phase 6A human review | **Go** | Technical evidence supports review. This is not approval. |
| Start Phase 6B | **No-go** | Wait for recorded Phase 6A approval. Phase 6B has not started. |
| Production rollout | **No-go** | Verify deployed Settings policy, HTTPS and effective cookies, live sessions, direct routes and runtime `window.ENV`, backend persistence and affected integrations. Do not roll out with public signup enabled until server-side authorization is verified and corrected. Retain the prior artifact and rollback plan. See the [production release blockers](REGRESSION-GATE.md#production-release-blockers). |
