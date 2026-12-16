#!/bin/sh
# Los discos persistentes suelen montarse como root. Se ajusta el permiso y se deja de ser root.
set -e
if [ "$(id -u)" = 0 ]; then
  mkdir -p "$NUXT_DATA_DIR"
  chown -R bun:bun "$NUXT_DATA_DIR"
  export HOME=/home/bun
  exec setpriv --reuid=bun --regid=bun --init-groups "$0" "$@"
fi
bun /app/fetch-frames.js || echo "No se pudieron descargar los marcos; se reintentará al reiniciar." >&2
exec "$@"
