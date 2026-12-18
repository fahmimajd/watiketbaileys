# 58: Lawet Kebumen, Phase 6C release readiness

[Security implementation](56-LAWET-PHASE-6C-SECURITY.md) · [Integration validation](57-LAWET-PHASE-6C-INTEGRATION.md) · [Regression gate](REGRESSION-GATE.md)

**Phase 6C.1 remediation:** See [Report 59](59-LAWET-PHASE-6C1-REMEDIATION.md#release-blockers) for the current matrix. The candidate and matrix below are the original 6C audit record. Audit acceptance did not approve production or Phase 6D.

## Candidate identity and regression evidence

The approved starting point is Phase 6B `candidate-nY7XN2`, including uncommitted source. The original artifact was preserved. Both the pre-change [baseline rebuild](phase-6c/baseline/entry-assets.json) and the fresh [production candidate](phase-6c/candidate/entry-assets.json) match all 13 [approved JS/CSS records](phase-6b/after/entry-assets.json), including filenames, HTML linkage, raw bytes, default Node gzip bytes and SHA-256. Candidate Vitest: [3/3 tests in two files](phase-6c/candidate/frontend-tests.txt).

| Linked asset | Raw bytes | Default gzip bytes |
| --- | ---: | ---: |
| `static/index-D_YSJ3ck.js` | 1,752,140 | 441,171 |
| `static/index-K4Ut7HWN.css` | 14,821 | 3,089 |

A rejected build inherited `NODE_ENV=test` from the database fixture and failed the asset identity check: 4,401 modules, 2,026,671 raw entry JS bytes versus 4,392 modules and 1,752,140 bytes in production mode. The first asset comparison script also failed before comparing records because it used the callback file API without a callback. No browser suite ran on the rejected build. Use `NODE_ENV=production` explicitly on the Vite build command.

Threshold maintenance ran first on the [baseline](phase-6c/baseline/maintenance-comparison.txt) and [candidate](phase-6c/candidate/maintenance-comparison.txt). Each reported `status: pass` and matched all seven frozen reports after removing only top-level `browser`. Only tickets 101 and 104 closed, in order; 104 sent explicit `userId: null`. Layout-only REST, socket and unexpected traces stayed empty. Ordinary journeys disabled the threshold. No comparator or frozen reference was changed.

The [candidate gate](phase-6c/candidate/gate.txt) passed all 21 checks. Its [comparator](phase-6c/candidate/comparison.json) matched the entire frozen Phase 6B comparator: 12/12 journeys, 118 REST entries, 101 Socket.IO entries and 14 focused checks. It retains only the approved late-read removals, scroll-pixel exception and failed-draft retention change. The earlier full baseline replay remains in [Report 54](54-LAWET-PHASE-6B-VALIDATION.md#build-and-parity). Phase 6C rebuilt the baseline, checked its asset identity, then ran maintenance and focused integration fixtures, not a second full replay.

| Focused suite | Candidate result |
| --- | --- |
| [Submission](phase-6c/candidate/submission/submissions.json), [scroll](phase-6c/candidate/scroll/measurements.json), [visual](phase-6c/candidate/visual/visual.json) | 15/15, 19/19 and 12/12 cases passed. |
| [Auth](phase-6c/candidate/auth.json) and [strict comparison](phase-6c/candidate/auth-comparison.txt) | 28 viewport cases, 12 redacted calls. `cases`, `attempts` and `session` match Phase 5A and Phase 6B. |
| [Route loading](phase-6c/candidate/route-loading.json) and [mobile notices](phase-6c/candidate/mobile-toast/mobile-toast.json) | Deferred-route failure and recovery passed; 12 notice cases passed. |
| Management [1](phase-6c/candidate/functional/management-1.json), [2](phase-6c/candidate/functional/management-2.json), [3](phase-6c/candidate/functional/management-3.json), and [visual](phase-6c/candidate/management/management-visual.json) | Four journeys per checkpoint; 64 native captures across three isolated sessions. |
| [Dashboard](phase-6c/candidate/dashboard/dashboard.json) and [localization](phase-6c/candidate/localization/localization.json) | Four Dashboard sessions, 15 geometry samples, seven language precedence cases and localized notice checks passed. |

Reproduce with the [maintenance commands](REGRESSION-GATE.md#1-run-maintenance-first) and the [Report 54 replay](54-LAWET-PHASE-6B-VALIDATION.md#reproduce). Phase 6C used Edge `158.0.4370.61`; the frozen Phase 6B replay used `158.0.4370.45`. The replay does not require identical PNG bytes. Browser fixtures do not verify deployed account policy, cookie storage or session revocation. Emulated viewports, zoom and keyboard checks do not cover physical devices, software keyboards or assistive technology.

Representative native pairs, approved Phase 6B → Phase 6C: Settings at 390 px dark ([baseline](phase-6b/after/management/settings-390-dark.png), [candidate](phase-6c/candidate/management/settings-390-dark.png)); Contacts at 200% browser zoom ([baseline](phase-6b/after/management/contacts-zoom200-light.png), [candidate](phase-6c/candidate/management/contacts-zoom200-light.png)); phone transfer error ([baseline](phase-6b/after/mobile-toast/transfer-error-390-dark.png), [candidate](phase-6c/candidate/mobile-toast/transfer-error-390-dark.png)). `[redacted]` and `synthetic-bearer` are markers, not credentials. Auth captures mask input glyphs; management visual captures assert an empty token field and no QR. [Offline OCR](phase-6c/image-privacy.txt) screened 13 representative PNGs. Two profile captures show synthetic fixture identifiers, not real account data or passwords. OCR does not establish absence of secrets in every image.

## Retained Phase 6B performance trade-offs

Keep guarded route splitting for lower initial transfer, not a claim of faster runtime. [Report 55](55-LAWET-PHASE-6B-PERFORMANCE.md) measured 541,119 fewer application bytes on cold Login (23.4%) and 541,118 fewer on a cold ticket (23.1%). Across all emitted JS, splitting added 12,971 raw and 10,997 default-gzip bytes. Login readiness improved 113.0 ms at the median; cold Dashboard, cold Contacts and first in-app Contacts were 221.1, 56.3 and 110.2 ms later. Cold Contacts p95 was 328.8 ms later. Update timings were mixed, root commit counts unchanged, and sampled heap does not establish a leak fix. Phase 6C did not rerun the benchmark.

## Release-blocker matrix

**Verified** means passed in the stated environment, not deployment approval. **Failed** means the required control is missing in current source or configuration, or a check failed; it does not mean disclosure was observed. **Unverified** means the required evidence is missing. No runtime exploitation, production traffic or real private data was used.

| Control | Status | Evidence or release action |
| --- | --- | --- |
| Fresh roles, signup and admin provisioning | **Verified** | Disposable app/SQL: operator defaults, three disabled-signup cases, enabled operator signup and explicit admin provisioning. [Account evidence](phase-6c/account-after.txt). |
| Settings and key-scoped API token | **Verified** | Disposable app: REST denials, allowlisted administrator synchronization, persistence, no private setting events, key-scoped lookup. [Evidence](phase-6c/settings.txt). |
| Signing-key checks, origin checks and refresh headers | **Verified** | Compiled loopback app in test and production modes; covers renewal, clearing, reconnect and expiry at handshake. [Evidence](phase-6c/session-after.txt). |
| Maintenance and accepted reliability comparator | **Verified** | Two maintenance runs × seven exact matches; candidate 12/12 journeys and 14 focused checks. [Comparator](phase-6c/candidate/comparison.json). |
| Connection and send workflows, offline media, same-queue delivery | **Verified** | Browser fixtures, mocked dependencies or disposable backend as indicated. [Integration scope](57-LAWET-PHASE-6C-INTEGRATION.md#6c3-connections-messages-and-media). |
| Local SQL restore and artifact switch | **Verified** | 13 restored table checksums; approved deep-link HTML and 13 asset digests before and after the switch. [Recovery scope](57-LAWET-PHASE-6C-INTEGRATION.md#6c4-deployment-and-recovery). |
| Revocation after logout, password or role change, and active socket expiry | **Failed** | Logout only clears the cookie; password and role updates do not advance `tokenVersion`. Issued access tokens and active sockets may retain old roles. Define concurrent-session and revocation policy before changing invalidation. |
| Ticket and message REST authorization | **Failed** | Server-side per-action scope is incomplete for list variants, direct objects, sends and pre-upload checks. Approve rules across ownership, queues and statuses. |
| User directory and account-detail authorization | **Failed** | Authenticated callers can read email and assignments without a narrower role or self check. Preserve the transfer lookup with minimal fields; define self/admin detail access. |
| Ticket rooms, broadcasts and notification isolation | **Failed** | Server accepts client room names; publications include message/contact data for shared audiences. Scope subscription and publication, not just one. |
| Queue and WhatsApp management authorization | **Failed** | Queue mutations lack the admin check; connection/session endpoints and broadcasts need role checks and field minimization. No QR or session disclosure was tested. |
| Private media access | **Failed** | `/public` is outside bearer/ticket authorization. Verify protected reads and authorized recovery/download policy. |
| Compose database and Baileys state configuration | **Failed** | Current defaults use database root, a password fallback and published ports; the legacy auth mount does not persist Baileys state. |
| Default Compose session transport | **Failed** | The production image issues `Secure` refresh cookies, but Compose defaults to HTTP. These defaults cannot establish a persistent browser session on a non-local HTTP host. Require explicit same-site HTTPS frontend and API URLs. |
| Fresh Settings provisioning | **Failed** | The documented seed provisions signup only, omitting out-of-hours, business hours, time-zone and API token records. Restore non-secret defaults and define explicit integration-token provisioning. |
| Deployed signup, legacy administrator audit and Settings | **Unverified** | Keep signup closed. Audit existing accounts and Settings, retire legacy credentials, and verify deployed containment and API token lookup. |
| Deployed HTTPS/WSS and session transport | **Unverified** | Verify same-site HTTPS, effective issue/renew/clear in a browser, allowed origin, redacted logs, direct route loads and runtime `window.ENV`. |
| Live WhatsApp, media and external integrations | **Unverified** | No real pairing, persisted state after restart, delivery/ACK, authenticated upload or live bot handoff. Require an owner-approved contract where applicable. |
| Multi-operator isolation and contention | **Unverified** | Same-queue positive delivery is not evidence of cross-queue denial, reassignment, or workload behavior. |
| Production recovery and rollback | **Unverified** | Rehearse target release fallback, safe schema/auth rollback, encrypted backups, media/Baileys restore, retention and recovery objectives. Frontend rollback cannot undo a sent mutation. |
| Physical phones/tablets, software keyboards and assistive technology | **Unverified** | Browser viewport, zoom and keyboard checks only. |
| Independent static code review | **Verified** | Retry completed after the first reviewer exhausted provider retries. It found two regressions, both retained as **Failed** above, along with the pre-existing account authorization and revocation gaps. [Review scope and limits](56-LAWET-PHASE-6C-SECURITY.md#independent-review). |

## Decisions

- **Phase 6C human review:** submit the evidence and open blockers for disposition. The independent static review is complete; it did not approve the candidate.
- **Start Phase 6D:** no-go without recorded human approval and disposition of the 6C findings. Phase 6D has not started.
- **Production rollout:** no-go. The failed authorization, session and configuration controls and missing deployment/integration evidence above remain release blockers.
