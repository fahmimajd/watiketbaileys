#!/bin/bash

lawet_validate_roles() {
    if [[ ! "$MYSQL_DATABASE" =~ ^[a-zA-Z0-9_]{1,64}$ ||
          ! "$LAWET_DB_RUNTIME_PASSWORD" =~ ^[a-fA-F0-9]{64}$ ||
          ! "$LAWET_DB_MIGRATE_PASSWORD" =~ ^[a-fA-F0-9]{64}$ ||
          "$LAWET_DB_RUNTIME_PASSWORD" == "$LAWET_DB_MIGRATE_PASSWORD" ||
          "$LAWET_DB_RUNTIME_PASSWORD" == "$MYSQL_ROOT_PASSWORD" ||
          "$LAWET_DB_MIGRATE_PASSWORD" == "$MYSQL_ROOT_PASSWORD" ]]; then
        echo 'Invalid schema name or database role secrets (require distinct 64-digit hex role passwords)' >&2
        return 1
    fi
}

lawet_init_roles() {
    lawet_validate_roles || return
    # In database-level GRANTs, an unescaped underscore matches any character.
    local schema=${MYSQL_DATABASE//_/\\_}
    docker_process_sql --database=mysql <<SQL
CREATE USER 'lawet_runtime'@'%' IDENTIFIED BY '$LAWET_DB_RUNTIME_PASSWORD';
CREATE USER 'lawet_migrate'@'%' IDENTIFIED BY '$LAWET_DB_MIGRATE_PASSWORD';
GRANT SELECT, INSERT, UPDATE, DELETE ON \`$schema\`.* TO 'lawet_runtime'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP, INDEX, REFERENCES ON \`$schema\`.* TO 'lawet_migrate'@'%';
SQL
}

if [[ ${BASH_SOURCE[0]} == "$0" ]]; then
    lawet_validate_roles
else
    lawet_init_roles
fi
