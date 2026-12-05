#!/usr/bin/env bash
# Startet eine Wegwerf-Instanz, legt Beispieldaten an und führt alle automatischen Tests aus.
# Aufruf aus dem Repository-Hauptordner:  entwickler/ci/run-tests.sh
# Voraussetzungen: PHP 8.1+ (mit sqlite, OHNE die IMAP-Erweiterung: mehrere Tests prüfen den Fall ohne IMAP und definieren eigene Mock-Funktionen),
# Node 20+, Playwright (NODE_PATH oder npm i playwright), Chromium.
# Bekannte Ausnahme: paket3/oberflaeche-test.cjs (Dateiauswahl über "/ Image" ist hier nicht stabil) – nicht in der Liste.
set -uo pipefail
cd "$(dirname "$0")/../.."
REPO="$PWD"
export ONOTA_ROOT="${ONOTA_ROOT:-$(mktemp -d)/instance}"
WORK="$(mktemp -d)"   # Die Tests schreiben Bildschirmfotos in ihr Arbeitsverzeichnis, nicht ins Repository.
PORT=8790
entwickler/ci/setup-instance.sh "$ONOTA_ROOT" $PORT || exit 1
node entwickler/ci/seed.cjs || exit 1
fail=0; ran=0; failed=()
run() { # Name, Befehl...
  local name="$1"; shift
  rm -f "$ONOTA_ROOT"/storage/rate-*
  local out; out=$(cd "$WORK" && timeout 300 "$@" 2>&1); local rc=$?
  ran=$((ran+1))
  if [ $rc -ne 0 ] || grep -q '^FAIL' <<<"$out"; then fail=1; failed+=("$name"); echo "✗ $name"; grep -E '^FAIL|Error' <<<"$out" | head -5; tail -n 6 <<<"$out"; else echo "✓ $name"; fi
}
for t in entwickler/organisieren/*.cjs entwickler/editor/*.cjs entwickler/paket3/api-test.cjs entwickler/paket3/mobil-notizbuch-test.cjs entwickler/paket3/eingangspostfach-test.cjs; do run "$t" node "$REPO/$t"; done
run entwickler/parser-fixtures.php php "$REPO/entwickler/parser-fixtures.php"
run entwickler/offline-unit.mjs node "$REPO/entwickler/offline-unit.mjs"
pkill -f "php -S 127.0.0.1:$PORT" 2>/dev/null || true
echo; echo "$ran Testdateien, ${#failed[@]} mit Fehlern"; [ $fail -eq 0 ] || { printf ' - %s\n' "${failed[@]}"; exit 1; }
