# 62: Lawet Phase 6D.1 pre-deployment readiness

**Local candidate: GO, approved as recorded for this handover. Target execution and production: NO-GO.** This is an operator worksheet, not authorization to publish, access a target, test live, or deploy. Reuse [report 61](61-LAWET-PHASE-6C3-RELEASE-CANDIDATE.md) for local regression, independent reviews, and isolated TLS, restore and paired rollback evidence. Do not rerun those rehearsals for this handover. The [Project Rules](PROJECT-RULES.md) and [production regression gate](REGRESSION-GATE.md#production-release-blockers) still apply.

## 1. Frozen release record

All digests below are `sha256:`. The app index, `linux/amd64` manifest, and config are distinct identities. The report 61 local engine showed app **index** digests as image IDs; verify the registry index, platform manifest, and config explicitly rather than assuming target `.Image` uses the same representation.

| Service / pair | Index digest | `linux/amd64` manifest digest | Config digest |
| --- | --- | --- | --- |
| 6C.3 `backend` and `migrate` | `8a178a750b588e960e19d339a6c7ffe994bcb62658c32c6fc9d1f92302ec9e84` | `43f61bd863d741642138a4d81e212e39673d3dac9f740b980fc759bc12def975` | `516722dcdef2f9d1934315b70ec096a5b5f8b4bddc5d07ddd49dcfa493d48cf0` |
| 6C.3 `frontend` (SPA/proxy) | `fb56729554aa11303149fa2d488c4993fad4c72dce00cdaa47d4ffa873461279` | `7bd9eb689d0382b1edc6dcb4d145d27c32e5fc826fcaba2d9279f08b94fe1af1` | `d29b7552e042c5650ea86a1e846c838f5405d704084491b95663220371cbb558` |
| 6C.2 rollback `backend` | `552b98c69d938785e029e2c69b090439d072cf70b9624237429766d83018967f` | `afda8307bac185f9b68e38c6f2ad72262344ccc1c2bb4fdcc4e03dcf45216e3f` | `864c8870d96e0eb743734025118970c8a9d1bdceb209d9ced40b14c82007f8ae` |
| 6C.2 rollback `frontend` | `2cf2d8bf22e340741b593ca6d4adb00b19c104015a8227cab785d380777b807a` | `5374ba5443256ecde9023c5f318cf4795971d0535e629b52ac7f43d686c51a84` | `47b3adfccbaa90b2b9104e1159c2ac1344d8847e349aacc809293d6b343dc4c0` |

`mysql`: MariaDB `10.6.28`, `linux/amd64`, observed repository digest `sha256:c7d726a1c0d29e486a1ab4ef0c76c75431a11428e76c50e99ba32106cea04114`. No DB image change during pair rollback. The 6C.2 pair is the **locally rehearsed** fallback, not proof it is the target's current release or safe to reopen.

Freeze the [report 61 manifest set](61-LAWET-PHASE-6C3-RELEASE-CANDIDATE.md#source-and-transport) in place. `candidate-source.sha256` (359 records): `8d1abdde0ce4999dc733431ad502721aa80beceaece26132662e28ee6dd7d2fc`. Preserve it with `before-source.sha256`, `image-spa.sha256`, `image-backend.sha256`, `rollback-image-spa.sha256`, and `image-identities.log` under the report 61 evidence root. Release owner must retain these originals in controlled storage before relying on the temporary evidence path. No rebuild, mutable tag, or replacement digest inherits this approval. Registry namespaces, signature verification and target artifact availability are pending.

## 2. Operator inputs and preflight

| Owner | Record in the change ticket before execution |
| --- | --- |
| Release / platform | Authorized target and access scope, window, cutover lead, abort authority, `linux/amd64` host, Engine/Compose versions (local evidence: `29.10.1` / `5.8.1`), registry repo for each image, signed inventory, previous deployed pair or fresh-install disposition, and exact Compose project, networks and three volume IDs. Confirm capacity for images, DB, private state and an isolated restore. |
| Network / security | Same-site `FRONTEND_SERVER_NAME` and `BACKEND_SERVER_NAME`, trusted DNS/TLS and approved listener (`FRONTEND_BIND=127.0.0.1`, `FRONTEND_SSL_PORT=443` unless approved otherwise). Read-only `LAWET_TLS_DIR` with `frontend/{fullchain,privkey}.pem` and `backend/{fullchain,privkey}.pem`. Document ingress/cache and egress controls, signed session-limit decision, telemetry sinks and their retention/access controls. |
| DBA / data | `MYSQL_DATABASE` and `TZ` (Compose defaults `whaticket`, `America/Fortaleza`), scoped grants, checkpoint/storage/key custodians, numeric RPO/RTO, retention, restore access and write reconciliation authority. |
| App / integration / accessibility | Account/queue owners, authorized synthetic test identities and records, Settings disposition, approved comma-separated `BAILEYS_AUTH_CONNECTION_IDS` and owners, WhatsApp test numbers, external integration owner or signed disabled disposition, physical-device/AT matrix and named reviewer. |
| On-call | Dashboards, alert destinations and backup contact, numeric thresholds and observation window, synthetic alert acknowledgement deadline, and escalation route. |

Use frozen [Compose](../../docker-compose.yaml) and [initializer](../../.docker/init-roles.sh). The target-owned digest override sets `backend` and `migrate` to the same candidate backend `repo@sha256:<index>`, `frontend` to the candidate frontend index, and `mysql` to the frozen MariaDB repository digest. Use a separate paired rollback override. Never use the README's fresh-install `--build` command for this release. Only the proxy's TLS port is published. Only the backend joins both `whaticket` and internal `sql`; the proxy never joins `sql`. Mount `database:/var/lib/mysql`, `media:/usr/src/app/public`, `baileys-auth:/usr/src/app/baileys-auth`; retain strict auth mapping, UID 1000, private dirs `0700`, auth files `0600`, and the 60-second graceful stop. Approve explicit volume bindings if the target already has state; never silently allocate empty replacements.

Inject secrets privately through the target mechanism. `MYSQL_ROOT_PASSWORD`, `LAWET_DB_RUNTIME_PASSWORD`, and `LAWET_DB_MIGRATE_PASSWORD` must be distinct; each role password is 64 hex digits. `JWT_SECRET` and `JWT_REFRESH_SECRET` are distinct random values of at least 32 characters; approve any rotation and its session impact. `MEDIA_RECOVERY_KEY` is 32 random bytes in base64; preserve the established key for existing encrypted metadata. Set `REACT_APP_HOURS_CLOSE_TICKETS_AUTO=0`, disable signup and unapproved automation/integration, and keep `DEBUG` and packet tracing off. Leave `SENTRY_DSN` unset unless the sink and redaction are approved. Canonical frontend Origin, backend `BACKEND_URL`, browser `window.ENV` API URL and external host/port must agree with the two TLS routes.

Run only under separate authorization. From the frozen package root in an operator shell, set `PROJECT`, private `ENV_FILE`, and `DIGEST_OVERRIDE` to approved paths/values. Do not enable shell tracing or save resolved environment/config output.

```sh
set -eu
sha256sum -c <<'EOF'
3b4b1b93f38a9bf94ae95026ae7a842568dc3e19ba8bac326a63836a9a82297a  docker-compose.yaml
cf3c639845b0bdf8dbce875d881a307351855e3e1fad07d50a9be7f1a6bd63e2  .docker/init-roles.sh
EOF
bash -n .docker/init-roles.sh
docker info --format '{{.OSType}}/{{.Architecture}} {{.ServerVersion}}'
docker compose version
c() { docker compose -p "$PROJECT" --env-file "$ENV_FILE" -f docker-compose.yaml -f "$DIGEST_OVERRIDE" "$@"; }
c config --quiet
c config --images
c ps -a
# Repeat for each approved index and platform reference, including rollback:
docker buildx imagetools inspect --raw "$APPROVED_REF"
```

Compare effective image pins per service, manifest and config identity, and signature against the approved inventory before pulling. Inspect the intended volume IDs, mount roles, network attachments, existing containers and ports through restricted platform tooling. Resolve both DNS names; use `openssl s_client -connect "$HOST:$PORT" -servername "$HOST" -verify_hostname "$HOST" -verify_return_error </dev/null` on each approved TLS listener; check hostname, chain and expiry, never bypass trust. No TLS listener yet means pending until restricted smoke, not pass.

## 3. Read-only state audit

- **Accounts:** Review the account roster and session inventory privately: legitimate administrators, operators (`profile=user`), queue/connection assignments, stale or disabled identities against the identity roster, and legacy bootstrap access. Confirm revoked access; do not assume a disabled database flag. Rotate or remove legacy credentials under a separate approved change. Explicit admin provisioning only when authorized. Record status and counts, not emails, password hashes or tokens.
- **Settings:** Compare key presence and timestamps; inspect `userCreation`, `outOfHours`, `outOfHoursMessage`, `businessHoursStart`, `businessHoursEnd`, `businessDays`, `businessTzOffsetMin` privately. Require `userCreation=disabled`; keep automation off until approved. Check `userApiToken` presence/rotation state without printing its value. Migration `20261212000200` fills missing defaults, not existing values; it does not create a token. See [Settings containment](49-LAWET-SETTINGS-SECURITY-CONTAINMENT.md#resumed-validation) for target sign-off cases.
- **Database:** Record schema identity/version, charset/collation (`utf8mb4` / `utf8mb4_bin`), timezone and `SequelizeMeta` checkpoint. Check effective role/account/host matches and grants: runtime schema-only DML, migration schema-scoped DML/DDL, no adjacent-schema access and no remote root. Verify runtime DDL denial and migration DDL in an approved disposable target copy, not against live business tables. Existing volumes do not receive fresh-volume grants automatically. Do not run the backend test lifecycle against existing state.
- **Baileys:** Match each DB connection ID, status, queue assignment and designated owner to its private `<BAILEYS_AUTH_ROOT>/<id>` state. Compare metadata and hashes under restricted access; never print credential JSON, QR, device identities, or restore paths containing identifying data in shared evidence. Identify unmapped/duplicate/legacy state and close discrepancies before cutover. No blind adopt/reset or concurrent writer. **Startup attempts existing connections automatically.** Keep WhatsApp/provider egress blocked before starting either pair on existing or restored state; restrict smoke to approved probes. Never attach a restored auth copy to the live provider alongside the original. Map and enable only after explicit live authorization.

## 4. Release checklist and abort path

- [ ] **Authorize staging and publication separately.** Before the window, verify signed digest availability, target identity, restricted operator ingress, provider egress block, state audit, and representative restore within accepted objectives. In the window, hold user ingress for both hosts and terminate existing WebSockets. Stop the old writer gracefully, confirm exit and owner-lock release, then capture and verify the cutover checkpoint in §5 before migration. Keep ingress held if the checkpoint fails. Do not run blue/green writers on shared state.
- [ ] **Advance the pair as one traffic change.** After authorized pulls, bring up `mysql` with `c up -d --no-build --pull never --wait mysql`; run `c run --rm -T --no-deps --pull never migrate` once, record exit `0` and expected migration inventory, including `20261212000100` / `20261212000200`. Then `c up -d --no-deps --no-build --pull never --force-recreate backend frontend`. Check both running identities and mounts. Compose start is not atomic or a readiness signal; keep ingress held until the **pair** passes smoke. Do not replace only one image. No app Compose healthchecks.
- [ ] **Restricted post-deployment smoke:** Trusted HTTPS on both hosts, direct `/tickets`, new SPA entry and `window.ENV`, login as synthetic admin/operator, refresh and WSS reconnect/room replay; verify polling separately and no bearer in either transport URL. Verify unrelated HTTP and socket Origin rejected. Host-only `jrt` (`/`) and `mediaAccess` (`/public`), `Secure`, `HttpOnly`, `SameSite=Lax`; observe issue, rotation, logout clearing and session revocation without retaining values. Check disabled signup, anonymous/operator Settings read/write denial, admin persistence and allowlisted events only to verified admins; no sensitive/unknown key events. Use reversible synthetic probes for ticket/queue scope, cross-queue denial, handoff/room cleanup and private-media allow/deny. No live messages, provider connection or bot activation in this smoke.
- [ ] **Open only after all applicable gates pass.** Force or require old tabs to reload matching SPA assets before use; do not serve stale HTML/runtime config via an edge cache. Recheck read-only public-route reachability, authorized login/refresh/reconnect, and health through real ingress. Observe agreed thresholds and window before closing the change. Keep feature enablement separate from app ingress.

**Abort immediately** on pair/digest or volume mismatch, unexpected grants or migration output, second auth writer or unexpected provider traffic, suspect data loss, secret leakage, authorization/isolation failure, TLS/Origin/session/routing failures, failed restore or paging, or agreed thresholds exceeded. Hold/close both ingress routes and stop writers; preserve sanitized incident evidence. For an image-only fault, roll back **both** app images with the approved override on the verified compatible schema and same volumes, without running migration undo; smoke the pair and repeat for roll-forward. The 6C.2 fallback sends bearer credentials in transport URLs: **restricted recovery only, no public reopen on that pair** under this runbook. If the prior deployed pair/schema differ or state is suspect, stop and escalate to the release/data owners rather than swapping or restoring blindly. An image switch cannot undo sent messages or other committed writes.

## 5. Telemetry and recovery acceptance

- [ ] **Redaction:** Under restricted smoke, send inert unique query, bearer and cookie markers through success, denial, upstream-error and socket paths. Check absence across every ingress/access/error log, API and SQL logs, approved APM traces/breadcrumbs, collectors, alert payloads and retained searchable copies. Verify policies also exclude bodies/PII, raw socket frames, QR, credentials and integration tokens. Record sink/time window, marker category and pass/fail only. Uninspectable active sink or marker leak blocks rollout; disable or remediate and retest before opening ingress.
- [ ] **Monitoring/paging:** Monitor migration exit, DB health and storage, API errors/latency, auth/refresh failures, reconnect spikes, media/auth capacity, backup age and certificate expiry. Trigger a synthetic alert through the real rule, routing and recipient path; primary acknowledges within the agreed deadline, and verify escalation to backup and alert resolution. Record timestamps, sanitized alert ID and owner. A dashboard alone is not delivery proof.
- [ ] **Checkpoint:** With ingress held and all writers quiesced, capture one consistency point: logical app SQL plus full private media/auth archives. Encrypt and integrity-check the set; inventory timestamp, schema/migration checkpoint, pair, volume and connection mapping, hashes, modes and owners. Keep decryption access and the media recovery key separately under controlled custody; verify retention, capacity and a readable off-host copy. Do not retain raw dump/archive in evidence.
- [ ] **Recovery:** Restore a representative target-size set to isolated fresh volumes with provider egress denied. Verify grants separately, compare SQL records/timestamps, mappings and file bytes/permissions/owners, restart and run restricted smoke. Do not start a second live auth owner. Use application-consistent checkpoints only; database-only recovery does not prove recoverable media/auth. Record recoverable and measured service times. On a restore decision, reconcile all writes after the checkpoint, including external sends/receipts, before reopening; never blindly replay uncertain sends.
- [ ] **RPO/RTO:** Proposed approval values, not accepted SLA: **planned cutover RPO 0** (no accepted write lost up to the quiesce boundary); **incident RPO ≤15 min** (incident/write-stop time minus latest verified consistent recoverable point); **RTO ≤120 min** (incident declaration or planned ingress hold to validated service ready for reopening, including keys, restore/reconciliation and smoke). Data/platform owners must sign numeric values or stricter/revised limits, state the incident model and retention/backup cadence that supports them, and record a timed target-scale result at or below limits. Missing measurement, missed limit or unreconciled write is NO-GO.

## 6. Separate acceptance before public rollout

| Sign-off | Acceptance evidence required on the approved candidate and representative target |
| --- | --- |
| WhatsApp owner | Dedicated approved account/recipient and one mapped writer. Admin-only pairing and QR visibility; inbound/outbound text and media, read/receipt semantics (ACK 2 is not proof of delivery), disconnect/reconnect and restart persistence without unexpected re-pair; operator scope and ownership handoff; remote unlink confirmed before declaring success. Record sanitized verdicts and clean up the test linkage. |
| External integration owner | Signed state/event/persistence/handoff contract where used. Approved test tenant: key-scoped current `userApiToken` accepts, old and unrelated values reject, expected events/status persist after restart, retries do not create unintended duplicate effects, human handoff and error behavior match contract. Otherwise document and verify disabled operation; no implicit clearance. |
| Accessibility reviewer | Physical phone/tablet and desktop keyboard plus representative screen reader (e.g. VoiceOver/iOS or TalkBack/Android and NVDA/Windows). Auth, Inbox and Conversation: labels, status/errors announced, visible focus, tab order, Escape and focus restore, operable touch/soft keyboard and safe composer reflow. Check both themes, 320 CSS px and native 200% zoom, reduced motion, 44 px primary touch targets and project contrast thresholds. No WCAG conformance claim from fixture evidence. |

## 7. Final go/no-go matrix

| Gate | State now | Required approval to advance |
| --- | --- | --- |
| Exact 6C.3 local candidate and evidence freeze | **GO, local only** | Release owner retains frozen artifacts and signs target inventory; no changed inputs. |
| Target access and registry publication | **NO-GO** | Explicit approval for each activity, with target scope, signed inventory and named owners. |
| Restricted cutover | **NO-GO** | Verified registry pair plus DB and rollback artifacts, config/network preflight, target TLS preflight where a listener exists, signed state/recovery gates and explicit cutover approval. |
| Existing state and deployed authorization | **NO-GO** | DBA/app/security sign accounts, grants, Settings, ticket/media isolation, disabled signup and one-owner Baileys mapping. |
| Session replacement and telemetry | **NO-GO** | Security signs target TLS/Origin/session/transport and redaction evidence, and resolves or explicitly accepts: replacement login does not immediately revoke prior login; socket closure is process-local; admitted writes/media are not cancelled. On-call signs alert proof. |
| Recovery and paired rollback | **NO-GO** | Data/platform sign checkpoint integrity, timed RPO/RTO, reconciliation plan and target schema compatibility. 6C.2 remains restricted. |
| Live WhatsApp, external integration and accessibility | **NO-GO** | Separate authorization and owner sign-offs above; document disabled scope only where applicable. |
| Public production release | **NO-GO** | All applicable gates green, restricted smoke passes, and named release authority explicitly authorizes reopening. |

Record each sign-off with owner, timestamp, exact pair, environment scope and sanitized evidence link. **Stop here:** no operator command or live acceptance step was executed for this handover.
