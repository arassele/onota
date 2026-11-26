Test der Chrome-Erweiterung (Rechtsklick, Tastenkürzel-Aktionen, Bildschirmausschnitt)

Nur gegen eine lokale Wegwerf-Testinstanz verwenden (PHP-Testserver auf 127.0.0.1:8790 mit
synthetischem Konto a@example.test / Testpasswort-123! und einem Notizbuch "Reisen").
1. clip-test.html in den public-Ordner der Testkopie legen.
2. node ext-test.cjs
Das Skript kopiert die Erweiterung nach ./ext-copy, ergänzt dort nur für den Test
host_permissions "<all_urls>" und lädt sie in Chromium (channel "chromium", headless).
