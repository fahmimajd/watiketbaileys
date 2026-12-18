# Lawet Phase 6D.2A: staging deployment package

**HOLD.** Preparation only. The commands below are for the operator after explicit authorization. Target `kbm@192.10.10.7`, dedicated Ubuntu Server, Intel i5-10400, 6 cores, 16 GB RAM. Verify the route and host-key fingerprint out of band: this address is not RFC 1918. Do not touch Whaticket production, publish images, pair a live account, or import production rows, credentials, media or auth state. Staging UAT and migration rehearsal do not authorize production replacement.

## 1. Release custody and transfer

The package includes the byte-for-byte Compose base and initializer, reports 61–62 and shared gates under `evidence/`, the unmodified report 61 manifests, and five pre-exported images in `images/lawet-6d2a-linux-amd64.tar.gz`. `images.tsv` columns: local tag, index, `linux/amd64` manifest, config (SHA-256). The two MariaDB child digests were observed in the export; its index is the frozen report 62 digest. Use the recorded tags only after digest verification, never as authority on their own. The 6C.3 backend also runs migration. 6C.2 is a paired, restricted fallback. No app build or registry is required. The approved source manifest has 359 records and digest `8d1abdde0ce4999dc733431ad502721aa80beceaece26132662e28ee6dd7d2fc`; source is not a deploy input.

The accepted report 61 candidate `evidence/maintenance.json`, verdict `evidence/maintenance-exact.log`, and fallback `evidence/rollback-maintenance.json` are preserved separately. Maintenance ran first for each approved SPA and matched all seven frozen reports after dropping only top-level `browser`. Do not rerun it for this unchanged package. For any new baseline or candidate build, run maintenance first and stop on a mismatch. Keep the staging threshold at `0` for ordinary smoke.

Before transfer, release owner retains the package and frozen originals in controlled storage and signs the package inventory through the organization's approved mechanism. Provide the `SHA256SUMS` digest over an independent trusted channel. Checksums detect changes; they do not establish who authorized a transfer. No signature is supplied by this preparation.

```bash
# From the package root, on the local approved image custodian:
set -euo pipefail
sha256sum -c SHA256SUMS
python3 verify-images.py images/lawet-6d2a-linux-amd64.tar.gz
# Only if a new export is explicitly required, in a separate work directory:
# set -o pipefail; docker image save lawet-61-backend:rc lawet-61-frontend:rc lawet-61-backend:approved-6c2 lawet-61-frontend:approved-6c2 mariadb:10.6 | gzip -1 > images/lawet-6d2a-linux-amd64.tar.gz
# Verify a new export against images.tsv, then regenerate and reapprove the transport checksum.
# After approval: pin the independently verified server host key in known_hosts.
# On the staging console as kbm: umask 077; mkdir "$HOME/lawet-6d2a-incoming"
# On the custodian, from the package root (include the hidden initializer directory):
scp -P 22 -o StrictHostKeyChecking=yes -r .docker docker-compose.yaml staging.yaml rollback.yaml staging.env.example images.tsv verify-images.py README.md fixture-note.txt SHA256SUMS images evidence kbm@192.10.10.7:lawet-6d2a-incoming/
```

Replace port 22 in SCP/SSH if the approved management listener is different. The Ubuntu package repository may need internet or an approved mirror; that is separate from offline application image transfer. Do not pull, build or push any application/MariaDB image. Report links outside the bundled evidence files refer to the original shared repository.

## 2. Bootstrap the approved host

Use console/OOB access for first install; keep it open while testing a second key-auth SSH session. Start with a root shell (`sudo -i`), not a Docker group membership. Check results before proceeding. This runbook uses Ubuntu 24.04 LTS or 26.04 LTS on amd64; stop on another release pending a supported install plan. Do not silently purge packages, overwrite repositories/daemon config, or repurpose an existing stack.

```bash
set -euo pipefail
unset DOCKER_HOST DOCKER_CONTEXT
. /etc/os-release
printf 'OS=%s %s (%s) arch=%s\n' "$ID" "$VERSION_ID" "${VERSION_CODENAME:-unknown}" "$(dpkg --print-architecture)"
test "$ID" = ubuntu
test "$(dpkg --print-architecture)" = amd64
case "$VERSION_ID" in 24.04|26.04) ;; *) echo 'Unsupported by this runbook'; exit 1;; esac
lscpu; free -h; df -h / /var/lib /opt; timedatectl status
ss -lntup
for pkg in openssh-server ufw ca-certificates curl openssl python3 jq gnupg docker-ce docker-ce-cli docker-compose-plugin containerd.io docker.io docker-compose docker-compose-v2 docker-doc docker-buildx podman-docker containerd runc; do
  dpkg-query -W -f='${Package} ${db:Status-Abbrev} ${Version}\n' "$pkg" 2>/dev/null || true
done
command -v docker || true
systemctl status ssh.service docker.service --no-pager || true
```

