# Chang 3.5 · Claude einrichten

1. Update hochladen: die Ordner `app` und `public` vollständig in die vorhandene Chang-Installation übertragen. Bestehende `config.php` und `storage` beibehalten. Vorher Dateien und Datenbank sichern.
2. Chang mit **Strg+F5** neu laden und anmelden.
3. **Einstellungen → Claude · KI-Unterstützung** öffnen.
4. Deinen eigenen **Anthropic-API-Schlüssel** und dein **Chang-Passwort** eintragen, dann **Claude speichern** klicken. Dabei wird der Schlüssel beim Anbieter geprüft und die Modellliste geladen. Der Schlüssel wird danach nicht mehr angezeigt.
5. Das gewünschte Modell auswählen, nochmals das Chang-Passwort eingeben und **Claude speichern** klicken. **Modelle neu laden** aktualisiert später die Auswahl anhand der verfügbaren Modelle deines API-Kontos.
6. Eine Notiz öffnen und **✦ Claude** wählen: Zusammenfassung, Aufgaben oder Schlagwörter. Angezeigten Titel/Text prüfen, Übermittlung bestätigen und den Vorschlag erstellen lassen. Erst **Vorschlag übernehmen** fügt ihn in den Entwurf ein. Danach die Notiz speichern.

Jeder Chang-Benutzer verwendet seinen eigenen Schlüssel und sein eigenes Modell. Es gibt keine automatisch voreingestellte Modell-ID. Keine Änderung der vorhandenen Datenbank- oder E-Mail-Zugangsdaten nötig.

## Übermittlung und Kosten

- Nur der gespeicherte Titel und Text der ausgewählten Notiz werden gesendet, keine Anhänge, E-Mails anderer Notizen oder Zugangsdaten. Ungespeicherte Änderungen werden vor dem Dialog gespeichert.
- Bis zu 50.000 Zeichen Notiztext, maximal 1.500 Ausgabetokens pro Anfrage; zehn Anfragen pro Benutzer und Stunde. Diese Grenzen sind kein Kostenbudget.
- Abrechnung erfolgt über dein Anthropic-API-Konto. Kostenlimits dort einstellen. Chang enthält keinen API-Schlüssel und kein Guthaben.
- Claude-Vorschläge können Fehler enthalten. Automatische Übernahme, Hintergrundanalyse und Audio-Transkription sind nicht aktiviert.
- Modelle und Berechtigungen werden direkt über die Anthropic-Modellliste abgerufen. Ein später abgeschaltetes Modell muss in den Einstellungen ersetzt werden.

## Server und Schlüssel

PHP benötigt OpenSSL und HTTPS-Ausgangszugriff mit gültiger CA-Konfiguration; `allow_url_fopen` muss aktiv sein. Keine zusätzlichen Composer- oder Node-Installationen auf dem Webspace erforderlich. API-Anfragen gehen serverseitig ausschließlich an `api.anthropic.com`, mit TLS-Prüfung und ohne Weiterleitungen.

API-Schlüssel liegen AES-256-GCM-verschlüsselt pro Benutzer im privaten Chang-Speicher, mit benutzergebundener Authentifizierung der verschlüsselten Daten. Die Master-Schlüsseldatei liegt separat daneben. Der Schutz ersetzt keinen sicheren Server: Wer vollständigen Zugriff auf beide Dateien hat, kann die Schlüssel entschlüsseln.

Der Speicher muss außerhalb des öffentlich erreichbaren Webverzeichnisses liegen oder durch die vorhandenen Apache-Zugriffsregeln geschützt sein. `claude-master.key` bei vollständiger Servermigration zusammen mit den verschlüsselten Dateien sichern. Normale Chang-Notizexporte und Benutzerbackups enthalten keine API-Schlüssel. Nach Verlust des Master-Schlüssels sind die API-Schlüssel neu einzutragen.

**Schlüssel entfernen** deaktiviert Claude für dein Chang-Konto. Einen kompromittierten API-Schlüssel zusätzlich im Anthropic-Konto widerrufen.

## Weitere Funktionen in diesem Update

- **Suche verfeinern:** Schlagwort, Quelle, Bearbeitungszeitraum und Anhangstyp kombinieren. Die bestehende Textsuche umfasst Titel, Text, Tags und bereits erkannten Anhangstext. Keine semantische Vektorsuche. Gespeicherte Suchen speichern weiterhin nur den Suchtext.
- **Drag & Drop:** Dateien in den Anhangsbereich ziehen (bis zu fünf, einzeln 10 MB, insgesamt 20 MB). Eigene Notizkarten auf ein eigenes Notizbuch ziehen. Die Notizbuchauswahl und Dateiauswahl bleiben als Alternativen verfügbar.
- **Formatierter Editor:** Überschriften, Fett/Kursiv, Listen, Checklisten, Tabellen, Links und Code. Wechsel zwischen WYSIWYG und Markdown. Gespeichert wird weiterhin Markdown für Obsidian und Offline-Bearbeitung. Inline-Bilder im Text sind ausgeblendet; Bilder als Anhänge öffnen. Offline bleibt der vorhandene Markdown-Texteditor verfügbar.
- **Sprachnotizen:** Mikrofon freigeben, aufnehmen, stoppen, anhören, anschließend anhängen. Bis fünf Minuten / 10 MB. Vor dem Anhängen bleibt die Aufnahme lokal. Bei Uploadproblemen lokal herunterladen. Aufnahme benötigt HTTPS, Mikrofonfreigabe und einen Browser mit MediaRecorder-Unterstützung. Kein automatisches Transkript. Audio kann oben bei den Anhängen abgespielt und in Backups gesichert werden.

## API-Dokumentation

- Modelle: https://platform.claude.com/docs/en/api/models/list
- Nachrichten: https://platform.claude.com/docs/en/api/messages/create

Die echten Anthropic-Anfragen und das Mikrofon auf deinem Gerät müssen nach Einrichtung vor Ort geprüft werden. Die ausgelieferte Version wurde lokal mit einem simulierten API-Anbieter getestet; sie wurde nicht auf deinen ALL-INKL-Webspace übertragen.
