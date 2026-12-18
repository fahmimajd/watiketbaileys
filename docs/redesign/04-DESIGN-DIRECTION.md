# Design direction: Dispatch desk

A compact WhatsApp workspace for operators handling several conversations at once. **Energy 1 / Rhythm 2 / Motion 1.** The conversation is the focal point; quiet repeating queue rows make scanning predictable, while the thread and inspector can use more room. A recurring handoff line shows **status · owner · queue** in rows and the header, so assignment is readable without remembering a color. Use one deep teal accent for current selection, primary actions and focus; keep quiet warm light surfaces and subdued dark surfaces for long shifts. No decorative cards, texture, motion or imported visual identity.

## Tokens and type

Use one semantic token source in a proposed `frontend/src/theme/`, backed by CSS custom properties and a MUI v4 adapter (`palette.type`, overrides, typography, spacing). The provider supplies both themes to public and private pages and portal content. Preserve valid saved `darkMode`; if no saved preference, seed from system preference, with an explicit light/dark toggle. Consolidate CssBaseline and locale overrides. Do not introduce a second reset or separate dark component sheets.

| Role | Light | Dark | Reason |
|---|---|---|---|
| Base surface / text | `#F4EFE6` / `#1D2523` | `#1D2523` / `#F4EFE6` | Warm/ink pair, 13.67:1 measured in either direction. |
| Muted text on base | `#4E5C57` | `#A6B7B0` | Metadata without pushing it into low contrast; 6.13:1 / 7.47:1. |
| Accent on base | `#005A50` | `#72D6C0` | Current action/selection/focus; 7.11:1 / 9.02:1 against base. |
| Text on solid accent | `#FFFFFF` | `#142821` | Primary action text; 8.14:1 / 8.92:1. |

Additional semantic roles: `surface.raised`, `surface.selected`, `border.subtle`, `border.control`, `focus`, `message.incoming`, `message.outgoing`, and success/warning/error foreground + surface. Reserve status colors for actual states; always add text/icon. Final values and state pairings require contrast tests on every adjacent surface and portal; only the table pairings were measured.

- System UI sans with locale fallbacks, no font download. Predictable metrics and readable mixed-language names matter more than a display face. Use relative type sizes (12 px equivalent metadata, 14 row/body, 16 header, 20 page title at default zoom), 20–22 px line height for body and messages; tabular numerals where counts/times align.
- Use 4/8/12/16/24 px space steps. Small gaps couple labels/actions; 16–24 px separate panel sections. Use 4–8 px corner radii; elevation only for overlays. Keep a distinct visible focused state, not extra decoration.

## Application shell and four inbox panels

| Panel | Wide layout | Ownership and purpose |
|---|---|---|
| 1. Navigation | 56 px rail; labels in accessible tooltips and a narrow-width menu | App nav, theme, connection status, account, notifications. Group administration separately. Keep the same route targets and role gates. |
| 2. Inbox | 288–320 px, independent scroll | Tabs, counts, queue filter, search, New Ticket, selected row. Row hierarchy: identity/unread first, preview second, ownership metadata third. List state stays mounted when hidden. |
| 3. Conversation | Flexible, target ≥520 px | Stable header and composer around scrollable transcript. Header shows contact, assignee/status, existing ticket actions. Outbound/inbound differ by alignment and surface, not color alone; include timestamp, delivery label and sender where needed. |
| 4. Contact inspector | 296–320 px when opened, no permanent empty column | Context/edit existing contact fields, with long values wrapping. No invented notes, timeline, or bot actions. |

Responsive thresholds are initial width budgets, to be tested at continuous widths, long Portuguese strings and zoom. **≥1280 px:** four tracks can coexist. **960–1279:** rail/list/thread; contact inspector is a dismissible drawer. **<960:** list or thread based on the URL, with a named Back to inbox control; navigation and contact details open as accessible overlays. At 320 CSS px honor reflow, with horizontal scrolling only for truly two-dimensional data such as wide tables. Let the viewport and on-screen keyboard share space (`dvh` with fallback); constrain panels with `min-width:0`/`min-height:0`, no nested sticky bars or browser-wide horizontal scroll. Use responsive CSS rather than remounting controllers when a viewport threshold crosses.

## Interaction and standards

- Target WCAG 2.2 AA: 4.5:1 normal text, 3:1 large text, 3:1 meaningful controls/focus against adjacent colors. Minimum 24×24 CSS px targets unless a WCAG exception applies; target 44 px for touch. Support 200% zoom, 320 CSS px reflow and reduced motion. Time and date use locale; labels travel with icons and badges. No blanket conformance claim from source.
- Native buttons, labeled inputs, landmarks, skip-to-inbox/content links, `aria-current` in nav, selected ticket announcement and visible focus. Tab order follows panels; tablists use arrow keys; dialogs trap focus, close with Escape, and restore focus to their trigger. Opening a ticket on narrow screens focuses its header; Back restores the selected row. Don't push focus or scroll on background updates.
- Existing Enter/Shift+Enter composer semantics are protected; guard IME composition when redesigning that control. Avoid global bare-letter shortcuts. Only after a keyboard and browser-conflict review, consider a discoverable modified shortcut for search that never steals focus while editing. Keep all actions available without shortcuts, mouse or drag/drop.
- Explicit loading/empty/error/disabled states with named recovery actions. Prefer inline feedback for form/send errors, use a polite status for meaningful updates, and do not announce every inbound message or show UI state as server authority.
- Start with existing MUI controls and a few shared primitives: labeled `IconAction`, `StatusLabel`, screen/panel header, empty/error/loading state and confirmation. Compose feature-local row, bubble, composer toolbar and contact sections; no wrapper for every MUI widget.

**Phase 0 design gate:** Pass for documented intent, dials, focal point, ownership motif and proposed color pairs. Rendered reflow, interactive behavior, both applied themes, live-state contrast and keyboard/accessibility checks are **not applicable to this documentation delivery** and remain explicit Phase 1 acceptance tests. No UI or visual assets were created.
