#!/usr/bin/env bash
# Jalankan di host dev dari checkout watiketbaileys: bash scripts/backup-migrate-reactions-dev.sh /path/ke/dist/database/migrations/20261223000000-add-message-reactions.js
set -euo pipefail
umask 077
[[ $(hostname) == dev && $PWD == /home/kbm/watiketbaileys ]]
name=20261223000000-add-message-reactions.js
file=$(realpath "${1:?Berikan path migrasi hasil build}")
[[ ${file##*/} == "$name" && -f $file ]]
# Hanya build yang sudah diaudit; tolak file lain meski namanya sama.
[[ $(sha256sum < "$file" | cut -d' ' -f1) == d47716a143b9982fdaf3f08ab2efc2251cbd04412751a957ebedaf90a3a189ca ]]
mysql=watiketbaileys-mysql-1
compose=(docker compose -p watiketbaileys run --rm --no-deps --pull never -T)
query() {
  docker exec "$mysql" sh -ec 'test "$MYSQL_DATABASE" = waticket; export MYSQL_PWD="$MYSQL_ROOT_PASSWORD"; exec mariadb -uroot -NB "$MYSQL_DATABASE" -e "$1"' sh "$1"
}
server=$(query 'SELECT @@hostname')
[[ $server == "$(docker inspect -f '{{.Config.Hostname}}' "$mysql")" ]]
check=$("${compose[@]}" --entrypoint node migrate -e '
const c = require("./dist/config/database");
if (c.host !== "mysql" || c.database !== "waticket" || c.username !== "lawet_migrate") process.exit(1);
require("mysql2/promise").createConnection({host:c.host, user:c.username, password:c.password, database:c.database}).then(async db => {
  console.log((await db.query("SELECT @@hostname AS server"))[0][0].server);
  await db.end();
});')
[[ $check == "$server" ]]
columns="SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='Messages' AND COLUMN_NAME IN ('whatsappKey','reactionState')"
registered="SELECT COUNT(*) FROM SequelizeMeta WHERE name='$name'"
[[ $(query "$columns") == 0 && $(query "$registered") == 0 ]]
tables=$(query "SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND ENGINE='InnoDB'")
[[ $tables -gt 0 && $tables == "$(query 'SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE()')" ]]
messages=$(query 'SELECT COUNT(*) FROM Messages')
meta=$(query 'SELECT COUNT(*) FROM SequelizeMeta')
backup=$(mktemp -d "$HOME/.lawet-reactions-backup.XXXXXXXX")
echo "Cadangan: $backup"
docker exec "$mysql" sh -ec 'export MYSQL_PWD="$MYSQL_ROOT_PASSWORD"; exec mariadb-dump -uroot --single-transaction --quick --skip-lock-tables --skip-add-drop-table --hex-blob --routines --events --triggers "$MYSQL_DATABASE"' > "$backup/waticket.sql"
cd "$backup"
test -s waticket.sql
sha256sum waticket.sql > waticket.sql.sha256
sha256sum -c waticket.sql.sha256
# Uji pemulihan hanya di MariaDB sementara tanpa jaringan atau volume database aktif.
image=$(docker inspect -f '{{.Image}}' "$mysql")
docker run --rm -i --network none --tmpfs /var/lib/mysql --entrypoint bash "$image" -ec '
  dir=/var/lib/mysql
  socket=$dir/verify.sock
  chown mysql "$dir"
  mariadb-install-db --user=mysql --datadir="$dir" --skip-test-db > /dev/null
  mariadbd --user=mysql --datadir="$dir" --socket="$socket" --pid-file="$dir/verify.pid" --skip-networking &
  pid=$!
  trap "kill $pid 2>/dev/null || :; wait $pid || :" EXIT
  client=(mariadb -uroot --socket="$socket" -NB)
  for i in {1..30}; do
    if "${client[@]}" -e "SELECT 1" >/dev/null 2>&1; then break; fi
    kill -0 "$pid"
    sleep 1
  done
  "${client[@]}" -e "CREATE DATABASE waticket"
  "${client[@]}" waticket
  mariadb-check -uroot --socket="$socket" waticket
  [[ $("${client[@]}" waticket -e "SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE()") == "$1" ]]
  [[ $("${client[@]}" waticket -e "SELECT COUNT(*) FROM Messages") -ge $2 ]]
  [[ $("${client[@]}" waticket -e "SELECT COUNT(*) FROM SequelizeMeta") == "$3" ]]
  mariadb-admin -uroot --socket="$socket" shutdown
  wait "$pid"
' bash "$tables" "$messages" "$meta" < waticket.sql > verify.log 2>&1
sha256sum -c waticket.sql.sha256
echo "Pemulihan terisolasi dan pemeriksaan $tables tabel berhasil."
cd /home/kbm/watiketbaileys
[[ $(query 'SELECT @@hostname') == "$server" && $(query "$columns") == 0 && $(query "$registered") == 0 ]]
# DDL tidak atomik. Jika gagal, periksa kedua kolom dan SequelizeMeta sebelum tindakan lain.
"${compose[@]}" -v "$file:/usr/src/app/dist/database/migrations/$name:ro" migrate ./node_modules/.bin/sequelize db:migrate --name "$name"
[[ $(query "$columns AND IS_NULLABLE='YES' AND DATA_TYPE='longtext'") == 2 ]]
[[ $(query "$registered") == 1 && $(query 'SELECT COUNT(*) FROM SequelizeMeta') == $((meta + 1)) ]]
[[ $(query 'SELECT COUNT(*) FROM Messages') -ge $messages ]]
query 'SELECT id, whatsappKey, reactionState FROM Messages LIMIT 1' > /dev/null
echo 'Migrasi terdaftar; kedua kolom nullable dan pembacaan Messages berhasil.'
