# Phase 1 parity report

## Evidence and reproduction

[Baseline trace](phase-1/baseline/browser-parity.json) · [Redesigned trace](phase-1/redesigned/browser-parity.json) · [Visual matrix](10-PHASE-1-VISUAL-REVIEW.md).

```sh
cd frontend
npm test -- --reporter=verbose
npm run build -- --outDir <new-absolute-scratch-directory> --bypass-lock
cd ..
node frontend/parity/run.mjs <build-directory> docs/redesign/phase-1/redesigned docs/redesign/phase-1/baseline/browser-parity.json
```
Use Node 24 and an installed Chromium browser (`PARITY_BROWSER` to override discovery). The runner starts a fresh browser profile and a loopback fixture; off-fixture requests are blocked. Browser traces contain synthetic IDs and sanitized request fields, not credentials or message bodies. The baseline evidence was generated before application edits, using the Phase 0 production build. Do not overwrite it with the redesigned build.

## Browser results

Baseline: **11/11** journeys. Redesigned: **12/12**, including the new phone keyboard and theme-reload journey. All 11 shared journeys match individual REST and socket event counts. Their REST event multisets match method, path, query, status and recorded body fields; their Socket.IO event multisets also match after ignoring per-run connection sequence IDs. Candidate-only login, reload and logout activity is excluded from the shared comparison. This compares observed traffic, not production service behavior.

| Behavior | Observed |
|---|---|
| Auth, deep link, role and queue gates | Protected redirect, operator/admin visibility, route refresh, injected 403 plus refresh/retry, failed refresh cleanup, operator logout. |
| Ticket list and state | Open/pending/closed views, pagination, row and notification navigation, rapid switching, Resolve/Reopen with the same `userId: 21` payloads. |
| Messages, unread and notifications | Older transcript page, matching failed and successful sends, quote target, outgoing echo and suppression, incoming visible/hidden/off-thread events, unread POST and notification dismissal. Native notification delivery was replaced by a fixture-boundary recorder. |
| Rooms | Shared joins and leaves by room; reconnect restores notification, open, pending and thread rooms; Back leaves the thread, logout disconnects. |
| Layout lifecycle | The six-width, two-theme and inspector sequence retained the draft and quote and triggered **0 REST requests, 0 socket events**. A separate check retained a staged attachment through theme changes. At the final matching 1440px checkpoint, transcript offset was 699px before and after (baseline 742 → 762px). |
| Keyboard and theme | Close takes focus; Escape restores the trigger and its outline. Shift+Tab reaches the inline thread but skips the covered thread at overlay widths. Phone keyboard Back restores row focus and its outline. Both theme values and rendered color schemes survive a fresh navigation. |

No uncaught JavaScript exceptions, unexpected fixture requests or interception failures. The logged CSP probe and HTTP 400/403/401 are intentional. The unused Google Fonts link was removed; only the baseline logged its blocked stylesheet request.

## Open-list auto-close threshold

[Baseline](phase-1/baseline/maintenance.json) and [redesigned](phase-1/redesigned/maintenance.json) reports match. With a fixed clock and a one-hour threshold, each build closed exactly the two tickets 1ms older than the cutoff, sending `{status: "closed", userId: 21}` and `{status: "closed", userId: null}`. Assigned and unassigned tickets exactly at the cutoff and 1ms newer remained open. After the thread settled, resize, theme change and opening the inspector sent no REST or socket traffic. The production hook and its 500ms debounce were not modified.

```sh
node frontend/parity/maintenance.mjs <build-directory> <new-report.json>
```


## Existing defects and limits

- The failed-send draft clears on both builds. The transcript still moves on older-page insertion; offsets differ with the new pane geometry. Do not interpret the unchanged final layout offset as a general scroll-retention fix.
- The baseline clipped controls at 768/1024px and overflowed horizontally by 44px at 390px. Neither occurred in the redesigned matrix. This was presentation-only.
- Source audit only: late ticket-detail responses, inbound-message scroll jumps and the mounted vCard path remain outside this release. Native notification delivery, production API/Socket.IO integration, attachment upload and remaining ticket transitions (including Accept/Return/Transfer/Delete mutations) were not executed.
- Backend tests were not run: `pretest` migrates and seeds and `posttest` runs `db:migrate:undo:all`. No isolated test database was used. No production/real-data verification was performed.

## Production checks and entry bundle

Frontend tests: **3/3 in 2 files**, unchanged assertions, including socket shared-room lifecycle and spreadsheet downloads. Baseline and redesigned Vite production builds passed. The existing warning for chunks above 500 kB remains.

| Entry JavaScript | Phase 0 | Phase 1 | Change |
|---|---:|---:|---:|
| Minified | 2,265.69 kB | 2,260.20 kB | −5.49 kB (−0.24%) |
| Gzip | 573.75 kB | 574.05 kB | +0.30 kB (+0.05%) |

Sizes are Vite's reported entry sizes, not runtime performance measurements. CSS stayed at 14.82 / 3.09 kB minified/gzip.

## Acceptance

The synthetic frontend gate passed: production build, unchanged frontend tests, 11 shared browser journeys, the phone keyboard/theme journey, and the auto-close threshold check. The six-width light/dark matrix showed no horizontal overflow or offscreen controls in the measured set. No backend or dependency changes. **Overall acceptance is conditional:** the existing backend suite was not run without a disposable database. Ready for Phase 1 review; do not start Phase 2 without approval.