Record existing listeners, package origin, updates, reboot requirement, time sync and storage. Require free space for image load, expected data, one extra restore, and encrypted retention; use 40 GiB free as a starting minimum, not a capacity guarantee. If Docker exists, use `docker --context default` to inspect daemon info, Compose version, existing containers/volumes/networks and package origin. Reuse an approved compatible install; conflicts, Snap/custom installs, existing workloads, daemon socket exposures or an unexpected open port are stop conditions. Do not replace an existing apt source without review. On a fresh host:

```bash
set -euo pipefail
unset DOCKER_HOST DOCKER_CONTEXT
apt-get update
apt-get install --no-install-recommends ca-certificates curl openssl python3 jq gnupg ufw openssh-server
apt-get upgrade  # review proposed upgrades before confirming
# Reboot in the approved window if /run/reboot-required exists; recheck network/time.
# For a missing Docker installation only, after confirming no conflicts/repo duplicates:
install -d -m 0755 /etc/apt/keyrings
test ! -e /etc/apt/keyrings/docker.asc && test ! -L /etc/apt/keyrings/docker.asc || exit 1
test ! -e /etc/apt/sources.list.d/docker.sources && test ! -L /etc/apt/sources.list.d/docker.sources || exit 1
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
chmod 0644 /etc/apt/keyrings/docker.asc
cat > /etc/apt/sources.list.d/docker.sources <<EOF
Types: deb
URIs: https://download.docker.com/linux/ubuntu
Suites: ${UBUNTU_CODENAME:-$VERSION_CODENAME}
Components: stable
Architectures: amd64
Signed-By: /etc/apt/keyrings/docker.asc
EOF
apt-get update
apt-cache policy docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
# Operator records/approves the package versions shown before installing.
apt-get install docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
systemctl enable --now docker.service
docker --context default info --format '{{.OSType}}/{{.Architecture}} {{.ServerVersion}} {{json .DriverStatus}}'
docker --context default compose version
```

Use Docker Engine 29.10.1 and Compose 5.8.1 from local evidence, or a separately approved newer security-patched combination with containerd image store, index-preserving load and support for `!reset`/`!override`. Do not proceed with a classic image store; require `io.containerd.snapshotter.v1` in the observed driver status. Do not expose the Docker API or add `kbm` to `docker`; Docker access is root-equivalent.

Install only authorized SSH public keys for `kbm` (`~/.ssh` mode 0700, `authorized_keys` 0600, owned by `kbm`). Verify key login and challenge for `sudo` before disabling password/interactive SSH. Review existing effective SSH configuration, firewall rules and IPv6. Configure the upstream ACL to allow only the approved management CIDR/port, no public TLS or container ports. Only the proxy publishes a port, bound to loopback; UFW alone is not proof that a Docker-published port is private.

```bash
set -euo pipefail
read -rp 'Approved management CIDR: ' MGMT_CIDR; : "${MGMT_CIDR:?}"
read -rp 'Actual SSH port (normally 22): ' SSH_PORT; : "${SSH_PORT:?}"
ufw status numbered
ufw default deny incoming
ufw default deny routed
ufw default allow outgoing
ufw allow proto tcp from "$MGMT_CIDR" to any port "$SSH_PORT"
# Review/remove any previously broad SSH/ingress rule with console access before enabling.
ufw enable
ufw status verbose
test ! -e /etc/ssh/sshd_config.d/00-lawet-staging.conf && test ! -L /etc/ssh/sshd_config.d/00-lawet-staging.conf || exit 1
cat > /etc/ssh/sshd_config.d/00-lawet-staging.conf <<'EOF'
PermitRootLogin no
PubkeyAuthentication yes
AuthenticationMethods publickey
PasswordAuthentication no
KbdInteractiveAuthentication no
AllowUsers kbm
X11Forwarding no
AllowAgentForwarding no
AllowTcpForwarding local
PermitOpen 127.0.0.1:8443
GatewayPorts no
EOF
sshd -t
sshd -T | grep -E '^(permitrootlogin|authenticationmethods|passwordauthentication|kbdinteractiveauthentication|allowusers|allowtcpforwarding|permitopen|gatewayports) '
# If earlier includes or Match rules conflict, stop and review sshd -T -C for the real user/address.
systemctl reload ssh.service
# Verify a second management login before closing the console/session.
```

