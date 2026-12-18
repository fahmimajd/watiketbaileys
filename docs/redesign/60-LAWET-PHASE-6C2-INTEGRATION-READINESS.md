# 60: Lawet Phase 6C.2 integration and release readiness

**Local review: GO for the exact candidate below. Production: NO-GO. Phase 6D: not authorized or started.** Local review is a recommendation, not release approval. No application source, regression fixture, comparator, or frozen report changed. No commit, push, production access, live WhatsApp, or external integration was performed.

## Release manifest

Base commit: `a60d3d1477574404fb3c1df056cf2f19b6e46d15`. The candidate is the approved **dirty inventory**, not that commit or an archive of tracked files. Reconstruct the 359-path manifest over tracked and nonignored untracked paths in `backend`, `frontend`, `.docker`, plus `docker-compose.yaml`, `README.md`, and `.gitignore`. Sort paths, use LF, record raw file bytes as `<sha256>  <path>` and tracked deletions as `deleted  <path>`. This report is outside that inventory.

| Manifest or required input | Paths | SHA-256 |
| --- | ---: | --- |
| `candidate-source.sha256` | 359 | `6c58a4011fc4eb7f16a9c6863d45ea289d3de1f361e545ebd26845908176174e` |
| `spa-tree.sha256` | 24 | `df75152390282bebbcd954f777fbf853def64b566378c9d69f1b7b3a8852115d` |
| `backend-tree.sha256` | 183 | `3404f4833eb2e5481d58f7b3420e6f91d70a485c14a31414e54b70a74bd15643` |
| `.docker/init-roles.sh` (untracked; required bind-mount input) | 1 | `cf3c639845b0bdf8dbce875d881a307351855e3e1fad07d50a9be7f1a6bd63e2` |
| `docker-compose.yaml` | 1 | `3b4b1b93f38a9bf94ae95026ae7a842568dc3e19ba8bac326a63836a9a82297a` |
| `backend/package-lock.json` | 1 | `dc99f0926a58e827742c6c5dce4c94160e3179bba50ae392d2199cd136219ca5` |
| `frontend/package-lock.json` | 1 | `14a5f7c7ecc214a425d5ac091c38e9d9c82a80dbf3e5f9795dd095a8d1d70a2c` |

