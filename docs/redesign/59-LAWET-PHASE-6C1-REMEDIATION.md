# Lawet Phase 6C.1 remediation

**Phase 6C.1 local sign-off: both independent tracks passed on the same final dirty candidate. Phase 6D and production remain no-go.** [56: Security](56-LAWET-PHASE-6C-SECURITY.md), [57: Integration](57-LAWET-PHASE-6C-INTEGRATION.md), and [58: Readiness](58-LAWET-PHASE-6C-READINESS.md) retain the original audit.

## Authorization contract

| Resource | Operator | Administrator |
| --- | --- | --- |
| Open | Read and work own tickets. Unowned legacy Open is not operator intake. | Read and manage across scope; status-only Resolve retains owner or null. |
| Pending | Read own assigned tickets and unowned tickets in member queues or queue-less intake. Claim for self; queued claim requires current membership. | Read and assign across queues; validate destinations. |
| Resolved | Read member-queue archives and own queue-less archives. Reopen by claiming for self. Viewing an archive does not mark it read. | Read and manage archives across scope. |
| Handoff and Return | Return and recipient-free queue handoff create unassigned Pending. The initial queue assignment of an owned queue-less Open ticket keeps its owner. Explicit recipient needs destination membership. Cannot move a ticket to another WhatsApp connection. | Can move connections and assign eligible recipients. |
| Transcript, read receipts and media | Read only in current ticket scope. Work only on own Open. Operator delete is outbound messages only. | Hard delete and media repair are admin-only. |
| Live ticket events | Same visibility policy as REST. Scope loss carries only ticket ID. Notification subscribers receive archive ID, queue ID and label/color, and unread count; full archive updates go only to authorized archive or chat subscribers. | Same delivery format, with administrator scope. |
| Directory, queues, metrics and connections | Own account and allowed projections. Connection status only for relevant connections. No Settings, pairing, or connection management. | Settings synchronization uses an allowlist. QR and pairing actions are scoped to the requesting administrator **account**, not one browser session. |

The frozen maintenance fixture closes synthetic unowned Open ticket 104. In production an operator cannot list or close such a ticket. The fixture is a historical client-policy test, not an authorization oracle. Operator Accept, Resolve and Reopen send the actor ID; Return sends explicit `null`.

## Sessions and infrastructure

- `BrowserSession` persists revocation and refresh rotation. Only expired access tied to a live session is renewable. Ordinary `403 ERR_NO_PERMISSION` does not trigger refresh or a REST retry. Rotation has one winner; a valid signed loser gets `409 ERR_REFRESH_ROTATED` and no cookies. A signed unexpired rotated cookie can still log out its own session. Logout does not revoke a different browser session.
- The browser binds workspace identity to session ID and fences delayed responses by session and token. Web Locks serialize across cooperating tabs; the fallback queue serializes only within a tab. Socket expiry can adopt a newer token or retry a transient failure once. Socket revocation is local to the backend process; already admitted requests and media streams are not cancelled.
- Compose requires two TLS hostnames/certificates, strict SNI, a migration gate, separate runtime DML and migration DDL roles, and an internal SQL network unreachable from the frontend proxy. Media and Baileys state use durable private volumes. Strict mapping refuses unmapped auth startup/reset; do not infer or adopt old state. Local teardown without confirmed remote unlink returns `502 ERR_WHATSAPP_REMOTE_UNLINK_UNCONFIRMED`.
- Migration `20261212000100` creates browser sessions; `20261212000200` fills seven missing nonsecret settings without overwriting values or timestamps. Its rollback is nondestructive. Obsolete Settings seeds were removed. No integration token is provisioned by default. The [README](../../README.md) documents administrator-only provisioning and rotation.

## Evidence roots

Paths below are absolute on the verification workstation. The build and reports stay outside `frontend/`. The starting source was the human-approved dirty worktree (88 modified files and 21 untracked entries); commit `a60d3d1477574404fb3c1df056cf2f19b6e46d15` alone is not its identity.