Keep provider egress denied at the site boundary for this host during restricted staging (including IPv6 and external DNS resolution of provider domains); allow only approved management/bootstrap/backup destinations. Both API networks are internal and SQL never joins the proxy network. The external-facing Docker bridge is for the SPA proxy only. Internal networking is defense in depth, not a substitute for a site egress policy or a target isolation test.

## 3. Verify package, prepare credentials and TLS

Copy the incoming tree to a new root-owned restricted `/opt/lawet-6d2a`; accept only the listed regular files/directories, no links or writable-by-others entries in the privileged copy. Verify the independently provided `SHA256SUMS` digest, then the files and images in the root-owned copy before any import. Remove the incoming duplicate after custody transfer. Stop on an unexpected tag already present with any other identity.

```bash
set -euo pipefail
unset DOCKER_HOST DOCKER_CONTEXT
cd /opt/lawet-6d2a
umask 077
read -rp 'SHA256SUMS digest verified against signed release inventory: ' approved_sha
[[ $approved_sha =~ ^[0-9a-f]{64}$ ]]
printf '%s  SHA256SUMS\n' "$approved_sha" | sha256sum -c -
sha256sum -c SHA256SUMS
bash -n .docker/init-roles.sh
python3 verify-images.py images/lawet-6d2a-linux-amd64.tar.gz
while read -r tag index platform config; do
  if id=$(docker --context default image inspect --format '{{.Id}}' "$tag" 2>/dev/null); then
    test "$id" = "sha256:$index" || { echo "Existing tag mismatch: $tag"; exit 1; }
  fi
done < images.tsv
docker --context default image load -i images/lawet-6d2a-linux-amd64.tar.gz
while read -r tag index platform config; do
  test "$(docker --context default image inspect --format '{{.Id}} {{.Os}}/{{.Architecture}}' "$tag")" = "sha256:$index linux/amd64"
done < images.tsv
```

The unfiltered export preserves indexes and attestations present in the local archive. Do not use platform-filtered save/load or accept a different ID merely because a tag or version matches. If identity representation differs, stop and obtain release-owner verification rather than proceeding by tag.

```bash
set +x
set -euo pipefail
umask 077
install -d -m 0700 /etc/lawet-staging /etc/lawet-staging/tls/{frontend,backend}
(
  set -o noclobber
  {
    sed '/^\(MYSQL_ROOT_PASSWORD\|LAWET_DB_RUNTIME_PASSWORD\|LAWET_DB_MIGRATE_PASSWORD\|JWT_SECRET\|JWT_REFRESH_SECRET\|MEDIA_RECOVERY_KEY\)=/d' staging.env.example
    for key in MYSQL_ROOT_PASSWORD LAWET_DB_RUNTIME_PASSWORD LAWET_DB_MIGRATE_PASSWORD JWT_SECRET JWT_REFRESH_SECRET; do
      value=$(openssl rand -hex 32); printf '%s=%s\n' "$key" "$value"
    done
    value=$(openssl rand -base64 32); printf 'MEDIA_RECOVERY_KEY=%s\n' "$value"
  } > /etc/lawet-staging/lawet-staging.env
)
```

Have the internal CA issue dedicated leaf certificates for `app.lawet-staging.test` and `api.lawet-staging.test` (or approved sibling staging names, updated everywhere). Install signed chains at `/etc/lawet-staging/tls/{frontend,backend}/fullchain.pem` and matching staging keys `privkey.pem`, UID 0, mode 0600 for keys. Use approved CA trust on the operator/browser, never `-k` or a disabled certificate check. The packaged Nginx provides TLS/WSS and mounts these files read-only. Calendar renewal before 30 days remaining and validate reload on both hostnames. Do not copy production certs, env, JWTs, sessions or recovery key. Restrict root access and snapshots of Docker inspect/env; never log resolved Compose config. Leave integration token, APM, packet tracing, public signup, auto-close and Baileys mapping disabled initially. Secret rotation is a separate action; store the media recovery key separately from backups.

## 4. Restricted start and smoke

Run in a clean root Bash session from `/opt/lawet-6d2a`; remove inherited overrides, shell tracing and remote Docker context. Use fixed project `lawet-staging`; verify there are no containers, volumes or networks with these project labels/names on first install. Named volumes must be `lawet-staging_database`, `lawet-staging_media` and `lawet-staging_baileys-auth` (not external). Inspect all effective listeners and mounts before starting.

