# Test auf echten Geräten (ca. 15 Minuten)

Die automatischen Tests laufen im Browser-Emulator. Diese Dinge lassen sich dort nicht verlässlich prüfen und gehören einmal pro größerer Änderung auf ein echtes Handy (Android/Chrome und, falls vorhanden, iPhone/Safari). Zum Abhaken: Nummer, Ergebnis, bei Fehlern kurze Notiz oder Bildschirmfoto.

## Vorbereitung
- App im Browser öffnen, anmelden, danach „Zur Startseite hinzufügen" / „App installieren" und die installierte App starten.
- Einmal hell, einmal dunkel (Systemeinstellung des Geräts umschalten).

## Notizliste und Auswahl
1. Notiz **lang drücken** (ca. ½ Sekunde): Auswahlmodus startet, die Leiste erscheint unten, nichts springt.
2. Weitere Notizen antippen, **Auswählen/Verschieben/Favorit/Export/Papierkorb** je einmal benutzen. Die Leiste verdeckt keine Karte, Beschriftungen sind lesbar.
3. Nach „Papierkorb" erscheint der Hinweis mit **Rückgängig**, Rückgängig stellt die Notizen wieder her.
4. Tippen in die **obere rechte Ecke einer Karte** (außerhalb des Auswahlmodus) öffnet die Notiz, wählt sie nicht aus.
5. Scrollen der Liste mit dem Finger geht flüssig, ein Wisch startet keine Auswahl.

## Notizbücher
6. Notizbuch in der Chip-Leiste **lang drücken**: Menü (Umbenennen, Farbe, Löschen) erscheint. Alternativ den **Drei-Punkte-Knopf** am aktiven Notizbuch antippen.
7. Farbe ändern, Notizbuch umbenennen. Die Chip-Leiste lässt sich seitlich wischen.
8. Notiz auf ein Notizbuch **ziehen** (Maus/Tablet mit Maus; auf dem Handy per „Verschieben" in der Auswahlleiste).

## Editor
9. Notiz öffnen, Text **markieren**: die Formatierleiste erscheint **über der Tastatur** und wird nicht vom Android-Kopieren-Menü verdeckt. Fett, Kursiv, Link bedienen.
10. Checkliste anlegen, Kästchen antippen, neue Zeile mit Enter. Abgehakte rutschen ans Ende.
11. Bild einfügen (Kamera/Galerie), es erscheint im Text.
12. Vom Editor zurück zur Liste: Titel und Vorschau stimmen.

## Anzeige und Bedienung
13. **Schriftgröße** in den Geräteeinstellungen auf Maximum: nichts wird abgeschnitten, die Auswahlleiste bricht in zwei Reihen um, kein seitliches Scrollen.
14. Gerät **quer** halten: Liste und Editor bleiben bedienbar.
15. Einstellungen als Seite: Zurück-Taste des Geräts geht zurück in die Liste, nicht aus der App.
16. Unterer Dock: alle Knöpfe erreichbar, auch mit Gesten-Navigation des Geräts.

## Screenreader (TalkBack / VoiceOver), 5 Minuten
17. Durch die Notizliste wischen: jede Karte wird mit Titel gelesen, im Auswahlmodus mit „ausgewählt/nicht ausgewählt".
18. Auswahlleiste: Knöpfe haben Namen („Verschieben", „Papierkorb" …), die Anzahl wird angesagt.
19. Dialog „In den Papierkorb verschieben?" liest die Frage, Fokus liegt auf „Abbrechen".
20. Einstellungen öffnen: Der Hintergrund ist nicht mehr erreichbar, Schließen bringt den Fokus zurück.

## Notizen per E-Mail (nur mit deinem echten Postfach)
21. Einstellungen → Capture → Notes by email: IMAP-Server, Port, Ordner, Benutzer, Passwort eintragen, **Test connection**: „Verbindung erfolgreich" mit Anzahl Nachrichten. Falsches Passwort: verständliche Fehlermeldung.
22. Speichern. Mail mit deinem Code im Betreff an das Postfach senden, Cron-Aufruf abwarten (oder die Cron-Adresse einmal im Browser öffnen): Die Notiz erscheint im Eingang, die Mail wird als gelesen markiert.
23. „Emails without a code" einschalten, Mail von einer gespeicherten Absenderadresse ohne Code senden: Notiz erscheint.

## Ergebnis eintragen
Gerät, Browser-Version, Datum, nicht bestandene Nummern. Fehler am besten mit Bildschirmfoto an die Entwicklung geben.
