# Changelog

## 0.3.0 – 05.12.2026
**Navigation und Startseite**
- Unten: **Start · Lernen · Üben · Karteikarten**. Der Info-Knopf oben rechts ist weg, das Glossar hat keinen eigenen Reiter mehr.
- **Startseite:**
  - Balken „Lernfortschritt“: türkis = richtig, pink = offen, grau = unbearbeitet, ohne Prozentzahl.
  - **Lern-Dashboard:** aktive Lernzeit oder gelöste Aufgaben, für 24 Std., Woche, Monat oder Jahr. Die Lernzeit zählt nur, solange die App benutzt wird, und pausiert nach 2 Minuten ohne Eingabe.
  - Karte **„Aufgaben offen“** mit großer Zahl und Ringdiagramm. Antippen zeigt die offenen Aufgaben je Modul.
  - Button **Glossar**, darunter **Info** (Über & Quellen) und **Einstellungen** (Hell/Dunkel, Fortschritt zurücksetzen).

**Neue Wertung**
- Jede Aufgabe wird **einmal** beantwortet. Bei einer falschen Antwort steht ein Hinweis auf den Abschnitt zum Nachlesen da, die Lösung wird nicht verraten. Die Aufgabe ist danach gesperrt.
- Neuer Bereich **„Aufgaben wiederholen“** oben auf jeder Modulseite:
  - Er enthält alle falsch beantworteten Aufgaben des Moduls, nach Lektion sortiert.
  - „Zum Lerntext“ springt zum Abschnitt, ein fester Button „Zurück zur Aufgabe“ führt wieder hin.
  - Die Aufgaben lassen sich beliebig oft versuchen, mit jedes Mal neu gemischten Antworten.
- Status je Aufgabe: unbearbeitet · richtig · offen · **nachgeholt** (zählt als richtig).
- Im Hintergrund gespeichert: erster Versuch und Zahl der Versuche je Aufgabe.