```bash
set +x
set -euo pipefail
umask 077
unset DOCKER_HOST DOCKER_CONTEXT COMPOSE_FILE COMPOSE_PROFILES COMPOSE_ENV_FILES COMPOSE_PROJECT_NAME MYSQL_DATABASE MYSQL_ROOT_PASSWORD LAWET_DB_RUNTIME_PASSWORD LAWET_DB_MIGRATE_PASSWORD JWT_SECRET JWT_REFRESH_SECRET MEDIA_RECOVERY_KEY LAWET_TLS_DIR FRONTEND_SERVER_NAME BACKEND_SERVER_NAME FRONTEND_SSL_PORT FRONTEND_BIND BAILEYS_AUTH_CONNECTION_IDS REACT_APP_HOURS_CLOSE_TICKETS_AUTO TZ
unset project
base() { docker --context default compose -p "${project:-lawet-staging}" --env-file "/etc/lawet-staging/${project:-lawet-staging}.env" -f docker-compose.yaml -f staging.yaml "$@"; }
c() { base "$@"; }
r() { base -f rollback.yaml "$@"; }
sql() { c exec -T mysql sh -ec 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mariadb --protocol=socket -uroot --batch --skip-column-names "$MYSQL_DATABASE" "$@"' -- "$@"; }
fresh_project() {
  local p=$1 kind existing
  existing=$(docker --context default container ls -aq --filter "label=com.docker.compose.project=$p") || return 1
  test -z "$existing" || return 1
  for kind in volume network; do
    existing=$(docker --context default "$kind" ls -q --filter "label=com.docker.compose.project=$p") || return 1
    test -z "$existing" || return 1
    existing=$(docker --context default "$kind" ls --format '{{.Name}}' | awk -v prefix="${p}_" 'index($0, prefix) == 1') || return 1
    test -z "$existing" || return 1
  done
}
c config --quiet
r config --quiet
c config --images; r config --images
c config --format json | jq -e '.networks.sql.internal and .networks.whaticket.internal and ([.services[] | select(has("build"))] | length == 0) and ([.services[] | .ports[]? | select(.host_ip != "127.0.0.1")] | length == 0) and ([.services[] | .ports[]?] | length == 1)' >/dev/null
fresh_project lawet-staging
# Fresh project and provider policy reviewed; no SSH tunnel made available to UAT yet.
c up -d --no-build --pull never --wait --wait-timeout 120 mysql
c run --rm -T --no-deps --pull never migrate
sql -e 'SELECT name FROM SequelizeMeta ORDER BY name' | diff -u evidence/candidate-fresh-migrations.txt -
c up -d --no-deps --no-build --pull never --force-recreate backend frontend
c ps
for service in mysql backend frontend; do
  cid=$(c ps -q "$service"); test -n "$cid"
  docker --context default inspect --format '{{.Image}} {{json .HostConfig.PortBindings}} {{range .Mounts}}{{.Name}} {{end}}' "$cid"
done
ss -lntp
```

Check running index IDs against `images.tsv`, no API/DB host ports (`3000`, `3306`) and no HTTP listener exposed. Container backend health is unauthenticated liveness (`/settings` returns 401); DB health uses connection + InnoDB. Both public-route readiness and authenticated DB-dependent checks are required before UAT. Durable services have 5 CPU and 8.5 GiB combined hard limits; migration is 1 CPU and 1 GiB while API and proxy are stopped. DB buffer pool is 3 GiB, max connections 80. Reserve remaining capacity for OS/cache and a sequential restore. Do not run both stacks under concurrent load. Confirm no OOM or swap pressure before adjusting limits.

On the operator client, map both approved sibling names to `127.0.0.1` using local hosts entries. Connect only through an authorized management network (replace SSH port if different). Use an isolated browser profile with the test CA trusted and no production cookies.

```bash
ssh -p 22 -N -o StrictHostKeyChecking=yes -o ExitOnForwardFailure=yes -L 127.0.0.1:8443:127.0.0.1:8443 kbm@192.10.10.7
# Second terminal on the operator client; staging CA only.
CA=/path/to/approved/staging-ca.pem
curl --cacert "$CA" -fsS https://app.lawet-staging.test:8443/tickets -o /dev/null
curl --cacert "$CA" -fsS https://app.lawet-staging.test:8443/lawet-env.js
status=$(curl --cacert "$CA" -sS -o /dev/null -w '%{http_code}' https://api.lawet-staging.test:8443/settings)
test "$status" = 401
```

