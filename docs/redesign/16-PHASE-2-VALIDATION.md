# Phase 2 — Validation

Reference: the accepted Phase 1.6 production build. Browser runs use Edge `158.0.4370.45`, fresh profiles, and synthetic loopback fixtures. No production traffic or data. Auto-close is `0` except in the isolated threshold test.

## Regression gates

| Gate | Result |
| --- | --- |
| Frontend unit tests | 3/3 in two files |
| Vite production build | Passed; existing >500 kB chunk warning remains |
| [Existing browser journeys](phase-2/parity/browser-parity.json) | 12/12; all per-journey REST and socket counts and recorded outcomes match Phase 1.6 |
| [Strict comparison](phase-2/comparison.json) | 122 REST and 101 Socket.IO events match exactly, excluding per-run socket connection IDs. Ordered mutations, open-list pagination, auth retry, and socket events within each connection also match. |
| [Existing focused checks](phase-2/refinement/measurements.json) | 14/14, including 320/390 px reflow, 200% native zoom, inspector and navigation keyboard focus, and retained draft, quote, attachment staging and transcript scroll during layout changes |
| [Targeted inbox checks](phase-2/after/measurements.json) | 27 REST and 29 Socket.IO events match for the shared journey; 15 matched captures and one additional Accept-loading capture. |
| [Threshold maintenance](phase-2/maintenance.json) | Exact match with [Phase 1.6](phase-1-6/maintenance.json) except for the informational browser field. No layout-only REST or socket events. |

The threshold run fixes the clock at `2025-01-15T13:00:00.000Z`, sets the threshold to `1` hour, and checks cutoff `12:00:00.000Z`. Only tickets **101** and **104**, both one millisecond older, close. The exact bodies are `{ "status": "closed", "userId": 21 }` and `{ "status": "closed", "userId": null }`. Tickets **102, 103, 105, 106** at or after cutoff stay open. The exact ticket-call sequence is unread, open, pending, both close mutations, then the read of ticket 102. Query parameters, recorded authorization, response status, and bodies match.

There were no unexpected fixture requests or interception faults in the regression gates. Edge background connection attempts were blocked by the loopback proxy. The existing parity run intentionally exercises CSP and 400, 403, and 401 responses.

The inbox runner exercised keyboard ticket selection, the persistent Queues selector, Search focus and reset, unread and avatar fallbacks, and recovery after two synthetic list failures. At 320 px, keyboard New opened the existing dialog and Escape restored focus. Admin All refetched only Working on; the loaded counts changed from 8/1 to 0/1, with the zero badge hidden. Pending Accept stayed disabled with a spinner until the fixture released the response; repeated Enter produced one `PUT /tickets/103` with `{ "status": "open", "userId": 22 }`, then opened ticket 103.

## Build size

| Vite entry | Phase 1.6 | Phase 2 | Change |
| --- | ---: | ---: | ---: |
| JS minified | 2,263.03 kB | 2,265.76 kB | +2.73 kB |
| JS gzip | 575.02 kB | 575.99 kB | +0.97 kB |
| CSS minified / gzip | 14.82 / 3.09 kB | 14.82 / 3.09 kB | 0 / 0 kB |

## Reproduce

Use Node 24 and an installed Chromium browser (`PARITY_BROWSER` overrides discovery). Use fresh output directories, not the checked-in evidence paths.

```sh
cd frontend
npm test -- --reporter=verbose
npm run build -- --outDir "$build" --bypass-lock
cd ..
node frontend/parity/run.mjs "$build" "$out/parity" docs/redesign/phase-1-6/parity/browser-parity.json
node frontend/parity/refinement.mjs "$build" "$out/refinement"
node frontend/parity/maintenance.mjs "$build" "$out/maintenance.json"
node frontend/parity/compare-phase2.mjs docs/redesign/phase-1-6 "$out"
node frontend/parity/inbox.mjs "$accepted_phase16_build" "$out/before"
node frontend/parity/inbox.mjs "$build" "$out/after" "$out/before/measurements.json"
```

Set `$build` to a fresh absolute path, `$out` to a fresh evidence directory, and `$accepted_phase16_build` to the preserved Phase 1.6 build. The targeted inbox runner compares the shared journey before browser shutdown, then exercises the additional Phase 2 control checks.

[Implementation](15-PHASE-2-IMPLEMENTATION.md) · [Visual review](17-PHASE-2-VISUAL-REVIEW.md)