**Design**
- **Pink** für alles „Schlechte“: falsche Antworten, offene Aufgaben, Minuswerte und Verluste.
  - Dunkel #F472B6, hell #DB2777; für Schrift im hellen Modus #BE185D wegen der Lesbarkeit.
  - Türkis-Schrift ist im hellen Modus dunkler (#0F766E).
- **Reihenfolge-Aufgaben per Ziehen** am Griff, mit Finger und Maus. Alternativ per Pfeiltasten.
- Antwortmöglichkeiten erscheinen gemischt, damit die richtige Antwort nicht meist oben steht.

**Inhalte Modul 1**
- **Keine Quellennamen mehr im Lesetext.** Rund 200 Stellen wie „Laut OpenStax …“ sind entfernt. Die Herkunft steht hinter „Wo steht das?“.
- **Aufgaben etwas anspruchsvoller:** mehr Anwenden, Details und Verknüpfen, plausible falsche Antworten. Etwa ein Drittel bleibt einfach.
- **Rechenaufgaben** nutzen nie die Zahlen der Beispielrechnungen.
- **Zuordnen** mit 3–6 Paaren, z. B. SMART mit allen 5 Buchstaben.
- **Rückblicke** zeigen nur noch auf frühere Lektionen.
- **Modultest** neu geschrieben: 20 Aufgaben aus allen Lektionen.
- **Lenas SMART-Ziel** hat jetzt einen festen Endpunkt: „bis zu meinem 38. Geburtstag“. Vorher stand dort „mindestens 10 Jahre“, das ist keine Frist.
- Alle 305 Aufgaben wurden zweimal geprüft, rund 40 inhaltliche Fehler und Unschärfen sind behoben. Die Liste steht in `docs/pruefprotokoll.md` und am Ende von `docs/pruefliste.md`.

**Technik**
- Inhalte, `app.js` und CSS werden nach einem Update sicher frisch geladen. Sie laufen nicht mehr ungeprüft durch den Browser-Zwischenspeicher, und an den Dateinamen hängt jetzt die Versionsnummer.
- Fortschritt aus 0.2: Die Antworten werden einmalig mit Hinweis zurückgesetzt, weil die Aufgaben neu sind. Hell/Dunkel und Karteikarten-Runden bleiben erhalten.
- `tools/pruefen.py` prüft zusätzlich:
  - Quellennamen im Text
  - Rückblicke auf die eigene Lektion
  - Zuordnen-Anzahl
  - Rechenergebnisse, die schon im Text stehen
  - Lena-Markierungen
  - das Feld `ref` im Modultest

## 0.2.1 – 05.12.2026
- **Updates kommen zuverlässiger aufs Handy:**
  - Der Service Worker fragt bei jedem Laden beim Server nach, statt eine bis zu 10 Minuten alte Kopie aus dem Browser-Zwischenspeicher zu nehmen.
  - Fehlt online eine einzelne Datei, scheitert die neue Version nicht mehr komplett.
  - Die App sucht beim Start aktiv nach einer neuen Version und lädt sich nach dem Wechsel einmal neu.
- Versionsnummer unter ⓘ → Über & Quellen: 0.2.1, damit man auf dem Handy sieht, welche Version läuft.

## 0.2.0 – 05.12.2026
**Neue Lernmethode**
- Lektionen sind jetzt **Lesetexte zum Runterscrollen**, gegliedert in Abschnitte von 150–300 Wörtern. Die wischbaren Infokarten aus 0.1.0 gibt es nicht mehr.
- Nach jedem Abschnitt kommen 4–6 Aufgaben aus **10 Typen**: Multiple Choice, Mehrfachauswahl, Wahr/Falsch, Lückentext, Zuordnen, Reihenfolge, Rechnen, Fehler finden, Fallfrage Lena und Ablesen.
- Beantwortete Aufgabenblöcke **klappen ein** („Aufgaben · 4 von 5 richtig“). Ein Tippen klappt sie wieder auf, und die Antworten lassen sich ändern.
- **Wertung:** Eine korrigierte Antwort zählt als richtig gelöst. Der erste Versuch wird zusätzlich gespeichert (für ein späteres Statistik-Dashboard, noch nicht angezeigt).
- **Textgestaltung:**
  - Fachbegriffe sind türkis und antippbar, Kernaussagen fett.
  - Es gibt Boxen für Merke, Lena, Rückblick (mit Link zur Original-Lektion), Beispielrechnung und Ausblick.
  - Diagramme sind selbst gezeichnet, z. B. die Zinseszins-Kurve.
- Ein **Quellen-Button** an jedem Abschnitt zeigt alle Fundstellen.

**Aufbau und Inhalte**
- **Lernpfad mit 8 Modulen** in neuer Reihenfolge, alle frei wählbar.
- **Modul 1 komplett neu:**
  - 17 Lektionen in 5 Teilen, 51 Abschnitte und 272 Aufgaben, etwa 5 Stunden Lernzeit
  - Modulstart („Was du schon kannst / Was jetzt neu dazukommt“)
  - Modulende mit Zusammenfassung und Brücke zu Modul 2
  - Modultest mit 20 Aufgaben
- **Zweite Quelle:** LibreTexts *Personal Finance for College Students* (CC BY 4.0). Dazu gibt es ein Quellenregister mit sieben Quellen und ihren Rollen.
- **Glossar:** 68 Begriffe, jeder mit Heimat-Lektion und Links zu den Stellen, an denen er sonst vorkommt.
- **Karteikarten** werden aus dem Glossar erzeugt (68 Karten).
- **Fallbeispiel „Lena“** (28, 5.000 €) als eigener Box- und Aufgabentyp, zentral abschaltbar.
- Neue Dokumente: Modul-Vorlage, Begriffsliste („kein Vorgriff“, automatisch geprüft), Lenas Verlauf und das Quellenregister.
- Die Prüfliste markiert jetzt jeden Abschnitt mit „2 Quellen“ oder „1 Quelle“.

**Sonstiges**
- „Über & Quellen“ zeigt das Ziel der App, alle genutzten Quellen mit Lizenz-Link, den Hinweis „Inhalte übersetzt, gekürzt und didaktisch bearbeitet“ und „Erstellt mit Unterstützung von Claude“.
- Der alte Fortschritt aus 0.1.0 passt nicht mehr. Er wird beim ersten Start einmalig zurückgesetzt, mit einem kurzen Hinweis. Die Hell/Dunkel-Einstellung bleibt erhalten.
- Die Leseposition wird gespeichert. Beim Öffnen geht es an derselben Stelle weiter.

## 0.1.0 – 04.12.2026 (Testversion)
- Erste Version als PWA (HTML/CSS/JS ohne Framework, offline nutzbar, Platzhalter-Icon).
- Lernpfad mit Modul 1–7; nur Modul 1 „Finanz-Grundlagen“ ist mit Inhalt gefüllt (16 Lektionen), Modul 2–7 sind als „kommt bald“ markiert.
- Wischbare Infokarten mit antippbaren Fachbegriffen und „Wo steht das?“-Quellenbutton.
- Aufgabenkarten: Multiple Choice, Wahr/Falsch, Zuordnen, Rechnen, jeweils mit sofortiger Rückmeldung und Quelle.
- Abschnitts-Abschluss mit Ein-Satz-Zusammenfassung; Übersicht „X von Y richtig · Z falsch“ pro Lektion und Modul.
- Karteikarten: Stapel Modul 1 und Gesamtstapel, 3D-Umdrehen, Wischen (rechts gewusst, links nochmal).
- Glossar mit Suche.
- „Über & Quellen“ mit vollständiger Quellenangabe (CC BY 4.0), Hell/Dunkel-Umschalter und Zurücksetzen.
- Fortschritt wird nach jeder Karte gespeichert; beim Öffnen geht es an derselben Stelle weiter.
- Übungsteil nur als Platzhalter.
