# 61: Lawet Phase 6C.3 release candidate

**Local review: GO for the exact candidate below. Production: NO-GO. Phase 6D: not authorized or started.** Local review is a recommendation, not approval to release. No commit, push, publication, production access, or live integration was performed.

## Source and transport

The approved starting point is the dirty worktree recorded in [report 60](60-LAWET-PHASE-6C2-INTEGRATION-READINESS.md), not its base commit `a60d3d1477574404fb3c1df056cf2f19b6e46d15`. Each source manifest covers 359 paths (352 file hashes, seven deletions). Enumerate tracked and nonignored untracked paths across `backend`, `frontend`, `.docker`, `docker-compose.yaml`, `README.md`, and `.gitignore`; deduplicate, sort by path, hash raw bytes, and use LF records `<sha256>  <path>` or `deleted  <path>`. This report is outside that inventory.

| Input or extracted tree | Records | SHA-256 of manifest or file |
| --- | ---: | --- |
| Approved `before-source.sha256` | 359 | `6c58a4011fc4eb7f16a9c6863d45ea289d3de1f361e545ebd26845908176174e` |
| `candidate-source.sha256` | 359 | `8d1abdde0ce4999dc733431ad502721aa80beceaece26132662e28ee6dd7d2fc` |
| `image-spa.sha256` | 24 | `77197fa8c2e33ca24b783471d335fbe29990b0be22fe24e26e76e3ffff8ff1b8` |
| `image-backend.sha256` | 183 | `b217a4c8d8269062179bea297df8f494b82752296f1bacbc06f61b4fa39f43b9` |
| `rollback-image-spa.sha256` | 24 | `5d98cee71bde9b0d1a294c20158a2fd5f34d0ac53740b99e30170b14298b935a` |
| `.docker/init-roles.sh` | 1 | `cf3c639845b0bdf8dbce875d881a307351855e3e1fad07d50a9be7f1a6bd63e2` |
| `docker-compose.yaml` | 1 | `3b4b1b93f38a9bf94ae95026ae7a842568dc3e19ba8bac326a63836a9a82297a` |
| `backend/package-lock.json` | 1 | `dc99f0926a58e827742c6c5dce4c94160e3179bba50ae392d2199cd136219ca5` |
| `frontend/package-lock.json` | 1 | `14a5f7c7ecc214a425d5ac091c38e9d9c82a80dbf3e5f9795dd095a8d1d70a2c` |

The extracted manifests use `sha256sum` with `./` paths. Their manifest hashes are not directly comparable to report 60's differently formatted manifests. The approved-pair SPA matched report 60's SPA across all 24 paths and hashes after comparing by relative path. The untracked initializer is required for packaging; its bytes are unchanged and `bash -n` passed.

The eight changed paths are `backend/src/libs/socket.ts`, `frontend/src/services/socket-io.js`, `frontend/.docker/nginx/conf.d/default.conf`, and `frontend/parity/{fixture.mjs,session-security.cjs,session-tabs.mjs,settings-security.cjs,ticket-scope-security.cjs}`. The client sends the bearer in Socket.IO namespace CONNECT auth; the server reads it only from `handshake.auth`. WebSocket and polling transport URLs no longer carry the bearer. Refresh still replaces the credential and reconnects; logout disconnects and clears auth. The Origin gate, room replay, ticket policy, maintenance logic, and Nginx redaction format are unchanged. The Nginx diff updates a comment. Only the test fixture has an explicit legacy mode for testing the approved rollback SPA. Strict mode rejected the old SPA before the cutover (`pre-cutover-rejection.json`). Neither application endpoint accepts legacy auth as a fallback.

## Release images and dependency inventory

The four images were built with the release Dockerfiles from `candidate/` and `before/`, not by overlaying artifacts on report 60's cached images. Digests below are SHA-256, from BuildKit export logs. This local engine reports the index digest as the image ID. These are not published registry references.

