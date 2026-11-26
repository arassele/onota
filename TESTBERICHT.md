# Chang 3.4

JavaScript/PHP-Syntax und HTML-Struktur geprüft. Alle bisherigen Element-IDs erhalten. Anhänge/Upload stehen vor dem Notiztext. 10 HTTP-Prüfungen zu Favoriten einschließlich Versionskonflikten, fremden Notizen und Textbeibehaltung bestanden. Keine visuelle Browserprüfung oder Live-Installation auf dem Webspace.

## Vorherige Prüfungen

# Chang 3.3 – 12. November 2026

49 neue Prüfungen bestanden: 28 PHP-Tests mit lokal signierten RSA-Fixtures, 19 HTTP-Tests gegen eine lokale Instanz, 2 Tests der Passwortwiederherstellung mit Entfernung der Google-Verknüpfung. PHP-Syntax und JavaScript-Syntax geprüft. Kein echter Google-Login, keine visuelle Browserprüfung und keine Live-Installation durchgeführt. Google-Zugangsdaten müssen ergänzt werden.

## Historische Berichte

# Chang 3.2 – Prüfung am 12. November 2026

- Alle PHP-Dateien ohne Syntaxfehler, neues Präsentationsskript mit Node geprüft.
- HTML-Struktur geprüft: alle bisherigen Element-IDs erhalten und eindeutig, Notizliste/Editor getrennt, referenzierte lokale Dateien vorhanden.
- 27 Obsidian-API-Prüfungen gegen eine lokale Testinstanz bestanden. Backend und Obsidian-Plugin unverändert aus 3.1 übernommen.
- ช้าง-Logo als skalierbare Pfade und gerenderte PNG-Icons geprüft.
- Browserprüfung konnte wegen Zugriffsbeschränkungen der Testumgebung nicht durchgeführt werden. Responsive CSS für 320–1440 Pixel vorbereitet; Darstellung und Interaktion müssen nach Upload im Zielbrowser geprüft werden. Keine Installation auf dem echten Webspace erfolgt.
- Keine config.php, privaten Anhänge, Datenbanken oder Test-Zugangsdaten im Update.

## Historischer Bericht der Vorgängerversion (nicht erneut vollständig ausgeführt)

# Chang 3.1 – Obsidian-Prüfbericht

Stand: 11. November 2026. Keine produktiven Zugänge oder echten Vault-Dateien verwendet.

**165 aktuelle automatisierte Prüfungen bestanden:** 27 neue Schnittstellen-/Rechteprüfungen, 26 Sync-/Codec-Prüfungen gegen einen echten PHP-HTTP-Testserver, 11 Prüfungen des fertig gebündelten Plugins mit einer simulierten Obsidian-Vault-API, ein Modul-Ladetest sowie 100 erneut ausgeführte bestehende API-/Funktionsprüfungen (46 + 54).

Geprüft: scoped Schlüssel, Kontotrennung, Widerruf, Passwortwechsel, Anfragewiederholung einschließlich Schlüsselwechsel, Versionskonflikte, beidseitiges Anlegen/Bearbeiten, Offline-Rückkehr, verlorene Bestätigung, Eingaben während Upload/Download, Konfliktkopien/-auflösung, lokale Löschung ohne Serverlöschung, Papierkorb/Wiederherstellung, Umbenennung, doppelte IDs, Pfadbegrenzung, Schutz bei geändertem Server, HTTPS-Pflicht, Speichern des Sync-Stands und Beenden des Plugins.

Zusätzlich: leere YAML-Köpfe und kollidierende Inhaltseigenschaften geprüft; PHP-/JavaScript-Syntax geprüft; neue Tabellen und wesentliche Abfragen unter MariaDB 11.8.6 im Bootstrap-Modus angelegt/ausgeführt. HTTP-Tests mit PHP 8.4/SQLite. Abhängigkeiten der Test-/Buildumgebung aktualisiert; npm audit ohne gemeldete Schwachstellen zum Prüfzeitpunkt. Plugin-API gegen die veröffentlichten Obsidian-Typdefinitionen 1.14.4 abgeglichen. Die Laufzeit nutzt nur die von Obsidian bereitgestellte API und gebündelten eigenen Code.

**Nicht geprüft:** vollständiger visueller Lauf in einer echten Obsidian-Desktop-/Mobil-App, produktive ALL-INKL-Installation und mehrere echte Geräte. Die Vault-API wurde im Test simuliert; dies ersetzt keinen Abnahmetest auf dem Zielgerät. Anhänge werden von diesem Obsidian-Plugin nicht synchronisiert.

Das Update wurde nicht auf dem produktiven Server oder im Vault des Benutzers installiert.

