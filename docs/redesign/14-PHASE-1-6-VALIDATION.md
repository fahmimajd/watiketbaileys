# Phase 1.6 validation

**Synthetic frontend gates passed. Visual signoff pending.** The reference is accepted Phase 1, not Phase 0 or the historical Phase 1.5 comparison sample. [Implementation](13-PHASE-1-6-IMPLEMENTATION.md).

## Matched evidence

The captures use original-resolution PNGs, DPR 1, English, UTC, and a fixed clock (`2025-01-15T13:00:00.000Z`). Workspace captures use the synthetic operator, 40 loaded open tickets, Fixture Avery #101, the quote “Great, I will be available then. [20]”, and the draft “Synthetic layout draft”. Inspector captures open that contact. Navigation captures return to the inbox first. Auto-close is explicitly `0` for these captures, focused checks and browser parity.

| State | Phase 1 | Phase 1.6 |
|---|---|---|
| Laptop, light · 1366×768 | [Before](phase-1-6/before/laptop-light.png) | [After](phase-1-6/after/laptop-light.png) |
| Laptop, dark · 1366×768 | [Before](phase-1-6/before/laptop-dark.png) | [After](phase-1-6/after/laptop-dark.png) |
| Desktop workspace · 1920×1080 | [Before](phase-1-6/before/desktop-workspace.png) | [After](phase-1-6/after/desktop-workspace.png) |
| Tablet inspector, light · 768×900 | [Before](phase-1-6/before/tablet-inspector-light.png) | [After](phase-1-6/after/tablet-inspector-light.png) |
| Tablet inspector, dark · 768×900 | [Before](phase-1-6/before/tablet-inspector-dark.png) | [After](phase-1-6/after/tablet-inspector-dark.png) |
| Phone thread · 390×844 | [Before](phase-1-6/before/phone-thread.png) | [After](phase-1-6/after/phone-thread.png) |
| Phone inspector · 390×844 | [Before](phase-1-6/before/phone-inspector.png) | [After](phase-1-6/after/phone-inspector.png) |
| Phone navigation · 390×844 | [Closed inbox](phase-1-6/before/phone-390-inbox.png) — **unavailable equivalent drawer state** | [Drawer open](phase-1-6/after/phone-390-navigation.png) |
| Phone navigation · 320×760 | [Closed inbox](phase-1-6/before/phone-320-inbox.png) — **unavailable equivalent drawer state** | [Drawer open](phase-1-6/after/phone-320-navigation.png) |

[Phase 1 measurements](phase-1-6/before/measurements.json) · [Phase 1.6 measurements and 14 focused checks](phase-1-6/after/measurements.json) · [17 additional parity captures and trace](phase-1-6/parity/browser-parity.json). The Phase 1 runner recorded four expected failures: five instead of eight full laptop rows in both themes, no inspector dialog role, phone Close did not restore focus, and the composer overflow had no accessible name.

## Layout and interaction

| Measurement | Phase 1 | Phase 1.6 |
|---|---:|---:|
| Full open rows at 1366×768, both themes | 5 | 8 |
| Selected open row / row pitch | 87.98 / 88.98px | 60 / 61px |
| Open-list viewport at 1366×768 | 521.5px | 534.5px |
| Avatar | 32px | 32px |
| Full open rows at 1920×1080 | 9 | 13 |
| Phone transcript height at 390×844 with quote and draft | 557.03px | 557.03px |

- **Navigation:** Operator at 390 and 320px, admin at 320px. Measured 256×44px destination links within the 280px drawer. Tested visible Close, keyboard entry and Escape, pointer dismissal, focus after Contacts/Tickets navigation, and Tickets active on `/tickets/101`. At 767→768px, focus moved from the drawer to the current rail link. At 768→767px, focus moved from the rail to Menu without moving focus from the theme switch. Keyboard Inbox Back returned to the selected row with visible focus and left the ticket room.
- **Inspector:** At 768px the panel is 300×852px; at 390px it is 390×756px. The named dialog has `aria-modal="true"` and a 42% black scrim with no blur. Checked background hit testing, inertness and focus containment. Keyboard focus stays visible when the inspector or navigation dialog receives focus at a tab boundary. Close and Escape restore the opener; keyboard restoration shows an outline. At 1440px the inspector is inline and Shift+Tab can reach the thread. Tested nested Edit Escape at 1439px and 1440px without resizing (focus returns to Edit), and across the breakpoint in both directions (focus moves to the surviving Close). Eight `GET /contacts/51` requests total, one per Edit open or close; no mutations or socket events.
- **Retained state:** The selected row, transcript and composer nodes stayed mounted. The exact quote and draft, ticket and staged `fixture-attachment.txt` survived presentation changes. Focused transcript scroll was 711→711px; parity's matched checkpoint was 699→699px. Both suites found zero settled presentation-only REST or socket traffic.
- **Composer exception:** The existing phone overflow button exposes the accessible name “Message actions” and still reports a menu popup. No interaction or semantic changes beyond the name.
- **Reflow:** No horizontal overflow or offscreen measured controls in the candidate captures. Native 200% Edge zoom with the same 1366px device metrics changed DPR 1→2 and CSS width 1366→683px; visual viewport scale stayed 1. At zoom, sign-in and the signed-in open drawer had document width 683px. This was not a resize or pinch simulation.

