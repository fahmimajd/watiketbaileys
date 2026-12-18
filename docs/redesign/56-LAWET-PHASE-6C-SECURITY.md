# 56: Lawet Kebumen, Phase 6C security

[Integration validation](57-LAWET-PHASE-6C-INTEGRATION.md) · [Release-blocker matrix](58-LAWET-PHASE-6C-READINESS.md)

**Phase 6C.1 remediation:** [Report 59](59-LAWET-PHASE-6C1-REMEDIATION.md) records the approved authorization matrix, persisted browser-session policy, and current verification status. The findings and results below describe the original 6C audit, not the remediated candidate.

The starting point was the approved dirty Phase 6B worktree for `candidate-nY7XN2`, with `HEAD` at `a60d3d1477574404fb3c1df056cf2f19b6e46d15`. `HEAD` alone does not identify the approved frontend. Phase 6C changes backend policy and deployment requirements; it makes no frontend product change. The original artifact and frozen evidence remain in place.

## 6C.1 Accounts and Settings

- `authRoutes.ts` routes public signup to `UserController.signup`, separate from admin-only `POST /users`. Signup accepts only name, email and password, requires `userCreation` to be exactly `enabled`, and persists an operator. `CheckSettings` treats a missing setting as absent, not enabled.
- `CreateUserService`, `User`, and forward migration `20261208000000-default-user-profile-to-operator.ts` set the role default to `user`. The migration changes the default, not existing profiles. The Settings seed disables signup on fresh installs; it does not overwrite existing Settings. The admin seed now requires an explicit email and password, hashes the password and refuses destructive seed rollback. `db:seed` seeds Settings; `db:admin` provisions the administrator. Follow [the updated setup instructions](../../README.md) on fresh installations. Existing deployments must audit and rotate or remove legacy bootstrap accounts and review their saved signup setting before exposing the service.
- Settings containment from [Report 49](49-LAWET-SETTINGS-SECURITY-CONTAINMENT.md) still passes locally: anonymous and operator REST denials, no private setting broadcasts, allowlisted admin synchronization and persistence, no change in an operator’s Settings access after reconnect and room joins. The API token middleware matches only the current `userApiToken` setting. Captured app logs did not contain fixture values. This does not verify production proxy logs or any non-Settings room.

The [account red check](phase-6c/account-before.txt) failed on the default role. The [green checks](phase-6c/account-after.txt) verified disabled, missing and unknown signup settings, enabled operator signup, explicit admin creation and refusal to provision without credentials. The disposable database had `user` as the SQL default and a disabled signup seed. The [Settings result](phase-6c/settings.txt) is a separate local runtime check.

## 6C.2 Sessions

`config/auth.ts` rejects blank or identical signing keys, and production requires each to be at least 32 characters. Compose no longer supplies fallback keys. Set two independently generated secrets and an exact `FRONTEND_URL` for the deployment. The Express CORS configuration and Socket.IO use the normalized frontend origin. Auth routes and the Socket.IO handshake reject foreign browser origins. Requests without an Origin header still require the usual token or credentials where applicable; Origin is not authentication.

`SendRefreshToken.ts` sets `HttpOnly`, `SameSite=Lax` and production `Secure`. Renewal and clearing on logout or failed refresh use the same cookie options. Production requires HTTPS and a same-site frontend/API placement for browser refresh. Logout removes the browser cookie but does not revoke issued tokens. Socket.IO verifies JWTs at connection time; existing sockets do not reauthenticate on expiry. The frontend still passes its socket token in the handshake query; proxy and telemetry redaction need separate verification.

The [session red check](phase-6c/session-before.txt) failed on the missing explicit `SameSite` attribute. The [green checks](phase-6c/session-after.txt) ran the compiled app over loopback in test and production modes: valid and invalid login, refresh and renewal flags, expired and missing refresh, logout clearing, allowed and rejected origins, valid reconnect and expired-token rejection. Separate production-mode process checks rejected missing, short and identical keys. These checks inspect production-mode response headers over loopback; they do not exercise TLS, a browser cookie jar, or server-side revocation.

## Authorization findings left open

| Boundary | Source finding | Required release evidence |
| --- | --- | --- |
| Ticket and message REST | `ListTicketsService.ts` accepts client visibility scope; the date and unread branches can replace prior predicates. Ticket and message controllers do not consistently enforce owner/queue/action policy before access or upload. | Approve per-action policy for open, pending, resolved/search, transfer, unread and maintenance. Verify independent operators and admin in a safe fixture against that policy. |
| Ticket and notification sockets | `libs/socket.ts` accepts client-supplied rooms; `CreateMessageService.ts` publishes full message, ticket and contact data to shared audiences. Join checks alone would not contain delivery. | Scope both subscription and publication; verify permitted delivery and isolation after reassignment and reconnect. |
| Queue and connection management | Queue mutations lack admin enforcement. WhatsApp routes and global session broadcasts need role checks and payload minimization; the model includes session and QR fields. | Verify admin management and requester-scoped pairing updates, including field exclusion. |
| Media access | `app.ts` serves `/public` before protected routes. | Establish and verify the policy for private media and direct download. |

These are static findings, not observed cross-account disclosures. The phase did not reproduce an exploitable path. It did not make `showAll` admin-only: current resolved/search and dashboard consumers need an action-specific policy before enforcement changes.

## Independent review

The first request exhausted provider retries. The retry completed a static review of account and session routes, migration and bootstrap, deployment wiring and verifier coverage. It found two regressions: the production cookie requires HTTPS while the default Compose URLs are HTTP, and the signup-only seed command omits unrelated Settings defaults. Both remain release blockers; see [deployment and provisioning](57-LAWET-PHASE-6C-INTEGRATION.md#6c4-deployment-and-recovery). The review did not run tests or send probes.

The reviewer also confirmed pre-existing gaps: role and password updates do not advance `tokenVersion`; authenticated user directory and detail routes return email and assignment fields without narrower access checks. Define revocation semantics and preserve ticket transfer through a minimal operator lookup rather than making the whole directory admin-only.

The SQL default, bootstrap seed and signing-key startup checks were observed separately from the drivers. The account driver does not test discarded signup role fields or operator denial on `POST /users`. The session driver checks response headers with manual cookie forwarding; it does not verify clear-cookie attribute parity, token-version mismatch, revocation or deployed browser behavior.

## Reproduce local checks

With Node 24 and installed dependencies, use only a migrated disposable `lawets1_` schema and matching schema-scoped account on loopback. Set synthetic signing keys, `FRONTEND_URL`, and blank telemetry. From `backend/`, compile with `node node_modules/typescript/bin/tsc`; migrate directly with `node node_modules/sequelize-cli/lib/sequelize db:migrate`. Run `node ../frontend/parity/account-security.cjs`, `node ../frontend/parity/settings-security.cjs`, and `node ../frontend/parity/session-security.cjs`. Run the session driver once more with `NODE_ENV=production`. Do not run the backend `npm test` lifecycle or start `dist/server.js` for this check.
