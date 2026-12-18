#!/usr/bin/env sh
set -eu

mkdir -p /config /tmp/calibre-cache

LIBS="${CALIBRE_LIBRARIES:-/libraries/Biblioteca}"
export CALIBRE_LIBRARIES="$LIBS"

# Ensure each configured library path exists and has a valid metadata.db on first boot
OLD_IFS="$IFS"
IFS=':'
for lib in $LIBS; do
  [ -n "$lib" ] || continue
  mkdir -p "$lib"
  if [ ! -f "$lib/metadata.db" ]; then
    echo "[entrypoint] Inicializando biblioteca vacía de Calibre en $lib..."
    /opt/calibre/calibre-debug -c \
      "import sys; from calibre.db.legacy import LibraryDatabase; LibraryDatabase(sys.argv[1])" \
      -- "$lib"
  fi
done
IFS="$OLD_IFS"

exec node /app/server/dist/index.js
