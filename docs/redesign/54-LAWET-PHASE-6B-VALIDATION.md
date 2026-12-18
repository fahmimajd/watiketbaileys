# 54: Lawet Kebumen, Phase 6B validation

[Implementation](53-LAWET-PHASE-6B-IMPLEMENTATION.md) · [Performance comparison](55-LAWET-PHASE-6B-PERFORMANCE.md) · [Regression gate](REGRESSION-GATE.md)

The `candidate-nY7XN2` build passed threshold maintenance first, the focused route and notice checks, and the full replay on `Edg/158.0.4370.45`. The same artifact supplied the candidate performance samples in [Report 55](55-LAWET-PHASE-6B-PERFORMANCE.md).

## Build and parity

The baseline is the approved, dirty Phase 6A frontend, identified by the [linked JS and CSS hashes](phase-6b/before/entry-assets.json), not a checkout of `HEAD`. The [candidate build](phase-6b/after/build.txt) passed 3/3 Vitest tests and Vite on Node 24.13.0. Both builds used fresh absolute output paths. Threshold maintenance was the first browser suite on each. Both reports match all seven frozen references after dropping only the top-level `browser` field ([baseline](phase-6b/before/maintenance-comparison.txt), [candidate](phase-6b/after/maintenance-comparison.txt)). The two qualifying tickets closed in the expected order; ticket 104 retained explicit `userId: null`. No layout-only traffic or unexpected requests.

| Check | Result on candidate |
| --- | --- |
| [Reliability comparator](phase-6b/after/comparison.json), [replay](phase-6b/after/replay.log) | 12/12 journeys; 118 REST and 101 Socket.IO events, matching accepted causal traces. The frozen 122 REST comparison is historical. |
| [Refinements](phase-6b/after/refinement/measurements.json), [shell](phase-6b/after/shell/measurements.json), [Inbox](phase-6b/after/inbox/measurements.json) | 14/14 refinement checks; roles, keyboard navigation and stable owners; Inbox layout, paging and actions passed. |
| [Conversation](phase-6b/after/conversation/measurements.json), [Composer](phase-6b/after/composer/composer.json), [Inspector](phase-6b/after/inspector/inspector.json) | Approved role, media, editing and layout checks passed. |
| [Submit](phase-6b/after/submission/submissions.json), [scroll](phase-6b/after/scroll/measurements.json), [reliability visuals](phase-6b/after/visual/visual.json) | 15/15 submit, 19/19 scroll, 12/12 visual cases. Across all eight compact menu combinations, opening and settled paper bottoms were 666.1875 px at 720 px and 790.1875 px at 844 px. No new scroll allowance. |
| [Auth](phase-6b/after/auth.json), [exact comparison](phase-6b/after/auth-comparison.txt) | 28 viewport cases with 12 redacted calls. `cases`, `attempts`, and `session` deep-equal the baseline. Short-screen form reflow and 200% zoom passed. |
| Management [1](phase-6b/after/functional/management-1.json), [2](phase-6b/after/functional/management-2.json), [3](phase-6b/after/functional/management-3.json), [visual](phase-6b/after/management/management-visual.json) | Four journeys per checkpoint; 64 native captures across three isolated sessions. |
| [Dashboard](phase-6b/after/dashboard/dashboard.json), [Localization](phase-6b/after/localization/localization.json) | Four sessions / 15 geometry samples; seven language precedence cases, Indonesian navigation, connection states and phone form; localized toast checks. |
| [Disposable Settings](phase-6b/settings-security.txt) | Backend TypeScript compilation and Settings verifier exited 0. Anonymous and operator access remained denied; private keys did not emit; admins synchronized and persisted allowed values; reconnect and room joins did not grant access. API token lookup remained key-scoped. Three expected 404 diagnostics contain no values. |

## Focused changes

