Tests für Paket 2: Notizbücher (Farbe, umbenennen, löschen), Erinnerungen (erledigt, Kalender, Zähler), Dashboard, Filter, Versionsverlauf.
api-test.cjs               Server-Aktionen (34 Prüfungen)
oberflaeche-test.cjs       Bedienung im Browser
Beide laufen gegen eine lokale Testinstanz auf http://127.0.0.1:8790 (Benutzer a@example.test, siehe entwickler/TESTS.txt) und brauchen Playwright.