| Evidence | Absolute root | What it proves |
| --- | --- | --- |
| Accepted baseline | `C:/Users/DUKCAPIL/AppData/Local/Temp/tmp.aZwvJWHhKQ` | Node 24.13.0; Vitest 3/3; build; exact first maintenance; all 13 JS/CSS names, HTML linkage, raw/gzip sizes and SHA-256 match the approved Phase 6B artifact. |
| A checkpoint | `C:/Users/DUKCAPIL/AppData/Local/Temp/tmp.KxbzUe8HT6` | First maintenance 7/7, Jest 51/51, nine scope groups, Inbox and Conversation captures. |
| B checkpoint | `C:/Users/DUKCAPIL/AppData/Local/Temp/tmp.XnloSOZB5X` | B SPA and exact first maintenance. Earlier native media evidence is `C:/Users/DUKCAPIL/AppData/Local/Temp/tmp.qgyPa2TVrz/native/native-private-media.json`. |
| C rehearsal | `C:/Users/DUKCAPIL/AppData/Local/Temp/tmp.hpZ0mffWhd` | TLS/restart/restore with B SPA; separate `official-build` extracted from the C frontend image passed first maintenance only. Neither is the corrected SPA. |
| Corrected backend | `C:/Users/DUKCAPIL/AppData/Local/Temp/tmp.bJClY5L0j0` | External TypeScript compile, corrected checks and focused Jest; `dist` is outside the worktree. |
| Rejected final attempt | `C:/Users/DUKCAPIL/AppData/Local/Temp/tmp.kiXgfdoh9n` | Exact first maintenance, then 12/12 with 118 REST and **107** socket events. Strict comparator rejected the shared socket multiset. |
| Earlier corrected SPA | `C:/Users/DUKCAPIL/AppData/Local/Temp/tmp.NmRCSaqT77` | `build`, `build.log`, `entry-assets.json`, `maintenance.json`, `comparison.json`, suite logs and native screenshots. Predates the four scope re-review corrections. |
| Scope re-review candidate | `C:/Users/DUKCAPIL/AppData/Local/Temp/tmp.2Sqqm5JGD7` | Fresh SPA `build`, external backend `final-dist`, first `maintenance.json`, asset hashes in `entry-assets.json`, browser replay and disposable SQL evidence. |
| Approved pre-P2 baseline | `C:/Users/DUKCAPIL/AppData/Local/Temp/lawet-59-before-BV7INN` | Pre-edit `build`, `source-head.txt` and `source-status.txt` (156 modified, seven deleted, 34 untracked). Exact first maintenance, baseline browser replay in `gate.log`, and the original Search failure in `inbox-p2-exact-before.log`. |
| Rejected P2 candidate | `C:/Users/DUKCAPIL/AppData/Local/Temp/lawet-59-after-vnZACu` | First maintenance failed with `fetch failed`; no ordinary suites ran before that stop. A separate diagnostic retry matched 7/7. Focused Inbox then passed the row-state checks but changed both historical Search retention flags to `false`. No full replay pass. |
| Rejected retention-preserving candidate | `C:/Users/DUKCAPIL/AppData/Local/Temp/lawet-59-final-ho5jJc` | First maintenance 7/7; strict reliability, refinement and Shell passed. `replay-gate.log` stopped at Inbox on two Search GETs in the one-request window. A focused rerun on the same build settled the initial unfiltered Search request before typing: one held-window GET, but queue restoration failed (`inbox-queue-return-before.log`). |
| Final P2 candidate | `C:/Users/DUKCAPIL/AppData/Local/Temp/lawet-59-candidate-LHctra` | Fresh `build`, `entry-assets.json`, first `maintenance.json`, `maintenance-exact.log`, complete `replay-gate.log`, suite reports and native captures. |
| Archive tie-breaker SQL | `C:/Users/DUKCAPIL/AppData/Local/Temp/tmp.2VDYoi3qGX` | `scope-before.log`, `scope-after.log`, `compile-final.log`, `jest.log` and `sql-cleanup.log`. Disposable loopback MariaDB; no native browser against this backend. |
| Reconciled SPA and intermediate backend | `C:/Users/DUKCAPIL/AppData/Local/Temp/lawet-59-signoff-Gt8k81` | Reused SPA `build`, first maintenance and scoped browser checks. `dist` is the intermediate backend that both independent tracks rejected. Native session used the preceding backend. |
| Final sign-off | `C:/Users/DUKCAPIL/AppData/Local/Temp/lawet-59-lifecycle-OyOgQh` | Exact source and artifact manifests, external `dist`, focused Jest, red/green HTTP maintenance checks and 12 disposable SQL groups. |

## Candidate browser gate

| Check | Result and evidence under earlier corrected SPA root |
| --- | --- |
| Build and first browser check | Vitest 3/3 (two files); production Vite build. `maintenance-exact.log`: entire report matched all seven frozen references after removing only `browser`. Closed 101 then 104; retained 102, 103, 105 and 106; no layout-only traffic. |
| Reliability and refinement | `comparison.json`: 12/12, 118 REST, 101 Socket.IO; ordered traces match the reliability contract. Only the four historical premature-read omissions, approved retained failed draft and documented scroll allowance apply. `refinement/measurements.json`: 14/14. |
| Workspace | Shell passed; Inbox 15 and Conversation 19 original PNGs with scoped fixtures. Composer both roles and Inspector passed. Submit 15/15, scroll 19/19, visual 12/12. |
| Auth | 28 viewport cases and 12 redacted calls. `auth-exact.log`: full `cases`, `attempts` and `session` match both 5A and 6B after just two named changes: pending Login Enter `1 → 0` at the checkpoint (Web Locks defer the duplicate); two leading unauthenticated refresh `401` calls are absent. |
| Management | Checkpoints 1 and 2 passed. Checkpoint 2 scoped replay added delayed list/status reconciliation. Historical checkpoint 3 stopped on expected two denials versus one; `management-3-scoped` requires exactly one denial and only the successful restoration refresh. Management visual scoped run passed with 64 native captures. |
| Independent browser surfaces | Dashboard (four sessions, 15 geometry samples), localization (seven precedence cases), route loading and mobile notices (12/12) passed on the corrected SPA. |

