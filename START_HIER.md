## Neu in Version 3.6

„Passwort vergessen?“ auf der Anmeldeseite: Link zum Zurücksetzen per E-Mail. Siehe **PASSWORT_ZURUECKSETZEN.md**.

## Neu in Version 3.5

Claude-API mit Modellauswahl, Suchfilter, formatierter Editor, Drag & Drop und Sprachnotizen. Siehe **CLAUDE_EINRICHTEN.md** und **UPDATE_LESEN.txt**.

# Chang 3.4 · ช้าง

Update für deine bestehende Chang-Installation auf ALL-INKL. Enthält auch die Funktionen aus Version 2.0. Keine Neuinstallation erforderlich.

**Zuerst `UPDATE_LESEN.txt` lesen.** Nur die Ordner `app` und `public` in den vorhandenen Chang-Ordner übertragen. `config.php`, Datenbank und `storage` bleiben bestehen. Zuvor eine vollständige Sicherung erstellen.

## Neu: Favoriten und Anhänge

Der beschriftete Stern speichert den Favoritenstatus sofort. Unter „Favoriten“ erscheinen markierte Notizen. Ungespeicherter Text wird dabei weder gespeichert noch verworfen. Anhänge, Upload und Vorschau stehen direkt unter dem Titel, oberhalb des Notiztexts.

## Google-Anmeldung

Zuerst **GOOGLE_LOGIN_EINRICHTEN.md** lesen. OAuth-Client bei Google anlegen, Client-ID und Secret in der bestehenden config.php ergänzen, danach einmal mit Chang-Passwort anmelden und das Google-Konto in den Einstellungen verbinden. Passwortlogin bleibt erhalten; keine offene Registrierung.

## Elegant und warm

Drei Spalten am Desktop, separate Listen- und Editoransicht am Handy, warme Farben und das ช้าง-Logo mit „every note. one place.“. Zusätzliche Aktionen findest du unter **Werkzeuge & Ansichten**, Aufgaben und Termine unter **Erinnerung & Checkliste**. Auch Login, Offline-Seite und Clipper sind farblich angepasst.

## Obsidian in beide Richtungen

`OBSIDIAN_EINRICHTEN.md` erklärt die Installation des enthaltenen Plugins. Synchronisiert werden neue Notizen, Titel, Markdown-Text, Tags, Erinnerung, Checkliste und Papierkorbstatus zwischen einem eigenen Chang-Notizbuch und einem Vault-Ordner. Anhänge bleiben in Chang. Gleichzeitige Änderungen werden als Konflikt gesichert.

## Weiterhin enthalten: Version 3.0

| Funktion | Verwendung |
|---|---|
| Handy-Teilen | Installierte PWA als Ziel im Teilen-Menü, sofern unterstützt. Übernahmevorschau mit Notizbuchauswahl. Alternative: „Importieren“. |
| Dokumentenscanner | Notiz öffnen → „Dokument scannen“ → Foto aufnehmen/auswählen → Rahmen aufziehen → Seite übernehmen → PDF anhängen. |
| Offline-Notizen | Eigene Notiz öffnen → „Offline speichern“. Unter „Offline-Notizen“ Titel, Text und Tags bearbeiten, lokal speichern und später synchronisieren. |
| Verknüpfte Notizen | „Notizen verknüpfen“. Hin- und Rückverweise erscheinen bei der Notiz, soweit der Benutzer das Ziel lesen darf. |
| Anhangsvorschau | „Vorschau“ beim Bild oder PDF. PDFs mit Seitenwechsel direkt in der Notiz. |
| Duplikaterkennung | Bereits gespeicherte Webadressen erkennen; identische neu eingegangene E-Mails ab diesem Update überspringen und protokollieren. |
| Benutzerverwaltung | Administratoren können Einladungen und Passwort-Links erstellen, Konten deaktivieren/reaktivieren und Rollen verwalten. |

## Bereits enthalten

Notizbücher, Favoriten, Papierkorb, Tags, Volltextsuche und gespeicherte Suchen; Checklisten, Erinnerungen in der App und Versionsverlauf; gemeinsame Notizbücher mit Lese-/Schreibrechten; mehrere erlaubte E-Mail-Absender, eigener Betreffcode, Sortierregeln und Importprotokoll; lokale OCR für Deutsch, Italienisch und Englisch; Backups und additive Wiederherstellung; Chrome-Clipper für Artikel, Auswahl, Link und Screenshot.

## Voraussetzungen und Grenzen

- Bestehende Chang-Installation, PHP 8.2+, PDO MySQL, mbstring, fileinfo, Sessions. Für E-Mails zusätzlich PHP-IMAP und der bestehende Cronjob.
- HTTPS und moderner Browser für PWA, Offline-Speicher und Kamera-/Teilen-Funktionen. Kein Node.js oder npm auf dem Webspace nötig.
- Offline werden bewusst gewählte **eigene aktive Notizen** gespeichert; keine geteilten fremden Notizen und keine Anhänge. Checklisten/Erinnerungen bleiben erhalten, werden offline aber nicht bearbeitet.
- Lokale Kopien sind unverschlüsselt im Browserprofil. Eine Kontosperre sperrt den Serverzugriff, kann schon gespeicherte Offline-Kopien aber nicht aus der Ferne löschen. Abmelden löscht lokale Kopien; ausstehende Änderungen vorher synchronisieren oder sichern und bewusst entfernen.
- Synchronisierung läuft bei geöffneter Offline-Seite auf Knopfdruck bzw. bei Rückkehr der Verbindung. Keine garantierte Hintergrundarbeit bei geschlossener App. Unveränderte Kopien werden bei „Jetzt synchronisieren“ vom Server aktualisiert.
- Konflikte überschreiben keine Fassung. Du kannst die Serverfassung ansehen, lokale Daten herunterladen, die lokale Fassung als neue Notiz speichern oder ausdrücklich die Serverfassung übernehmen.
- Kamera: manueller rechteckiger Zuschnitt und Drehung, bis zehn Seiten je PDF, maximal 10 MB. Keine automatische Kanten-/Perspektivkorrektur. JPEG/PNG/WebP; bei Bedarf vorhandenes Foto auswählen.
- Teilen-Menü abhängig von Betriebssystem/Browser und installierter PWA; keine Zusage für iOS. Manueller Import funktioniert als Alternative. Bis fünf Dateien, je 10 MB, zusammen 20 MB. Lokale Übergaben werden beim nächsten Öffnen nach 24 Stunden entfernt.
- Einladungs-/Passwort-Links werden manuell weitergegeben. Kein automatischer E-Mail-Versand. Das älteste vorhandene Konto wird beim Update Administrator, weitere bestehende Konten bleiben normale Benutzer.
- Die App ist nicht Ende-zu-Ende-verschlüsselt. Hosting- und Datenbankadministratoren können gespeicherte Daten lesen.

## Inhalt des Pakets

`app/` und `public/`: Serverupdate einschließlich aller lokalen OCR-/PDF-Bibliotheken. `chrome-extension/`: aktualisierte Chrome-Erweiterung, lokal auf dem Computer installieren. `entwickler/`: Tests und Abhängigkeitsnachweise, nicht auf den Webspace hochladen. `FUNKTIONEN_2.0.md`: Anleitung zu den weiterhin enthaltenen früheren Funktionen. `TESTBERICHT.md`: geprüfte Abläufe und offene Gerätetests.

Dieses Paket enthält **keine produktive Konfiguration, keine Zugangsdaten, keine Datenbank und keine privaten Anhänge**. Es wurde nicht auf deinem Webspace installiert.
