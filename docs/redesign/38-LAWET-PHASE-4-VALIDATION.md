# 38: Lawet Phase 4: Validation

## Baseline and maintenance gate

The baseline was built from the accepted dirty worktree, not `HEAD`; its entry HTML, JS and CSS hashes matched Phase 3C. [Baseline checks](phase-4/before/frontend-checks.txt) · [Candidate checks](phase-4/after/frontend-checks.txt). Both builds passed Vitest (3 tests, 2 files) and the Vite 8.4.1 production build.

Threshold-triggered maintenance ran **first on each build**. The [before](phase-4/before/maintenance.json) and [after](phase-4/after/maintenance.json) reports match each of the six historical references exactly after excluding only top-level `browser` ([comparison](phase-4/after/maintenance-comparison.txt)). Fixture clock: `2025-01-15T13:00:00.000Z`; threshold: 1 hour; cutoff: `12:00:00.000Z`. Only 101 and 104, each 1ms older than cutoff, closed; 102, 103, 105 and 106 stayed unchanged. The six requests, all 200, were:

1. `GET /tickets?withUnreadMessages=true`
2. `GET /tickets` open, page 1, `showAll=false`, `queueIds=[11]`
3. `GET /tickets` pending, page 1, `queueIds=[11]`
4. `PUT /tickets/101` with `{"status":"closed","userId":21}`
5. `PUT /tickets/104` with `{"status":"closed","userId":null}`
6. `GET /tickets/102`

`layoutOnly.rest`, `layoutOnly.socket` and `unexpected` were empty. Ordinary browser scenarios ran with threshold zero.

## Accepted Phase 3C replay

| Check | Untouched replay | Candidate | REST / Socket.IO |
| --- | --- | --- | ---: |
| Historical | [12/12](phase-4/before/parity/browser-parity.json) | [12/12](phase-4/after/parity/browser-parity.json) | 118 / 101 |
| Focused | [14/14](phase-4/before/refinement/measurements.json) | [14/14](phase-4/after/refinement/measurements.json) | — |
| Shell | [Pass](phase-4/before/shell/measurements.json) | [Pass](phase-4/after/shell/measurements.json) | — |
| Inbox | [Pass](phase-4/before/inbox/measurements.json) | [Pass](phase-4/after/inbox/measurements.json) | 27 / 30 |
| Conversation | [Both roles pass](phase-4/before/conversation/measurements.json) | [Both roles pass](phase-4/after/conversation/measurements.json) | Operator 76 / 37; admin 39 / 19 |
| Composer | [Both roles pass](phase-4/before/composer/composer.json) | [Both roles pass](phase-4/after/composer/composer.json) | Operator 39 / 17; admin 36 / 16 |
| Send reliability | [15/15](phase-4/before/submission/submissions.json) | [15/15](phase-4/after/submission/submissions.json) | 150 / 58 |
| Scroll reliability | [19/19](phase-4/before/scroll/measurements.json) | [19/19](phase-4/after/scroll/measurements.json) | 115 / 47 |
| Sign and phone composer menu | [12/12](phase-4/before/visual/visual.json) | [12/12](phase-4/after/visual/visual.json) | 17 / 8 |

The unchanged historical [reference](phase-2/parity/browser-parity.json) has 122 REST / 101 Socket.IO. The candidate [comparator](phase-4/after/comparison.json) equals both the accepted Phase 3C and untouched Phase 4 comparator JSON. It verifies the same four removed **200 read receipts before page 1**: 102 in “current and off-thread incoming”; 101 and 102 in “open, pending and resolved tabs”; and 102 in “staged attachment, rapid switches and ticket lifecycle.” The existing approved failed-send delta, `failedDraftRetained: false → true`, is unchanged. The read-after-page and failed-page/socket fallback assertions passed; valid receipts were not removed.

Scroll cases, page GET measurements and delayed-media measurements match Phase 3C. The run covered paging failure and retry, stale success/error after switching or returning to the same ticket, delayed media, current-thread incoming while reading history, latest-follow and outbound follow. The send run covered rejected text and quote, timeout and in-flight guard, late responses, attachments, and recording permission/encoded rejection. The visual run covered Sign during both theme transitions and eight phone menu combinations (320/390px × light/dark × open/closed).

### Raw trace differences

[Exact positions and full-event comparison](phase-4/after/regression-trace-comparison.txt). REST full-record multisets match both references. Socket.IO matches in order except for one historical disconnect interleaving against Phase 3C. Those assertions do not imply every raw JSON field is equal:

