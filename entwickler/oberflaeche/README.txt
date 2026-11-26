Tests für die Oberfläche (Spaltengriff, Seitenleiste, obere Leiste, Menüs, Dunkelmodus, Handy).
Laufen gegen eine lokale Testinstanz auf http://127.0.0.1:8790 (Benutzer a@example.test, siehe entwickler/TESTS.txt), brauchen Playwright.
Dunkelmodus: public/assets/theme.js setzt <html data-theme="light|dark">; dunkle Stile stehen in den CSS-Dateien unter ":root[data-theme="dark"]".
