# Lawet Kebumen: Phase 5C validation (partial)

## 5C.1 candidate

The [isolated build](phase-5c/checkpoint-1/build-path.txt) passed [Vitest (3/3 across two files) and Vite](phase-5c/checkpoint-1/build.txt). The earlier build landed at the repository root after a Windows temp-path conversion failed. Its [archived output and evidence](phase-5c/attempts/checkpoint-1-misplaced/archived-build-path.txt) are separate from the isolated candidate.

1. `maintenance.mjs --lawet-shell` ran first. The [candidate report](phase-5c/checkpoint-1/maintenance.json) [matches seven frozen references](phase-5c/checkpoint-1/maintenance-comparison.txt) after excluding only top-level `browser`. Only the two tickets strictly older than cutoff auto-closed. Layout-only REST and socket deltas were empty.
2. `management.mjs … 1 after` passed [four journeys](phase-5c/checkpoint-1/functional/management-1.json): Contacts and Users debounce and paging, empty/error/recovery, required fields, CRUD with socket echoes, and confirmations; contact import and ticket creation; operator control visibility and account dialog. The candidate also passed keyboard scroll, visible region focus and dialog focus restoration assertions. The frozen build [passed the functional journeys](phase-5c/attempts/functional-1-v2/replay.txt) and [failed the new named-region assertion](phase-5c/attempts/functional-1-v2/red.txt) as expected.
3. `inspector.mjs … after` exited 0. Its [report](phase-5c/checkpoint-1/inspector/inspector.json) records cross-agent unread cleanup, focus containment/restoration, zero layout-only traffic, edit validation and retry, stale-result protection, and retained staged media.

The [full regression gate ran on the frozen baseline](phase-5c/before/regression-replay.txt), not the 5C.1 candidate. Its [comparison](phase-5c/before/comparison.json) matches accepted Phase 4; auth `cases`, `attempts` and `session` match Phase 5A and 5B. The [login-order note](phase-5c/before/login-order.txt) retains the independent interleaving differences. It does not establish a new matched candidate comparison.

## Entry assets

Files linked by each build's `index.html`, compressed with Node's default `gzipSync`:

| Entry | Baseline bytes | 5C.1 bytes | Delta |
| --- | ---: | ---: | ---: |
| JS | 2,275,926 | 2,279,249 | +3,323 |
| JS, gzip | 578,380 | 579,316 | +936 |
| CSS | 14,821 | 14,821 | 0 |
| CSS, gzip | 3,089 | 3,089 | 0 |

The 5C.1 entry is `static/index-D_0bw_sz.js` (SHA-256 `5dab18f8d881e7152dda188d1996d576c2980c6790b74c5062bf9ffddae40090`). The shared CSS asset is byte-identical. The JS includes the new management presentation and locale strings. The inherited >500 kB Vite warning remains; this measurement does not establish runtime performance.

## Settings authorization stop

