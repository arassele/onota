#!/usr/bin/env bash
# Bricht ab, wenn eine Datei unter public/assets geändert wurde, ohne dass die Versionsnummer (?v=…)
# in der Datei, die sie lädt, mitgeändert wurde. Grund: Dateien mit ?v= werden ein Jahr im Browser
# zwischengespeichert (siehe public/.htaccess); ohne neue Nummer sähen Benutzer die alte Fassung.
# Aufruf: check-asset-versions.sh <alter-commit> [neuer-commit]
set -euo pipefail
base="${1:-}"; head="${2:-HEAD}"
if [ -z "$base" ] || ! git cat-file -e "$base^{commit}" 2>/dev/null; then echo "Kein Vergleichs-Commit, Prüfung übersprungen."; exit 0; fi
added=$(git diff "$base" "$head" -U0 -- public ':!public/assets/vendor' | grep '^+' || true)
fail=0
while IFS= read -r f; do
  [ -z "$f" ] && continue
  rel="${f#public/}"
  # Nur Dateien, die irgendwo mit ?v= geladen werden
  if git grep -q -F "$rel?v=" "$head" -- public; then
    if ! grep -q -F "$rel?v=" <<<"$added"; then
      echo "::error file=$f::$rel wurde geändert, aber die Versionsnummer ($rel?v=…) nicht erhöht."; fail=1
    fi
  fi
done < <(git diff --name-only --diff-filter=M "$base" "$head" -- 'public/assets/*.css' 'public/assets/*.js' 'public/assets/*.svg' 'public/assets/*.png')
[ $fail -eq 0 ] && echo "Versionsnummern in Ordnung."
exit $fail
