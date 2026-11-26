# Prüfbericht Chang 3.5

Stand: 13. November 2026. Lokale PHP-/SQLite-Testinstallation, synthetische Konten und ein lokaler simulierter Anthropic-Endpunkt. Keine echten Benutzerdaten oder API-Schlüssel verwendet.

- 39 HTTP-Prüfungen bestanden: Anmeldung, POST-/CSRF-Einbindung, anonyme/fremde Zugriffe, Schlüsselkonfiguration mit Passwort, dynamische Modellliste, unbekannte Modelle, Modellauswahl, Benutzertrennung, Einwilligung, veraltete Notizversionen, drei Claude-Aktionen, unveränderter Notizinhalt nach Vorschlag, Ratenlimit, Suchfilter, Audio-Upload/-Zugriff, Schlüsselentfernung.
- 10 Favoriten-Regressionstests bestanden: Speichern, Filter, Versionskonflikt, Rechte und Textbestand.
- 7 Kryptografie-/Exportprüfungen bestanden: Verschlüsselungs-Roundtrip, kein Klartext, Dateirechte, Benutzerbindung, Manipulationserkennung, kein Schlüssel im Notizbackup.
- 1 Audio-Backup-/Wiederherstellungsprüfung bestanden.
- 14 DOM-Prüfungen bestanden: echter gebündelter Editor initialisiert, Formatierung, unverändertes Markdown beim Öffnen, Schreibschutz, Schlüssel-/Modellfelder, Suchfilter, Mehrfachauswahl, unsicheres HTML, externe Inline-Bilder, Änderungserkennung und Markdown-Rückführung.
- PHP-Syntax aller 16 PHP-Dateien und Syntax der geänderten JavaScript-Dateien geprüft.
- npm-Audit der Editor-Build-Abhängigkeiten nach Aktualisierung von DOMPurify: keine bekannten Schwachstellen zum Prüfzeitpunkt. Der im Editor vorgebündelte alte DOMPurify-Code wurde entfernt und durch 3.4.17 ersetzt; ProseMirror wird mitgebündelt. Keine CDN-Abhängigkeit.

Grenzen: DOM-Tests sind kein vollständiger visueller Browsertest. Echte Mikrofonaufnahme, mobile Browser, Drag-Gesten, ALL-INKL/MySQL und echte Anthropic-Authentifizierung/-Abrechnung wurden nicht live getestet. Google-OAuth und Obsidian wurden in diesem Update nicht erneut live geprüft. Kein Deployment auf notes.example.com durchgeführt. Die vorhandene Online-Demo wurde nicht aktualisiert.
