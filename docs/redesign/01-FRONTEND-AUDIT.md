# Frontend audit

## Stack at the audited checkout

Exact versions below match `frontend/package-lock.json` and the installed packages. `frontend/package.json` defines the scripts; README stack and OpenSSL notes still describe the old Create React App build.

| Area | Observed implementation |
|---|---|
| Rendering and routing | JavaScript/JSX SPA; React and React DOM **16.14.0** (`ReactDOM.render`); React Router DOM **5.3.4** (`BrowserRouter`, `Switch`, custom `Route`); private routes share one authenticated shell. Active ticket is in `/tickets/:ticketId?`; no nested route/data framework. |
| Build and deploy | Vite **8.4.1**, React plugin **6.3.0**, Rolldown **1.3.4**. Classic JSX runtime, `REACT_APP_` prefix, strict dev port 3000, `build/static` assets. Node 24. Docker builds with npm and serves via nginx; startup injects `window.ENV`, which takes precedence over Vite env in `frontend/src/config.js`. Preserve SPA deep links and container runtime config. |
| Components and styling | Material UI core **4.12.4**, icons **4.11.3**, lab **4.0.0-alpha.61**, styles **4.11.5**. JSS `makeStyles`, `theme` spacing/breakpoints, local literal colors/dimensions, JSX styles, and third-party stylesheets. MUI SVG icons and local assets; no second app-wide icon set identified. MUI tables, labs' Autocomplete/Skeleton, Formik/Yup, Recharts, React Toastify, emoji-mart, microphone recorder, and Markdown/media renderers. |
| Themes and localization | `frontend/src/App.jsx` sets typography, locale, overrides; `context/DarkMode/index.jsx` creates a nested light/dark palette, adds CssBaseline, and persists `darkMode`. Root bootstrap also renders CssBaseline. Multiple sources for palette, baseline, and typography. i18next **26.7.2**, Portuguese/English/Spanish dictionaries; some report/settings copy is outside translation. |
| State and data | React Context for auth, theme, connections and per-thread reply; local hooks/state/reducers for lists, composer, and timeline. No app-wide store or query cache. `services/api.js`: Axios **1.21.1**, credentials, auth interceptors in `hooks/useAuth.js/index.js`; `services/socket-io.js`: Socket.IO client **4.8.4**, per-tab singleton, room refcounts and reconnect replay. REST snapshots and socket deltas merge at consumers. |
| Tests and CI | Vitest **5.1.2**, jsdom **29.1.1**; Testing Library React **11.2.7**, jest-dom **5.17.0**, user-event **12.8.3** installed. Two tracked test files, no tracked UI journey suite found. `.github/workflows/build-frontend.yaml` uses Node 24, npm ci, test, build. Backend Jest has a separate DB lifecycle. |

## Baseline: observed locally

Node **24.13.0**, npm **11.6.2**, existing dependencies. No installation or app source edits.

| Check | Result |
|---|---|
| `cd frontend && npm test -- --reporter=verbose` | **Pass**, exit 0, **2 files / 3 tests**: socket lifecycle and two legacy document download cases. |
| `cd frontend && npm run build -- --outDir <native-temp-directory> --bypass-lock` | **Pass**, exit 0; 7,800 modules transformed. Vite reports entry **2,265.69 kB minified / 573.75 kB gzip** and Howler **35.91 kB / 9.58 kB**. Entry exceeds the configured-default 500 kB warning threshold. Build outputs were isolated and removed. |
| Build invocation issues | A POSIX temp path failed on native Windows (`EPERM` on output mkdir); subsequent native-path attempt found a Vite project lock. Successful isolated run used `--bypass-lock`. Not compiler/source failures; don't bypass locks for normal shared output. |
| Frontend lint | **Not run**: no `lint` script or frontend lint job/config identified. |
| Backend suite / live browser | **Not run**. Backend npm lifecycle migrates, seeds, and undoes DB migrations (`backend/package.json:12-14`). No live backend, WhatsApp, or production records used. |

## Prioritized findings

Counts are physical lines in tracked JSX/JS; each dependency count is files containing the named string, not unique imports or bytes. Runtime effects below are hypotheses unless stated.

1. **Entry bundle is large (measured).** `frontend/src/routes/index.jsx:5-15` eagerly imports all pages, including the dashboard chart path. First measure main/login/inbox transfer and parse cost independently; try splitting feature routes after shell parity. No evidence yet that replacing MUI alone reduces entry size or latency.
2. **Composer and transcript are hard to change safely (static).** `components/MessageInput/index.jsx` (**675** lines) combines drafts, payloads, attachments, voice, quick answers and render branches. `components/MessagesList/index.jsx` (**711**) combines pagination, reducer, scroll, media recovery and bubble markup. Preserve both mounts in Phase 1. Later extract by responsibility, with fixtures first.
3. **Inbox async lifetimes are coupled to layout (static).** `components/TicketsManager/index.jsx` (**299**) has mounted sibling lists for counts; `TicketsList/index.jsx` (**288**) owns paging and subscriptions. `hooks/useTickets/index.js:21-74` cancels its timer, not an already-started request, and has ticket auto-close side effects. Reordering mounts can change requests, late results, counts and closes. Stacked 500 ms search/feed debounces, loaded-row rendering and reducer scans are candidates for profiling, not proven bottlenecks.
4. **Keyboard and responsive affordances are uneven (static).** Pointer-driven contact header/quote jumps, unnamed icon controls, and shell drawer width based on a body-width snapshot. The ticket route has a two-state split and desktop contact drawer width is handled by a negative margin. See [inventory](02-UI-INVENTORY.md); no browser or assistive-tech result asserted.
5. **Theme and state feedback are fragmented (static).** Nested theme configuration and hardcoded component colors create inconsistent dark-mode risk; dashboard reads `palette.mode` despite v4 theme defining `palette.type`. Some admin tables can stay in loading state after failure, and multiple forms use placeholder-only search/unnamed actions. Verify with empty, loading, error and long-content fixtures in both themes.

**Migration surface:** 57 files mention `@material-ui/core`, 20 icons, 7 lab, and 38 `makeStyles`; counts overlap. **Coverage gaps:** authentication/roles, HTTP-plus-socket reconciliation, ticket transitions, timeline scrolling, composer/voice/upload, session recovery, admin and responsive/keyboard journeys. The [regression matrix](06-REGRESSION-RISK.md) ranks them.