### Contrast samples

Ratios calculated from the measured foreground/background pairs or the existing inspector surface tokens. These samples do not establish WCAG conformance.

| Surface | Pair | Ratio |
|---|---|---:|
| Selected row secondary text, light | `#626D80` / `#E8F3EF` | 4.60:1 |
| Selected row secondary text, dark | `#969DA8` / `#203831` | 4.60:1 |
| Phone drawer inactive labels | `#EDEFF2` / `#172B29` | 12.89:1 |
| Phone drawer current label | `#3DBA98` / `#21413C` | 4.60:1 |
| Phone drawer focus on rail surface | `#3DBA98` / `#172B29` | 6.14:1 |
| Inspector action on paper, light / dark | `#157D66` / `#FFFFFF`; `#3DBA98` / `#191C20` | 5.05:1 / 7.06:1 |

The inherited 4.47:1 outgoing-message pair was not changed.

## Browser and maintenance parity

- **12/12** existing journeys passed against [accepted Phase 1](phase-1/redesigned/browser-parity.json), including the phone Back journey. All 12 per-journey REST and socket counts match. The **122 REST** and **101 Socket.IO** event multisets match exactly (per-run socket connection IDs excluded). REST comparison includes method, path, query, status and recorded body; socket comparison includes event, room and recorded payload fields. Reconnect restored the same rooms; logout disconnected. Zero unexpected fixture requests or interception errors. Intentional CSP and 400/403/401 probes remain in the trace.
- The [separate maintenance run](phase-1-6/maintenance.json) at threshold `1` matches both [Phase 1 baseline](phase-1/baseline/maintenance.json) and [Phase 1 redesign](phase-1/redesigned/maintenance.json): fixed clock `13:00:00.000Z`, cutoff `12:00:00.000Z`, identical retained IDs, ticket trace and zero layout delta. Only cutoff −1ms tickets closed: `PUT /tickets/101` with `{ "status": "closed", "userId": 21 }` and `PUT /tickets/104` with `{ "status": "closed", "userId": null }`. Tickets 102, 103, 105 and 106 at cutoff or +1ms stayed open. The list owners and 500ms debounce were not changed.

## Build and reproduction

Frontend tests: **3/3 in 2 files**. Vite production build passed. The existing >500 kB chunk warning remains.

| Vite entry size | Phase 1 | Phase 1.6 | Change |
|---|---:|---:|---:|
| JS minified | 2,260.20 kB | 2,263.03 kB | +2.83 kB |
| JS gzip | 574.05 kB | 575.02 kB | +0.97 kB |
| CSS minified / gzip | 14.82 / 3.09 kB | 14.82 / 3.09 kB | 0 / 0 kB |

Use Node 24 and an installed Chromium browser (`PARITY_BROWSER` overrides discovery). The runs used fresh Edge profiles (`Edg/158.0.4370.45`) and isolated loopback fixtures. Off-fixture access was blocked. Use fresh scratch destinations so the accepted reports and captures remain unchanged.

```sh
cd frontend
npm test -- --reporter=verbose
npm run build -- --outDir <absolute-scratch-build> --bypass-lock
cd ..
node frontend/parity/run.mjs <build> <scratch-parity> docs/redesign/phase-1/redesigned/browser-parity.json
node frontend/parity/refinement.mjs <build> <scratch-focused>
node frontend/parity/maintenance.mjs <build> <scratch-maintenance.json>
```

## Limits and decision

No backend, production, physical touch, software keyboard, screen-reader, or WCAG conformance validation. English was the exercised browser locale; the Spanish and Portuguese names were added but not tested in a full localized session. Failed-send draft clearing and older-history insertion scroll shift are inherited. Late responses, inbound jumps and vCard handling remain source-only findings.

The Phase 1.5 inventory still contains 22 originals, four comparison sheets, both measurements files and both reports. No repository metadata was changed; `docs/.git` was not present at verification.

Review the original-resolution captures before approving Phase 2. Keep failed-send recovery and transcript anchoring in separately approved behavior work. Do not start Phase 2 on the strength of synthetic checks alone.
