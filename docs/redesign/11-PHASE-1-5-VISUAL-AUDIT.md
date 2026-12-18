# Phase 1.5: Visual audit and design quality gate

**Phase 2: no-go pending design review.** Keep the Phase 1 frame: the conversation has more room, the dark composer is legible, and the tested phone thread no longer overflows. The frame is not yet ready to build on: it shows five full open tickets on the matched laptop where the baseline showed eight, replaces visible navigation labels with glyphs, and leaves inactive conversation controls looking usable behind the contact overlay. The inherited phone composer menu also has no accessible name. Review the [refinement proposal](12-PHASE-1-5-REFINEMENT-PROPOSAL.md) before changing the application.

## Evidence and comparison conditions

Fresh captures of the immutable Phase 0 and Phase 1 frontend builds, in separate Edge sessions on the isolated loopback fixture. Synthetic operator, English (`en-US`), UTC clock fixed at `2025-01-15T13:00:00.000Z`, device scale factor 1, auto-close off. Both runs recorded zero unexpected fixture requests and zero interception faults. The baseline reported a CSP block on its Google Fonts stylesheet; the redesign reported no console errors. Browser-originated background traffic was blocked.

The desktop and laptop pairs match on role, theme, viewport, selected ticket (`/tickets/101`), latest transcript position, reply to message `[20]`, unsent draft, and closed inspector. Each has 40 loaded open rows. Comparison sheets place the source pixels side by side without resizing them. Originals and measurements are separate from [canonical Phase 1 evidence](10-PHASE-1-VISUAL-REVIEW.md).

| View | Original size | Before | After | Comparison |
|---|---|---|---|---|
| Desktop light | 1920×1080 | [PNG](phase-1-5/before/desktop-light.png) | [PNG](phase-1-5/after/desktop-light.png) | [Sheet](phase-1-5/comparisons/desktop-light.png) |
| Desktop dark | 1920×1080 | [PNG](phase-1-5/before/desktop-dark.png) | [PNG](phase-1-5/after/desktop-dark.png) | [Sheet](phase-1-5/comparisons/desktop-dark.png) |
| Laptop light | 1366×768 | [PNG](phase-1-5/before/laptop-light.png) | [PNG](phase-1-5/after/laptop-light.png) | [Sheet](phase-1-5/comparisons/laptop-light.png) |
| Laptop dark | 1366×768 | [PNG](phase-1-5/before/laptop-dark.png) | [PNG](phase-1-5/after/laptop-dark.png) | Same geometry as laptop light |
| Phone navigation | 390×844 | [Expanded drawer](phase-1-5/before/mobile-navigation.png) | [Persistent icon strip and inbox](phase-1-5/after/mobile-navigation.png) | [Sheet](phase-1-5/comparisons/mobile-navigation.png), affordances only |

The phone navigation views match on operator, light theme, viewport, `/tickets`, no selected ticket and 40 loaded rows. The left image shows the actual 240 px drawer open over a dimmed inbox. Phase 1 has no expandable drawer; the right image shows the normal inbox. This comparison does not establish workflow parity or equal discoverability. The baseline phone conversation retains the drawer after resizing the selected desktop thread; it is a resize/clipping observation, not a claim about every legacy phone entry path.

| Additional state | Original size | Evidence |
|---|---|---|
| No ticket selected | 1920×1080 | [Phase 1 desktop](phase-1-5/after/desktop-unselected.png) |
| Inline inspector | 1920×1080 | [Desktop](phase-1-5/after/desktop-inspector.png) |
| Overlay inspector | 1366×768 and 768×900 | [Laptop](phase-1-5/after/laptop-inspector.png) · [Tablet](phase-1-5/after/tablet-inspector.png) |
| Hover and keyboard return | 1366×768 | [Connections hover](phase-1-5/after/laptop-navigation-hover.png) · [After inspector Escape](phase-1-5/after/laptop-inspector-return-focus.png) |
| Phone conversation | 390×844 | [Before resize](phase-1-5/before/mobile-conversation.png) · [Phase 1 light](phase-1-5/after/mobile-conversation.png) · [Phase 1 dark](phase-1-5/after/mobile-dark.png) |
| Phone Back via keyboard | 390×844 | [Focused inbox row](phase-1-5/after/mobile-inbox-focus.png) |
| Narrow phone | 320×760 | [Inbox](phase-1-5/after/narrow-inbox.png) · [Conversation](phase-1-5/after/narrow-conversation.png) |

The inspector captures are geometry/interaction evidence. The inline and phone Back shots have 41 loaded rows after paging. The Escape shot follows an intentional Shift+Tab into an offscreen inbox row, not a passive resize. The capture tool reset inbox scroll before the tablet and inline screenshots.

## Measured results