| Local tag | Image index | `linux/amd64` manifest | Config |
| --- | --- | --- | --- |
| `lawet-61-backend:rc` (API and migration) | `8a178a750b588e960e19d339a6c7ffe994bcb62658c32c6fc9d1f92302ec9e84` | `43f61bd863d741642138a4d81e212e39673d3dac9f740b980fc759bc12def975` | `516722dcdef2f9d1934315b70ec096a5b5f8b4bddc5d07ddd49dcfa493d48cf0` |
| `lawet-61-frontend:rc` | `fb56729554aa11303149fa2d488c4993fad4c72dce00cdaa47d4ffa873461279` | `7bd9eb689d0382b1edc6dcb4d145d27c32e5fc826fcaba2d9279f08b94fe1af1` | `d29b7552e042c5650ea86a1e846c838f5405d704084491b95663220371cbb558` |
| `lawet-61-backend:approved-6c2` | `552b98c69d938785e029e2c69b090439d072cf70b9624237429766d83018967f` | `afda8307bac185f9b68e38c6f2ad72262344ccc1c2bb4fdcc4e03dcf45216e3f` | `864c8870d96e0eb743734025118970c8a9d1bdceb209d9ced40b14c82007f8ae` |
| `lawet-61-frontend:approved-6c2` | `2cf2d8bf22e340741b593ca6d4adb00b19c104015a8227cab785d380777b807a` | `5374ba5443256ecde9023c5f318cf4795971d0535e629b52ac7f43d686c51a84` | `47b3adfccbaa90b2b9104e1159c2ac1344d8847e349aacc809293d6b343dc4c0` |

MariaDB `10.6.28`, `linux/amd64`, observed image ID and repository digest `sha256:c7d726a1c0d29e486a1ab4ef0c76c75431a11428e76c50e99ba32106cea04114`. Docker Engine `29.10.1`, Compose `5.8.1`. The browser tooling image is not part of the release.

| Base resolved by candidate build | SHA-256 |
| --- | --- |
| `node:24-bookworm` | `2eff7bfe375e165896a9398f15ec98647a1882909c9fb31fca16dd3e1dfe3624` |
| `node:24-bookworm-slim` | `115c0283a4266dd3efe6c0cd3841738842d8fd66fb8b4fd2eebbaee2ff7d27b8` |
| `node:24-alpine` | `0b019592717d952c939500c73f855a8441f7b6d0b9ad4b4cdcaf086c7de477c4` |
| `nginx:alpine` | `15306c4d74667b1bc983f3683fd35331b2eceb1325c860df6905b568b3a0ebbb` |

- Build lockfiles contain 877 backend and 391 frontend package records (524 and 104 marked dev-only). They record TypeScript 4.9.5, Vite 8.4.1, Vitest 5.1.2 and Socket.IO client 4.8.4. Runtime inventory: Node 24.24.0; 329 backend JS package records and 91 Debian packages; Sequelize 6.37.8, CLI 6.6.5, mysql2 3.24.6, Socket.IO 4.8.4, Engine.IO 6.6.13 and Baileys 7.0.0. Proxy: Nginx 1.31.11, Alpine 3.24.4, jq 1.8.2-r0, 74 installed Alpine packages. `dumb-init` 1.2.1: `057ecd4ac1d3c3be31f82fc0848bf77b1326a975b4f8423fe31607205a0fe945`, mode `0711`, root-owned. This is a measured hash, not verification against an approved upstream checksum. Apt upgrades, the Alpine package repository, and the remote `ADD` are mutable build inputs. These results do not establish a hermetic rebuild or a vulnerability scan.
- Backend starts as UID 1000 with a single-volume owner lock and private `0700` media/auth directories. The migration CLI is executable; all 38 shipped migration script names match the source inventory. The proxy template, backend location config and runtime injector match their candidate files by hash. The proxy advertises ports 80 and 443 in image metadata; that is not a host publication.
- Bounded secret check: selected JWT, database, media, and Sentry env keys absent from the two app image configs; no top-level backend credential-shaped files or matching SPA files; no private-key block markers in extracted JS/JSON/HTML/CSS/maps. This did not scan arbitrary token patterns, every filesystem layer, or collectors. Do not use this result as a substitute for a target secret scan.

## Regression and independent review