The 107-event attempt emitted three extra leave/join pairs on the same socket during operator queue-filter/expiry recovery: notification, Open and Pending. `NotificationsPopOver` and `TicketsList` now depend on the scalar identity fields they use rather than the refreshed `user` object. The corrected artifact returned to 101 without changing the shared fixture, maintenance driver, frozen references or comparator.

### Scope re-review candidate replay

| Check | Result and evidence in the scope re-review root |
| --- | --- |
| Build and first maintenance | Vitest 3/3; production build. `maintenance-exact.log`: 7/7 full-report matches, excluding only top-level `browser`. Same close order, retained tickets and empty noise fields as above. |
| Reliability and workspace | `comparison.json`: 12/12, 118 REST, 101 Socket.IO. Refinement 14/14; Shell, scoped Inbox (15 PNGs), scoped Conversation (19 PNGs), Composer and Inspector passed. Submit 15/15, scroll 19/19, visual 12/12. |
| Auth | 28 viewport cases, 12 redacted calls. `auth-exact.log` matches the earlier corrected artifact's `cases`, `attempts`, and `session`; the two frozen-report exceptions above are unchanged. The first comparison used the wrong filename; the Auth driver passed and replay resumed from the comparison without a rebuild. |
| Management and other surfaces | Management 1–3, scoped Management Visual (64 PNGs), Dashboard, localization, route loading and mobile notices (12/12) passed. |
| Compiled app and native browser | `media-native.log`: 11 groups, including cookie-only image/audio/video, document download, byte ranges and denial after handoff. `session-native.log`: four groups; `session-native/session-tabs.json`: seven two-tab checks. This run does not add evidence of prompt disconnect or previous-login revocation on account replacement. |

### Final P2 replay

Both builds used Node `v24.13.0` and local Edge `158.0.4370.61` with `PARITY_MOTION=no-preference`, separate external output roots and synthetic fixtures. The baseline was built from the approved dirty worktree before these corrections, not from `HEAD` alone. Both builds ran threshold maintenance first, then ordinary journeys with `REACT_APP_HOURS_CLOSE_TICKETS_AUTO=0`.

| Check | Observed result on both builds unless noted |
| --- | --- |
| Build and first maintenance | Vitest 3/3 in two files; production builds passed. Both `maintenance-exact.log` files show 7/7 full-report matches after removing only top-level `browser`. At fixed `13:00Z`, cutoff `12:00Z`, closed 101 then 104 with `userId: 21` then `null`; retained 102, 103, 105 and 106. Both `layoutOnly` event lists and `unexpected` were empty. |
| Strict reliability and refinement | `comparison.json`: 12/12, 118 REST and 101 Socket.IO events; ordered scenario traces match under `--lawet-reliability`. Only the established premature-read, failed-draft and scroll allowances apply. Refinement 14/14. |
| Workspace | Shell 17 native PNGs; Inbox 15 and scoped Conversation 19; Composer both roles and Inspector passed. Submit 15/15, scroll 19/19, visual 12/12. The shared Inbox checks and compared event multisets match the pre-edit replay (27 REST, 29 Socket.IO; candidate `inbox-exact.log`). Both Search retention flags stayed `true`. The new scoped Inbox cases ran on the candidate, separately from the shared trace. |
| Auth | 28 viewport cases and 12 redacted calls. Both `auth-exact.log` files match 5A and 6B `cases`, `attempts` and `session` with only the two approved exceptions above, and match the previous scope re-review candidate exactly. |
| Management and other surfaces | Scoped Management checkpoints 1–3 passed 4/5/4 journeys; scoped Management Visual 64 PNGs across three sessions. Dashboard four sessions and 15 geometry samples; localization seven precedence cases; route loading and mobile notices 12/12 passed. |

### Linked assets

`entry-assets.json` records all 13 emitted JS/CSS assets, including 11 not directly linked by `index.html`. Byte counts below use raw files and Node's default `gzipSync`.