Confirm the runtime API URL is `https://api.lawet-staging.test:8443`, threshold `0`, no stale config/HTML or browser off-origin app traffic. Independently confirm TLS, WebSocket upgrade, polling-only reconnect and no bearer in candidate transport URLs. For provider isolation, inspect both live API network attachments (internal), IPv4/IPv6 routes and upstream policy; verify denied egress using a security-owner approved **non-provider** canary without contacting WhatsApp. From an authorized separate management client without the tunnel, confirm inaccessible 80/443/8443/3000/3306. Stop on unexpected reachability or provider traffic.

## 5. Synthetic fixtures and UAT scope

Provision one staging-only admin with the approved seed. Read a unique password of at least 16 characters and at most 72 bytes from the test credential vault without echo; never persist bootstrap credentials in the Compose env. In the root shell with `c` defined:

```bash
read -rp 'Synthetic admin email (e.g. stage-admin@example.test): ' BOOTSTRAP_ADMIN_EMAIL
read -rsp 'Unique staging-only admin password: ' BOOTSTRAP_ADMIN_PASSWORD; printf '\n'
export BOOTSTRAP_ADMIN_EMAIL BOOTSTRAP_ADMIN_PASSWORD
c run --rm -T --no-deps --pull never -e BOOTSTRAP_ADMIN_EMAIL -e BOOTSTRAP_ADMIN_PASSWORD migrate ./node_modules/.bin/sequelize db:seed --seed 20200904070004-create-default-users.js
unset BOOTSTRAP_ADMIN_EMAIL BOOTSTRAP_ADMIN_PASSWORD
```

Create `stage-agent-a@example.test`, `stage-agent-b@example.test`, and queues `STG Intake`, `STG Review` via admin management; assign each operator only its own queue. Keep signup disabled. Use synthetic contacts/tickets only. Never click send on invented numbers, create a provider connection or copy real Baileys state. For deployed restricted ticket visibility and private media probes, have the DBA insert the following rows in the fresh staging schema after creating the two queues. Send/handoff journeys that require a provider remain separate; reuse report 61 and frozen loopback fixtures for provider-free send trace baselines.

```bash
sql <<'SQL'
START TRANSACTION;
INSERT INTO Contacts (name,number,email,isGroup,createdAt,updatedAt) VALUES
  ('Synthetic Intake','12025550100','stg-intake@example.test',0,NOW(),NOW()),
  ('Synthetic Review','12025550101','stg-review@example.test',0,NOW(),NOW());
INSERT INTO Tickets (status,lastMessage,contactId,queueId,userId,whatsappId,isGroup,unreadMessages,createdAt,updatedAt)
SELECT 'open','STG-001 synthetic intake',c.id,q.id,u.id,NULL,0,1,NOW(),NOW()
FROM Contacts c JOIN Queues q ON q.name='STG Intake' JOIN Users u ON u.email='stage-agent-a@example.test' WHERE c.number='12025550100';
INSERT INTO Tickets (status,lastMessage,contactId,queueId,userId,whatsappId,isGroup,unreadMessages,createdAt,updatedAt)
SELECT 'open','STG-002 synthetic review',c.id,q.id,u.id,NULL,0,1,NOW(),NOW()
FROM Contacts c JOIN Queues q ON q.name='STG Review' JOIN Users u ON u.email='stage-agent-b@example.test' WHERE c.number='12025550101';
INSERT INTO Messages (id,body,contactId,ticketId,fromMe,`read`,ack,mediaType,mediaUrl,createdAt,updatedAt)
SELECT 'stg-001-note','Synthetic private attachment',c.id,t.id,0,0,0,'document','fixture-note.txt',NOW(),NOW()
FROM Contacts c JOIN Tickets t ON t.contactId=c.id WHERE c.number='12025550100' AND t.lastMessage='STG-001 synthetic intake';
COMMIT;
SELECT COUNT(*) AS fixture_tickets FROM Tickets WHERE lastMessage IN ('STG-001 synthetic intake','STG-002 synthetic review');
SELECT COUNT(*) AS provider_connections FROM Whatsapps;
SQL
# Expect exactly two tickets and zero provider connections. Copy as the app UID.
c exec -T backend sh -ec 'umask 077; cat > public/fixture-note.txt' < fixture-note.txt
```

For the offline auth/permission checkpoint, with no WhatsApp rows, create only a synthetic marker (not credentials); report 61 covers the unregistered credential/key round trip. Leave mapping empty and do not call a session endpoint.

