# Phase 1 implementation

Phase 1 replaces the authenticated frame and ticket workspace presentation, not the ticket or message workflow. The [Phase 0 inventory](02-UI-INVENTORY.md), [design direction](04-DESIGN-DIRECTION.md) and [regression contracts](06-REGRESSION-RISK.md) define the boundaries. The synthetic browser baseline was captured from the unmodified production build before application edits.

| Area | Files under `frontend/src/` | Change |
|---|---|---|
| Theme | `theme.js`, `context/DarkMode`, `App.jsx`, `index.jsx`, `frontend/index.html` | One MUI 4/JSS provider and one baseline. Reuse the existing `darkMode` preference and Portuguese locale; remove the unused remote font link. See [tokens](08-DESIGN-TOKENS.md). |
| Authenticated frame | `layout/index.jsx`, `layout/MainListItems.jsx` | One responsive icon navigation, route-aware active states, named global controls and a skip link. Retain routes, permission gates, notifications and account actions. |
| Inbox | `pages/Tickets`, `TicketsManager`, `TicketsQueueSelect`, `TicketsList`, `TicketListItem` | A 320px list with compact tabs, queue controls and rows. Keep open and pending lists mounted for counts. Present one pane at phone widths and restore focus when returning to the inbox. |
| Conversation | `Ticket`, `TicketHeader`, `TicketHeaderSkeleton`, `TicketInfo`, `TicketActionButtons`, `MessagesList`, `MessageInput` | Put the header and composer in the conversation layout. Keep the transcript, reply provider, draft, stage/upload and submit handlers under their existing owners. Message bubble structure is unchanged. |
| Contact details | `ContactDrawer`, `ContactDrawerSkeleton` | One CSS-positioned inspector. Its close button takes focus on open; Escape and Close return focus to the trigger. An overlay makes the covered thread inert without unmounting it; the inline view leaves it interactive. The edit modal stays under the inspector. |
| Accessible names | `translate/languages/{en,es,pt}.js` | Localized workspace, Back, inspector and account labels. |

The 64px rail moves above the workspace on phones. The inspector takes 300px beside the conversation at 1440px and above; it overlays the thread at 768–1439px and becomes the visible conversation pane below 768px. Width affects position and focusability, not JavaScript mounting. Changing the selected ticket or returning to the inbox still uses the existing route contract.

React 16.14, React Router 5.3, MUI 4, JSS and Vite remain in place. No dependency, backend, database, API service, socket service or authorization change. The shell does not add a ticket request or room subscription. In particular, it does not rerun the open-list effect whose threshold-enabled response can issue close mutations. See [parity results and evidence limits](09-PHASE-1-PARITY-REPORT.md).

`frontend/parity/` drives Chromium against a loopback static server and synthetic operator/admin REST and Socket.IO fixtures. It rejects off-fixture traffic and emits redacted JSON. [Visual review](10-PHASE-1-VISUAL-REVIEW.md) links the actual screenshots. Phase 2 is out of scope.