[SettingController](../../backend/src/controllers/SettingController.ts#L9-L40) requires admin for Settings REST reads and writes but broadcasts the complete updated record to all connected sockets. [UpdateSettingService](../../backend/src/services/SettingServices/UpdateSettingService.ts#L9-L23) returns the persisted key/value row without excluding `userApiToken`. [Socket authentication](../../backend/src/libs/socket.ts#L17-L28) verifies a JWT but does not restrict this broadcast to admins. The baseline operator `/settings` [fixture session](phase-5c/before/management/management-visual.json) recorded two REST 403s. That does not protect the socket broadcast.

[INFERENCE] An admin update to `userApiToken` could deliver its value to an authenticated operator. This is a source-level finding, not an observed disclosure or evidence of production configuration. No live session or token was tested. Keep 5C.2 paused pending disposition. Separately authorize server-side containment of sensitive setting events, then validate authorized updates and unauthorized non-delivery with synthetic fixtures. Hiding the field or filtering the event in the browser does not contain data already sent.

## Decisions

- **Phase 5C review:** No-go for the full phase. 5C.1 is green in targeted replay only. The remaining checkpoints, matched [visual evidence](48-LAWET-PHASE-5C-VISUAL-REVIEW.md) and final candidate gate are outstanding.
- **Phase 6A:** No-go. Phase 5C has not passed review or been approved.
- **Production:** No-go. The Settings finding adds to the [existing release blockers](REGRESSION-GATE.md#production-release-blockers): public signup authorization; HTTPS and effective cookie attributes; live session, refresh and logout; direct routes and runtime `window.ENV`; persistence, live WhatsApp and integrations; and rollback readiness.

[Implementation scope](46-LAWET-PHASE-5C-IMPLEMENTATION.md)

## Resumed validation

The authorization stop above is historical. The separately approved [5C-S1 containment](49-LAWET-SETTINGS-SECURITY-CONTAINMENT.md#resumed-validation) passed in a disposable schema and cleared presentation work only.

- **5C.2:** The approved baseline failed the new visible-status assertion as expected. `checkpoint-2-WzRxHl/build` passed threshold maintenance first, with exact equality to all seven frozen references, excluding only top-level `browser`. Four targeted journeys passed on that build (`checkpoint-2-WzRxHl/functional-5xVWoZ/management-2.json`): connection session controls and QR updates, connection CRUD and queue selection, queue CRUD and color picker, and operator navigation. The replay requires the inherited connection detail GET after the editor closes and allows the inherited queue detail read on cancel, but no mutation on cancel.
- **5C.3 first attempt:** `checkpoint-3-1E6Sls/build` passed strict maintenance; the focused replay then timed out waiting for page two. The shared Quick Answers table was not constrained vertically. The first build and report remain separate from later attempts.
- **5C.3 targeted:** `checkpoint-3-bhhBM4/build` passed strict maintenance first (7/7), then four management journeys and Composer for both roles. Restoring the shared `MainContainer` gave the Quick Answers table a bounded vertical scroll area; its next-page assertion passed. The same build failed its initial dark Contacts contrast check (3.96:1); this result did not clear the visual gate.

## Final candidate

The [approved baseline source snapshot](phase-5c/final/baseline-source.txt) includes uncommitted changes; it is not the HEAD commit alone. [Build paths](phase-5c/final/build-paths.txt) identify the approved baseline, isolated final build and retained attempts. One final-gate launch stopped at `mkdir` because its output directory already existed. It neither built nor ran a browser suite. The successful attempt used new build and evidence directories with `pipefail` active before any pipeline.

| Gate | Result |
| --- | --- |
| [Vitest and Vite](phase-5c/final/build.txt) | 3/3 across two test files; build completed. Inherited >500 kB chunk warning. |
| [Threshold maintenance](phase-5c/final/maintenance.json) | Ran first, exited 0, `status: "pass"`, [exact 7/7](phase-5c/final/maintenance-comparison.txt). Only top-level `browser` was omitted. At the fixed one-hour cutoff, only tickets 101 and 104 closed; tickets at or after the cutoff remained open. |
| [Standard replay](phase-5c/final/regression-replay.txt) | Reliability 12/12, 118 REST and 101 Socket.IO records; refinement 14/14; shell, inbox, conversation, composer and inspector passed; submission 15/15, scroll 19/19 and reliability visual passed. The [comparison](phase-5c/final/comparison.json) matches the approved baseline result. Only the already approved four removed premature reads, retained failed draft and documented scroll geometry differ from the historical reference. |
| [Auth](phase-5c/final/auth.json) | 28 viewport cases and 12 redacted calls. `cases`, `attempts` and `session` [match the approved baseline exactly](phase-5c/final/auth-comparison.txt). |
| [Management replay](phase-5c/final/management-replay.txt) | 12/12 across the three checkpoints; 64 native visual captures. See the [visual inventory and measurements](48-LAWET-PHASE-5C-VISUAL-REVIEW.md#final-native-captures). |

- [Checkpoint 1](phase-5c/final/functional/management-1.json): Contacts and Users debounce, page two, empty/error recovery, validation, CRUD and confirmations; import and ticket creation; operator contact actions and account dialog.
- [Checkpoint 2](phase-5c/final/functional/management-2.json): connection dates and session commands, QR transitions, CRUD, queue selection and picker, cancel without mutation, and operator navigation. Kept the post-save connection GET and the queue detail read on cancel. QR data stayed in memory.
- [Checkpoint 3](phase-5c/final/functional/management-3.json): Settings grouping, read-only token, immediate PUTs, rejected writes and synchronization of loaded keys. Operator Quick Answers remains visible; opening `/settings` directly produced 403, refresh, retry and 403, with no Settings controls. Quick Answers preserves debounced lowercase search, region-owned paging, validation, CRUD and socket updates. The [red run](phase-5c/final/obsolete-search-red.json) reached the held-search HTTP 500 and failed `Obsolete request must not mark current results as failed`; on the final build the newer results stayed error-free and paged. An earlier red attempt failed at CDP serialization before reaching the intended assertion and was not counted.

The Settings client does not insert rows absent from its initial GET when a socket update arrives. The missing-row fixture verifies that limit; normal seeds include the business-hours offset row. If a deployment is missing a row and the server creates it on PUT, a reload is needed to see it in the form. This browser result does not establish deployed authorization. The independent code-review jobs did not finish; no reviewer sign-off is claimed. The separate backend auth spec failure remains recorded in [report 49](49-LAWET-SETTINGS-SECURITY-CONTAINMENT.md#resumed-validation).

### Final entry assets

Measured the files linked by each build's `index.html`, with Node's default `gzipSync`. [Entry filenames, SHA-256 and exact counts](phase-5c/final/entry-assets.json).

| Entry | Approved baseline bytes | Final bytes | Delta |
| --- | ---: | ---: | ---: |
| JS | 2,279,249 | 2,278,003 | −1,246 |
| JS, gzip | 579,316 | 579,137 | −179 |
| CSS | 14,821 | 14,821 | 0 |
| CSS, gzip | 3,089 | 3,089 | 0 |

The combined management changes reduced JS versus the approved 5C.1 starting point. Against the earlier pre-5C.1 baseline above, the final JS is +2,077 raw and +757 gzip bytes. CSS is byte-identical. These counts do not measure runtime speed.

### Reproduce the final gate

Use Node 24 with the installed dependencies, the approved worktree and new absolute build/output directories. Set `set -e -o pipefail` before logging with `tee`. Run the [standard commands](41-LAWET-PHASE-5A-VALIDATION.md#reproduce) with `PARITY_MOTION=no-preference`, using auth `after` on both builds. Run maintenance first on every fresh build. Require driver exit 0 and `status: "pass"`, then deep-compare with all seven listed references after removing only top-level `browser`. Stop that build's browser sequence on failure and retain its artifacts. On success, run the remaining standard commands and compare auth `cases`, `attempts` and `session` by deep equality. On the cleared candidate, also run:

```bash
for checkpoint in 1 2 3; do
  node frontend/parity/management.mjs "$build" "$out/functional" "$checkpoint" after
done
node frontend/parity/management-visual.mjs "$build" "$out/management" after
```

### Final decisions

- **Phase 5C:** Recommend human review of this candidate. The final gates passed; this is not approval.
- **Phase 6A:** Not started. Wait for separate approval after Phase 5C review.
- **Production:** No-go. The [release blockers](REGRESSION-GATE.md#production-release-blockers) still require deployed Settings enforcement, public signup authorization, HTTPS/cookie and live session checks, direct routes and runtime configuration, persistence and live integrations, and rollback readiness.