**Route chunks.** The [eager baseline](phase-6b/attempts/route-eager.json) rendered Contacts even with route-script requests denied. The [candidate](phase-6b/after/route-loading.json) requested only the entry script on the unauthenticated deep link. First authenticated Inbox added only Howler for notification audio. Entering Contacts added three scripts: Contacts, a table chunk and a shared list chunk. Holding and rejecting them with 503 showed localized loading and failure in the same shell. Inbox recovered and completed Open and Pending list requests. Reload restored Contacts and the notification room through a normal session refresh without a second login. Login, refresh and Contacts returned 200; all six interception checkpoints were clear.

**Mobile notices.** The [baseline](phase-6b/before/mobile-toast/mobile-toast.json) had 16 intersections in 12 cases. The candidate had none in the same 320 × 680 and 390 × 760 light/dark matrix. Named 44 × 44 close buttons passed five-point pointer hit testing; manual dismissal and automatic timeout passed. Additional combined states tested:

| State | Observed result |
| --- | --- |
| Signup rejection, 320 × 320 | After submit, before the fixture replied, the form was at 84 CSS px with a 96 px scroll range. At notice appearance it stayed at 84 px, and the range increased to 181 px. Scrolling to 169 px exposed Submit and the Login link. Dismissal restored the 96 px range. |
| Four simultaneous Signup rejections | A 106 px scrollport held 216 px of notices. Tab exposed the full fourth close button and its focus ring; trusted Enter activated and removed that exact notice. |
| Rejected send, exact latest | With the transcript height at 489 → 345 → 489 px, the bottom gap stayed at 0 px. The draft and 32 bubbles remained. |
| Rejected send, history | The first visible bubble stayed at index 20 and offset −5.28 px through appearance and dismissal. The draft and 32 bubbles remained. |
| Rejected send, previously fitting transcript | The scroll range went from 0 → 124 → 0 CSS px and the latest gap stayed zero as the scrollbar appeared and disappeared. Dismissal issued no older-page request. The [focused rerun](phase-6b/after/focused-review/mobile-toast.json) waited through the paging debounce after resizing to one pixel of overflow, confirmed no request, and then scrolled toward history and observed exactly one page 2 request. |
| Rejected transfer | Dialog stayed open. The alert was inside the active, accessible dialog, clear of its heading and controls; close passed 5/5 pointer hits and dismissed the notice. |
| Queue Select with rejected-transfer notice | The settled Select exposed the 44 × 44 px notice close target and all five options without overlap. MUI retains Tab-to-close on a focused option. The focused rerun used Escape to close Select, verified focus returned to its trigger, reached the notice close with Shift+Tab, and used Escape from the focused notice to close Transfer. |
| Rejected contact edit inside Inspector | Escape from the focused notice closed only Edit. Inspector kept the live notice and restored focus to its Edit action; the notice subsequently cleared. |

A separate [trusted wheel probe](phase-6b/after/focused-review/dismissal.json) moved the transcript from its latest position to the top while the notice collapsed. The scroll event still had 16 px of overflow, and one older-page request followed. That run did not exercise a browser coalescing the gesture with the final clamp to zero range; no guarantee is made for that ordering.

Candidate-only native captures: [short Signup](phase-6b/after/mobile-toast/signup-error-320-short.png), [send at latest](phase-6b/after/mobile-toast/send-bottom-390-dark.png), [send in history](phase-6b/after/mobile-toast/send-history-390-dark.png), [transfer dialog](phase-6b/after/mobile-toast/transfer-error-390-dark.png). Signup input glyphs are masked in-browser before capture. The [route](phase-6b/after/route-loading.json) and [notice](phase-6b/after/mobile-toast/mobile-toast.json) reports carry the behavioral assertions.

The existing Lawet surface and status colors keep the conversation as the focal point. In-flow placement separates feedback from the affected headings and controls. Measured notice foreground/surface contrast was 15.78:1 light and 15.29:1 dark; close icon/surface 6.16:1 and 6.30:1; accent focus ring/surface 6.45:1 and 7.36:1. Contrast samples and browser keyboard checks do not establish WCAG conformance.

