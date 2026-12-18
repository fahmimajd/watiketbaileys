# Phase 2 — Visual review

Compare the accepted Phase 1.6 build with Phase 2 at the same CSS viewport, DPR 1, fixed clock, and synthetic fixture. Desktop and laptop show ticket 101 selected. Phone captures show the list without a selected thread. Header height is measured from the inbox panel top to the active scrollport top.

| Measurement | Phase 1.6 | Phase 2 |
| --- | ---: | ---: |
| Inbox header, both themes | 185.5 px | 126 px |
| Selected row / row pitch | 60 / 61 px | 56 / 57 px |
| Avatar | 32 px | 30 px |
| Complete rows at 1366×768, both themes | 8 | 10 |
| Complete rows at 1920×1080, both themes | 13 | 15 |
| Complete rows at 390×844 | 9 | 11 |
| Complete rows at 320×640 | 5 | 7 |
| Resolved header | 137.5 px | 89 px |
| Search header, including input | 137 px | 141 px |

| State | Accepted Phase 1.6 | Phase 2 |
| --- | --- | --- |
| 1366×768 light | [Before](phase-2/before/laptop-light.png) | [After](phase-2/after/laptop-light.png) |
| 1366×768 dark | [Before](phase-2/before/laptop-dark.png) | [After](phase-2/after/laptop-dark.png) |
| 1920×1080 light | [Before](phase-2/before/desktop-light.png) | [After](phase-2/after/desktop-light.png) |
| 1920×1080 dark | [Before](phase-2/before/desktop-dark.png) | [After](phase-2/after/desktop-dark.png) |
| 390×844 light | [Before](phase-2/before/phone-390.png) | [After](phase-2/after/phone-390.png) |
| 320×640 dark | [Before](phase-2/before/phone-320.png) | [After](phase-2/after/phone-320.png) |
| Queue menu at 320 px | [Before](phase-2/before/queue-filter-320.png) | [After](phase-2/after/queue-filter-320.png) |
| Pending, broken image at 320 px | [Before](phase-2/before/pending-320.png) | [After](phase-2/after/pending-320.png) |
| Initial empty Search | [Before](phase-2/before/search-empty.png) | [After](phase-2/after/search-empty.png) |
| Search with long matching row | [Before](phase-2/before/search-match.png) | [After](phase-2/after/search-match.png) |
| Loading, light / dark | [Light](phase-2/before/loading-light.png) / [Dark](phase-2/before/loading-dark.png) | [Light](phase-2/after/loading-light.png) / [Dark](phase-2/after/loading-dark.png) |
| Load error, light / dark | [Light](phase-2/before/error-light.png) / [Dark](phase-2/before/error-dark.png) | [Light](phase-2/after/error-light.png) / [Dark](phase-2/after/error-dark.png) |
| Resolved after recovery | [Before](phase-2/before/resolved.png) | [After](phase-2/after/resolved.png) |
| Accept in progress at 320 px | — | [After](phase-2/after/accept-loading-320.png) |

[Reference measurements](phase-2/before/measurements.json) · [Candidate measurements](phase-2/after/measurements.json)

The 15 pairs and the additional Accept capture are available at original resolution. The review below is based on browser geometry and computed styles; visual signoff still requires human inspection of the PNGs.

Contact names measure 14 px, previews 12 px, and time and routing metadata 11 px. Long contacts, previews and routing labels ellipsize without widening the list. The fixture keeps its working image on ticket 101; ticket 102 shows missing-image initials and an unread count of 3; ticket 103 shows initials after its image fails. No horizontal overflow or offscreen measured controls in the matched captures. Primary tabs measure 40 px high, subtabs 36 px, and the Queues control 36 px.

| Contrast sample | Light | Dark |
| --- | ---: | ---: |
| Selected row secondary text | 4.60:1 | 4.60:1 |
| Unread badge | 5.05:1 | 6.14:1 |
| Initials on neutral avatar | 15.08:1 | 16.16:1 |
| Load-error toast text | 16.03:1 | 14.84:1 |

Ratios use settled computed colors. These are component samples, not a WCAG conformance assessment. The evidence is an English desktop-browser run with emulated mobile widths. Physical touch, software keyboards, screen readers, and full Spanish or Portuguese sessions were not tested.

**Review gate:** Review the original PNGs for visual signoff. The measurements establish layout and sampled contrast, not subjective visual approval or production readiness. Do not start Phase 3 before approval.