Source: [baseline DOM samples](phase-1-5/before-measurements.json) and [Phase 1 DOM samples](phase-1-5/after-measurements.json). Dimensions below are CSS px. Transcript values are border boxes. The baseline outer inbox selector did not resolve; the table compares its measured list scroll box with the Phase 1 outer inbox and labels the difference.

| Measure | Desktop before → after | Laptop before → after |
|---|---:|---:|
| Navigation width | 240 → 64 | 240 → 64 |
| Inbox width (before: inner scroll box incl. gutter; after: outer pane) | 558 → 320 | 373.3 → 320 |
| Transcript width × height | 1119×838 → 1536×873 | 749.7×526 → 982×561 |
| Full open-ticket rows, plus one partial in each state | 13 → 9 | 8 → 5 |
| Selected row height, same contact | 60 → 88 | 60 → 88 |
| List scroll viewport height | 844 → 834 | 532 → 522 |

- **Density:** The Phase 1 list begins at y≈246.5 on laptop, versus y=235 for the first row before. The 28 px row-height increase explains more of the loss than the 10 px reduction in the list viewport. The selected name is 14 px/600, preview 14 px/400; the host rendered the name in Segoe UI Semibold and the Tickets heading in Segoe UI Bold. This is not a cross-platform font result.
- **Responsive layout:** At 390 px the resized baseline thread had 434 px document scroll width, a 149 px transcript with 17 px internal horizontal overflow, and four sampled controls exceeding the viewport (account, Resolve, ticket overflow, draft). Phase 1 at 390 and 320 has document width equal to viewport and no horizontal overflow in that control sample or transcript. Phone toolbar, nav and thread header use 44 + 44 + 94 = 182 px above the transcript. With quote and draft, 557 px of transcript remains at 390×844, 453 px at 320×760. The clean 390 px inbox shows six full rows; the 320 px inbox shows five.
- **Inspector:** 300 px wide in all three captures. Desktop inline leaves 1236 px of transcript. At 1366 the overlay leaves 682 px of thread visible outside it; at 768 only 84 of 384 px remain. In both overlay states the *whole* conversation behind the panel is inert. The inbox remains interactive. Inline mode leaves the conversation interactive.
- **Scroll:** On laptop, `[inbox, transcript, document]` scroll positions moved `[0, 843, 0]` → `[80, 843, 0]` → `[80, 763, 0]` when the probe scrolled each pane in turn. Both builds use 6 px scrollbars. Phase 1 uses `auto` instead of `scroll`, with thumbs `#828B99` in light and `#727A85` in dark. The slim drag handle is an affordance concern, not evidence of a keyboard scrolling failure.
- **Hover and focus:** Connections hover and the active Tickets entry share `#21413C`; Tickets also has a teal stripe and `aria-current=page`. Connections shows a tooltip on pointer hover. Keyboard Tabs gave Tickets a 3 px teal outline. Inspector Close took focus with a 2 px teal outline. Shift+Tab from overlay Close went to inbox row `237` and scrolled the inbox; inline Shift+Tab reached Send in the thread. Escape restored the contact trigger; the settled measurement and screenshot show a 2 px outline. An immediate pre-paint sample had measured 0 px, not a settled failure. Phone Back restored row `101` with a visible 2 px outline.
- **Targets and names:** Sampled rail, Back, account, notifications, inspector Close, phone composer menu and Send are 36×36. Return and Resolve are approximately 73×32 and 65×32. They clear 24 px by box dimensions, but most miss the 44 px touch design goal. Bounding boxes are not a complete target/spacing audit; the 72×24 theme-switch input probe does not establish its effective hit area. Chromium's phone accessibility tree exposed a focusable menu button with an empty name, a button named `sendMessage`, and a textbox named from its placeholder. The unnamed menu predates Phase 1. Visible nav labels on touch are a separate issue from the presence of accessible names.

### Sampled contrast

Ratios use sRGB relative luminance and the measured foreground/background colors; compare unrounded values against thresholds. The 4.5:1 reference is for the sampled normal-size text. The nav icon is non-text. This is not a full contrast survey or a WCAG conformance claim.

| Rendered pair | Light | Dark | Finding |
|---|---:|---:|---|
| Selected contact name | 14.12:1 (`#182230` / `#E8F3EF`) | 10.91:1 (`#EDEFF2` / `#203831`) | Clears 4.5:1 |
| Selected preview | 4.60:1 (`#626D80` / `#E8F3EF`) | 4.60:1 (`#969DA8` / `#203831`) | Clears 4.5:1 with little margin |
| Resolve label | 5.05:1 (`#FFFFFF` / `#157D66`) | 6.14:1 (`#172B29` / `#3DBA98`) | Clears 4.5:1 |
| Active rail icon | 4.60:1 (`#3DBA98` / `#21413C`) | Same | Clears 3:1 for this icon pair |
| Draft text | 15.08:1 (`#182230` / `#F7F8FA`) | 16.16:1 (`#EDEFF2` / `#111315`) | Phase 1 dark replaces baseline `#E2E8F0` on `#F8FAFC` |
| Incoming text, 14 px | 14.63:1 (`#1E293B` / `#FFFFFF`) | Same | Inherited; contrast passes this sample despite visually bright surface |
| Outgoing body, 14 px, and timestamp, 11 px | 4.47:1 (`#FFFFFF` / `#6366F1`) | Same | Inherited; below 4.5:1. Do not round it into a pass. |

