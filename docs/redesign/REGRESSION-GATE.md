# Lawet regression gate

Use with [Project Rules](PROJECT-RULES.md). Build the last human-approved worktree **before editing**, including approved uncommitted changes; do not substitute `HEAD`. Record its source identity and entry asset hashes. Keep the baseline and candidate builds and evidence in separate, fresh absolute directories outside `frontend/`. Never write into frozen evidence directories.

## 1. Run maintenance first

Run threshold-triggered maintenance as the **first browser suite on every new baseline and candidate build**. Use Node 24, installed dependencies and local Chromium/Edge (`PARITY_BROWSER` can select the executable). From the repository root, set `build` and `out` to the new absolute paths, create the evidence directory, then run:

```bash
set -e
(cd frontend && npm test -- --reporter=verbose && NODE_ENV=production npm run build -- --outDir "$build" --bypass-lock)
export PARITY_MOTION=no-preference
node frontend/parity/maintenance.mjs "$build" "$out/maintenance.json" --lawet-shell
```

Require `status: pass` and deep equality of the entire report against all seven references after removing **only** top-level `browser`. See [Phase 3C's Node assertion example](36-LAWET-PHASE-3C-REGRESSION-EVIDENCE.md#cara-ulang). Keep array order, queries, bodies, authorization markers, statuses and noise fields. If the driver or comparison fails, save the build and report, and stop before any other browser suite. Do not filter, sort or refresh the reference. Set the maintenance threshold to zero for ordinary journeys, including auth.

Frozen references: [1.6](phase-1-6/maintenance.json), [2](phase-2/maintenance.json), [2.6](phase-2-6/final/maintenance.json), [3A](phase-3a/validation/maintenance.json), [3B](phase-3b/validation/maintenance.json), [3C](phase-3c/after-validation/maintenance.json), [4](phase-4/after/maintenance.json). [Phase 5A](41-LAWET-PHASE-5A-VALIDATION.md#baseline-and-first-browser-gate) matched all seven on both sides; this does not replace the references.

Fixture clock: `2025-01-15T13:00:00.000Z`; threshold: one hour; cutoff: `2025-01-15T12:00:00.000Z`. Only tickets 101 and 104 (cutoff minus 1 ms) close. Tickets 102, 103, 105 and 106 at or after cutoff stay unchanged. This is a client REST side effect of the successful debounced open-list fetch, not a socket event or server job. `layoutOnly.rest`, `layoutOnly.socket` and `unexpected` must be empty.

| Order | Request (all HTTP 200, synthetic bearer) |
| --- | --- |
| 1 | `GET /tickets?withUnreadMessages=true` |
| 2 | `GET /tickets?pageNumber=1&status=open&showAll=false&queueIds=[11]` |
| 3 | `GET /tickets?pageNumber=1&status=pending&queueIds=[11]` (no `showAll`) |
| 4 | `PUT /tickets/101` with `{"status":"closed","userId":21}` |
| 5 | `PUT /tickets/104` with `{"status":"closed","userId":null}` |
| 6 | `GET /tickets/102` with no query |

## 2. Replay accepted behavior

| Reference | Expected comparison |
| --- | --- |
| [Original Phase 2](16-PHASE-2-VALIDATION.md) and [Phase 2.6](26-LAWET-PHASE-2-6-VALIDATION.md) | Frozen historical result: **12/12 journeys, 122 REST / 101 Socket.IO**. Keep original artifacts and strict modes. |
| [Phase 3A](29-LAWET-PHASE-3A-VALIDATION.md#pembanding-transkrip) and [3B](32-LAWET-PHASE-3B-VALIDATION.md) | Same counts. `--lawet-conversation` excludes only `top`, `height` and `viewport` scroll observations. Assert the same scroller and latest bubble, latest message visible after layout, and paging from 20 to 28 rows with a taller surface. The focused inspector round trip still requires exact scroll restoration. |
| [Phase 3C](36-LAWET-PHASE-3C-REGRESSION-EVIDENCE.md#proteksi-historis) onward | **12/12, 118 REST / 101 Socket.IO** under `--lawet-reliability`, not a rewrite of Phase 2. [Phase 4 comparator](phase-4/after/comparison.json) is the accepted replay; the Phase 5A candidate matched it. |

The reliability comparator adds one outcome change (`failedDraftRetained: false → true` in the failed-then-successful send journey) and only these four removed HTTP 200 `POST /messages/:id/read` calls before page 1: ticket 102 in current/off-thread incoming, 101 and 102 in tab switching, and 102 in staged attachment/rapid switching. Preserve valid reads after page 1 and the socket fallback after page 1 fails. Separately, Composer loses one premature read for ticket 104 per role: operator 40 → 39 REST, admin 37 → 36 REST; Socket.IO stays 17 and 16 respectively. Do not apply the historical comparator exceptions to unrelated journeys.

Replay baseline and candidate with the [Phase 5A commands](41-LAWET-PHASE-5A-VALIDATION.md#reproduce), substituting fresh output paths. Run only after their respective maintenance comparisons pass. Add focused checks for the approved slice.

| Suite | Acceptance |
| --- | --- |
| Vitest and Vite build | Existing 3/3 tests in two files pass; build succeeds. |
| `run.mjs` and `compare-phase2.mjs` | Frozen [Phase 2 reference](phase-2/parity/browser-parity.json), `--lawet-reliability`, outcomes and traces as above. |
| `refinement.mjs` | 14/14, including native 200% zoom, layout continuity and keyboard focus. |
| `lawet-shell.mjs`, `inbox.mjs` | Role visibility, navigation, filters/search, paging, unread, Accept, loading/error recovery and layout-only silence. |
| `conversation.mjs`, `composer.mjs`, `inspector.mjs` | Both roles where applicable. Use [Phase 3A media fixtures](phase-3a/fixtures) and `after` for Conversation; `after --reliability` for Composer; `after` for Inspector. Check ticket/action payloads, media, staging and edit state. |
| `reliability-submit.mjs` | 15/15. Retain draft, quote, staged attachment or ready recording on rejected/uncertain sends; ignore obsolete visit/status completions, allow one in-flight send per visit, and never retry automatically. |
| `reliability-scroll.mjs` | 19/19. Same visible anchor within 2 CSS px when prepending; follow inbound near the bottom (within 50 CSS px), not while reading history. |
| `reliability-visual.mjs` | 12/12 on the accepted Phase 4 run, including eight phone menu combinations (width × theme × ticket status), opening contrast and keyboard focus. |
| `auth.mjs` | Deep-equal `cases`, `attempts` and `session` across the matched builds. `before`/`after` selects presentation assertions, not auth policy: use `before` for pre-5A UI and `after` for UI that includes 5A styling. |

Compare per-journey REST records and causal order, mutation bodies (`null` is not omission), Socket.IO payloads, sequence within connections, room lifetime, and resulting UI state. Use only the suite's documented normalizations, such as per-run connection IDs. Keep independent interleavings, raw timings, blocked browser background traffic, sampled frames and oscillator-dependent MP3 size in the evidence; don't require them to be identical. Keep planned 400/413/500 responses and timeouts distinct from harness failures. Retain failed attempts and explain why any rerun was needed.

### Other approved differences and inherited findings

- [Phase 4](38-LAWET-PHASE-4-VALIDATION.md): an obsolete inspector `GET /contacts/51` cannot overwrite a later edit visit. Keep the GET and the existing PUT contract. Resizing while Edit holds the inspector stack can still temporarily compress the inert transcript; closing Edit restores layout.
- [Phase 5A](40-LAWET-PHASE-5A-IMPLEMENTATION.md): auth presentation, labels, hints and reflow change, not validation, requests, redirects, roles or session outcomes. Repeated Login Enter/pending Signup and empty Signup password reaching the fixture are inherited findings, not desired outcomes.
- Explicit retry after uncertain or partial send can duplicate messages. Offset paging can miss rows when the server reorders them. Drafts last for the visit only. Track these limits separately; do not claim exactly-once delivery or draft persistence.
- [Phase 5C-S1](49-LAWET-SETTINGS-SECURITY-CONTAINMENT.md#resumed-validation) passed disposable-database checks and the standard regression gate. Only allowlisted Settings synchronize, directly to verified administrators; sensitive and unknown keys never emit. Settings REST is unchanged, and integration auth matches only `userApiToken`. This exception clears continuation, not deployment. Keep frozen traces unchanged.
- [Phase 6C.1](59-LAWET-PHASE-6C1-REMEDIATION.md#candidate-browser-gate) keeps maintenance and reliability comparisons unchanged. For its Auth comparison only, allow the pending Login Enter checkpoint to go from one submission to zero and remove the two leading anonymous refresh `401` calls. Use scoped Management 3 and Management Visual to assert a single Settings `403` and only the successful restoration refresh. Keep historical modes and frozen reports unchanged.

## 3. Preserve evidence and report the decision

- Keep native, original-resolution before/after browser PNGs without crop, annotations or montage. Match role, fixtures, viewport, theme, anchor, interaction state and browser/motion setting; identify each build. Follow the [privacy rules](PROJECT-RULES.md#security-and-privacy) for all captures and logs. Label prototype captures and candidate-only states separately.
- Cover affected desktop/laptop/tablet widths, 390/320 px phones and breakpoint transitions, both themes, long or missing data, native zoom, keyboard-only operation, focus visibility and restoration, reduced motion, and relevant transient states (not just settled frames). Record overflow, clipping, anchor drift and rendered contrast including focus indicators; use the [V2 thresholds](PROJECT-RULES.md#lawet-design-system-v2). Sampled contrast does not establish WCAG conformance. Emulated input is not a physical device, software keyboard or assistive-technology audit.
- Keep numbered implementation, validation and visual review reports (or regression evidence for behavior-focused phases), cross-linked to the raw phase artifacts. Report scope, changed files, baseline identity/hashes, reproducible commands, outcomes and trace deltas, visual pairs, measurements, known findings and limitations. Record raw and default Node `gzipSync` JS/CSS bytes for entries linked by `index.html`; explain deltas. The existing >500 kB Vite warning is not a new regression. Bundle size alone does not measure speed.
- Give separate decisions for phase review, starting the next phase and production rollout. Passing this gate supports a review recommendation, not approval. [Phase 5A](41-LAWET-PHASE-5A-VALIDATION.md#decision) is ready for human review; don't use its candidate as the approved starting build until approval is recorded. Phase 5B has not started.

## Production release blockers

- Verify the deployed [Settings authorization containment](49-LAWET-SETTINGS-SECURITY-CONTAINMENT.md#resumed-validation) before rollout. The disposable run clears Phase 5C continuation, not live sessions, integrations or deployment configuration.
- Keep public signup disabled until server-side authorization is verified in the target deployment. [Phase 6C](56-LAWET-PHASE-6C-SECURITY.md#6c1-accounts-and-settings) verified operator-only signup and fresh-install defaults locally. Audit existing signup settings and rotate or remove legacy bootstrap credentials; the migration does not change existing accounts or settings.
- Verify HTTPS/WSS, effective cookie attributes, live session/refresh/logout, direct route loads and runtime `window.ENV` in an isolated deployment. [Phase 6C](56-LAWET-PHASE-6C-SECURITY.md#6c2-sessions) verified the cookie headers and origin checks locally, not browser cookie storage over TLS or issued-token revocation.
- Verify affected backend authorization, persistence and live integrations separately, including real WhatsApp sessions and delivery where affected. If deployment depends on external bot automation, require the integration owner's verified state, event, persistence and handoff contract and validate parity against it.
- Keep the prior frontend artifact and a rollback plan for auth, routing, subscriptions or ticket/message regressions. Redeploying the prior frontend cannot undo a business mutation already sent.
- Track local evidence separately from source failures and deployed proof in the [Phase 6C.1 release-blocker matrix](59-LAWET-PHASE-6C1-REMEDIATION.md#release-blockers). Preserve the [original Phase 6C matrix](58-LAWET-PHASE-6C-READINESS.md#release-blocker-matrix) as audit evidence.