- REST interleavings: `/whatsapp` versus `/users/:id` at startup; independently fetched ticket details and valid read receipts; list GETs versus independent detail/read requests. In the historical queue retry, the separate open-list GET moved across refresh; the pending-list 403 still preceded refresh and its successful retry still followed it. The comparator's per-journey causal checks passed.
- The final and untouched historical replays recorded connection 1's disconnect after connection 2 joined 102 and left 101. The accepted Phase 3C trace recorded it just before those operations. The per-connection room order and final retirement of connection 1 matched; event counts and payloads were unchanged.
- Raw variation remains in blocked external Chromium CONNECT attempts, frame timestamps and animated hover/focus samples. The refinement laptop sample captured `Connections` instead of `!Connections`; the unmodified warning is initialized off and updates on a 2s timer. The phone-390 navigation row color also varied across the three runs. All 14 refinement assertions matched.
- Conversation's phone conversation and ticket-action absolute `scrollTop` were 2898 in the untouched replay versus 2852 in both the final candidate and accepted Phase 3C. These are two-frame absolute captures after jumping to the tail, not retained-anchor offsets. Delayed-media order and scroll measurements match in the final replay.
- The encoded voice fixture uses a browser oscillator. The send-reliability MP3 was 21,120 bytes in Phase 3C and 21,888 bytes in both Phase 4 replays. Its filename is time-derived. The Composer MP3 was 23,040 bytes in both references and the final run. The raw reports retain these values and the planned 400/413/500 responses and timeouts.

## Inspector scenarios

[Untouched paired run](phase-4/before/inspector-retention/inspector.json) · [Candidate run](phase-4/after/inspector/inspector.json) · [Trace comparison](phase-4/after/inspector/trace-comparison.txt).

| Case | Result |
| --- | --- |
| Inline ↔ overlay ↔ phone; theme and sidebar; opening and closing | One inspector. Same transcript/composer nodes, draft and quote retained. 0 REST / 0 Socket.IO. Desktop anchor displacement 0px on both builds. |
| Keyboard and pointer | Named overlay and named edit dialog; Tab/Shift-Tab contained, Escape closes, opener regains focus, background ticket control not clickable. |
| Ticket/contact switching and updates | Current contact changes with the ticket. Matching contact update populates fields without an inspector lookup. Exact phone text/URI and unfiltered decoded image retained. Long values wrap; empty attributes and absent email omitted. |
| Operator edit | Invalid values and Cancel produce no PUT. Custom add/remove passed. During submission the loading indicator is visible, Save is disabled, and Cancel is disabled with muted text and border. Identical payload sent once for simulated 400 and once for retry 200; values survived rejection and both notifications were visible. |
| Administrator edit | Existing editor opens and Cancel makes no PUT. |
| Obsolete GET | Held `GET /contacts/51` from the previous edit session overwrote the baseline input. Candidate retained `Fixture unsaved edit` after that same response. GET still ran. |
| Staged media | Attachment and encoded ready-to-send recording survived inline → phone → closed with the same composer owner and 0 REST / 0 Socket.IO during the cycle. |
| Two agents | Operator saw the unread badge, popover row and desktop alert. Administrator fetched `/messages/101?pageNumber=1` (200) then posted `/messages/101/read` (200). The existing `updateUnread` cleared all three on the operator browser. Exact before/after trace. |

Inspector extension journals have **52 REST records each** with identical full-record multisets and **27 Socket.IO records each** in exactly the same order. The final REST permutations are independent startup `/whatsapp` and `/users/21` (positions 3–4) and ticket-detail GET versus the valid read receipt for tickets 101 and 104 (positions 9–10 and 23–24). The harness separately records two synthetic contact PUTs per build, exactly equal in payload/status, and one simulated 400 voice multipart attempt (21,517 before / 22,285 after, oscillator-dependent). Those three records are not part of the 52.

## Build and bundle

[Baseline manifest](phase-4/before/bundle.json) · [Candidate manifest](phase-4/after/bundle.json). Sizes are for entry assets referenced by HTML. Gzip uses default Node `zlib.gzipSync`, not Vite's reporter.

| Asset | Before bytes | After bytes | Delta |
| --- | ---: | ---: | ---: |
| JS raw | 2,269,927 | 2,273,856 | +3,929 |
| JS gzip | 576,402 | 577,456 | +1,054 |
| CSS raw | 14,821 | 14,821 | 0 |
| CSS gzip | 3,089 | 3,089 | 0 |

CSS hash is unchanged. The existing minified chunk warning above 500 kB remains. No dependency changes.

## Limits and recommendation

**GO to review for Phase 5A; NO-GO for production deployment.** Phase 4 does not validate real WhatsApp delivery, backend persistence or physical-device/assistive-technology behavior. Phase 3C's limits remain: retry after an uncertain send or partial batch can duplicate messages, offset pagination can miss rows when server order changes, and drafts last only for the visit. The inherited edit stack can temporarily compress the inert transcript when resized down from desktop; closing Edit restores the correct inspector layout. [Visual evidence](39-LAWET-PHASE-4-VISUAL-REVIEW.md) covers geometry, native PNGs and sampled contrast, not WCAG conformance. Phase 5A has not started.