| Artifact and HTML link | Raw bytes | Gzip bytes | SHA-256 |
| --- | ---: | ---: | --- |
| Phase 6B `static/index-D_YSJ3ck.js` | 1752140 | 441171 | `cd7daa62cf61a42df63b3036c2ca342775eca9cd8cc3aa224bc264b6bdf6f802` |
| Phase 6B and corrected `static/index-K4Ut7HWN.css` | 14821 | 3089 | `965069f93bd4f2ed9aa45a1196cc4e9e78c8ea453741019c617bcea4712f4c7a` |
| Earlier corrected `static/index-DVPHyp96.js` | 1754140 | 442120 | `5043d59830dd727f5852342c544a433b7d4cfd61d33108e760a79dd615c71af2` |
| Scope re-review `static/index-0f8-4e1U.js` | 1754562 | 442226 | `2c2b5ae2b81602d4200300acd494273f62aa880d38b561ebe45ab6411ff53999` |
| Approved pre-P2 baseline `static/index-iqER5nKO.js` | 1754523 | 442219 | `4c9995c7073e4c30d0655e8dc474b39507dd1b507eb004201ef1fbc02a9e2b27` |
| Final P2 candidate `static/index-Ckf8QT6i.js` | 1755348 | 442558 | `119f5a92a1153c1aea377dc5a084c21d4d154320fc3076ea0ace3f7a86089f4f` |

The scope re-review entry adds 2,422 raw and 1,055 gzip bytes over 6B. The final P2 entry adds 825 raw and 339 gzip bytes over the approved pre-P2 baseline. Both link the unchanged CSS above. The route-loading check, not bundle size, verifies the preserved chunk boundary.

## Review disposition and defensive checks

| Prior independent finding | Correction and evidence |
| --- | --- |
| Claims/handoffs against stale membership; account and queue deletion lock order | Lock destination resources and involved users before contact/ticket, and read current membership under that order. Deletion normalizes owned Open tickets to unassigned Pending; queue deletion emits scoped transitions after commit. `ticket-scope-after.log` covers concurrent user/queue changes and handoffs. |
| Queue-less archive reopen failed; inbound reuse left old archive room stale | `archive-named-before.log` records `ERR_NO_PERMISSION`. `ticket-scope-after.log` verifies reopen, inbound archive reuse with previous-scope delivery, and queue deletion. |
| Notification subscribers received full Closed objects; recipient-free handoff retained owner | Metadata-only archive signal and scoped changes; the scope log checks these payloads and Pending transitions. Search reconciliation was corrected separately below. |
| Cross-account workspace retention, failed socket recovery, fallback refresh loser clearing state | Key the private workspace by session, fence stale responses, bound recovery, distinguish nonce conflict from revocation. `session-after.log` covers one HTTP winner and scoped expiry/logout/revocation. Earlier logout ordering failure: `C:/Users/DUKCAPIL/AppData/Local/Temp/tmp.NSMhQsneTZ/session.log`. |
| Shutdown did not drain accepted auth writes | `shutdown-before.log` records the missing shutdown entry point. Corrected test drains accepted writes, refuses queued work with 503 and performs no remote logout or later save. HTTP shutdown window 50 seconds; Compose stop grace 60 seconds. |
| Default token / destructive old seeds; missing fallback avatar | `settings-after.log`: missing/current/rotated token and allowlisted events. `account-after.log`: default operator, explicit admin, signup denied for absent/disabled/unknown values. `ticket-scope-after.log`: fixed PNG independent of a colliding file in private storage. |
| Role initialization and proxy/SQL topology | `compose-corrected.log`: invalid syntax and identical roles rejected; invalid first boot left volume empty; corrected retry initialized both roles on the same volume. This checks corrected initializer and topology, not final image deployment. |
| Proxy access log retained query credentials | `proxy-redaction-before.log` and `proxy-redaction-after.log` in C root: synthetic marker present in the stock log and absent from corrected HTTPS vhost logs for 200/403. Query bearer still exists at transport level. |

Corrected focused Jest: **10 suites, 62/62** in `jest-corrected-targeted.log`. Broader attempts including legacy User tests failed in `ShowUserService` setup/teardown at `database.truncate` / `Message.truncate` (`jest-after.log`, `jest-serial-after.log`). This is not a full backend suite pass. Ticket scope, session, Settings and account reports use disposable SQL with synthetic records. No live WhatsApp, QR content or external integration was exercised.

`media-native.log` passed all ten scope groups including the native Chromium check on the corrected SPA. `media-native/native-private-media.json` verifies authenticated image/audio/video rendering, document download, cookie-only requests and byte ranges, and denial after handoff. This run uses the corrected compiled app and synthetic records; the earlier B media result is separate.

`session-native-heartbeat.log` passed all four groups with the corrected SPA and compiled app. `session-native-heartbeat/session-tabs.json` records seven two-tab checks, including one refresh under Web Locks, transient recovery (`503 → 200`), a no-Web-Locks conflict (`409` without cookies while the winner was held), and an account switch with an already visible private transcript. The replacement account received `404` and the old transcript disappeared; releasing the stale expiry response did not refresh the replacement session. Two earlier attempts timed out waiting for the old sockets (`session-native-current.log`, `session-native-closure.log`). Two old server-side sockets were still present after the workspace switched; they closed within one configured heartbeat interval plus timeout (with 2 s test margin). This is **bounded cleanup, not prompt server-side disconnect or revocation of the old browser session on replacement**. Explicit logout did close the replacement sockets. `session-native-setup-failed.log`, `session-native.log` and `session-native-wide.log` retain the earlier failed fixture and browser attempts.

