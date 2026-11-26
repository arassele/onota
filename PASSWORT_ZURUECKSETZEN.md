# Passwort vergessen (ab 3.6)

Auf der Anmeldeseite gibt es jetzt den Link **„Passwort vergessen?“**. Dort gibt man die E-Mail-Adresse des Kontos ein und erhält einen persönlichen Link zum Festlegen eines neuen Passworts.

## So funktioniert es

- Der Link ist **eine Stunde** gültig und funktioniert **nur einmal**. Ein neu angeforderter Link macht ältere ungültig.
- Die Antwort ist immer gleich, egal ob die Adresse existiert. So lässt sich nicht herausfinden, welche Konten es gibt.
- Deaktivierte Konten erhalten keine E-Mail.
- Nach dem Zurücksetzen werden alle bestehenden Sitzungen abgemeldet, der Clipper-Schlüssel gesperrt und eine Google-Verknüpfung entfernt (wie beim Passwort-Link durch Administratoren).
- Begrenzung: 5 Anfragen je IP-Adresse in 15 Minuten, 3 Anfragen je E-Mail-Adresse pro Stunde.
- Jede Anforderung erscheint unter „Letzte Verwaltungsaktionen“ als `reset_requested`.

## Einrichtung (ALL-INKL)

Versendet wird mit PHP `mail()`, das bei ALL-INKL ohne weitere Einrichtung funktioniert. Empfohlen: in der bestehenden `config.php` eine **existierende** Absenderadresse deiner Domain eintragen, damit die Mails nicht im Spam landen:

```php
'mail_from' => 'chang@deine-domain.de',
```

Ohne Eintrag wird `noreply@<Domain aus base_url>` verwendet.

Ausschalten (dann nur noch Passwort-Links durch Administratoren):

```php
'password_reset_mail' => false,
```

Nach dem Update einmal selbst testen: abmelden, „Passwort vergessen?“, Mail abwarten (auch Spam-Ordner prüfen), Link öffnen, neues Passwort setzen.

## Geänderte Dateien

`app/advanced.php`, `public/api.php`, `public/shell.html`, `public/assets/app.js`, `public/assets/warm.css`
