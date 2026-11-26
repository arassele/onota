# Weiterhin enthaltene Chang-Funktionen

EIGENER KURZER BETREFFCODE
Einstellungen > Notizen per E-Mail > Eigener kurzer Code.
Beispiel: idee7. Danach lautet ein Betreff: Reiseplanung [n:idee7].
4–32 Zeichen, Buchstaben/Ziffern/Bindestrich/Unterstrich; Schreibweise beachten.
Zuerst mindestens eine eigene Absenderadresse speichern. Kurze Codes sind
leichter zu erraten; deshalb akzeptiert Chang sie nur zusammen mit einer
Absenderliste. Die Absenderangabe ist keine kryptografische Identitätsprüfung.
Eine Änderung ersetzt den alten Code. Der Code wird aus dem Notiztitel entfernt.
Dein separates Empfangspostfach bleibt bestehen. Login-Adresse, erlaubte
Absenderadressen und Empfangspostfach sind drei unterschiedliche Angaben.
owner_email in config.php muss weiterhin der echten Chang-Login-Adresse
entsprechen; username und password gehören zum separaten IMAP-Postfach.

E-MAIL-SORTIERREGELN UND PROTOKOLL
Einstellungen > E-Mail-Zuordnung: Für eine Absenderadresse ein eigenes
Zielnotizbuch auswählen, dann Zuordnung speichern. Maximal 20 Regeln;
bei mehreren passenden Regeln gilt die erste. Ohne Regel: erstes eigenes
Notizbuch (normalerweise Eingang). Die Absenderliste muss separat passen.
„Importprotokoll anzeigen“ zeigt die letzten 100 Ereignisse des eigenen Kontos,
maximal 200 werden gespeichert. Das Protokoll beginnt mit diesem Update.
Übersprungene Nachrichten müssen nach einer Korrektur erneut gesendet werden.
Importierte Nachrichten erhalten unterstützte Anhänge und eine Original.eml.
Je Datei maximal 10 MB, Nachricht maximal 15 MB. Hinweise zu ausgelassenen
Anhängen/Originalen stehen in der Notiz. Original.eml enthält auch Mailheader;
beim Teilen des Notizbuchs wird sie mit freigegeben.

PERSÖNLICHE EMPFANGSADRESSE OHNE BETREFFCODE (OPTIONAL)
Diese Funktion benötigt einmalige Einrichtung bei ALL-INKL:
- Eine separate Adresse pro Person anlegen, die im zugeordneten IMAP-Postfach
  landet. Ein separates Postfach pro Person ist am einfachsten.
- Im betreffenden mailboxes-Eintrag der bestehenden config.php ergänzen:
      'recipient_addresses' => ['notizen-andreas@deine-domain.it'],
  Dies ist nur ein Beispiel. Den echten, bei ALL-INKL eingerichteten Alias
  verwenden. Die Adresse nicht mehreren Chang-Benutzern zuordnen.
- In Chang > Einstellungen > E-Mail-Zuordnung die zugeordnete Adresse
  auswählen und speichern. Eine gespeicherte Absenderliste ist erforderlich.
- Eine neue Testmail ohne Code von einem erlaubten Absender schicken und das
  Importprotokoll prüfen. Der Server muss die tatsächliche Zustelladresse
  in Delivered-To, X-Original-To oder Envelope-To liefern. Ein bloßes To-Feld
  reicht absichtlich nicht. Falls ALL-INKL bei einer Weiterleitung den Alias
  nicht so erhält, separates Postfach nutzen oder beim Betreffcode bleiben.
Chang legt keine Adresse im ALL-INKL-KAS automatisch an. Diese Zuordnung
verhindert, dass Benutzer beliebige fremde Empfangsadressen wählen können.