### Independent re-review

- The original four reviews held the gate; corrections and retained checks are listed above. `TicketCorrectionReview` and `SessionInfraCorrectionReview` ended with provider errors (503/429), not verdicts.
- `ScopeGateReview` completed a static review with four P2 findings. The corrections and local verification are below. That review predates the corrections.
- `ScopeCorrectionReview` confirmed the actor/recipient order, locked connection recheck, preserved archive age and narrow archive payload, but **held ticket-scope sign-off** on the three P2 findings below. Local correction and verification do not change that verdict.
- `SearchCorrectionReview` found two additional orderings in an intermediate Search correction: a superseded request could finish before passive cleanup, and an authorized queue return could not undo a pending-page queue eviction. The final candidate handles both. The focused review was not independent ticket-scope sign-off on the final candidate.
- `SessionInfraGateReview` ended with a provider error after raising a shutdown quiescence concern, without a completed verdict. The shutdown test covers accepted auth-file writes and queued startups. It does not establish that all in-flight WhatsApp event handlers have finished when the transport closes. No live shutdown test was attempted.

### Scope re-review corrections

| P2 finding | Disposition and evidence in the scope re-review root |
| --- | --- |
| Creation checked the proposed recipient and duplicates before actor policy | Authorize the actor before recipient or duplicate lookup and again immediately after account locks. `scope-final.log` verifies operator `403`, missing admin assignee `400`, and that both caller sessions still work. |
| Creation could write against a connection superseded while waiting on account locks | Re-resolve the effective connection in the same transaction and reject a mismatch before contact/ticket work. Keep Queue → WhatsApp → sorted accounts → contact/ticket order. `scope-final.log` verifies a committed reassignment yields `409` and no stale write. |
| Deleting an owner made old archives eligible for reuse | Clear the closed ticket owner without updating its timestamp. `scope-before-archive-named.log` failed on archive age; `scope-final.log` verifies the timestamp, manual and inbound non-reuse, and that owned Open still becomes unassigned Pending. |
| Search left loaded rows stale after archive | Update existing matching rows in place from scoped metadata, evict filter and scope losses, and never insert an unseen archive or refetch. `inbox-before-named.log` failed on the stale row. Scoped Inbox checks status, queue, Accept removal and eviction; `scope-final.log` checks that notification events exclude the full archive and scope loss is ID-only. |

`compile-final.log` and `jest-scope-final.log`: external compile and **20/20 tests in four affected suites**. `scope-final.log`: ten defensive groups on fresh loopback SQL migrated through `20261212000200`. Earlier fixture setup failures remain in the evidence root. `sql-cleanup.log` records stopping only the labeled scope-review SQL container and deleting its synthetic environment file. The fixture volume was retained.

### Remaining P2 corrections

| Finding held by `ScopeCorrectionReview` | Local correction and evidence |
| --- | --- |
| A loaded Search row stayed stale after reopen | Apply authorized Open/Pending updates to existing rows. `inbox-p2-exact-before.log` recorded `reopenVisible: false`; final `inbox/measurements.json` records the reopened preview and Accept action without a refetch or socket-only insertion. |
| A delayed Search page could overwrite archive metadata or resurrect a row after scope or queue loss | Apply scoped archive metadata and evictions to the pending snapshot before merging it. A later authorized move back into the filter can restore a REST match, but does not insert a row by itself. Invalidate superseded Search pages at commit, including pagination updates. The exact held-page baseline failed archive, scope and queue checks; the final candidate passed all three, queue re-entry and superseded response checks, with one held-window GET. Previously loaded Search rows retain the accepted behavior across terms. |
| Inbound and manual archive reuse chose different archives at equal timestamps | Both paths order by `updatedAt DESC, id DESC`. The active lookup and reopen window did not change. `scope-before.log` failed the inbound higher-ID assertion; `scope-after.log` passed both paths. Manual reopen assigned the higher ID to the operator; inbound reuse returned it to unassigned Pending. The lower archive kept its routing and unread state. |

The SQL run compiled the backend externally, then passed 11 ticket-scope groups on fresh `127.0.0.1:13306` MariaDB migrated through `20261212000200`; focused Jest passed 16/16 across `FindOrCreateTicketService` and `baileysMessageListener`. `sql-cleanup.log` records removal of the labeled container, tmpfs and synthetic environment file. This run adds no native browser proof against the compiled backend, TLS, deployment, or live WhatsApp evidence.

## Isolated TLS, persistence and rollback