```bash
c exec -T backend sh -ec 'umask 077; mkdir "$BAILEYS_AUTH_ROOT/6001"; printf "%s\n" synthetic-offline-only > "$BAILEYS_AUTH_ROOT/6001/checkpoint.txt"; stat -c "%a:%u %n" "$BAILEYS_AUTH_ROOT/6001" "$BAILEYS_AUTH_ROOT/6001/checkpoint.txt" public/fixture-note.txt'
```

Separate live-test approval requires two dedicated, operator-controlled WhatsApp numbers: one device registered solely for staging (channel) and one as the test recipient. Keep actual E.164 numbers, device owners, consent and QR handling in a restricted roster. Never reuse a production/customer/personal number or use the fictional SQL contacts. Plan one mapped connection ID, one writer, restricted recipient and synthetic payloads; confirm unlink/cleanup and reclose provider egress after the separately approved test. This phase does not pair or send.

## 6. Monitoring, encrypted checkpoint and rollback

Use the approved on-call monitor through restricted access; no public metrics/API socket. Sample TLS SPA/API and Docker DB/API health once per minute; page after three failures. Initial operator limits: certificate expiry <30 days, space <20% free, sustained CPU/memory >80% of configured cap for 10 minutes, any OOM or failed migration, API error rate >5% over 5 minutes, repeated refresh/reconnect failures, or backup older than the approved RPO/cadence. Review latency, auth failures and SQL storage as well as mount capacity. Configure numeric reconnect/latency thresholds after establishing a restricted baseline. Verify synthetic alert delivery and backup escalation, not just a dashboard. Docker local log cap is 3 × 20 MB per service. Inspect transient logs and every active sink for inert query/auth/cookie markers across success, denial, upstream errors and WSS; no credentials, QR, URLs with queries, bodies or raw frames in retained evidence. 6C.2 sends bearer in transport URLs: restrict access to recovery smoke, do not open UAT on it.

Before migration rehearsal, rollback, refresh of data, or planned test reset: stop ingress/tunnels and writers gracefully; leave DB running. Capture one consistent encrypted checkpoint. Use a verified GPG recipient fingerprint and restricted off-host storage; test decryption/restore access in advance. The commands below require the original project running the 6C.3 pair with provider sessions disabled. Bind the checkpoint to its separately escrowed media key. Do not collect raw logs/dumps into evidence.

```bash
: "${BACKUP_RECIPIENT:?Set approved GPG recipient fingerprint}" "${BACKUP_DIR:?Set restricted backup directory}"
unset project
point="$BACKUP_DIR/$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -m 0700 "$point"
c stop frontend backend
# Confirm both exited, owner lock released, migrations and all other writers stopped.
sql -e 'SELECT name FROM SequelizeMeta ORDER BY name' > "$point/migrations.txt"
diff -u evidence/candidate-fresh-migrations.txt "$point/migrations.txt"
{
  date -u +%FT%TZ
  sql -e 'SELECT DATABASE(), @@character_set_database, @@collation_database'
  for entry in mysql:mariadb:10.6 backend:lawet-61-backend:rc frontend:lawet-61-frontend:rc; do
    service=${entry%%:*}; tag=${entry#*:}
    expected=$(awk -v tag="$tag" '$1 == tag {print $2}' images.tsv)
    cid=$(c ps -aq "$service"); test -n "$cid"
    test -n "$expected"
    actual=$(docker --context default inspect --format '{{.Image}}' "$cid")
    test "$actual" = "sha256:$expected"
    printf '%s %s\n' "$tag" "$actual"
    docker --context default inspect --format '{{.Name}} {{range .Mounts}}{{.Name}}:{{.Destination}} {{end}}' "$cid"
  done
  grep -Fx 'BAILEYS_AUTH_CONNECTION_IDS=' /etc/lawet-staging/lawet-staging.env
  test "$(sql -e 'SELECT COUNT(*) FROM Whatsapps')" = 0
} > "$point/inventory.txt"
c exec -T mysql sh -ec 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mariadb-dump --protocol=socket -uroot --single-transaction --skip-lock-tables --quick "$MYSQL_DATABASE"' | gpg --batch --encrypt --recipient "$BACKUP_RECIPIENT" > "$point/database.sql.gpg"
c run --rm -T --no-deps --pull never --user 0 --entrypoint tar backend --numeric-owner -C /usr/src/app -cf - public baileys-auth | gpg --batch --encrypt --recipient "$BACKUP_RECIPIENT" > "$point/private.tar.gpg"
# Tar preserves numeric owners/modes. Compare private bytes/metadata under restricted access.
(cd "$point" && sha256sum database.sql.gpg private.tar.gpg migrations.txt inventory.txt > SHA256SUMS && sha256sum -c SHA256SUMS)
```

