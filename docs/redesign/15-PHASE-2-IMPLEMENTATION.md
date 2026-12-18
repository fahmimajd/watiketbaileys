# Phase 2 — Inbox & Ticket List

Phase 2 changes the inbox panel only. The accepted [Phase 1.6 workspace](13-PHASE-1-6-IMPLEMENTATION.md) remains the baseline for navigation, split panes, breakpoints, and conversation behavior.

| Surface | Change |
| --- | --- |
| `TicketsManager`, `TicketsQueueSelect` | Put the Inbox heading, New, admin-only All, and Queues on one control row. Keep Inbox, Resolved, and Search separate; put the search input directly below the tabs. Working on and Queue show nonzero **loaded-row** counts, not server totals. |
| `TicketListItem` | Use a compact row with a 30 px avatar, contact and time, preview and unread count, then routing and assignment. Keep working contact images; use neutral initials for missing or broken images. Queue color is supplementary to the label. Pending rows retain the existing Accept button and spinner. Notifications do not opt into this row treatment. |
| `TicketsList`, `TicketsListSkeleton` | Keep native scrolling and list ownership. Reserve scrollbar space, fit static skeletons to the row grid, and localize loading and empty copy for ticket and search views. |
| `useTickets`, `toastError`, workspace theme | Scope toast styling to inbox list-fetch errors. Keep the existing error message, deduplication, and dismissal. No new inline error state or retry action. |
| EN, ES, PT locale dictionaries | Localize the New action's accessible name, fallback metadata, unread count, and list states. |

The open and pending lists stay mounted together under Inbox. Resolved and Search keep their existing mount boundaries; the Queues selector remains mounted across view changes. Debounce, filtering, pagination, reducers, socket subscriptions, list counts, permission gates, API payloads, and ticket transitions retain their existing owners. Assignment uses the current user ID and any name already in the list payload; it does not request another resource.

Search can retain previously loaded rows after a query changes, including on a no-match response. That behavior matches Phase 1.6; this phase changes only the empty-state presentation when the list is actually empty.

No backend, database, dependency, or workflow changes. Conversation header and avatar, bubble colors and spacing, transcript scroll, composer and failed-send drafts, quote preview, delivery indicators, and attachments remain outside Phase 2.

[Validation](16-PHASE-2-VALIDATION.md) · [Visual review](17-PHASE-2-VISUAL-REVIEW.md)
