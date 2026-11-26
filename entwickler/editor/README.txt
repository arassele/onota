Tests für den Onota-Editor (public/assets/oeditor.js)

md-test.cjs                    Markdown <-> Blöcke ohne Browser (59 Prüfungen):   node entwickler/editor/md-test.cjs
browser-eingabe-test.cjs       Tippen, Kürzel, "/"-Menü, Leiste, Rückgängig, Einfügen, Speichern
browser-notiz-test.cjs         Echte Notiz: Rundlauf, Backspace, Löschen, Einfügen von HTML, Autospeichern
browser-ansichten-test.cjs     Handy, dunkler Modus, Papierkorb (nur lesen)

Die Browser-Tests laufen gegen eine lokale Testinstanz auf http://127.0.0.1:8790 mit dem Benutzer a@example.test
(siehe entwickler/TESTS.txt) und brauchen Playwright.