NOTIZEN, SUCHE UND ZUSAMMENARBEIT
- Schlagwörter: wie bisher kommagetrennt in jeder Notiz. Die Suche findet
  Titel, Text, Tags und gespeicherten OCR-Text. Mit „Suche speichern“ einen
  Suchtext benennen; gespeicherte Suchen sind pro Benutzer privat.
- Checklisten: Aufgaben ergänzen und abhaken, anschließend Speichern.
- Erinnerung: Datum/Uhrzeit in deiner Ortszeit setzen und speichern. Fällige
  Notizen erscheinen über „Erinnerungen“. Anzeige wird bei geöffnetem Chang
  minütlich aktualisiert. Keine Push-/E-Mail-Erinnerung bei geschlossener App.
- Teilen: „Notizbuch teilen“, eigenes Notizbuch, Login-Adresse eines bereits
  vorhandenen Chang-Benutzers, Lesen oder Bearbeiten wählen. Freigaben gelten
  für alle enthaltenen Notizen, Anhänge und deren Verlauf. Entziehen wirkt
  auf weitere Serverabrufe; bereits heruntergeladene Dateien bleiben beim
  Empfänger. Nur Eigentümer verwalten Freigaben oder verschieben Notizen.
- Versionen: „Versionsverlauf“ zeigt bis zu 50 ältere gespeicherte Fassungen
  pro Notiz ab diesem Update. Wiederherstellen übernimmt Text, Titel, Tags,
  Checkliste und Erinnerung; Anhänge und Freigaben bleiben unverändert.
  Gleichzeitige Bearbeitungen werden anhand der Versionsnummer abgefangen.

PDF-/BILD-TEXTERKENNUNG
Beim Anhang auf „Text erkennen“ klicken, Ergebnis prüfen und Suchtext speichern.
Deutsch, Italienisch oder Englisch in den Einstellungen wählen.
Die Programme und Sprachmodelle liegen vollständig auf deinem Webspace.
Dateien werden im Browser verarbeitet; keine kostenpflichtige OCR-API und
keine Übertragung der Dokumente an externe OCR-Dienste.
PDFs: vorhandener Text wird ausgelesen; Seiten mit kaum Text werden gerendert
und erkannt. Bei PDFs mit gemischten Bild- und Textbereichen können Bildtexte
unentdeckt bleiben. Maximal 50 Seiten/300.000 Zeichen, je Datei maximal 10 MB.
Große Scans können auf dem Handy langsam sein. Erkennung ist nicht fehlerfrei.
Moderne Browser mit WebAssembly/JavaScript-Modulen erforderlich.

BACKUPS
Einstellungen > Tägliches Backup aktivieren und Einstellung speichern.
Der erste Cronjob des UTC-Tages erstellt eine Sicherung; es bleiben maximal
sieben erfolgreiche Sicherungen je Benutzer erhalten. „Jetzt sichern“ löst
manuell ein Backup aus. Enthalten: eigene Notizbücher, Notizen, Anhänge,
OCR-Texte, Checklisten, Termine, Verlauf und gespeicherte Suchen.
Nicht enthalten: Passwörter, Schlüssel, Freigaben, Kontoeinstellungen,
config.php und lediglich mit dir geteilte fremde Notizbücher.
Backups liegen geschützt in storage/backups. Zusätzlich herunterladen und
außerhalb dieses Webspace aufbewahren; eine Sicherung auf demselben Server
schützt nicht vor dem Verlust des ganzen Webspace.
Maximal 40 MB Anhänge insgesamt und 64 MB je JSON-Backup. Bei größeren
Beständen vollständige Datenbank- und storage-Sicherung über Hosting verwenden.
Wiederherstellen importiert zusätzliche Notizbücher mit „Import · …“.
Bestehende Daten bleiben unverändert; wiederholter Import erzeugt Kopien.
Fehlgeschlagene automatische Sicherungen stehen im Protokoll. Ein kleineres
Hosting-Upload-/Speicherlimit kann die genannten Anwendungsgrenzen reduzieren.

