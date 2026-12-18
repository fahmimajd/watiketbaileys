# Lawet Kebumen: Phase 5C-S1 Settings socket authorization

**Current status: cleared for Phase 5C continuation.** The source audit and first validation stop below are historical. The [disposable validation and replay](#resumed-validation) do not approve production rollout.

## Source audit

| Path | Finding |
| --- | --- |
| [Settings routes](../../backend/src/routes/settingRoutes.ts) and [controller](../../backend/src/controllers/SettingController.ts) | Settings REST reads and writes require a verified session and an `admin` profile. The update saves the setting, broadcasts the saved row with `io.emit`, and returns that row to the authorized writer. |
| [Socket authentication and membership](../../backend/src/libs/socket.ts) | The handshake verifies the JWT without a role check for this event. The broadcast does not target a room, so neither membership nor a client-side listener restricts who receives it. The existing room joins do not establish a server-owned administrator boundary. |
| [Update service](../../backend/src/services/SettingServices/UpdateSettingService.ts) and [Settings page](../../frontend/src/pages/Settings/index.jsx) | The service returns the complete row, including the value. The page displays `userApiToken` in a field with no save handler and uses `settings` update events to synchronize editable settings, including changes it submits itself. Simply removing all broadcasts would break that synchronization without a replacement. |
| [Integration API token lookup](../../backend/src/services/SettingServices/ListSettingByValueService.ts) and [middleware](../../backend/src/middleware/isAuthApi.ts) | The lookup matches by value without restricting the key to `userApiToken`. This path does not return a Settings row to the caller, but it means a value is not safe to broadcast broadly merely because its key is not named like a credential. Runtime impact was not tested. |

[Report 47](47-LAWET-PHASE-5C-VALIDATION.md#settings-authorization-stop) remains the historical finding. The audit identifies a source-level path for disclosure, not an observed disclosure or evidence about production. No REST responses, socket payloads, credentials, traces or screenshots were captured for this checkpoint.

## Validation stop

Node 24 and the installed test tools were present. Both local Docker contexts failed to reach their engine pipes; Docker Desktop's WSL distribution was stopped. Checks found no local MySQL or PostgreSQL binaries or services. No shared database was contacted, and no migration, seed, test lifecycle or browser gate was run.

Before reopening this checkpoint, establish a disposable database and synthetic administrator and operator sessions. Check REST denial, socket non-delivery across subscription and reconnection, administrator persistence and non-sensitive synchronization. Keep credentials and payload values out of evidence. Run the targeted backend checks and the standard regression gate. Record the exact approved socket differences against the accepted baseline rather than modifying any frozen trace. There are no implementation or observed trace differences to record yet.

## Decisions

- **5C-S1:** Not contained or cleared. No backend or frontend change.
- **5C.2, 5C.3, final candidate and 6A:** Not started in this checkpoint.
- **Production:** No-go. Settings containment, signup authorization, HTTPS, effective cookie attributes and live session security, direct routes and runtime configuration, persistence and live integrations, and rollback readiness remain gated by the [Regression Gate](REGRESSION-GATE.md#production-release-blockers).

## Resumed validation

The pre-fix evidence is source-only. No disclosure or pre-fix credential use was exercised. The resumed run used loopback MariaDB 10.6, a fresh schema with a schema-scoped account, and fresh synthetic sessions. No application database was selected, migrated or seeded.

- Socket handshake claims now set the server-owned admin flag; decoded claims are no longer logged. `settings` updates go directly to connected administrator sockets for `userCreation`, `outOfHours`, `outOfHoursMessage`, `businessHoursStart`, `businessHoursEnd`, `businessDays` and `businessTzOffsetMin`. The `{ action: "update", setting }` contract is unchanged for these keys. Operators receive none; `userApiToken` and unknown keys have no socket delivery, including to admins.
- Settings REST still requires an administrator and returns the saved row after persistence. Integration API authentication now matches only the current value stored under `userApiToken`.
- Backend `tsc` and [`settings-security.cjs`](../../frontend/parity/settings-security.cjs) passed: anonymous REST/socket denial, operator REST denial, no Settings delivery to operators after joins and reconnect, no sensitive or unknown-key events, synchronization to two administrators, persistence, correct token acceptance and old/non-token rejection, and synthetic value redaction in captured logs. Reproduce with explicit disposable `DB_*`, `NODE_ENV=test`, fresh test JWT secrets, and empty `SENTRY_DSN`/`DEBUG`; run `node node_modules/typescript/bin/tsc` and `node ../frontend/parity/settings-security.cjs` from `backend/`. Do not use the backend `npm test` lifecycle.
- Separate backend Jest attempt: `AuthUserService.spec.ts` ran 0/3 assertions successfully. Setup and teardown failed at `Message.truncate`, before auth assertions. Not a Settings check; no related fix or confirmed database error code.
- The containment build passed Vitest 3/3 and Vite. Threshold maintenance ran first and exactly matched 7/7 frozen reports after omitting only top-level `browser`. Reliability passed 12/12 (118 REST / 101 Socket.IO), refinement 14/14, submission 15/15 and scroll 19/19. Shell, inbox, conversation, composer, inspector and reliability visual passed. Auth passed 28 cases and 12 redacted calls; `cases`, `attempts` and `session` deep-equaled the baseline. The [standard commands](41-LAWET-PHASE-5A-VALIDATION.md#reproduce) produced separate `before/` and `containment/` artifacts, including `containment/entry-assets.json`.

| Entry | SHA-256 | Raw bytes | Default gzip bytes |
| --- | --- | ---: | ---: |
| `static/index-D_0bw_sz.js` | `5dab18f8d881e7152dda188d1996d576c2980c6790b74c5062bf9ffddae40090` | 2,279,249 | 579,316 |
| `static/index-K4Ut7HWN.css` | `965069f93bd4f2ed9aa45a1196cc4e9e78c8ea453741019c617bcea4712f4c7a` | 14,821 | 3,089 |

Both builds have identical entry hashes and byte counts. Phase 5C.2 and 5C.3 may resume under the approved presentation plan. Phase 6A remains out of scope; production requires the deployed verification and separate blockers in the [Regression Gate](REGRESSION-GATE.md#production-release-blockers).

The resumed [Phase 5C validation](47-LAWET-PHASE-5C-VALIDATION.md#resumed-validation) tracks the presentation checkpoints separately. Browser fixtures can confirm the Settings view and request contract, not server-side containment or deployed authorization; those conclusions remain bounded by the disposable check above.

## Final Phase 5C cross-check

The [final frontend build](47-LAWET-PHASE-5C-VALIDATION.md#final-candidate) passed threshold maintenance first, exact 7/7, then the standard replay and the [Settings browser journey](phase-5c/final/functional/management-3.json). That journey exercised fixture-only permission denial, loaded-key synchronization and the read-only token control. No backend source changed after the disposable containment checks above. Do not substitute the browser result for server enforcement or deployed verification. The [production gate](REGRESSION-GATE.md#production-release-blockers) remains closed.
