# Lawet Kebumen — Phase 5A visual review

The candidate replaces the wider, top-aligned presentation with one centered column on the existing Lawet V2 canvas. The original Sapuan artwork, Lawet Kebumen wordmark and Indonesian tagline sit above a quiet divider; the route heading and primary action identify the task. Dark mode uses a light tile behind the unchanged dark-green artwork, not a filter on the SVG. Idle, focus, error and pending states use the same layout.

## Native PNG pairs

Both sides use headless Edge 158, the same fixture state and viewport, and an isolated browser profile. Field glyphs (including passwords and synthetic autofill values) are hidden only during capture. The remaining desktop/phone theme pairs are in [before](phase-5a/before/) and [after](phase-5a/after/).

| View | Before | After |
| --- | --- | --- |
| Login, 1920×1080 light | [PNG](phase-5a/before/login-light-1920.png) | [PNG](phase-5a/after/login-light-1920.png) |
| Login, 1366×768 dark | [PNG](phase-5a/before/login-dark-1366.png) | [PNG](phase-5a/after/login-dark-1366.png) |
| Login, 390×844 light | [PNG](phase-5a/before/login-light-390.png) | [PNG](phase-5a/after/login-light-390.png) |
| Signup, 1920×1080 dark | [PNG](phase-5a/before/signup-dark-1920.png) | [PNG](phase-5a/after/signup-dark-1920.png) |
| Signup, 1366×768 light | [PNG](phase-5a/before/signup-light-1366.png) | [PNG](phase-5a/after/signup-light-1366.png) |
| Signup, 320×620 dark | [PNG](phase-5a/before/signup-dark-320.png) | [PNG](phase-5a/after/signup-dark-320.png) |
| Login, focused email | [PNG](phase-5a/before/login-focus.png) | [PNG](phase-5a/after/login-focus.png) |
| Login, credentials rejected | [PNG](phase-5a/before/login-invalid-credentials.png) | [PNG](phase-5a/after/login-invalid-credentials.png) |
| Login, submitting in dark mode | [PNG](phase-5a/before/login-submitting.png) | [PNG](phase-5a/after/login-submitting.png) |
| Signup, invalid fields | [PNG](phase-5a/before/signup-invalid-input.png) | [PNG](phase-5a/after/signup-invalid-input.png) |
| Signup, submitting | [PNG](phase-5a/before/signup-submitting.png) | [PNG](phase-5a/after/signup-submitting.png) |
| Signup, browser autofill light | [PNG](phase-5a/before/signup-autofill-light.png) | [PNG](phase-5a/after/signup-autofill-light.png) |
| Signup, browser autofill dark | [PNG](phase-5a/before/signup-autofill-dark.png) | [PNG](phase-5a/after/signup-autofill-dark.png) |

The focused email has a visibly thicker green outline. Invalid login feedback appears outside the desktop form; “Signing in…” appears beside the spinner on top of the existing backdrop. Signup shows “Registering…” without displacing the footer. At 320px the tagline wraps, the logo and headings remain readable, and labels stay above the values.

## Geometry, keyboard and autofill

[Before measurements](phase-5a/before/auth.json) · [After measurements](phase-5a/after/auth.json). The 28 cases cover both routes, both themes and every viewport below. Sizes are CSS pixels.

| Viewport | Before form width | After form width |
| --- | ---: | ---: |
| 1920×1080 | 420 | 360 |
| 1366×768 | 420 | 360 |
| 1024×768 | 420 | 360 |
| 768×720 | 420 | 360 |
| 390×844 | 374 | 358 |
| 320×620 | 304 | 288 |
| 320×320 | 289 | 273 |

The short viewport keeps a native vertical scrollbar. Neither form overflows horizontally. The route link can scroll fully into view at 320×320; the same check failed on both frozen baseline forms at that height. Submit and password visibility targets are at least 44px high; the visibility control is 44px wide and the route link is 44px high. The login flow verified initial focus and Tab order through Email, Password, visibility, submit and signup. Enter toggled visibility without submitting, and keyboard activation of both route links worked. The visibility button showed a solid 2px keyboard focus outline. Signup errors remained associated with their fields via `aria-describedby`.

Native 200% browser zoom passed in the unchanged login-to-workspace focus check. At 200%, signup reflowed to a 320×310 CSS viewport; the return link remained reachable without horizontal scroll. Chromium's `Autofill.trigger` filled the signup name and email in both themes (`:autofill` observed), kept their labels raised and left the password empty. `current-password` and `new-password` are verified HTML hints, not a test of saved passwords or a password manager.

## Sampled contrast

Ratios use computed browser colors and relative luminance. For dark autofill, the browser's translucent highlight is composited over the input surface. Samples are not a WCAG conformance claim.

| Candidate pair | Light | Dark |
| --- | ---: | ---: |
| Wordmark / canvas | 14.71:1 | 16.27:1 |
| Input text / surface | 15.78:1 | 15.29:1 |
| Submit text / action | 6.45:1 | 7.83:1 |
| Resting field border / canvas | 3.43:1 | 3.69:1 |
| Focused field outline / canvas | 6.01:1 | 7.83:1 |
| Autofill text / rendered input background | 18.33:1 | 12.84:1 |
| Signup error text and border / canvas | 6.40:1 | Not sampled |
| Login error toast text / toast surface | 15.78:1 | Not sampled |
| Login pending text / backdrop label surface | Not sampled | 15.29:1 |

No physical device, software keyboard, touch ergonomics, screen-reader announcement, or external password-manager testing. Browser dimensions, zoom and keyboard checks do not substitute for those tests.
