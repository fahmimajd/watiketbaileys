# 57: Lawet Kebumen, Phase 6C integration validation

**Phase 6C.1 remediation:** [Report 59](59-LAWET-PHASE-6C1-REMEDIATION.md) records the isolated HTTPS/WSS, database-role, private storage and recovery rehearsal. The configuration findings below describe the original 6C audit. No live integration or target deployment was verified.

[Security implementation](56-LAWET-PHASE-6C-SECURITY.md) · [Release-blocker matrix](58-LAWET-PHASE-6C-READINESS.md)

## 6C.3 Connections, messages and media

| Evidence | What passed | What it does not establish |
| --- | --- | --- |
| [Connections and Queues, checkpoint 2](phase-6c/integration/management-2.json) | Browser fixture: start/retry, opening, synthetic QR render and refresh, timeout, disconnect, connection CRUD and queue selection, operator navigation. | Device pairing, durable Baileys credentials, actual reconnect, or backend authorization. |
| [Composer submission](phase-6c/integration/submission/submissions.json) | Browser fixture: rejected or uncertain sends retain draft, quote, staged attachment or ready recording; successful sends clear state; no automatic retry or stale-visit completion. Covers text, attachment and MP3 journeys. | Carrier delivery, exactly-once send, or real backend upload. Explicit retry after an uncertain send can still duplicate a message. |
| [Offline media](phase-6c/offline-media.txt) | 27 Jest checks across the Baileys message listener and failed-media recovery. Covers transient download retry, captioned images, document filenames/extensions, retained failure metadata, retry authorization and cleanup. Transport and persistence collaborators were mocked. | Live media download/upload, actual transport ACKs, retained storage on deployment, or private download authorization. |
| [Same-queue delivery](phase-6c/concurrent-operators.txt) | Compiled backend `CreateMessageService` and SQL on loopback: one synthetic inbound row persisted; two authenticated members of the same fixture queue each received one event despite overlapping subscriptions. | Real WhatsApp ingress, cross-queue or cross-owner isolation, notification behavior under real load, or concurrent writes and transfer races. |
| [Accepted browser parity](phase-6c/candidate/comparison.json) | Fixture-driven current/off-thread message updates, unread/read transitions, room lifecycle and notification behavior. | Server-side isolation or real push/notification delivery. |

`wbot-baileys.ts` handles connection updates, QR, disconnected/logged-out states and retry backoff. The browser emulates those events; it does not run the WhatsApp transport. No live pairing, restart with persisted auth, outbound/inbound delivery with ACKs, or external bot handoff was tested. External automation requires the integration owner's event, persistence and handoff contract before release if that integration is enabled.

From `backend/`, run the offline tests directly, without npm's migration/seed/rollback hooks:

```bash
node node_modules/jest/bin/jest.js --runInBand \
  src/__tests__/unit/Wbot/baileysMessageListener.spec.ts \
  src/__tests__/unit/Wbot/SaveFailedMediaRecovery.spec.ts
```

After the [mandatory maintenance gate](REGRESSION-GATE.md#1-run-maintenance-first), run `management.mjs` from `frontend/parity/` with `"$build" "$out/functional" 2 after`, and `node frontend/parity/reliability-submit.mjs "$build" "$out/submission"` from the repo root. The backend `MessageUpload.spec.ts` was not run: its database guard requires a different schema name. No guard or suite was changed to pass.

## 6C.4 Deployment and recovery

**Static configuration.** `backend/Dockerfile` defaults to production and runs migrations before startup. Compose requires signing keys but still uses a database root account with a fallback password and exposes DB/backend ports. Its `.wwebjs_auth` mount does not match the Baileys `BAILEYS_AUTH_DIR` or `.baileys-{id}` storage. Restrict network exposure and use a least-privilege runtime account, private persisted Baileys state, and an explicit migration procedure. Do not rely on Compose's HTTP defaults for production refresh.

The independent review found two regressions. The image runs in production, so its `Secure` refresh cookie cannot support refresh on ordinary non-local HTTP hosts advertised by the Compose defaults. Require explicit same-site HTTPS URLs and verify them through the deployed proxy. The documented fresh seed now creates only `userCreation`, skipping out-of-hours, business-hours, time-zone and generated API-token records. The Settings UI ignores update events for missing rows, so a first write can persist while the form remains stale until reload. Restore non-secret defaults and define explicit API token provisioning without restoring default administrator credentials. Neither regression was exercised in a deployed environment.

The frontend entrypoint injects `REACT_APP_*`; `frontend/src/config.js` prefers `window.ENV`. Nginx config forwards WebSocket upgrade headers and falls back to `index.html` for SPA routes. Certificate wiring is conditional. These are source checks only. In an isolated deployment, verify the actual injected backend URL, safe public env allowlist, HTTPS redirects, WSS, accepted origin, effective browser refresh cookie, and direct loads of a ticket and a deferred route. Keep socket handshake credentials out of proxy/access and telemetry logs.

**[Disposable SQL restore](phase-6c/backup-restore.txt).** A logical dump was streamed into a separate disposable schema. All 13 table checksums matched, including three nonempty tables. The restore schema was removed. No dump or credentials were retained. This does not cover uploaded/recovery media, Baileys state, encrypted backups, retention, or production recovery objectives.

**[Local frontend rollback](phase-6c/frontend-rollback.txt).** A loopback fixture switched between distinct roots: fresh 6C rebuild and retained `candidate-nY7XN2`. The ticket deep-link HTML and all 13 approved JS/CSS response digests matched before and after. This proves the local artifact switch, not Nginx deployment, backend/schema rollback, or recovery of an already-sent mutation. The migration's reverse direction restores the previous privileged default; do not use it as a routine rollback. Keep signup closed and revalidate security controls in any recovery plan.
