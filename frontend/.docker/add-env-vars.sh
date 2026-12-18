#!/bin/sh
set -eu

valid_host() {
    printf '%s\n' "$1" | grep -Eq '^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z0-9]([a-z0-9-]*[a-z0-9])?$'
}

if ! valid_host "$FRONTEND_SERVER_NAME" || ! valid_host "$BACKEND_SERVER_NAME" ||
   [ "$FRONTEND_SERVER_NAME" = "$BACKEND_SERVER_NAME" ] ||
   [ "${FRONTEND_SERVER_NAME#*.}" != "${BACKEND_SERVER_NAME#*.}" ]; then
    echo 'Set distinct frontend and API sibling hostnames within the same site' >&2
    exit 1
fi

case "$REACT_APP_BACKEND_URL" in
    "https://$BACKEND_SERVER_NAME:"*) port=${REACT_APP_BACKEND_URL##*:} ;;
    *) echo 'The public API URL must use HTTPS and the configured API hostname' >&2; exit 1 ;;
esac
case "$port" in
    ''|*[!0-9]*) echo 'Invalid public HTTPS port' >&2; exit 1 ;;
esac

jq --compact-output --null-input '
    { REACT_APP_BACKEND_URL: env.REACT_APP_BACKEND_URL,
      REACT_APP_HOURS_CLOSE_TICKETS_AUTO: env.REACT_APP_HOURS_CLOSE_TICKETS_AUTO }
    | "window.ENV=\(tojson);"
' --raw-output > "${PUBLIC_HTML}lawet-env.js"
sed -i 's|<noscript id="env-insertion-point"></noscript>|<script src="/lawet-env.js"></script>|' "${PUBLIC_HTML}index.html"

envsubst '${FRONTEND_SERVER_NAME} ${BACKEND_SERVER_NAME}' \
    < /etc/nginx/lawet.conf.template > /etc/nginx/conf.d/default.conf
