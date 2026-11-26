# Chang ↔ Obsidian einrichten

Chang 3.1 enthält das Plugin **Chang Sync 1.0.0** und die zugehörige PHP-Schnittstelle. Es verbindet ein eigenes Chang-Notizbuch mit einem Ordner in einem Obsidian-Vault. Ein Obsidian-Sync-Abonnement ist dafür nicht nötig. Das Plugin ist als manuell installierbares Paket enthalten, nicht im Obsidian-Pluginverzeichnis veröffentlicht.

## 1. Chang aktualisieren

1. Chang-Dateien, Datenbank und Obsidian-Vault sichern.
2. Aus diesem ZIP die Ordner `app` und `public` in deinen vorhandenen Chang-Ordner hochladen und gleichnamige Dateien ersetzen. Alle bisherigen Funktionen sind enthalten.
3. Deine vorhandene `config.php` und `storage` behalten. Keine Neuinstallation ausführen. Datenbanktabellen werden automatisch ergänzt; der Datenbankbenutzer braucht CREATE-Rechte.
4. Chang über HTTPS öffnen und mit Strg+F5 neu laden.

## 2. Verbindungsschlüssel erstellen

In Chang: **Einstellungen → Obsidian verbinden**.

- Ein eigenes Notizbuch auswählen, zunächst am besten ein kleines Testnotizbuch.
- Einen Namen wie „Obsidian Laptop“ vergeben und dein aktuelles Chang-Passwort eingeben.
- Schlüssel erstellen und sofort kopieren. Er wird nur einmal angezeigt.

Der Schlüssel darf alle Notizen in genau diesem Notizbuch lesen und bearbeiten. Er ist kein Clipper- oder Cronjob-Schlüssel. Andere Notizbücher und andere Benutzerkonten sind nicht erreichbar. In Chang kannst du jede Verbindung widerrufen. Passwortänderungen, Passwort-Reset und administrative Kontoänderungen machen vorhandene Schlüssel ungültig; anschließend einen neuen Schlüssel für dasselbe Notizbuch erstellen.

## 3. Plugin in Obsidian installieren

1. Obsidian schließen.
2. Den **gesamten Ordner** `obsidian-plugin/chang-sync` aus dem ZIP nach `<dein Vault>/.obsidian/plugins/chang-sync` kopieren. `main.js` und `manifest.json` müssen direkt in diesem Ordner liegen.
3. Obsidian wieder öffnen. Unter Einstellungen → Community-/Drittanbieter-Plugins die Verwendung eigener Plugins erlauben und **Chang Sync** einschalten.
4. In den Plugin-Einstellungen eintragen:
   - **Chang-Adresse:** die öffentliche Adresse deiner App, beispielsweise `https://notes.example.com`, wenn du Chang tatsächlich dort öffnest. Falls die App unter einem Unterordner liegt, dessen vollständige Adresse verwenden. Kein `/sync.php`, kein `?key=...` anhängen.
   - **Obsidian-Schlüssel:** den neu erstellten Schlüssel.
   - **Vault-Ordner:** beispielsweise `Chang`. Der Ordner darf anfangs leer sein; das Plugin legt ihn bei Bedarf an.
5. **Jetzt synchronisieren** drücken. Erst nach dem ersten erfolgreichen Test „Automatisch synchronisieren“ einschalten; Standardintervall fünf Minuten.

Alle Markdown-Dateien innerhalb dieses Ordners, auch in Unterordnern, werden an das ausgewählte Chang-Notizbuch übertragen. Andere Vault-Ordner werden nicht übertragen. Pro Vault/Plugin ist eine solche Verbindung eingerichtet. Ordner, Serveradresse, Konto und Notizbuch nach dem ersten Abgleich nicht wechseln. Für eine andere Verbindung einen separaten Vault verwenden. Ein neuer Schlüssel für denselben Server/Benutzer/dasselbe Notizbuch ist möglich.

## Was in beiden Richtungen synchronisiert wird

| Daten | Umsetzung |
|---|---|
| Neue Notizen | Chang-Notiz wird Markdown-Datei; neue Markdown-Datei im Sync-Ordner wird Chang-Notiz. |
| Notiztext | Markdown im Dateitext; Chang zeigt weiterhin seinen Texteditor. |
| Titel | Eigenschaft `chang_title`. Bei einer neuen Datei wird zunächst der Dateiname verwendet. |
| Schlagwörter | Obsidian-Eigenschaft `tags`, in Chang kommagetrennt. |
| Erinnerung | `chang_due_at`, leer oder UTC im Format `2026-12-01T12:00:00.000Z`. |
| Chang-Checkliste | `chang_checklist`, JSON-Text wie `[{"text":"Buchung prüfen","done":false}]`. Normale Markdown-Aufgaben im Text bleiben zusätzlich als Text erhalten. |
| Papierkorbstatus | `chang_deleted: true` bzw. `false`; bequem über die Plugin-Befehle. |

Anhänge, Bild-/PDF-Dateien, OCR, Freigaben, Chang-Verknüpfungen und der historische Versionsverlauf werden nicht in den Vault übertragen. Markdown-/Wikilinks im Text bleiben erhalten, werden aber nicht automatisch auf andere Dateinamen umgeschrieben. Verlinkte lokale Anhänge müssen bei Bedarf separat im Vault liegen. Weitere YAML-Eigenschaften wie `aliases` bleiben im Text erhalten; spezielle kollidierende Eigenschaften aus einem Chang-Text können in `chang_content_properties` gesichert werden. Dieses technische Feld nicht manuell ändern.

