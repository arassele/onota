Tests für Paket 3: Bilder im Text, Link-Karten, Listen (Keep-Stil), E-Mail ohne Code.
api-test.cjs               Upload mit ID, Inline-Bild, Link-Vorschau, Aufgabenzähler, Einstellung (15 Prüfungen)
oberflaeche-test.cjs       Bedienung im Browser (Listen, Bilder, Karten, Einstellungen)
ssrf-test.php              Link-Vorschau darf keine internen Adressen abrufen:  php ssrf-test.php <Testinstanz>
mail-ohne-code-test.php    Entscheidung "Mail importieren?" inkl. SPF/DKIM:       php mail-ohne-code-test.php <Testinstanz>
lp-fixture.html            Beispielseite für die Link-Vorschau (nach <Testinstanz>/public kopieren)
Die Testinstanz läuft mit  ONOTA_TEST_ALLOW_PRIVATE=1 PHP_CLI_SERVER_WORKERS=6 php -S 127.0.0.1:8790 -t public
und braucht in config.php:  'link_preview_allow_private'=>getenv('ONOTA_TEST_ALLOW_PRIVATE')==='1'
(Diese Erlaubnis gibt es nur für Tests; die echte Installation sperrt interne Adressen immer.)
