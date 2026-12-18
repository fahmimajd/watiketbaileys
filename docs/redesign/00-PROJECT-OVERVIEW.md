# Whaticket redesign: Phase 0

Whaticket is a shared WhatsApp customer-service workspace. Operators triage tickets, send and receive messages, and manage contact context; administrators manage people, queues, and connections. The working assumption is several operators active at once across multiple queues and WhatsApp connections. Production volume was not measured.

## Decision for review

**Go, after Phase 0 approval, for a presentation-only Phase 1:** retain React 16 and Material UI 4, consolidate theme tokens, and improve the authenticated shell and inbox layout around the existing views. Establish regression checks before moving them. **No-go for a dependency migration, ticket/message workflow rewrites, or bot controls.** The checked-out source does not establish the requested BOT/HUMAN/PAUSED contract. Obtain the source or integration owner’s specification and prove it with synthetic fixtures before changing automation-sensitive behavior. See the [roadmap](05-REDESIGN-ROADMAP.md) for launch gates.

## Scope and evidence

- Frontend: Vite SPA, React Router 5, Material UI 4/JSS, React Context and local reducers, Axios and Socket.IO. Backend source inspected only to trace contracts: Express, Sequelize, Baileys. Actual runtime values, production traffic, and customer data are out of scope.
- Confirmed custom surfaces include an operator report, out-of-hours replies, stale-ticket auto-close, Docker runtime configuration, one shared socket, Baileys identity/media recovery, and a separate API-token send route. These are source observations, not an upstream diff or deployment inventory.
- Frontend production build passed in temporary output. The verbose Vitest run passed 3 tests in 2 files. No frontend lint script; no backend suite or database access. Browser behavior and performance are not certified by these results.
- Product references have separate jobs: Chatwoot for triage and assignment flow; Rasayel for thread and reply ergonomics; Linear for density and predictable navigation. No product’s visual language or features are adopted wholesale.

## Documents

| Document | Use |
|---|---|
| [Frontend audit](01-FRONTEND-AUDIT.md) | Stack, baseline, coupling and measurement gaps |
| [UI inventory](02-UI-INVENTORY.md) | Route and component scope, dependencies and complexity |
| [Technical strategy](03-TECHNICAL-STRATEGY.md) | Library tradeoffs and recommended boundaries |
| [Design direction](04-DESIGN-DIRECTION.md) | Tokens, four-panel shell, states and accessibility |
| [Redesign roadmap](05-REDESIGN-ROADMAP.md) | Phase 1 order, acceptance and rollback |
| [Regression risk](06-REGRESSION-RISK.md) | Protected contracts and release checks |
