# Lawet Kebumen: Phase 5C visual review (partial)

## Frozen management inventory

The [capture manifest](phase-5c/before/management/management-visual.json) records 59 native PNGs from three fresh-profile, loopback fixture sessions. The six management routes are shown in light and dark at 1366, 390 and 320 CSS px. Five add dialogs are shown at 1366 and 320 in both themes. The inventory also includes admin and operator account dialogs and native 200% zoom on Contacts.

| Sample | Frozen baseline |
| --- | --- |
| Contacts, 320 px, light | [PNG](phase-5c/before/management/contacts-320-light.png) |
| Contacts, native 200% zoom, light | [PNG](phase-5c/before/management/contacts-zoom200-light.png) |
| Admin account dialog, 320 px, dark | [PNG](phase-5c/before/management/profile-admin-320-dark.png) |
| Operator account dialog, 390 px, light | [PNG](phase-5c/before/management/profile-operator-390-light.png) |

## Isolated 5C.1 evidence and limits

The [management replay](phase-5c/checkpoint-1/functional/management-1.json) exercised named scroll regions, a visible 2 px focus indicator, keyboard horizontal scrolling and dialog focus restoration. The [inspector replay](phase-5c/checkpoint-1/inspector/inspector.json) includes 16 native PNGs, including [Contact edit at 320 px](phase-5c/checkpoint-1/inspector/phone-320-edit-dialog.png). That dialog is the inspector caller, not the redesigned Contacts dialog.

Matched candidate management PNGs, rendered contrast and clipping, the 767/768 transition, native zoom and reduced-motion checks are outstanding. This report does not clear visual acceptance. See the [checkpoint validation and stop](47-LAWET-PHASE-5C-VALIDATION.md) and [implementation scope](46-LAWET-PHASE-5C-IMPLEMENTATION.md).

## Resumed visual review

`checkpoint-3-bhhBM4/visual/` and `visual-diagnostic-sIlYNC/` preserve the first contrast failures. Sampling two frames after a theme toggle caught MUI's interpolated colors, including 3.96:1 on the dark Contacts primary button. The [capture driver](../../frontend/parity/management-visual.mjs) now waits for CSS transitions on the active surface. It still measures the rendered styles against the same thresholds. The unchanged build passed in `visual-settled-dVMhJ4/`; this was a capture timing correction, not a palette change.

- **Connections, 1366 px light:** Connected and Disconnected are readable in the status column. The adjacent session actions still follow the row's connection state.
- **Settings, 390 px dark:** The start and end labels occupy separate rows. At this height the business-hours section continues below the fold; its remaining fields are reached by vertical scroll.
- **Contacts, native 200% zoom:** Search, Import Contacts and Add Contact remain visible at 320 CSS px. The long contact and email wrap, and the missing email shows a dash. Columns beyond the viewport are reached through the table's own horizontal scroll region, not by scrolling the whole document.
- **Account dialog, 320 px dark:** Labels and both footer actions fit within the dialog. Queue loading, empty, error and long/missing data, plus operator Settings denial, are recorded separately from the matched inventory.

## Final native captures

The [final manifest](phase-5c/final/management/management-visual.json) contains 64 native PNGs across three isolated sessions. The [comparison](phase-5c/final/visual-comparison.json) matched all 59 frozen names in order, with identical PNG dimensions, CSS viewport widths and DPRs, the expected light or dark theme, and the same Edge `158.0.4370.45`. Role visibility matched the frozen sessions. This compares capture conditions, not image equality with the frozen UI.

| Sample | Frozen | Final |
| --- | --- | --- |
| Connections, 1366 px light | [PNG](phase-5c/before/management/connections-1366-light.png) | [PNG](phase-5c/final/management/connections-1366-light.png) |
| Settings, 390 px dark | [PNG](phase-5c/before/management/settings-390-dark.png) | [PNG](phase-5c/final/management/settings-390-dark.png) |
| Account dialog, 320 px dark | [PNG](phase-5c/before/management/profile-admin-320-dark.png) | [PNG](phase-5c/final/management/profile-admin-320-dark.png) |
| Contacts, native 200% zoom, light | [PNG](phase-5c/before/management/contacts-zoom200-light.png) | [PNG](phase-5c/final/management/contacts-zoom200-light.png) |

The four final PNGs above are byte-identical to the inspected settled captures. The [long/missing queue capture](phase-5c/final/management/queues-long-missing-320-dark.png) differs from its inspected capture by 10 pixels outside the table, in the header. The other candidate-only frames are queue [loading](phase-5c/final/management/queues-loading-320-dark.png), [empty](phase-5c/final/management/queues-empty-320-dark.png) and [error](phase-5c/final/management/queues-error-320-dark.png) in dark, and [Settings denial](phase-5c/final/management/settings-denied-320-light.png) in light. All five are 320 × 768 at normal zoom. No populated integration token or QR canvas entered a capture.

| Sampled minimum | Light | Dark | Threshold |
| --- | ---: | ---: | ---: |
| Text | 5.74:1 | 6.30:1 | 4.5:1 |
| Control border | 3.43:1 | 3.47:1 | 3:1 |
| Icon | 4.59:1 | 6.30:1 | 3:1 |
| Table focus, 2 px | 6.45:1 | 7.36:1 | 3:1 |

- No document, main or active-surface horizontal overflow or sampled form-label, help or action clipping. At 767 CSS px, main starts at x=0 in column 1; at 768 px it starts at x=60 in column 2. Neither width overflows.
- Tab and Right Arrow reached and scrolled the table region in both themes. Escape closed the tested phone add dialogs and restored opener focus. The zoom PNG is 640 × 1220 physical pixels at DPR 2 and 320 CSS px. The zoomed table's 318 px client width and 520 px scroll width keep the offscreen columns in the table region. Long and missing contact data are visible in that zoom fixture. Queue rows with long and missing data measured 177 and 61 CSS px respectively at 320 CSS px and normal zoom.
- The reduced-motion run recorded near-zero transition and animation durations (`1e-05s`) and `scroll-behavior: auto` on the sampled controls. The measurements come from Edge and do not establish WCAG conformance, screen-reader compatibility or physical-device behavior.