Transfer encrypted files, schema/inventory and hashes to restricted off-host storage; sign/verify custody and retention. Never use a partial checkpoint. Verify signed custody and the 6C.3 identities in `inventory.txt` before restoring. Use only a checkpoint from this restricted baseline. In the root shell from §4, close all tunnels, stop the original API, proxy and DB, and keep provider egress denied. The clone uses new database and JWT secrets; enter only the checkpoint's escrowed media key to decrypt its recovered media. Restored logins must authenticate again. Do not restore production state or reuse clone volumes.

```bash
read -rp 'Checkpoint SHA256SUMS digest verified against signed custody record: ' checkpoint_sha
[[ $checkpoint_sha =~ ^[0-9a-f]{64}$ ]]
(
  cd "$point"
  printf '%s  SHA256SUMS\n' "$checkpoint_sha" | sha256sum -c -
  sha256sum -c SHA256SUMS
)
diff -u evidence/candidate-fresh-migrations.txt "$point/migrations.txt"
for tag in mariadb:10.6 lawet-61-backend:rc lawet-61-frontend:rc; do
  expected=$(awk -v tag="$tag" '$1 == tag {print $2}' images.tsv)
  test -n "$expected"
  grep -Fxq "$tag sha256:$expected" "$point/inventory.txt"
  test "$(docker --context default image inspect --format '{{.Id}}' "$tag")" = "sha256:$expected"
done
grep -Fxq 'BAILEYS_AUTH_CONNECTION_IDS=' "$point/inventory.txt"
unset project
c stop frontend backend mysql
running=$(c ps -q --status running); test -z "$running"
project=lawet-staging-restore
fresh_project "$project"
(
  set -o noclobber
  read -rsp 'Escrowed media recovery key for this checkpoint: ' media_key; printf '\n'
  [[ $media_key =~ ^[A-Za-z0-9+/]{43}=$ ]]
  {
    while IFS= read -r line; do
      case ${line%%=*} in
        MYSQL_ROOT_PASSWORD|LAWET_DB_RUNTIME_PASSWORD|LAWET_DB_MIGRATE_PASSWORD|JWT_SECRET|JWT_REFRESH_SECRET)
          value=$(openssl rand -hex 32); printf '%s=%s\n' "${line%%=*}" "$value" ;;
        MEDIA_RECOVERY_KEY) printf 'MEDIA_RECOVERY_KEY=%s\n' "$media_key" ;;
        MYSQL_DATABASE|TZ|FRONTEND_SERVER_NAME|BACKEND_SERVER_NAME|FRONTEND_BIND|FRONTEND_SSL_PORT|LAWET_TLS_DIR)
          printf '%s\n' "$line" ;;
      esac
    done < /etc/lawet-staging/lawet-staging.env
    printf '%s\n' 'BAILEYS_AUTH_CONNECTION_IDS=' 'REACT_APP_HOURS_CLOSE_TICKETS_AUTO=0'
  } > /etc/lawet-staging/lawet-staging-restore.env
)
c up -d --no-build --pull never --wait --wait-timeout 120 mysql
gpg --decrypt "$point/database.sql.gpg" | sql
gpg --decrypt "$point/private.tar.gpg" | c run --rm -T --no-deps --pull never --user 0 --entrypoint tar backend --numeric-owner --same-owner --same-permissions -C /usr/src/app -xpf -
sql -e 'SELECT name FROM SequelizeMeta ORDER BY name' | diff -u evidence/candidate-fresh-migrations.txt -
test "$(sql -e 'SELECT COUNT(*) FROM Whatsapps')" = 0
c run --rm -T --no-deps --pull never --entrypoint sh backend -ec '
  cd "$BAILEYS_AUTH_ROOT"
  unexpected=$(find . -mindepth 1 ! \( -type f -path ./.owner.lock \) ! \( -type d -path ./6001 \) ! \( -type f -path ./6001/checkpoint.txt \))
  test -z "$unexpected"
  if test -f 6001/checkpoint.txt; then
    test "$(cat 6001/checkpoint.txt)" = synthetic-offline-only
  fi
'
```

Before booting the clone, compare Settings/accounts/grants and private bytes/modes/owners against the checkpoint. Check that only one stack can write, then start the candidate pair without running migration on the verified schema:

```bash
test "$project" = lawet-staging-restore
c up -d --no-deps --no-build --pull never backend frontend
```