---

# Frühere Prüfung: Chang 3.0

Stand: 11. November 2026. Tests ausschließlich mit synthetischen Daten; kein Zugriff auf das produktive ALL-INKL-Konto und keine echten Postfachzugänge.

## Automatisierte Prüfungen

**205 Prüfungen bestanden:**

| Bereich | Anzahl |
|---|---:|
| Bestehende API, Anmeldung, CSRF, Benutzertrennung, Upload, Clipper, Passwortänderung | 46 |
| Version-2-Funktionen: Freigaben, Verlauf, Metadaten, Suche, Backup/Wiederherstellung | 54 |
| Neue API: Konten/Rollen, Einladung/Reset, Sperren, Links, Offline-Konflikte, Wiederholungsschutz, Import und Duplikate | 59 |
| Simulierter IMAP-Import und Scheduler einschließlich doppelter Weiterleitung und deaktiviertem Konto | 26 |
| MIME-Parser: Unicode, HTML-Bereinigung, verschachtelte Teile, Anhang | 4 |
| IndexedDB, unveränderliche Sync-Warteschlange, verlorene Bestätigung, neuere lokale Änderung, Konflikterhalt, Bildzuschnitt | 11 |
| Clipper-Screenshot und Betreffcode | 5 |

Zusätzlich: PHP- und JavaScript-Syntax aller eigenen Anwendungsdateien; MariaDB 11.8.6 Tabellenanlage einschließlich neuer Tabellen und wesentlicher Abfragen im Bootstrap-Modus; npm audit ohne gemeldete Schwachstellen zum Prüfzeitpunkt. HTTP-Funktionstests liefen mit PHP 8.4 und SQLite, nicht mit einer laufenden ALL-INKL-MySQL-Verbindung.

## Im Browser geprüft

- Notiz mit sichtbarem Link zu einer zweiten Notiz, neue Bedienfelder und Benutzerverwaltung angezeigt.
- PDF-Anhang direkt gerendert, Seitenanzeige korrekt.
- Eigene Notiz bewusst lokal gespeichert, Offline-Editor geöffnet, Text geändert und lokal gespeichert.
- Testserver abgeschaltet, Offline-Seite neu geladen, gespeicherter Text weiterhin verfügbar.
- Testserver wieder gestartet; Synchronisierung erfolgreich, neue Version und geänderter Text online sichtbar.
- Scanner mit synthetischem Bild bedient, Ausschnitt mit Maus aufgezogen, Seite als JPEG übernommen, PDF erzeugt und an die Notiz angehängt. Gespeicherte PDF in Vorschau geöffnet. Separat Seitenzahl und Seitenverhältnis mit PDF-Parser geprüft.
- Teilen-Eingang über eine synthetische multipart-POST-Form im echten Service Worker ausgelöst; lokale Zwischenspeicherung, Weiterleitung, Übernahmevorschau und tatsächlicher Notizimport bestätigt.
- Einladungs-/Passwortfunktionen und Kontosperren über API mit Testkonten geprüft; Benutzeroberfläche ohne echte Zugangsdaten angesehen.

## Noch auf dem Zielsystem zu prüfen

- Upload/Schema-Migration auf deinem ALL-INKL-Webspace, tatsächliche PHP-Module und Größenlimits.
- Reale IMAP-Zustellung und Aliasheader beim Provider.
- Installation und Teilen-Menü auf deinen Android-/iOS-Geräten. Die simulierte Browserübergabe ersetzt keinen Betriebssystemtest.
- Echte Handykamera, verschiedene Kameraformate/Orientierungen und sehr große mehrseitige Scans.
- Vollständiger Lauf der Chrome-Erweiterung auf Fremdseiten; Screenshot-Endpunkt ist getestet.
- Mehrere gleichzeitig arbeitende Geräte unter realen Netzausfällen. Compare-and-swap, Wiederholungsbelege und lokaler Outbox-Erhalt sind automatisiert geprüft.

## Bewusste Grenzen

Manueller Zuschnitt statt automatischer Perspektivkorrektur; Offline nur ausgewählte eigene Textnotizen, keine Anhänge; keine garantierte Hintergrundsynchronisierung bei geschlossener App; kein automatischer Versand von Einladungslinks. Offlinekopien lassen sich nicht aus der Ferne löschen. E-Mail-Inhaltsduplikate werden konservativ erkannt, nicht unscharf zusammengeführt. Notizbackups enthalten eigene interne Verknüpfungen, keine Konten/Rollen/Freigaben und keine lokalen Offline-Entwürfe.

Keine Installation oder Änderung an der produktiven Website wurde durchgeführt.
