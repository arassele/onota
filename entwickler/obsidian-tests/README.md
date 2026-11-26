# Obsidian-Testpaket

Nur in einer separaten Entwicklungsumgebung mit Wegwerfdatenbank verwenden. Keine Tests gegen produktive Server ausführen. Tests ändern Passwörter, erzeugen Notizen und Schlüssel.

- Node 22+ und PHP mit PDO/SQLite oder MySQL.
- Im Testpaket `npm ci` ausführen.
- Server mit den gelieferten `app`-/`public`-Dateien, synthetischer `config.php` und leerer Testdatenbank starten.
- Mit `schema(); upgrade_schema(); add_user('A','a@example.test','Test-password-123!'); add_user('B','b@example.test','Test-password-456!'); advanced_schema(); obs_schema();` die isolierten Fixtures anlegen.
- Nacheinander `node api.mjs http://localhost:PORT`, `node engine.mjs http://localhost:PORT` und `node host.cjs http://localhost:PORT` ausführen.
- `api.mjs` schreibt eine lokale `fixture-token.json` mit einem synthetischen Testschlüssel für die Folgetests. Nicht veröffentlichen. Vor einem vollständigen Wiederholungslauf eine frische Testdatenbank verwenden.
- `node load-plugin.cjs` prüft, dass der gebündelte Einstieg nur die Obsidian-Host-API benötigt.

Quellcode: `../obsidian-source/`. Build aus dem Paketwurzelverzeichnis:
`entwickler/obsidian-tests/node_modules/.bin/esbuild entwickler/obsidian-source/main.js --bundle --platform=browser --format=cjs --target=es2020 --external:obsidian --outfile=obsidian-plugin/chang-sync/main.js`

Die Obsidian-App selbst ist nicht in diesem Testpaket enthalten. Die Tests simulieren ihre Vault-/Plugin-Host-API, verwenden aber für die Synchronisierung den echten lokalen PHP-Endpunkt.