- `browser-tls.log` and `browser-tls-after-restart.log`: compiled Express/Socket.IO with the **B SPA** via trusted loopback HTTPS on port 18443. Verified Secure, HttpOnly, SameSite=Lax cookies on the API host, secure context/Web Locks, WSS 101/reconnect, refresh/logout, direct routes, runtime frontend environment and unrelated-Origin rejection.
- `settings-c.log`: seven missing defaults filled, existing values/timestamps preserved, no token row, runtime DDL and neighbor schema denied; targeted seed repeat/undo nondestructive. The pre-correction fresh install in `C:/Users/DUKCAPIL/AppData/Local/Temp/tmp.kTISZKiKIf` had 0/7 settings, HTTP, root runtime, published SQL and no mapped auth volume.
- `auth-volume.log`, `auth-strict.log`, `media-sql-restart.log`, `restore-c.log`, `auth-lock.log`: mapped private state persisted, unmapped operations returned 409, synthetic logical SQL and private media/auth restored with matching checksums and restricted permissions. `official-backend-lock.log` checks only shared-volume `flock` overlap rejection and release. It is not a multi-deployment lease.
- `rollback-c.log` verifies an older artifact can serve a deep link. It does not verify authenticated backwards compatibility or undo committed mutations. `cleanup.log` records the stopped labeled TLS rehearsal services and deletion of two synthetic leaf keys and three fixture backups. `disposable-sql-cleanup.log` records stopping the separately identified loopback SQL fixture after the final security checks; its volume was retained. Redacted evidence remains.

## Final sign-off evidence

The 359-path manifest records raw SHA-256 for tracked and nonignored untracked paths under `backend`, `frontend` and `.docker`, plus `docker-compose.yaml`, `README.md` and `.gitignore`. Entries use sorted paths with LF and record tracked deletions as `deleted`. Base commit: `a60d3d1477574404fb3c1df056cf2f19b6e46d15`. This report is outside that inventory. The older 342-path digest `d056d60cfd29d33d565ca7349c2c146344a121184939c0b78becd6a2fddcd930` used a smaller inventory and does not identify the 357-path review subject.

| Subject | Paths | SHA-256 |
| --- | ---: | --- |
| Final dirty worktree (`candidate-source.sha256`) | 359 | `6c58a4011fc4eb7f16a9c6863d45ea289d3de1f361e545ebd26845908176174e` |
| Final frontend inventory (`frontend-source.sha256`) | 150 | `fd926d96ae1181e1edb2cb8a636c4e049fac0d112e1412bbba9a3cf890b3a579` |
| Reused SPA (`spa-tree.sha256`) | 24 | `df75152390282bebbcd954f777fbf853def64b566378c9d69f1b7b3a8852115d` |
| Final external backend (`backend-tree.sha256`) | 183 | `3404f4833eb2e5481d58f7b3420e6f91d70a485c14a31414e54b70a74bd15643` |

The SPA was built from frontend inventory `f3c35a29d742256a23ab26eaaacdff452f7b5421a6556a931984e771bf8af28d`. The only frontend change since that build is `frontend/parity/ticket-scope-security.cjs`, a standalone verification driver, not a build input. `frontend-source-diff.log` lists that change and `spa-tree-diff.log` is empty. The intermediate compiled backend `7e5b024b9920b6e30c424a988bf57214906ac76a14bba80290f706795093da38` differs from the final backend in the compiled pairing spec, lifecycle module and ticket update service. The source and tree manifests and `identities.log` are in the final sign-off root.

| SPA linkage from `entry-assets.json` | Raw bytes | Gzip bytes | SHA-256 |
| --- | ---: | ---: | --- |
| `static/index-B1WJeTX-.js` | 1,755,653 | 442,704 | `bed568ebff1e995ad6df30f47fe6b902fc6f7f25d414fd3ff9ed98548956348a` |
| `static/index-K4Ut7HWN.css` | 14,821 | 3,089 | `965069f93bd4f2ed9aa45a1196cc4e9e78c8ea453741019c617bcea4712f4c7a` |

`entry-assets.json` SHA-256: `42f94e17af40e710555779049969303e89d0e4cc79927ac41006cf31d8740115`.

### Earlier independent failures

| Reviewed dirty source SHA-256 | Ticket track | Session/infrastructure track |
| --- | --- | --- |
| `8a1efc6080bcbb3f0e2b4482239d5f24fce5a16ceeac570cb19bcd85f9cfc611` (357 paths) | **FAIL**, `TicketFinalReview`: delayed Inbox and unread snapshots could restore evicted rows. | **FAIL**, `SessionInfraFinalReview`: shutdown did not drain admitted persistence; a delayed Open snapshot could start maintenance under a replacement session; local teardown did not establish remote unlink; the initializer was ignored. |
| `569094e94daae3d042b1b2834af46b67f08553dc05cbc7cf9413a99fe8bcca3d` (359 paths) | **FAIL**, `TicketSignoffReview`: a maintenance close with unchanged owner and queue could return 400 after removal of the owner’s queue membership. | **FAIL**, `SessionInfraSignoffReview`: per-connection retirement and reconnect did not drain admitted writes; a stalled version lookup could hold the graceful shutdown barrier. |

