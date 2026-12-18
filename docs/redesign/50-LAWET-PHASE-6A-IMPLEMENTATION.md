# 50: Lawet Kebumen, Phase 6A implementation

Phase 6A makes Indonesian the default and aligns the existing V2 screens. The [approved Phase 5C source record](phase-6a/before/source.txt) includes uncommitted work and Settings containment. This phase adds no workflow, route, dependency or backend source change.

## Language and copy

[The existing i18next setup](../../frontend/src/translate/i18n.js) takes the first supported explicit preference: `lng` URL query, `i18next` cookie, `i18nextLng` local storage, then `i18nextLng` session storage. Unsupported preferences do not mask a supported value later in that order. With none, Indonesian wins regardless of browser language. [The HTML entry](../../frontend/index.html) starts at `lang="id"`; i18next updates it to the resolved language. English, Spanish and Portuguese remain available, including regional tags such as `pt-BR`. Existing preference caching remains; no language picker was added.

The [Indonesian catalog](../../frontend/src/translate/languages/id.js) uses **Dasbor, Koneksi, Percakapan, Kontak, Balasan Cepat, Pengguna, Antrean, Pengaturan**. The catalog pass covers application-owned form validation, dialogs, notices, tooltips, empty and error states, and accessible control names. English, Spanish and Portuguese include the new keys. Stored data (including messages and names), internal role/status codes, field keys and URLs stay as-is. Recognized application error codes map to localized messages; raw server-owned text keeps its existing fallback. Date calculations, timezone, Dashboard formatting and runtime configuration are unchanged.

Browser-native media labels, vendor emoji names and lightbox controls without a public localization API are outside the catalog. The app-owned picker controls and media captions use the catalog.

## V2 consistency

| Surface | Change | Preserved |
| --- | --- | --- |
| [Management layout](../../frontend/src/components/MainContainer/index.jsx) and [list](../../frontend/src/components/ManagementList/index.jsx) | 20 px desktop and 12 px phone inset; shared alignment for headings and actions; themed scrollbar; visible and accessible overflow hint only when columns extend offscreen. | Existing search, table scroller and paging owner. |
| [Connections](../../frontend/src/pages/Connections/index.jsx), [Queues](../../frontend/src/pages/Queues/index.jsx), [Quick Answers](../../frontend/src/pages/QuickAnswers/index.jsx) and [Settings](../../frontend/src/pages/Settings/index.jsx) | Aligned management controls and table actions; Lucide glyphs with named controls; status text alongside connection icons. Dialog spacing reuses V2 styles. | Session controls and QR flow, row actions, existing Settings permissions, edit and sync contracts. |
| [Auth layout](../../frontend/src/components/AuthFormLayout/index.jsx), [toast theme](../../frontend/src/theme.js) and [routes](../../frontend/src/routes/index.jsx) | Compact, theme-aware notices below the desktop toolbar, with a localized close button and a narrower phone layout. The notice body does not intercept pointer input. | Alert semantics, severity, notice IDs and deduplication, dismissal and 3-second default. See the [visual limits](52-LAWET-PHASE-6A-VISUAL-REVIEW.md#limits). |

The branding, typography, spacing and icon audit retained Lawet Kebumen and the provisional [Sapuan mark](../../frontend/public/sapuan.svg) in the active auth, shell and app-icon assets. System typography, the V2 shell and workspace geometry, and the upstream MIT/Canove, Lucide and Feather notices remain. No new assets or icon libraries. Compact navigation still starts below 768 CSS px; the inline inspector still starts at 1440 CSS px.

[Validation and release decisions](51-LAWET-PHASE-6A-VALIDATION.md) · [Visual review and native pairs](52-LAWET-PHASE-6A-VISUAL-REVIEW.md)