## Visual judgments

These are judgments about the captured screens, not task-time or user research results. [Chatwoot's dashboard guide](https://www.chatwoot.com/hc/user-guide/articles/1677231493-lesson-2-dashboard-basics) is a reference for organizing queues and conversation work; [Rasayel's inbox guide](https://docs.rasayel.io/en/inbox/overview) for keeping the conversation and its next action in view; [Linear's design refresh](https://linear.app/now/behind-the-latest-design-refresh) for typographic hierarchy, spacing and quieter chrome. None calls for importing a reference product's features.

| Review lens | Observation | Attribution |
|---|---|---|
| Operational organization (Chatwoot) | The dark rail cleanly separates modules from work. The inbox still stacks a title, destination tabs, New/filter controls and Working on/Queue tabs before the first ticket. The stack reads like several toolbars rather than one queue surface. The selected tint, stronger contact name and aligned time help scanning, but fewer visible tickets and narrower previews leave less information to compare at a glance. | Phase 1 adds the shell and modifies row geometry; the two levels of inbox tabs, queue controls and row separators are inherited patterns, not a case for changing filter semantics. |
| Conversation priority (Rasayel) | Conversation is the dominant desktop pane. At 1920 the short messages sit far apart on opposite edges; on phone, global toolbar, rail, contact and action rows delay the first message. Resolve reads as primary. The contact trigger resembles a heading with an understated chevron, so its inspector purpose is less obvious than Return or Resolve. The overlay's clear edge and Close ring help, but the unchanged-looking inert thread behind it is misleading, particularly on tablet. | Phase 1 frame and responsive behavior. Preserve threading, identity, actions and composer placement. |
| Typography, spacing and craft (Linear) | Semibold names and quieter metadata improve hierarchy. Repeated horizontal rules across toolbar, tabs, rows and composer still make the laptop feel segmented. The 6 px handles recede; that keeps panels quiet but makes a manual grab harder. The empty pane has one useful instruction, “Select a ticket to start chatting.” It is quiet, small and distant from a very busy list. No illustration, gradient or decorative card is needed. | Phase 1 typography, empty frame and surface tokens; recurring tab bars and separators carry over from the admin-style baseline. |
| Color and component consistency | Teal anchors selection and primary actions. In dark mode, bright white/indigo bubbles pull harder against the new near-black canvas and compete with quiet status metadata. The dark draft and quote block fit the shell much better than the baseline's bright input. | Phase 1 dark surfaces and accent; bubble palette, small timestamps and compose action glyphs are inherited. Detailed bubble, row and composer design was outside Phase 1. |
| Phone discovery and keyboard | Phase 1 fits the inbox and thread at the measured widths without the drawer covering them. It gives up the legacy drawer's visible destination names, leaving unfamiliar glyphs to decode. Hover labels help pointer users but are no substitute for a touch affordance. Focus is visible on the sampled navigation and return paths; the phone composer menu's name is missing from the accessibility tree. | Phase 1 strip and Back behavior; inherited composer naming defect. |

## Limits and decision

[Phase 1 parity](09-PHASE-1-PARITY-REPORT.md) remains a separate conditional technical gate: frontend production builds and three unchanged tests passed; baseline browser 11/11, redesign 12/12, and all 11 shared REST/Socket.IO event multisets and per-scenario counts matched. The backend suite was not run because no disposable database was established for its migration/seed/undo hooks. Phase 1.5 did not rerun or broaden that suite.

Prior parity reproduced failed-send draft clearing with quote retained, and viewport shift after older-message insertion, in both builds. Late ticket responses, inbound scroll jumps and the mounted vCard path are source-review findings, not new browser reproductions. Native notifications, real uploads, production integration, exhaustive ticket transitions, admin views, long/localized strings, 200% zoom, reduced motion behavior, physical touch/software keyboard and screen readers remain unverified in this audit. Chromium viewport and accessibility-tree checks do not substitute for those tests.

Hold Phase 2 until design review agrees the laptop density target, a discoverable phone navigation treatment, and the inactive-thread/inspector treatment. Include the inherited unnamed menu in the accessibility decision. The evidence does not justify rebuilding the shell or calling a workflow regression a Phase 1 defect. No refinement is implemented by this review.