The final maintenance close compares the submitted owner and queue to the locked ticket. It retains an unchanged owner without rechecking queue membership; a real owner or queue change still validates the recipient. `scope-before-maintenance.log` records the old backend's HTTP 400. `scope-after.log` records HTTP 200 with the original owner and queue, rejects both real changes with 400, and passes 12 disposable SQL groups. The owner-retention check complements, rather than replaces, the browser payload gate.

Direct Jest passed 55/55 tests in four suites (`jest.log`), including held message persistence during explicit replacement and natural reconnect, active and retiring socket drain with a stalled startup lookup, and confirmed and unconfirmed unlink. Retirement fences new event/auth work and interrupts optional transport waits before draining admitted writes. Process shutdown does not remotely unlink. Unconfirmed unlink returns 502 after local teardown; a known never-paired QR can be cancelled locally. These are synthetic transport checks, not proof of live WhatsApp behavior.

The final backend compiled to external `dist`. `migrate.log` records explicit external migrations through `20261212000200`. `sql-cleanup.log` records the stopped labeled MariaDB container (`running=false`); its disposable environment file was deleted. `.docker/init-roles.sh` (SHA-256 `cf3c639845b0bdf8dbce875d881a307351855e3e1fad07d50a9be7f1a6bd63e2`) passed shell syntax and is the only nonignored untracked root `.docker/` entry. Its grants are unchanged. It is still untracked: a Git-only package must explicitly include it at the Compose mount path.

### Reused SPA evidence and pair limits

| Check | Result in `lawet-59-signoff-Gt8k81` |
| --- | --- |
| Build and first browser check | Node 24.13.0; Vitest 3/3 in two files; production build. On local Edge with `PARITY_MOTION=no-preference`, maintenance was the first browser suite. `maintenance-exact.log` matched all seven frozen reports after removing only top-level `browser`. At `2025-01-15T13:00:00.000Z` (cutoff `2025-01-15T12:00:00.000Z`, strictly older), it closed 101 then 104 with owner 21 then explicit null, retained 102, 103, 105 and 106, and recorded no layout-only REST/socket or unexpected traffic. Legacy 104 is a client-policy fixture, not a server authorization precedent. |
| Stale success | `snapshots-before.log` on the preceding SPA restored an evicted Open row and sent two PUTs after session replacement. `snapshots.log` on this SPA confirms both Open and unread stay evicted and a replaced session issues no maintenance PUT. The scope-loss case covers both panes in the amended run; the old log directly shows the Open failure. |
| Inbox and reliability | Scoped Inbox passed with 15 PNGs and the same focused checks and exact 35 REST / 56 Socket.IO event multisets as the preceding SPA. Strict Phase 2 replay passed 12/12, 118 REST / 101 Socket.IO with ordered scenario traces matched. Refinement passed 14/14. |
| Auth and Dashboard | Auth passed 28 viewport cases and 12 redacted calls. `cases`, `attempts` and `session` match 5A and 6B with only the two exceptions above and match the preceding SPA exactly. Dashboard passed four sessions and 15 geometry samples. |
| Native session | `session-native.log` passed four origin/WSS, refresh/logout, native two-tab and account-wide revocation groups. `session-native/session-tabs.json` has seven checks. This SPA ran with the **preceding** compiled backend `cf1fc014910f7780a9f66e7e26d1d08ad4384f1b6281c93086da539522e73c7f`, not the final backend. `backend-tree-diff.log` in this root compares that backend with the intermediate build, before retirement and maintenance corrections. |

Native session results do not establish immediate revocation of the previous login or immediate socket closure on account replacement. Web Locks cover cooperating tabs, socket revocation is process-local, and already admitted REST writes and media streams are not cancelled. Earlier native media, TLS, restore and rollback rehearsals used other pairs. The final backend's synthetic SQL and Jest results do not turn these older runs into exact-pair browser or deployment evidence.

## Readiness matrix

| Gate | Decision | Scope |
| --- | --- | --- |
| Local SPA gate | **PASS** | Exact first maintenance, focused snapshots and Inbox, strict reliability, refinement, Auth and Dashboard on the reused SPA. Other browser coverage above remains historical. |
| Local final backend | **PASS** | External TypeScript compile, 55/55 focused Jest tests and 12/12 disposable SQL groups. Not a full backend suite. |
| Independent ticket track | **PASS** | `TicketSignoffReview` on the 359-path final digest above: unchanged-owner retention, actual reassignment checks, and carried-forward authorization, scope, concurrency and archive evidence. |
| Independent session/infrastructure track | **PASS** | `SessionInfraSignoffReview` on the same digest: per-connection drain, stalled startup cancellation and preserved unlink, session and infrastructure controls. |
| Exact-pair native browser and deployment | **Not verified** | Native session and media, target TLS/WSS, restore and authenticated rollback do not use or establish the exact final image pair. |
| Phase 6D | **NO-GO** | Not authorized or started. |
| Production | **NO-GO** | Release blockers below remain open. |

## Reproduce

