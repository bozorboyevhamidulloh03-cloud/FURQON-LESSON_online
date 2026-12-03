#!/usr/bin/env bash
# Windows 7 / 8 / 8.1 / 10 / 11 uchun 32-bitli (x86) ilova — Electron 22 (Chromium 108, Windows 8.1 ni qo'llaydigan oxirgi versiya).
# Ishlatish: scripts/build-win81.sh [updateUrl]
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f dist/index.html ] || bash scripts/build.sh
rm -rf desktop/web && mkdir -p desktop/web && cp -r dist/. desktop/web/
[ -n "${1:-}" ] && echo "{ \"updateUrl\": \"$1\" }" > desktop/config.json
cd desktop && [ -d node_modules ] || npm install --no-audit --no-fund
npx electron-builder --win zip --ia32 -c.electronVersion=22.3.27 -c.directories.output=dist-win81 '-c.win.artifactName=FURQON-Online-Win8.1-x86-${version}.${ext}'
ls -la dist-win81 | grep -E "\.zip$" || true
