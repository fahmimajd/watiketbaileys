# 52: Lawet Kebumen, Phase 6A visual review

[Implementation](50-LAWET-PHASE-6A-IMPLEMENTATION.md) · [Validation and decisions](51-LAWET-PHASE-6A-VALIDATION.md)

## Matched native captures

Baseline is the rebuilt approved Phase 5C source; candidate is Phase 6A. The pairs use the same Edge build (`Edg/158.0.4370.45`), administrator role, fixture data, viewport, theme and interaction state. These established parity journeys select English on both builds to isolate presentation differences. The zoom pair uses reduced motion on both sides. PNGs are byte-identical to the browser outputs, with no crop, annotation or resizing.

| Surface | Baseline | Candidate | What changed |
| --- | --- | --- | --- |
| Connections, 1366 × 768, light | [Before](phase-6a/before/management/connections-1366-light.png) | [After](phase-6a/after/management/connections-1366-light.png) | Headings and actions share the 20 px inset. Status combines icon and text; labeled session actions stay in their column. |
| Settings, 390 × 768, dark | [Before](phase-6a/before/management/settings-390-dark.png) | [After](phase-6a/after/management/settings-390-dark.png) | Fields and section headings fit the 12 px phone inset. The read-only integration token is empty in both captures. |
| Queues, 320 × 768, dark | [Before](phase-6a/before/management/queues-320-dark.png) | [After](phase-6a/after/management/queues-320-dark.png) | The scrollbar and scroll hint expose offscreen columns without widening the page. Names and greetings wrap; offscreen actions remain reachable in the table. |
| Contacts, native 200% zoom, light | [Before](phase-6a/before/management/contacts-zoom200-light.png) | [After](phase-6a/after/management/contacts-zoom200-light.png) | 640 × 1220 image at device pixel ratio 2 and 320 CSS px wide. Table client width 318 → 294 CSS px; content width remains 520. Heading and controls fit; the last columns stay in the scroller. |

## Indonesian candidate captures

- [Connections, desktop light](phase-6a/after/localization/connections-1366-id.png): Indonesian navigation and `Terhubung` / `Terputus` alongside unchanged fixture names. No QR content.
- [Contact validation, 320 px dark](phase-6a/after/localization/contact-validation-320-id-dark.png): required and invalid email messages fit with the field labels and footer controls. Escape closes the form.
- [Login error, 390 px light](phase-6a/after/localization/login-error-390-id-light.png) and [390 px dark](phase-6a/after/localization/login-error-390-id-dark.png): the alert reads `Gagal masuk. Coba lagi.` with a labeled close control. The notice is 252 × 46 CSS px with a 44 × 44 close target; both close and submit centers pass hit testing. The alert overlaps part of the decorative divider, not the fields or submit control.

## Reflow, focus and contrast

The [management measurements](phase-6a/after/management/management-visual.json), [Dashboard measurements](phase-6a/after/dashboard/dashboard.json) and [localized checks](phase-6a/after/localization/localization.json) show no sampled document, main or active-element horizontal overflow, and no clipping of dialog labels, helper text or actions. At 767 CSS px the main region starts at `x=0`; at 768 it starts at `x=60`. Tab reaches the table scroll region, Right Arrow moves it and the last column is reachable in both themes. Escape restores focus to the Add opener in the management replay. Reduced motion measured `0.00001s` and `scroll-behavior: auto`. Long and missing-data queue rows measured 177 and 61 CSS px, without truncating stored text.

| Rendered contrast sample | Light | Dark | V2 minimum |
| --- | ---: | ---: | ---: |
| Management text | 5.74:1 | 6.30:1 | 4.5:1 |
| Control border | 3.43:1 | 3.47:1 | 3:1 |
| Meaningful icon | 4.59:1 | 6.30:1 | 3:1 |
| Table's 2 px focus ring | 6.45:1 | 7.36:1 | 3:1 |
| Login error notice text | 15.78:1 | 15.29:1 | 4.5:1 |

## Limits

In a separate 320 px queue stress frame, a previous synthetic error notice briefly covered part of a data row. That frame is not one of the settled pairs above. Table overflow is deliberate: narrow viewports need horizontal table scrolling to reach the last columns. Measurements are sampled in a desktop browser; they do not establish WCAG conformance, physical-device behavior, software keyboard behavior or assistive-technology compatibility.