Evidence root: `C:/Users/DUKCAPIL/AppData/Local/Temp/lawet-61-Klzk3H`. Paths below are relative to that root. Keep originals of the [report 59 captures and comparisons](59-LAWET-PHASE-6C1-REMEDIATION.md#evidence-roots) unchanged. The candidate capture set is in `release-browser-kLV11V/`, paired with the accepted phase references by each existing driver. The transport change does not introduce a new design or performance baseline.

| Candidate linked entry | Raw bytes | Default Node gzip bytes | SHA-256 |
| --- | ---: | ---: | --- |
| `static/index-BnsAMz7M.js` | 1,755,617 (−36) | 442,699 (−5) | `6ff9b450959dff424f635965b7e2f23609a4c91757491f034e8654924534d542` |
| `static/index-K4Ut7HWN.css` | 14,821 (0) | 3,089 (0) | `965069f93bd4f2ed9aa45a1196cc4e9e78c8ea453741019c617bcea4712f4c7a` |

Delta against the report 60 SPA; this measures the entry bytes, not page speed. The Vite large-chunk warning is inherited.

| Layer | Observed result | Evidence |
| --- | --- | --- |
| First browser suite | Maintenance passed **first** on each image-extracted SPA; each deep-equaled all seven frozen reports after removing only top-level `browser`. Edge `158.0.4370.61`, no-preference motion. | `release-browser-kLV11V/{maintenance.json,maintenance-exact.log}`, `rollback-maintenance.json` |
| Frontend tests and replay | Vitest 3/3 across two files. Strict replay 12/12, 118 REST / 101 Socket.IO, ordered traces match with only the accepted Phase 3C reliability and scroll differences. Refinement 14/14, submit 15/15, scroll 19/19, visual 12/12. | `frontend-vitest-gate.log`, `release-browser-kLV11V/{gate.log,comparison.log,parity/,refinement/,submission/,scroll/,visual/}` |
| Workspace and Auth | Shell, Inbox and its shared trace comparison, Conversation, Composer, Inspector, Auth, Management 1–3, Management Visual, Dashboard, localization, route-loading, mobile notices and ticket snapshots passed. Auth `cases`, `attempts`, `session` equal report 60. Ticket snapshots covered Inbox/unread scope loss and maintenance session replacement. | `release-browser-kLV11V/` named suite logs, JSON and native captures |
| Compiled code plus isolated SQL | Ticket scope, serialized claims/reopens, handoff, room lifetime, requester-only events and browser private media passed. Session covered WebSocket and polling separately, missing/malformed auth, unrelated Origin, query-free accepted transports, refresh winner/losers, expiry, rotation, logout, revocation and cooperating native tabs. Settings and accounts passed. | `sql-migrate.log`, `ticket-native.log`, `native-media/`, `session-native.log`, `native-session/`, `settings.log`, `accounts.log` |

Maintenance used the frozen clock `2025-01-15T13:00:00.000Z`, one-hour threshold, cutoff `12:00Z`: unread GET; Open GET with `showAll=false` and `queueIds=[11]`; Pending GET with `queueIds=[11]` and no `showAll`; close 101 with owner 21, then 104 with explicit `null`; GET 102. Tickets 102, 103, 105 and 106 remained unchanged. Layout-only REST/socket and unexpected events were empty. The unowned fixture ticket does not grant operators a server privilege. The backend allows maintenance to keep an unchanged owner, not to bypass reassignment checks.

`TicketSignoff61` returned static **PASS**, no findings, on the exact candidate: current ticket visibility at delivery, room replay, private media after handoff, and maintenance retaining the existing owner without bypassing reassignment checks. `SessionInfraReleaseReview` independently verified the full candidate manifest and eight changed paths and returned static **PASS** for session lifecycle, Origin, both transports, fixture isolation, log policy, and paired rollout. The first session/infrastructure reviewer did not return a verdict and is not counted. Neither sign-off authorizes production. The separate transport checks do not prove a browser forced from WebSocket to polling. Report 59's 55 Jest cases are historical. The disposable SQL drivers loaded the image's `dist` with host-installed dependencies; the rehearsal below verifies the container runtime separately.

## Isolated operations rehearsal

`ops/evidence-186c15f038f955c3/rehearsal.log`, `images.log`, the eight `*-browser.log` files, `*-migrations.txt`, `*-private.txt` and `backup.sha256` record the successful run. Both networks were internal, no service port was published, and only the API joined both application and SQL networks. The SQL health gate and migration exit 0 preceded start of the app pair. Exact running image IDs were checked at each smoke. Disposable SQL fixtures and rehearsal projects, networks, volumes and private working files were removed. Retained evidence contains no raw SQL or auth archive, credentials, session cookies, TLS private keys or raw Socket.IO frames.

| Stage | Observed result |
| --- | --- |
| Fresh candidate | Seven defaults, signup disabled and no integration token. Runtime reads/writes succeeded and DDL was denied; migration DDL succeeded. Both roles denied the adjacent schema. A mapped synthetic unregistered Baileys credential/key round trip passed without starting a transport, and unmapped reset returned 409. Private files `0600`, directories `0700`, UID 1000. |
| Restart and cross-volume restore | Restarted SQL and the apps. Verified dump/archive hashes and restored to fresh database, media and auth volumes. Authenticated smoke passed after each; Settings values/timestamps, synthetic account, private bytes/modes/owners and migration names matched the fresh state. |
| Pre-session schema upgrade | On the isolated restored copy only, reverted the two latest migrations and removed one default to form the pre-`20261212000100` checkpoint. Migrating restored `BrowserSessions` and `businessHoursStart=08:00`, preserved the override and timestamp, and preserved private-state hashes/modes. Authenticated smoke passed. This is a synthetic schema boundary, not an image of a historical production database. |
| Approved-pair upgrade, rollback and roll-forward | Approved 6C.2 smoke, upgrade to 6C.3, **both-image** rollback to 6C.2, and roll-forward to 6C.3 passed. At each transition, preserved Settings, account and sampled private state; migration inventory stayed unchanged. No data rollback or migration undo on this pair path. |
| TLS, session and logs | Disposable trusted CA, secure context, Web Locks, direct `/tickets`, runtime API URL and Settings succeeded. WSS 101, namespace acknowledgement and a new connection after refresh verified. Candidate upgrade used only `EIO` and `transport`; approved pair used its legacy query. Host-only `jrt` (`/`) and `mediaAccess` (`/public`) had `Secure`, `HttpOnly`, `SameSite=Lax`; checked rotation/deletion in memory. Rejected unrelated HTTP Origin (403) and WSS Origin (400 from Engine.IO). Inert query, cookie and bearer markers were absent from collected proxy/API/SQL logs on all eight stages. Target ingress, APM, retention and alert delivery were not checked. |

Retained attempts: the first Windows harness invocation preserved a carriage return in a directory name. `ops/evidence-a768429a4d257ff1` then stopped during preflight before image discovery; diagnostics were not retained. The next attempt reached fresh smoke after passing native paths to TLS generation. `ops/evidence-04e49ebe210a1b8f` expected 403 where Engine.IO's WSS rejection sends 400. `ops/evidence-f234e9f22a32b525` passed fresh smoke, then stopped in restart orchestration before browser smoke. The final runner normalizes fixture line endings/paths and starts stopped app containers without replaying Compose dependencies. No candidate image or regression comparator changed between these attempts.

## Target preflight and operating instructions

Use the frozen [Compose file](../../docker-compose.yaml) and [deployment instructions](../../README.md#menjalankan-dengan-docker-compose) only after authorization. This worksheet is not a deploy approval.

1. Verify target architecture, registry references for all three release images, and the previous **matching API/proxy pair**. Use explicit digest overrides for `backend`, `migrate`, `frontend` and `mysql`; don't build or resolve mutable tags on the target. Carry the initializer, confirm both its hash and the intended database and volume IDs. Keep only approved ingress published. Confirm DNS and trusted TLS for `FRONTEND_SERVER_NAME` and `BACKEND_SERVER_NAME`, same-site with the externally visible scheme/host/port; confirm `FRONTEND_BIND`, `FRONTEND_SSL_PORT`, read-only `LAWET_TLS_DIR`, browser runtime config, and API Origin agree. Never retain resolved Compose output or env dumps.
2. Audit existing users, disabled accounts, roles, legacy bootstrap credentials and effective SQL grants. Rotate or remove bootstrap credentials; use explicit admin provisioning only where approved. Verify separate scoped runtime and migration roles, adjacent-schema denial, timezone and business-hours Settings. Early-init behavior is not a grant migration for existing volumes. Supply fresh distinct secrets through the target mechanism and protect the media recovery key with the backup set. Inspect Settings by key and authorization behavior, not by printing secret values. Keep signup, integration, and auto-close disabled until separately approved.
3. Audit each existing connection and owner, map approved IDs with `BAILEYS_AUTH_CONNECTION_IDS`, verify state location, modes and previous writer shutdown. Keep one auth writer, no blind reset/adoption and no parallel attachment of restored state. Allow graceful stop. Do not enable live WhatsApp or an external bot as part of the deployment smoke.
4. Hold ingress; quiesce writers and take one consistent encrypted checkpoint: logical application SQL plus complete private media and auth volumes, recovery keys under separate controlled access, and a manifest of hashes, modes, ownership, mappings, schema checkpoint and image pair. Check expiry, restore access and backup capacity. Import to a separate isolated stack, provision grants separately, compare state and smoke before authorizing cutover. Measure target RPO/RTO and agree on retention and reconciliation for writes after the checkpoint.
5. Wait for SQL health and migration exit 0 before starting the API and proxy. Neither app container has a Compose healthcheck. Verify readiness externally with trusted TLS, direct routes, scoped Settings/tickets/media, fresh login/refresh/logout and WSS reconnect. Existing tabs must reload the new SPA; mixed versions cannot authenticate realtime. Monitor migration exit, DB health, API errors, auth failures, reconnects, volume capacity, backup age and certificate expiry. Trigger and acknowledge a synthetic alert. Verify inert-marker redaction at ingress, upstream errors, APM and collectors; keep packet debug disabled and never log bearer, cookies, query strings, QR codes or integration secrets.
6. On scope, state, migration, auth, routing, secret leakage or recovery failure, keep ingress closed and stop writers. Roll back **both** app images to the approved pair on the verified compatible schema; do not undo session/Settings migrations. Verify hashes and smoke login, Settings, refresh/reconnect, cookies and logout before any reopening decision, then repeat on roll-forward. The approved pair still sends the bearer in a transport URL: local rollback proof does not authorize exposing that pair. A switch does not undo committed writes; restoring a checkpoint loses later writes unless they are recovered separately. Escalate state incidents to the release/data owner before restore or replay.
7. Integration owner: in a separately approved target, verify live WhatsApp pairing, reconnect, delivery, receipt, persistence, unlink and ownership handoff. Require the external bot owner's state/event/persistence/handoff contract and test the enabled flow independently. Accessibility reviewer: verify physical keyboard focus and restoration, phone touch and soft-keyboard reflow, and representative assistive technology with Auth, Inbox and Conversation. Browser measurements and captures do not establish WCAG conformance.

## Release blockers

| Item | Local result | Target or release action |
| --- | --- | --- |
| Socket.IO bearer URL | Pass for candidate source, both local transports and sealed browser WSS. The rollback pair retains the old URL exposure. | Verify target routing and redaction; keep packet debug off and mixed pairs out of service. |
| Release artifacts, deployment and recovery | Pass for exact local images and synthetic restart/restore/upgrade/rollback. | Not run: approved registry identities, target TLS/health/monitoring, alert delivery, APM/retention and measured RPO/RTO. |
| Existing accounts, Settings and SQL grants | Pass for fresh disposable roles/defaults and scoped drivers. | Not run: target users, legacy credentials, current Settings, effective grants and deployed authorization. |
| Session replacement and concurrent changes | Tested cooperating tabs and local revocation. | Open: login replacement is not immediate previous-login revocation; socket closure is process-local; already-admitted writes/media are not cancelled. Resolve or explicitly accept before rollout. |
| Legacy Baileys state, single ownership and backup policy | Pass for offline disposable mapped state and bounded checkpoint. | Not run: actual connection mapping, one approved owner, recovery encryption and restore acceptance. |
| Live WhatsApp / external bot / physical accessibility | Not run. | Separate owners and approval required. |

## Reproduce

Use the frozen snapshots and the Dockerfiles in their backend/frontend contexts. Build for `linux/amd64`; use the observed digests to identify this evidence, not as a claim that new builds with mutable inputs reproduce them. Extract `/var/www/public/.` from the frontend and `/usr/src/app/dist/.` from the backend, then check the manifests. The build and digest evidence is in `{backend,frontend,baseline-backend,baseline-frontend}-build.log` and `image-identities.log`; inventories are in `*-runtime-inventory.log`, `backend-installed-js.tsv`, `runtime-js-versions.log`, `alpine-installed.log` and `proxy-config-hashes.log`.

From the candidate repo, with Node 24 and installed dependencies, `node "$EVIDENCE/release-browser-gate.mjs" "$EVIDENCE/image-spa"` runs the first maintenance check with no-preference motion and the [regression gate](REGRESSION-GATE.md). Stop on any first-gate mismatch, retaining the exact SPA and report; set the threshold to `0` for ordinary journeys. The runner needs the sibling approved evidence roots used by the frozen Auth and Inbox comparisons. For the approved SPA only, `PARITY_LEGACY_SOCKET_AUTH=1 PARITY_MOTION=no-preference node frontend/parity/maintenance.mjs "$EVIDENCE/baseline-image-spa" "$OUT/maintenance.json" --lawet-shell`, then the same seven exact comparisons. Never enable the legacy mode for the candidate.

Use `(cd frontend && npm test -- --reporter=verbose)` for the three frontend tests. For the four isolated SQL drivers, use the guarded disposable config and `LAWET_TEST_DIST` instructions in [report 60](60-LAWET-PHASE-6C2-INTEGRATION-READINESS.md#reproduce-and-evidence-notes), substituting the image-extracted candidate paths. Do not run backend `npm test` against rehearsal volumes. Run `ops/rehearse.sh` in Git Bash with the documented local image tags and the fresh fixture prerequisites; the runner uses `--pull never`, creates its own isolated projects and disposable credentials, and retains only scoped verdicts, inventories and checksums. Do not point the rehearsal at existing or production volumes.