Neue heruntergeladene Dateien heißen beispielsweise `Reiseideen - chang-42.md`. Die ID verhindert Namenskollisionen. Umbenennen oder Verschieben **innerhalb** des Sync-Ordners bleibt möglich; die Zuordnung folgt `chang_id`, nicht dem Dateinamen. Der Chang-Titel wird anschließend über `chang_title` geändert. Titeländerungen auf Chang ändern diese Eigenschaft, nicht automatisch den vorhandenen Dateinamen. So werden bestehende Obsidian-Dateipfade nicht ständig umbenannt.

## Offline und Konflikte

Du kannst die Markdown-Dateien ohne Internet bearbeiten. Beim nächsten erfolgreichen Abgleich werden sie übertragen. Automatische Synchronisierung läuft nur, während Obsidian geöffnet und betriebsbereit ist; mobile Betriebssysteme können die App im Hintergrund anhalten.

Ändern sich beide Fassungen seit dem letzten gemeinsamen Stand, hält das Plugin diese Notiz an. Im Unterordner `_Konflikte` entstehen Kopien beider Fassungen und ein Hinweis. Diese Kopien werden nicht synchronisiert.

Über **Chang Sync → Konflikte prüfen** kannst du:

- **Chang übernehmen:** die aktuelle Serverfassung in die lokale Datei übernehmen.
- **Obsidian übernehmen:** deine lokale Fassung auf Chang übernehmen.

Vor der Übernahme wird die andere Fassung nochmals gesichert. Du kannst zuerst Inhalte aus den Konfliktkopien in die eigentliche Markdown-Datei zusammenführen und danach „Obsidian übernehmen“ wählen. Andere Notizen können weiter synchronisiert werden. Kopien mit derselben `chang_id` im normalen Sync-Ordner stoppen den Abgleich, damit nicht versehentlich zwei Dateien dieselbe Notiz überschreiben.

Nicht erhaltene Serverbestätigungen werden mit derselben Anfragekennung wiederholt. Dadurch erzeugt ein Verbindungsabbruch während des Anlegens nicht einfach eine zweite Notiz. Auch Änderungen während einer laufenden Übertragung werden berücksichtigt.

## Löschen und Wiederherstellen

Das Entfernen einer lokalen Markdown-Datei oder das Verschieben aus dem Sync-Ordner **löscht nichts auf Chang**. Die Serverfassung wird beim nächsten Lauf als lokale Datei wiederhergestellt.

Für bewusstes Löschen die Notiz öffnen und in Obsidian die Befehlspalette verwenden:

- **Chang Sync: Aktuelle verbundene Notiz in Chang-Papierkorb verschieben**
- **Chang Sync: Aktuelle verbundene Notiz aus Chang-Papierkorb wiederherstellen**

Die Datei bleibt erhalten; ihr Status wird synchronisiert. Auf Chang gelöschte Notizen erhalten ebenfalls `chang_deleted: true`. Es gibt keine endgültige Löschung durch das Plugin. Wird eine Chang-Notiz in ein anderes Notizbuch verschoben, bleibt ihre lokale Datei erhalten und wird angehalten. Nach dem Zurückverschieben erneut synchronisieren und gegebenenfalls den angezeigten Konflikt auflösen.

## Schlüssel und lokale Daten

Das Plugin speichert Verbindungsschlüssel, Zuordnungen, Ausgangsstände und ausstehende Übertragungen lokal in `.obsidian/plugins/chang-sync/data.json`. Diese Datei und Konfliktkopien enthalten private Daten. Nicht veröffentlichen und nicht in öffentliche Git-Repositories aufnehmen. Das ist keine Ende-zu-Ende-Verschlüsselung. Bereits heruntergeladene Dateien bleiben auch nach einer Kontosperre lokal vorhanden.

Bei mehreren Geräten für jedes Gerät einen eigenen Schlüssel für dasselbe Chang-Notizbuch verwenden. Die Plugin-Dateien installieren und jeweils einen eigenen Sync-Stand aufbauen. `data.json` nicht zwischen gleichzeitig laufenden Geräten hin- und hersynchronisieren. Zwei konkurrierende Synchronisierungsprogramme sollten nicht gleichzeitig denselben Ordner verwalten.

## Erster Funktionstest

1. Auf Chang eine Testnotiz anlegen → in Obsidian synchronisieren.
2. In Obsidian den Text ändern → synchronisieren → in Chang prüfen.
3. Im Obsidian-Sync-Ordner eine neue Markdown-Datei erstellen → synchronisieren.
4. Eine bereits synchronisierte Notiz auf beiden Seiten unterschiedlich bearbeiten → synchronisieren → Konfliktkopien und Auflösung prüfen.
5. Erst dann größere Bestände verbinden.

Wenn die Verbindung scheitert: die genaue Meldung in den Plugin-Einstellungen beachten. Häufige Ursachen sind eine falsche öffentliche App-Adresse, ein Clipper-Schlüssel statt eines Obsidian-Schlüssels, nicht vollständig hochgeladene Update-Dateien oder ein nach Passwortänderung ungültiger Schlüssel.

## Entwicklungsgrundlagen

Das Plugin verwendet Obsidian `requestUrl`, `Vault.process`, `onLayoutReady` und `registerInterval`:
- https://docs.obsidian.md/Plugins/Vault
- https://docs.obsidian.md/Plugins/Events
- https://github.com/obsidianmd/obsidian-api

Die Synchronisierungslogik und der Plugin-Adapter wurden mit einem echten lokalen PHP-Testserver und einer simulierten Vault-API geprüft. Ein vollständiger Lauf in deiner realen Obsidian-App, auf dem Smartphone oder auf deinem ALL-INKL-Account wurde nicht durchgeführt.