Repeat restricted smoke (§4) with fresh synthetic logins. To return to the original, close all tunnels, stop the clone with `c stop frontend backend mysql`, confirm `c ps -q --status running` is empty, then `unset project`. Start original DB to healthy and the approved candidate pair as in §4, without rerunning migration; verify the original mounts, images and smoke before reopening staging. Retain or clean clone state only with DBA approval.

For a separately approved synthetic pre-session-schema migration rehearsal, use **only** the verified restored `lawet-staging-restore` clone with app/proxy stopped. Following report 61, revert only the newest two migrations on the clone, confirm `BrowserSessions` is absent, remove the `businessHoursStart` default, and record an override in `outOfHoursMessage` together with its timestamp. Re-run the candidate `migrate` command; require all 38 records, a recreated `BrowserSessions` table, restored `businessHoursStart=08:00`, and unchanged override, timestamp and private state. Do not regress the main staging DB to construct it. Stop the clone (`c stop frontend backend mysql`) before returning to the original (`unset project`); retain or clean clone state only with DBA approval. Define retention and automate scheduled consistent checkpoints only after measuring interruption and backup age. Proposed boundaries from report 62: planned RPO 0 at quiesce; incident RPO ≤15 min; RTO ≤120 min. They are not met by a one-off backup or asserted for target. Data/platform owners must approve supportable objectives/cadence and time the rehearsal. Reconcile writes after any restore decision; never blindly replay sends.

Paired image rollback only after schema compatibility and a verified checkpoint, with tunnels/ingress closed and away from other copy writers. In the original project:

```bash
unset project
c stop frontend backend
r config --quiet
r up -d --no-deps --no-build --pull never --force-recreate backend frontend
# Verify both 6C.2 IDs, unchanged DB/schema/volumes and restricted synthetic smoke.
# After recovery approval, roll forward as a pair; do not undo session/Settings migrations.
r stop frontend backend
c up -d --no-deps --no-build --pull never --force-recreate backend frontend
```

No migration undo or database restore for an image-only rollback. State loss or unexpected migration/grants/volume/identity require hold ingress, stop writers, escalate to DBA/release owner; keep sanitized evidence. A pair switch cannot undo committed writes. Force browser reload on pair changes; no mixed-version clients or containers. Never use `down -v` on the staging stack.

## 7. Acceptance record (all pending operator execution)

- [ ] Release/platform: signed custody, five indices + platform/config verified, exact frozen input hashes, target identity/access/version/capacity, fresh staging project and UID 1000 private storage. Record window, owners, abort lead and sanitized evidence path.
- [ ] Network/security: key-only SSH with management ACL, only SSH reachable without tunnel, trusted HTTPS for both names, no backend/DB port publication, provider denied, unrelated HTTP/WSS Origins rejected, correct runtime API/direct route and no stale cache.
- [ ] DBA: 38 migrations, seven defaults and disabled signup, no integration token, localhost root, scoped runtime DML without DDL, migration DDL allowed, both roles denied adjacent schema; test grants in disposable staging clone. Confirm no unexpected provider rows or writer.
- [ ] App/security: restricted login/refresh/logout/revocation and reconnect for admin/operator; both Socket.IO transports, accepted candidate URLs free of bearer; host-only `jrt` `/` and `mediaAccess` `/public` with `Secure`, `HttpOnly`, `SameSite=Lax`, rotation/clearing; authorized Settings writes and allowlisted admin-only events; cross-queue scope, private media denial for anonymous/unrelated user, current ticket and ownership scope. Resolve or explicitly accept known session concurrency limits from report 62; do not confuse replay evidence with target proof.
- [ ] On-call: trigger threshold alert and acknowledge/escalate; verify certificate and encrypted backup age, link sanitized redaction evidence and observer window. No unexplained egress or leak.
- [ ] Recovery/data: verified encrypted off-host checkpoint and separately escrowed recovery key, isolated restore and restart, preserved bytes/modes/grants/Settings, measured RPO/RTO, synthetic schema migration rehearsal and paired rollback/forward with unchanged data. 6C.2 restricted only.
- [ ] UAT owner: staging users only, synthetic fixtures and dedicated number roster prepared. Physical device/keyboard/AT approval and any live WhatsApp/external integration execution are separately owned; hold those gates or document integration-disabled scope. Never count staged fixtures as live delivery evidence.

**Approval requested:** authorize restricted staging execution on this host, with signed artifact inventory, management CIDR, trusted CA, provider egress policy, recovery/alert owners and change window. Approval does not authorize public access, live pairing, production access or cutover.
