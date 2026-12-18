# 39: Lawet Phase 4: Contact Inspector visual review

The candidate uses the [Phase 2.5B prototype](phase-2-5b/desktop-dark-inspector.png) hierarchy: compact title and close, left-aligned identity, outline Edit, then quiet separators and aligned properties. The panel retains the accepted 300px width rather than copying the prototype's narrower rail. The colored circle in the paired Avery captures is the deliberately synthetic SVG image supplied as the contact photo. It decodes unchanged with `filter: none`. The broken-image case for Bailey shows FC initials; the absent-image case for Drew shows FD.

## Native before and after PNGs

Both sides use the same operator, synthetic contact data, ticket state, browser viewport, theme and sidebar settings. These files are direct browser PNGs. The original baseline capture preceded any product-source edit. [Before measurements](phase-4/before/inspector/inspector.json) · [After measurements](phase-4/after/inspector/inspector.json).

| View | Before | After |
| --- | --- | --- |
| 1920×1080 light, expanded | [PNG](phase-4/before/inspector/desktop-light-expanded.png) | [PNG](phase-4/after/inspector/desktop-light-expanded.png) |
| 1920×1080 light, rail | [PNG](phase-4/before/inspector/desktop-light-rail.png) | [PNG](phase-4/after/inspector/desktop-light-rail.png) |
| 1920×1080 dark, expanded | [PNG](phase-4/before/inspector/desktop-dark-expanded.png) | [PNG](phase-4/after/inspector/desktop-dark-expanded.png) |
| 1920×1080 dark, rail | [PNG](phase-4/before/inspector/desktop-dark-rail.png) | [PNG](phase-4/after/inspector/desktop-dark-rail.png) |
| 1366×768 light, expanded | [PNG](phase-4/before/inspector/laptop-light-expanded.png) | [PNG](phase-4/after/inspector/laptop-light-expanded.png) |
| 1366×768 light, rail | [PNG](phase-4/before/inspector/laptop-light-rail.png) | [PNG](phase-4/after/inspector/laptop-light-rail.png) |
| 1366×768 dark, expanded | [PNG](phase-4/before/inspector/laptop-dark-expanded.png) | [PNG](phase-4/after/inspector/laptop-dark-expanded.png) |
| 1366×768 dark, rail | [PNG](phase-4/before/inspector/laptop-dark-rail.png) | [PNG](phase-4/after/inspector/laptop-dark-rail.png) |
| 768×900 tablet overlay | [PNG](phase-4/before/inspector/tablet-768-overlay.png) | [PNG](phase-4/after/inspector/tablet-768-overlay.png) |
| 390×844 phone overlay | [PNG](phase-4/before/inspector/phone-390-overlay.png) | [PNG](phase-4/after/inspector/phone-390-overlay.png) |
| 320×720 phone overlay | [PNG](phase-4/before/inspector/phone-320-overlay.png) | [PNG](phase-4/after/inspector/phone-320-overlay.png) |
| 1920×1080 with draft and quote | [PNG](phase-4/before/inspector/desktop-draft-and-quote.png) | [PNG](phase-4/after/inspector/desktop-draft-and-quote.png) |
| 1920×1080 edit dialog | [PNG](phase-4/before/inspector/desktop-edit-dialog.png) | [PNG](phase-4/after/inspector/desktop-edit-dialog.png) |
| 320×720 edit dialog | [PNG](phase-4/before/inspector/phone-320-edit-dialog.png) | [PNG](phase-4/after/inspector/phone-320-edit-dialog.png) |
| 320×720 long name and unbroken field value | [PNG](phase-4/before/inspector/phone-320-long-information.png) | [PNG](phase-4/after/inspector/phone-320-long-information.png) |
| 320×720 missing email, image and attributes | [PNG](phase-4/before/inspector/phone-320-missing-optional-fields.png) | [PNG](phase-4/after/inspector/phone-320-missing-optional-fields.png) |

## Layout and focus

| View | Presentation | Inspector width | Transcript width, expanded / rail |
| --- | --- | ---: | ---: |
| 1920px | Inline, non-modal | 300px | 1104px / 1236px |
| 1366px | Right-side modal | 300px | 850px / 982px behind modal |
| 768px | Right-side modal | 300px | 384px behind modal |
| 390px | Full-width modal | 390px | 390px behind modal |
| 320px | Full-width modal | 320px | 320px behind modal |

Panel and transcript widths in this table match the baseline. Edit paper changed from 462 to 440px on desktop and from 256 to 296px at 320px. While Edit is open, resizing does not move the inspector across the modal stack. The recorded 20px behind the edit dialog at 320px is an inert, temporarily compressed transcript during that held inline presentation, also present before Phase 4. Closing Edit restores the width appropriate to the viewport.

All candidate captures report zero horizontal viewport/panel overflow and zero clipped controls. The long field wraps and can scroll vertically. Phone Close is 44×44px; Edit is 44px high. Desktop/tablet Close is 36×36px and Edit is 32px high. The overlay uses the existing non-blurred `rgba(0, 0, 0, 0.42)` scrim. Browser keyboard checks verified focus within the inspector, Escape to close, opener restoration and initial focus on the edit name field. Pointer testing verified the underlying ticket button received no click.

## Rendered text contrast

| Captured pair | Light | Dark |
| --- | ---: | ---: |
| Primary text on inspector surface | 15.78:1 | 15.29:1 |
| Secondary property labels on inspector surface | 6.16:1 | 6.30:1 |
| Phone link on inspector surface | 6.45:1 | 7.36:1 |
| Save label on dark edit action | Not sampled | 7.83:1 |

[Checker output](phase-4/after/inspector/contrast.txt). These are sampled color pairs, not an accessibility-conformance result. Evidence uses emulated viewports in desktop Chromium; no physical phone or assistive-technology audit was performed.
