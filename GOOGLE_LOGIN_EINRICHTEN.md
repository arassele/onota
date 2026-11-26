# Google-Anmeldung für Chang 3.3

## 1. Update hochladen

Bestehenden Chang-Ordner und Datenbank sichern. Die Ordner `app` und `public` aus diesem Paket vollständig über die vorhandenen Ordner kopieren. `config.php` und `storage` behalten. `install.php` nicht erneut ausführen. Neue Tabelle `google_accounts` wird automatisch angelegt; Datenbankbenutzer benötigt CREATE-Rechte. Obsidian-Plugin unverändert.

## 2. OAuth-Client bei Google einrichten

Öffne https://console.cloud.google.com/ und wähle/erstelle ein Projekt für Chang. Unter Google Auth Platform die App-Konfiguration einrichten: Name „Chang“, Support-E-Mail und Kontaktadresse. Für private Google-Konten den externen Nutzertyp wählen. Falls das Projekt im Testmodus bleibt, die gewünschten Google-Konten als Testnutzer eintragen. Für weitere Nutzer den passenden Veröffentlichungsstatus einrichten; zusätzliche Anforderungen zeigt Google in der Konsole an.

Unter Clients einen OAuth-Client vom Typ **Webanwendung** anlegen. Als autorisierte Weiterleitungs-URI die öffentliche Chang-Adresse mit `/google.php` am Ende eintragen. Exakt dieselbe Adresse muss aus `config.php` → `base_url` entstehen.

- Wenn Chang unter `https://notes.example.com` erreichbar ist und die Subdomain direkt auf den public-Ordner zeigt: `https://notes.example.com/google.php`
- Wenn du weiterhin `https://example.com/onota/public` nutzt: `https://example.com/onota/public/google.php`

Nur die tatsächlich verwendete Adresse konfigurieren. Kein doppelter Schrägstrich. Client-ID und Client-Secret kopieren. Keine Gmail-, Drive- oder Kalender-API aktivieren: Chang fordert ausschließlich `openid email` für die Anmeldung an. Es werden weder Mails noch Dateien aus Google gelesen.

## 3. config.php ergänzen

Innerhalb des bereits vorhandenen zurückgegebenen Arrays, vor der letzten `];`, diesen Eintrag ergänzen. Der vorhergehende Eintrag muss mit Komma enden. **Nicht die ganze config.php ersetzen.**

```php
'google_login' => [
    'enabled' => true,
    'client_id' => 'DEINE-CLIENT-ID.apps.googleusercontent.com',
    'client_secret' => 'DEIN-CLIENT-SECRET',
],
```

`base_url` muss eine HTTPS-Adresse ohne abschließenden Schrägstrich sein. Beispiel bei Subdomain: `'base_url' => 'https://notes.example.com',`. Niemals das Secret in HTML, JavaScript oder die Chrome-Erweiterung eintragen. Die Konfigurationsdatei liegt außerhalb von public.

PHP braucht OpenSSL und HTTPS-Zugriff über `allow_url_fopen` auf `oauth2.googleapis.com` und `www.googleapis.com`. Bei Server-/Zertifikatsproblemen TLS-Prüfung nicht deaktivieren, sondern Hosting-Konfiguration prüfen lassen.

## 4. Einmalig verbinden

1. Chang mit bisheriger E-Mail und Chang-Passwort öffnen.
2. Einstellungen → Google-Anmeldung.
3. Chang-Passwort bestätigen und „Google-Konto verknüpfen“ wählen.
4. Bei Google das gewünschte Konto auswählen und zu Chang zurückkehren.
5. Abmelden, dann „Mit Google anmelden“ testen.

Google-E-Mail und Chang-E-Mail dürfen unterschiedlich sein. Die Verbindung nutzt Googles stabile Konto-ID; es gibt keine automatische Kontozuordnung anhand einer gleichen E-Mail-Adresse. Ein Google-Konto kann nur einem Chang-Konto zugeordnet werden. Neue Personen zuerst wie bisher über die Benutzerverwaltung einladen, Passwort festlegen lassen und anschließend verknüpfen.

## 5. Entfernen und Wiederherstellen

Die Google-Verknüpfung lässt sich in den Einstellungen mit dem Chang-Passwort entfernen. Dabei werden andere Sitzungen sowie Clipper- und Obsidian-Schlüssel ungültig. Die aktuelle Chang-Sitzung und das Passwort bleiben nutzbar. Eine Passwortwiederherstellung über einen Administrator-Link entfernt die Google-Verknüpfung ebenfalls; danach bei Bedarf neu verbinden. Eine normale Passwortänderung im Konto behält die Google-Verknüpfung bei.

Deaktivierte Chang-Konten können sich auch mit Google nicht anmelden. Um Google für die gesamte Installation auszuschalten, `enabled` auf `false` setzen. Der Passwortlogin bleibt verfügbar.

## Fehlerbehebung

- Button fehlt: `enabled`, Client-ID, Client-Secret und HTTPS-`base_url` prüfen; Strg+F5.
- `redirect_uri_mismatch`: Google-Konsole und `base_url` exakt abgleichen.
- Google verweigert Zugriff im Testbetrieb: Google-Konto als Testnutzer hinterlegen.
- „Noch nicht verknüpft“: zunächst Passwortlogin und Schritte unter „Einmalig verbinden“.
- Abgelaufen: Anmeldevorgang erneut starten; derselbe Vorgang kann nur einmal und höchstens zehn Minuten verwendet werden. Nur einen Google-Anmeldevorgang pro Browsersitzung gleichzeitig durchführen.

## Prüfung und Grenzen

49 lokale Sicherheits-/HTTP-Prüfungen bestanden (Signatur und Claims, State/Nonce, PKCE-Weiterleitung, Kontoverknüpfung, Deaktivierung, Passwort-/CSRF-Schutz, Wiederherstellung). Ein echter Google-Durchlauf und Browserdarstellung wurden noch nicht geprüft: dafür fehlen die OAuth-Zugangsdaten und die aktivierte Installation auf deiner Domain. Dieses ZIP ist kein Nachweis einer bereits erfolgten Aktivierung auf dem Webspace.

## Technische Quellen

- Google OIDC Server Flow: https://developers.google.com/identity/openid-connect/openid-connect
- Tokenprüfung: https://developers.google.com/identity/sign-in/web/backend-auth
- Google-Button: https://developers.google.com/identity/branding-guidelines

Es werden keine Google-Zugriffs- oder Refresh-Tokens gespeichert. Chang speichert die gehashte stabile Google-Konto-ID und die bei Verknüpfung bestätigte E-Mail-Adresse. Die vorhandenen Notiz-, E-Mail-Import- und Obsidian-Daten bleiben in Chang.