Use [the regression gate](REGRESSION-GATE.md), Node 24, local Chromium or Edge, the accepted dirty source, and separate absolute output roots. Set `PARITY_MOTION=no-preference`. On each fresh SPA artifact, build and run maintenance before any other browser suite:

```bash
(cd frontend && npm test -- --reporter=verbose && NODE_ENV=production npm run build -- --outDir "$build" --bypass-lock)
node frontend/parity/maintenance.mjs "$build" "$out/maintenance.json" --lawet-shell
node - "$out/maintenance.json" <<'NODE'
const assert = require('node:assert/strict'), fs = require('node:fs');
const load = p => { const r = JSON.parse(fs.readFileSync(p)); delete r.browser; return r; };
const actual = load(process.argv[2]);
assert.equal(actual.status, 'pass');
for (const phase of ['phase-1-6', 'phase-2', 'phase-2-6/final', 'phase-3a/validation', 'phase-3b/validation', 'phase-3c/after-validation', 'phase-4/after']) {
  assert.deepStrictEqual(actual, load(`docs/redesign/${phase}/maintenance.json`), phase);
}
NODE
```

On either maintenance failure, retain the absolute build and report paths and stop the artifact's browser sequence. Otherwise set `REACT_APP_HOURS_CLOSE_TICKETS_AUTO=0` and run the [Phase 5A](41-LAWET-PHASE-5A-VALIDATION.md#reproduce) and [Phase 6B](54-LAWET-PHASE-6B-VALIDATION.md#reproduce) commands serially in `after` mode. Use `--lawet-reliability` for the Phase 2 replay/comparison, `after --reliability` for Composer, and Phase 6C.1-specific `--phase-6c1` for Inbox (after the empty third argument), Conversation, Management 2–3 and Management Visual. Keep the historical modes unchanged.

For the final backend checks, use a disposable loopback MariaDB 10.6 server on `127.0.0.1:13306`, a fresh matching `DB_NAME` and `DB_USER` of the form `lawets1_<20 lowercase hex digits>`, `DB_DIALECT=mysql`, `NODE_ENV=test`, empty `SENTRY_DSN` and synthetic secrets. Keep `LAWET_TEST_DIST` absolute and outside the worktree. Compile and migrate the disposable schema explicitly, then run direct Jest and the HTTP/SQL scope driver:

```bash
export NODE_PATH="$PWD/backend/node_modules"
(cd backend && node node_modules/typescript/bin/tsc --outDir "$LAWET_TEST_DIST")
(cd backend && node node_modules/sequelize-cli/lib/sequelize db:migrate --env test \
  --config "$LAWET_TEST_DIST/config/database.js" --migrations-path "$LAWET_TEST_DIST/database/migrations")
(cd backend && node node_modules/jest/bin/jest.js --verbose --coverage=false --runInBand --runTestsByPath \
  src/__tests__/unit/Wbot/{WhatsAppPairing,baileysMessageListener,SaveFailedMediaRecovery}.spec.ts \
  src/__tests__/unit/Ticket/FindOrCreateTicketService.spec.ts)
node frontend/parity/ticket-scope-security.cjs
```

Never run backend `npm test`: its hooks migrate, seed and undo migrations. Verify the fixture label before stopping its container and remove the disposable environment file. After the SPA maintenance gate, `node frontend/parity/ticket-snapshots.mjs "$build"` runs the two focused stale-response cases. The driver enables threshold closing only in its session-replacement case.

## Release blockers

| Blocker | Status |
| --- | --- |
| Socket credential transport | **Open.** WebSocket upgrade URLs still carry an access bearer. Corrected Nginx logging contains the audited access-log path only. Changing handshake auth requires separately scoped fixture work; do not edit the shared maintenance fixture to force parity. |
| Corrected deployment | **Unverified.** TLS and restore rehearsed on separate C artifacts. Verify the final image pair, actual hostnames/certificates, monitoring/redaction, runtime env, direct links and authenticated rollback on the target setup. |
| Account replacement and admitted requests | **Evidence limit.** Local session checks do not establish immediate revocation or socket closure for the previous login on account replacement, or cancellation of requests admitted before revocation. |
| Existing accounts, Settings and SQL volumes | **Open.** Audit signup/default and historical bootstrap credentials; keep signup and integration disabled until verified. The fresh-volume initializer is not an existing-volume role/grant migration. |
| Existing Baileys auth and deployment ownership | **Open.** Require explicit mapping, no unattended adoption/reset, protected backups, encrypted retention and agreed recovery objectives. Shared-volume locking does not coordinate multiple deployments. |
| Live WhatsApp and external bot | **Unverified.** Need separately approved pairing, unlink, delivery/receipt, persistence and bot handoff verification with the integration owner. |
| Physical devices and assistive technology | **Unverified.** Browser geometry and keyboard checks do not verify physical keyboards, touch devices, or assistive technology. |

No commit, push, deployment, production approval or Phase 6D work.