The copied source manifest was byte-equal to report 59. `bash -n` passed on the frozen initializer. Packaging must carry the initializer explicitly and preserve the tracked deletions. The frontend rebuilt on Node 24.13.0 and matched the signed tree byte for byte. Neither independent sign-off was repeated or invalidated: `TicketSignoffReview` and `SessionInfraSignoffReview` passed on this same inventory in [report 59](59-LAWET-PHASE-6C1-REMEDIATION.md#readiness-matrix). Its external backend compile, 55/55 focused Jest tests and 12/12 disposable SQL groups are carried forward, not newly run. No full backend test lifecycle was run.

| Linked SPA entry | Raw bytes | Node default gzip bytes | SHA-256 |
| --- | ---: | ---: | --- |
| `static/index-B1WJeTX-.js` | 1,755,653 | 442,704 | `bed568ebff1e995ad6df30f47fe6b902fc6f7f25d414fd3ff9ed98548956348a` |
| `static/index-K4Ut7HWN.css` | 14,821 | 3,089 | `965069f93bd4f2ed9aa45a1196cc4e9e78c8ea453741019c617bcea4712f4c7a` |

No byte delta from report 59. The Vite large-chunk warning is inherited.

| Local image | Observed image ID |
| --- | --- |
| `lawet-60-backend:rehearsal` | `sha256:8ba4cd892a9745f0c84f836fe28d3e20e844a8bf0594d5538e1c6afe8bbe4847` |
| `lawet-60-frontend:rehearsal` | `sha256:415a9e356cc0d39c0e4cb926001972cbbfaa32093099a298aedbf93e46d9b74f` |
| `mariadb:10.6` | `sha256:c7d726a1c0d29e486a1ab4ef0c76c75431a11428e76c50e99ba32106cea04114` |
| `lawet-c1-accepted-6b-proxy:local` (rollback only) | `sha256:bd467f4865d1178a47a7ba25c00ae9105dc5e341560c556e31686793272a327c` |

The two rehearsal images overlay the signed files on cached report-59 runtimes. Embedded trees were hashed before startup: 183 backend and 24 SPA files match the signed manifests. The proxy also used the frozen Nginx files and runtime injector. This is not a fresh official Dockerfile build, registry publication, or proof of the eventual release image. The container backend reported Node 24.24.0 during seeding; Docker Engine 29.10.1, Compose 5.8.1.

## New validation

Evidence root: `C:/Users/DUKCAPIL/AppData/Local/Temp/lawet-60-Cp0OQr`. File references in this report are relative to that root unless linked to the repository. Signed reference roots and original capture pairs stay as listed in [report 59](59-LAWET-PHASE-6C1-REMEDIATION.md#evidence-roots).

| Layer | Result | Evidence |
| --- | --- | --- |
| Frontend build and first suite | Vitest 3/3; production build; native maintenance matched all seven frozen reports after removing only top-level `browser`. | `frontend-build.log`, `rebuilt-spa.sha256`, `maintenance.json`, `maintenance-exact.log` |
| Strict replay | 12/12, 118 REST, 101 Socket.IO, ordered scenario traces match. Four approved premature-read omissions, retained failed draft, and documented scroll allowance only. Refinement 14/14, submit 15/15, scroll 19/19, visual 12/12. | `parity/browser-parity.json`, `comparison.json`, `refinement/`, `submission/`, `scroll/`, `visual/` |
| Workspace and auth | Shell, Inbox, Conversation, Composer, Inspector, Auth, Management 1–3 and Management Visual passed. Auth `cases`, `attempts`, `session` deep-equal the signed report that reconciled the approved 5A/6B deltas. | Named suite logs and screenshots; `auth.json`, `final-gate-resumed.log` |
| Final browser checks | Dashboard: four sessions and 15 geometry samples. Localization: seven precedence cases plus Indonesian admin flows. Route-loading and 12 mobile notices passed. Ticket snapshots passed Inbox/unread scope loss and maintenance session replacement. | `final-gate-tail.log`, `dashboard/`, `localization/`, `route-loading.json`, `mobile-toast/`, `ticket-snapshots-final.log` |
| Exact compiled pair with disposable SQL | Concurrent claim/reopen serialized to one winner; handoff enforced destination membership and scope. Private image, audio, video, document, range, and revocation after handoff passed in Chromium. Session checks covered refresh winner/losers, expiry, reconnect, logout, account-wide revocation, and seven native tab checks. Settings and account guards passed (anonymous/operator denial, admin synchronization, token-key boundary, operator-only signup, explicit admin provisioning). | `exact-pair.log`, `ticket-native.log`, `native-media/native-private-media.json`, `session-native.log`, `native-session/session-tabs.json`, `settings.log`, `accounts.log` |
| Sealed Compose with exact embedded artifacts | Both networks internal; no published ports. Nginx has no SQL network; backend joins both; MariaDB only SQL. MariaDB healthy, migration exited 0, then backend and proxy started. Chromium with a disposable trusted CA verified secure context, Web Locks, runtime `window.ENV`, `/tickets`, WSS 101/reconnect, refresh/logout and unrelated-Origin rejection. | `compose-up.log`, `tls-browser.log`, `backend-image-tree.sha256`, `frontend-image-tree.sha256`, topology lines in `image-and-redaction.log` |
| Cookies and log scope | Host-only API `jrt` (`/`) and `mediaAccess` (`/public`), both `Secure`, `HttpOnly`, `SameSite=Lax`; rotation and deletion checked in memory. The isolated Nginx API access log omitted the inert query marker on `/settings`; upstream and target telemetry are not covered. | `tls-browser.log`, `nginx-redaction.log` |
| Fresh Settings, SQL roles, and offline auth | Seven defaults, signup disabled, no `userApiToken`. Runtime read/update allowed and DDL denied; migration DDL allowed; neither role reads the adjacent schema. With zero WhatsApp rows, saved and reloaded synthetic unregistered Baileys credentials and a key under mapped ID `6001`; unmapped reset returned 409. Private files UID 1000, mode `0600`; directories `0700`. No QR, transport, or pairing. | `state-check.log`, denial logs, private checksum manifests |
| Recovery and rollback | Exact pair authenticated after restart, after isolated restore plus upgrade, and after rolling forward from the prior Phase 6B frontend. The prior SPA authenticated, read Settings, refreshed a deep route, reconnected WSS, and logged out against the final API. Backend/SQL were not rolled back; sampled media/auth hashes did not change during the frontend switch. | `recovery.log`, `upgrade-prep.log`, `rollback.log`, `recovery-browser-final.log`, `rollback-state-*.sha256` |

Concurrency was exercised through the integration driver with distinct operators, not simultaneous clicks on two UI instances. Report 59's older TLS and deep-link-only rollback runs remain historical; the exact-pair and authenticated rollback results above are new.

At `2025-01-15T13:00:00.000Z` with the one-hour threshold, the maintenance replay closed 101 then 104 (`userId: 21`, then explicit `null`); 102, 103, 105, and 106 stayed. No layout-only REST/socket or unexpected events. Synthetic unowned Open ticket 104 does not establish a server-side operator privilege. The exact backend allows retention of an unchanged owner during maintenance but still enforces membership for actual reassignment.

## Deployment input and checklist

Use the [frozen Compose file](../../docker-compose.yaml) and [existing deployment instructions](../../README.md#menjalankan-dengan-docker-compose). This non-secret worksheet is not a deploy command. Replace the example values through the approved target's secret/configuration mechanism. Do not save a resolved Compose config or a container environment dump in evidence.

| Input | Target requirement |
| --- | --- |
| `FRONTEND_SERVER_NAME`, `BACKEND_SERVER_NAME` | Distinct hosts on the same site, e.g. `app.example.test`, `api.example.test`. DNS and trusted TLS must cover both; browser API URL and API allowed Origin must agree with the actual schemes, hosts, and port. |
| `FRONTEND_BIND`, `FRONTEND_SSL_PORT`, `LAWET_TLS_DIR` | Start from `127.0.0.1`, `443`; explicitly approve any different exposure. Provide read-only `frontend/{fullchain,privkey}.pem` and `backend/{fullchain,privkey}.pem` under a protected TLS directory. Publish only the approved ingress, never SQL or backend. |
| `MYSQL_DATABASE`, `TZ` | Confirm approved schema, DB timezone behavior and business-hours Settings; defaults are `whaticket` and `America/Fortaleza`. Do not use the fresh initializer as an existing-volume grant migration. |
| `MYSQL_ROOT_PASSWORD`, `LAWET_DB_RUNTIME_PASSWORD`, `LAWET_DB_MIGRATE_PASSWORD` | Distinct private secrets; role passwords each 64 hex digits. Runtime has DML only on the application schema. Migration account has schema migration rights but is not the application runtime user. Review existing users, grants, host matches and adjacent schema isolation before starting. |
| `JWT_SECRET`, `JWT_REFRESH_SECRET`, `MEDIA_RECOVERY_KEY` | Distinct random JWT secrets, at least 32 characters each; media key is 32 random bytes in base64. Preserve the media key with controlled recovery access or prior metadata cannot be decrypted. Plan session impact before rotating signing material. |
| `BAILEYS_AUTH_CONNECTION_IDS` | Inventory and explicitly map approved connection IDs; leave empty when none are approved. Keep strict mapping, one backend owner, private volume and 60-second graceful shutdown. No blind legacy adoption, reset, or second deployment sharing that state. |
| `REACT_APP_HOURS_CLOSE_TICKETS_AUTO` | `0` for ordinary regression, and keep disabled for deployment until separately approved. Maintenance replay alone uses `1`. |

1. Package and verify the signed inventory, pinned build inputs, final backend/migration, frontend and database image digests, plus prior approved SPA digest. Build from the frozen sources and compare packaged artifacts with this manifest; any reviewed-source change must go back through the affected independent sign-off. Record destination architecture and runtime versions. Do not promote the cached rehearsal tags.
2. Inventory existing accounts, Settings, grant tables, connection ownership and volume IDs. Keep signup and integration disabled until approved. Provision admin explicitly through the documented seed only on an approved environment; rotate/remove historical bootstrap credentials. Validate the restore and rollback before exposing traffic.
3. Verify network attachments, published ports, TLS chain/expiry, origin behavior, runtime env and direct routes. Wait for SQL health and migration exit 0 before starting one backend owner. Verify unauthenticated/operator/admin Settings separation, ticket scope, WSS/reconnect, Secure cookies, and private media using approved synthetic probes on the release target. Do not turn on live connections as part of this rehearsal.
4. Observe readiness, migration exit, DB health, API failures, auth/refresh failures, WSS reconnects, volume capacity, backups and certificate expiry. Prove the alert reaches the responsible operator. Verify redaction end to end across ingress, upstream errors, APM, collectors and retention using inert markers. Do not log authorization headers, cookie values, socket query strings, QR or integration tokens.
5. Stop promotion on incorrect scope, failed migration, auth/refresh/reconnect or direct-route failures, corrupt/mismatched state, secret leakage, or failed rollback. Keep ingress closed or restore the prior verified frontend if the incident is frontend-only. Escalate state corruption or unauthorized writes to the release/data owner before deciding whether to restore and replay.

## Backup, restore, upgrade, and rollback

- **Backup:** Quiesce ingress and all writers, stop the backend cleanly, and verify the single auth owner has exited. Take one consistency point: a logical application-schema dump plus complete media and Baileys-auth archives. Record the image pair, migration checkpoint, mapping, hashes, owners/modes and backup time. Encrypt, restrict and verify the set and associated recovery key material; do not include secrets in the public manifest. Keep the previous verified image pair and backups per the agreed retention policy.
- **Restore:** Verify the set's hashes before importing into a separate isolated deployment with fresh volumes. Provision and verify grants independently of the logical application dump. Restore media/auth ownership and modes without making either public. Compare SQL rows/timestamps and file checksums, check application access and restart, then obtain approval for any cutover. Do not start the restored auth state alongside its original owner or connect it to a live service during verification.
- **Rehearsed checkpoint:** Stopped the writer; dumped synthetic SQL and archived the seeded media file and mapped auth subtree. Restored to separate database/media/auth volumes; verified Settings and timestamps, one synthetic user, zero WhatsApp rows, checksum and ownership/mode equality. At the disposable pre-`20261212000100` checkpoint, Settings `down` preserved existing values. Reapplied both migrations: `BrowserSessions` appeared, missing `businessHoursStart` returned as `08:00`, the override and timestamp survived, and no integration token was created. Authenticated TLS/WSS then passed. This covers that schema boundary, not a full historical deployment or a production-size restore.
- **Frontend rollback:** Route traffic away if needed; pin the previous known frontend/proxy artifact while retaining the final backend, schema, and volumes. Before reopening, check login, authenticated direct route and Settings, refresh/reconnect, cookies and logout. Roll forward to the exact pair and repeat checks. The baked Phase 6B artifact passed this bounded smoke; do not infer complete historical behavior compatibility. A frontend switch cannot undo a committed ticket/message mutation.
- **Backend/data incident:** Do not routinely undo the browser-session or Settings migrations. Freeze writes, preserve affected state for investigation, determine whether the prior backend is schema-compatible, and get explicit authorization for restoration and reconciliation. Restoring the consistency point loses later writes unless they are recovered separately. Agree and measure RPO/RTO on the target before rollout.

## Production blockers

These carry forward [report 59](59-LAWET-PHASE-6C1-REMEDIATION.md#release-blockers), the [original matrix](58-LAWET-PHASE-6C-READINESS.md#release-blocker-matrix), and the [regression gate](REGRESSION-GATE.md#production-release-blockers).

| Blocker | New local evidence | Release action |
| --- | --- | --- |
| Bearer in Socket.IO upgrade URL | Isolated Nginx API access log strips query fields. The transport still carries the bearer in the URL. | Security owner must approve safe credential transport and verify ingress, application and telemetry redaction end to end. |
| Actual release images and target operations | Exact artifacts ran over cached runtimes; trusted synthetic DNS/TLS, restart, restore and frontend rollback passed. | Verify final packaged image digests and repeat on the target. Prove certificates, routing, monitoring, alerting, and recovery objectives. |
| Previous login and admitted requests | Cooperating tabs and account-wide revocation paths exercised. | Do not claim immediate invalidation on login replacement, cross-process socket closure, or cancellation of already admitted REST/media; resolve or explicitly accept these limits before release. |
| Existing accounts, Settings, and grants | Fresh defaults, scoped roles, exact-pair authorization, and bounded upgrade passed. | Audit actual users/credentials, existing Settings and volumes, effective grants, and deployed authorization. Keep signup/integration disabled until verified. |
| Existing Baileys auth and ownership | Offline synthetic adapter and volume passed; unmapped reset denied. | Approve ID-to-state mapping, legacy handling, one owner per deployment, encrypted retention, and restore policy. Shared-volume locking is not multi-deployment coordination. |
| Live WhatsApp and external bot | Not exercised. | Integration owner must separately approve and verify pairing/unlink, delivery/receipt, persistence, and handoff. |
| Physical accessibility | Browser fixture coverage only. | Verify physical keyboard, touch/soft keyboard, and assistive technology. Do not claim WCAG conformance from browser samples. |

## Reproduce and evidence notes

Use the frozen build/paths and [report 59 commands](59-LAWET-PHASE-6C1-REMEDIATION.md#reproduce). Run `PARITY_MOTION=no-preference node frontend/parity/maintenance.mjs "$BUILD" "$OUT" --lawet-shell` first on any new artifact, then the exact seven-reference comparison. Set `REACT_APP_HOURS_CLOSE_TICKETS_AUTO=0` for ordinary journeys. Run refinement before `compare-phase2.mjs … --lawet-reliability`; use `after` for Dashboard. The first comparison was invoked before refinement generated measurements; the resumed gate reached Dashboard but lacked `after`. Both invocation failures are retained in `final-gate.log` and `final-gate-resumed.log`; no fixture or comparator changed.

For exact-pair integration, set `LAWET_TEST_DIST` to the frozen backend `dist`, then run the four `frontend/parity/` drivers against their guarded disposable SQL configuration. Pass `"$BUILD" "$OUT/native-media"` to `ticket-scope-security.cjs` and `"$BUILD" "$OUT/native-session"` to `session-security.cjs`; use `NODE_ENV=production` for the session driver and `NODE_ENV=test` for the ticket, Settings and account drivers. Never run backend `npm test` against these volumes. For Compose reproduction, consult `isolation.yaml`, `state-check.sh`, `recovery.sh`, and `rollback.sh`; recreate fixture-only credentials, TLS and volumes. The first Nginx probe used a SPA fallback route; the validated redaction probe used `/settings` so access logging could match the same URI without reading or storing a token-bearing URL.

`cleanup.log` records that both 6C.2 Compose stacks were removed without deleting their six disposable volumes. The earlier report-59 SQL fixture was stopped by the exact-pair trap and was no longer present at final inspection. Fixture secret files, TLS private keys, raw SQL dump, and raw media/auth archive were removed; checksums and redacted evidence remain. Retained volumes contain synthetic state only and must not be reused as deployment inputs.
