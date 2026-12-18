# Phase 1 design tokens

`frontend/src/theme.js` maps semantic values to Material UI 4. The existing `context/DarkMode` provider applies the resulting theme and one `CssBaseline` to both routes and portals. `darkMode` remains a JSON boolean in local storage and still defaults to light when absent. Brazilian Portuguese keeps the MUI `ptBR` locale. There is no remote font request or second stylesheet for dark mode.

| Role | Light | Dark |
|---|---|---|
| Primary / focus | `#157D66` | `#3DBA98` |
| Canvas | `#F7F8FA` | `#111315` |
| Surface | `#FFFFFF` | `#191C20` |
| Navigation rail | `#172B29` | `#141719` |
| Text | `#182230` | `#EDEFF2` |
| Secondary text | `#626D80` | `#969DA8` |
| Decorative divider | `#E4E7EC` | `#2A2E34` |
| Input boundary | `#828B99` | `#727A85` |
| Selected row | `#E8F3EF` | `#203831` |
| Solid primary foreground | `#FFFFFF` | `#172B29` |

System sans; 14px body, 12px metadata, and 20/24px heading variants at default browser text size. 4px spacing, 6px radius, 36px default buttons (32px small), 20px default icons (18px small). Persistent panels are flat; the inspector has elevation only when it overlays the thread. Reduced-motion preferences shorten CSS transitions and animations and disable smooth scrolling. These sizes are defaults; existing feature controls keep local exceptions.

## Token contrast

Ratios measured with the WCAG contrast tool for the stated pairs, not sampled from screenshots. Decorative dividers are not the sole boundary for an outlined input. This is a scoped check, not a whole-app conformance claim.

| Pair | Light | Dark |
|---|---:|---:|
| Solid primary foreground / primary | 5.05:1 | 6.14:1 |
| Main text / selected row | 14.12:1 | 10.91:1 |
| Secondary text / selected row | 4.60:1 | 4.60:1 |
| Primary focus / selected row | 4.45:1 | 5.19:1 |
| Rail active/focus accent / rail | 6.14:1 | 7.44:1 |
| Rail active/focus accent / active surface `#21413C` | 4.60:1 | 4.60:1 |
| Input boundary / surface | 3.44:1 | 3.94:1 |

The proposed light `#667085` on selected `#E8F3EF` measured **4.38:1**; `#626D80` clears the 4.5:1 normal-text threshold at **4.60:1**. Light primary on selected measures 4.45:1: used for focus, not normal selected-row text. The rail uses the lighter teal for both themes. Legacy message bubble colors and feature-specific overrides are not recertified here.
