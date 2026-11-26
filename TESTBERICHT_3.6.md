# Prüfbericht Chang 3.6

Stand: 13. November 2026. Lokale PHP-8.3-/SQLite-Testinstallationen mit synthetischen Konten, Einrichtung über die ursprüngliche `install.php` aus Chang 1.0 (`entwickler/install-1.0.php`). Kein echter Mailversand (sendmail durch Dateiablage ersetzt), keine echten Benutzerdaten.

| Testreihe | Ergebnis |
|---|---|
| `baseline.mjs` (Einrichtung, Login, Rechte, Export, Clipper) | 46 bestanden |
| `features.mjs` | 54 bestanden |
| `advanced.mjs` (Benutzerverwaltung, Einladungen, Passwort-Links, Offline-Sync) | 59 bestanden |
| `screenshot.mjs` | 5 bestanden |
| `offline-unit.mjs` | 11 bestanden |
| `parser-fixtures.php` | 4 bestanden |
| `mail-fixtures.php` (simulierter IMAP-Import) | 26 bestanden |
| Obsidian `api.mjs` / `engine.mjs` / `host.cjs` / `load-plugin.cjs` | 27 / 26 / 11 / 1 bestanden |
| `password-reset.mjs` (neu: „Passwort vergessen“) | 18 bestanden |

Zusätzlich im Browser (Chromium) geprüft: Umschalten Anmeldung ↔ „Passwort vergessen“, Übernahme der E-Mail-Adresse, Statusmeldung; deaktiviertes Konto erhält keine Mail.

Nicht geprüft: echter Mailversand und Zustellbarkeit bei ALL-INKL, MySQL, mobile Browser, Testpaket `entwickler/productivity` (benötigt separaten Mock-Anbieter), Google-OAuth live. Kein Deployment durchgeführt.
