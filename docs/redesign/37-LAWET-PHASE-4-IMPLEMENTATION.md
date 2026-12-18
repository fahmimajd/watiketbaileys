# 37: Lawet Phase 4: Contact Inspector

Phase 4 restyles the ticket-owned inspector and its existing contact editor. The compact header, left-aligned identity, outline actions and divider-separated fields follow [Lawet V2](19-LAWET-DESIGN-SYSTEM-V2.md) and the [approved inspector prototype](phase-2-5b/desktop-dark-inspector.png). The prototype's simulated fields are not product capabilities.

## Functional coverage

| Surface | Actual data or owner | Phase 4 treatment |
| --- | --- | --- |
| Contact identity | `Ticket.contact`; ticket-detail GET and matching contact socket updates | Name, unchanged image, neutral first/last initials when image is unavailable. Number text and `tel:` URI unchanged. Email shown only if the current contact object already has it. |
| Provider context | `ticket.whatsapp.name` | Connection name if supplied. Not provider availability or a new lookup. |
| Ticket context | `ticket.id`, `status`, `queue.name`, `user.name` | Read-only number, localized status, optional queue and assignee. No new action or route. |
| Custom information | `contact.extraInfo` | Existing labels and Markdown-rendered values in a definition list. Omitted when empty. |
| Edit action | Existing `ContactModal`, opened by `ContactDrawer` | Scoped Lawet form. Name, number, email and custom attribute add/remove stay in Formik. Same validation, request payload, Save, Cancel, submitting controls and success/error messages. |
| Permissions | Existing ticket visibility plus authenticated contact GET/PUT | No added role gate. Operator and administrator keep access in the supported fixture. |
| Contact notes and history | No existing inspector capability | No notes, timeline, history, tags, CRM fields, subject or chatbot controls. |
| Open and close | `Ticket.drawerOpen`; single `ContactDrawer` | Inline from 1440px; otherwise a named MUI modal. At widths below 768px the panel uses the phone width. Escape, visible close, focus containment and opener restoration remain. |

`ShowTicketService.ts` projects contact `id`, `name`, `number`, `profilePicUrl`, `isGroup` and `extraInfo`, not email. The editor still gets the full record from `GET /contacts/:id`; opening the inspector does not fetch email. A matching existing contact update can populate email. Queue and assignee stay absent when the ticket does not supply them.

## Lifecycle and contracts

- Inspector-specific outlined styles apply only to enabled actions; MUI supplies disabled colors during the original Formik submitting state.
- The ticket still owns the loaded ticket, contact, inspector visibility and socket subscriptions. The inspector has no subscription of its own. MUI keeps Edit above the responsive inspector through its exit transition. Transcript and composer remain siblings under the same reply provider.
- The existing ContactModal owner retains its initial/contact/open/close GET schedule and `PUT /contacts/:id`. An obsolete inspector GET can still finish, but cannot replace a later session's values. The untouched fixture reproduced the overwrite using a held GET. Contacts management and New Ticket do not opt into the variant.
- No new endpoint, payload, socket event, room owner, permission, normalization, backend, database or dependency change. React 16.14, MUI 4.12.4, JSS and the existing Lucide version are retained.

## Changed files

- `frontend/src/components/ContactDrawer/index.jsx`, `ContactDrawerSkeleton/index.jsx`: inspector hierarchy, identity, fields and loading surface.
- `frontend/src/components/ContactModal/index.jsx`: inspector-only edit presentation, accessible field names and stale GET protection.
- `frontend/src/components/Ticket/index.jsx`: pass already-loaded ticket data to the inspector.
- `frontend/src/translate/languages/{en,es,pt}.js`: ticket property and remove-field labels.
- `frontend/parity/inspector.mjs`: isolated inspector capture and behavioral evidence.
- This report, [validation](38-LAWET-PHASE-4-VALIDATION.md), [visual review](39-LAWET-PHASE-4-VISUAL-REVIEW.md), and `phase-4/` evidence.