| Native capture pair | Baseline | Candidate |
| --- | --- | --- |
| Queue rejection, 320 light | [PNG](phase-6b/before/mobile-toast/queue-error-320-light.png) | [PNG](phase-6b/after/mobile-toast/queue-error-320-light.png) |
| Login error, 390 dark | [PNG](phase-6b/before/mobile-toast/login-error-390-dark.png) | [PNG](phase-6b/after/mobile-toast/login-error-390-dark.png) |
| Connections, 1366 light | [PNG](phase-6b/before/management/connections-1366-light.png) | [PNG](phase-6b/after/management/connections-1366-light.png) |
| Contacts, native 200% zoom | [PNG](phase-6b/before/management/contacts-zoom200-light.png) | [PNG](phase-6b/after/management/contacts-zoom200-light.png) |
| Settings, 390 dark without notice | [PNG](phase-6b/before/management/settings-390-dark.png) | [PNG](phase-6b/after/management/settings-390-dark.png) |

The three no-notice management pairs are byte-identical on the same pinned browser and matched fixture settings. All captures are native and uncropped. [Offline OCR](phase-6b/after/image-privacy.txt) recognized text and found no private patterns in eight representative PNGs, including the four candidate-only notice captures. OCR is supplementary; it does not replace human inspection. Use measured rectangles for overlap. Browser geometry, contrast and scripted keyboard checks are not a device or assistive-technology audit.

## Failed attempts

The [superseded visual replay](phase-6b/attempts/revised-5/visual/visual.json) failed opening and settled geometry in all eight compact composer menu combinations on the pinned browser. MUI had already measured the anchored paper when the still-live success notice moved into it. Its bottom reached 731.1875 px in a 720 px viewport. A [resize-only correction](phase-6b/attempts/revised-6/visual/visual.json) restored the settled bottom to 666.1875 px but ran after the probe sampled the first animation frame. The candidate asks MUI to update when the host moves before that frame, and observes later paper resizes. The visual driver, reference and frame checks did not change.

On that same artifact, the [strengthened transcript probe](phase-6b/attempts/revised-5/review-red-5/mobile-toast/mobile-toast.json) reached a one-pixel scroll range but did not page on a deliberate move. Its [first run log](phase-6b/attempts/revised-5/review-red-5.log) also records a fixture error: the probe had not restored the phone viewport before the next screenshot. The final run restores the viewport and checks the deliberate request separately from dismissal.

## Reproduce

Build both artifacts into fresh absolute output directories. Run threshold maintenance first and compare each report to all seven frozen references after removing only the top-level `browser` field. Stop that artifact’s browser sequence on a driver error or mismatch. On the candidate, run `node frontend/parity/route-loading.mjs BUILD OUTPUT.json` and `node frontend/parity/mobile-toast.mjs BUILD OUTPUT` after maintenance. Follow [Report 41](41-LAWET-PHASE-5A-VALIDATION.md#reproduce) with `mode=after` and compare auth `cases`, `attempts` and `session` by strict deep equality. In `frontend/parity`, run `management.mjs BUILD OUTPUT CHECKPOINT after` for checkpoints 1–3, `management-visual.mjs BUILD OUTPUT after`, `dashboard.mjs BUILD OUTPUT after` and `localization.mjs BUILD OUTPUT`. Run browser suites serially. Settings used [Report 49’s disposable protocol](49-LAWET-SETTINGS-SECURITY-CONTAINMENT.md#resumed-validation) and `node ../frontend/parity/settings-security.cjs` from `backend/` against a disposable database.

## Decisions

- **Phase 6B human review: go.** `candidate-nY7XN2` passed the required replay and focused checks. Review the notice captures and measured first-visit cost; in an open MUI Select, keyboard users close Select before tabbing to the notice close button.
- **Start Phase 6C: no-go until Phase 6B approval is recorded.** Phase 6C has not started.
- **Production rollout: no-go.** All [release blockers](REGRESSION-GATE.md#production-release-blockers) remain: deployed Settings containment; verified and corrected server-side public signup authorization before enabling it; HTTPS and effective refresh-cookie attributes, live sessions, refresh and logout, direct routes and runtime `window.ENV`; affected backend authorization, persistence and live integrations including WhatsApp and any bot handoff where applicable; and the prior frontend artifact and rollback plan. A frontend rollback cannot reverse mutations already sent. This phase did not use production data, sessions or integrations.
