# Trading-Lern-App · Version 0.3.0

## Ziel der App
Mit der App lernt man Trading **und** Investieren vom absoluten Laien bis zum Wissensstand eines Profis, ausschließlich auf Basis geprüfter Quellen, und übt das Wissen danach ohne echtes Geld. Die App ist keine Anlageberatung, gibt keine Kauf- oder Verkaufssignale und verspricht keine Gewinne.

## Was drin ist (0.3.0)
- **Navigation unten:** Start · Lernen · Üben · Karteikarten. Die **Startseite** zeigt den Lernfortschritt (türkis = richtig, pink = offen, grau = unbearbeitet), ein Lern-Dashboard (Lernzeit bzw. gelöste Aufgaben für 24 Std., Woche, Monat, Jahr), die Karte „Aufgaben offen“ und führt zu Glossar, Info und Einstellungen.
- **Lernpfad mit 8 Modulen** (alle frei wählbar, nichts gesperrt). Modul 1 „Finanz-Grundlagen“ ist fertig, Modul 2–8 sind als „kommt bald“ sichtbar.
- **Modul 1:** 17 Lektionen mit je 3 Abschnitten, etwa 5 Stunden Lernzeit. Jede Lektion ist ein Lesetext zum Runterscrollen. Nach jedem Abschnitt kommen 4–6 Aufgaben aus 10 Aufgabentypen. Jede Aufgabe wird einmal beantwortet. Falsche Antworten landen in **„Aufgaben wiederholen“** oben auf der Modulseite und können dort beliebig oft neu versucht werden. Beantwortete Aufgabenblöcke klappen ein. Dazu gibt es Modulstart, Modulende mit Brücke zu Modul 2 und einen Modultest mit 20 Aufgaben.
- **Karteikarten** (Stapel pro Modul + Gesamtstapel), **Glossar** mit Heimat-Lektion und Fundstellen, **Info** (Quellen) und **Einstellungen**.
- **Fallbeispiel „Lena“** (erfunden, 28 Jahre, 5.000 €). Es lässt sich abschalten: in `content/module.json` `"fallbeispiel": false` setzen.

## Quellen
Register: `content/quellen.json`, lesbar in `docs/quellenregister.md`. Modul 1 nutzt:
- **OpenStax, *Principles of Finance*, 1. Auflage (2022)**, Julie Dahlquist, Rainford Knight u. a., Lizenz **CC BY 4.0**. Das ist die Leitquelle. PDF-Seite = Buchseite + 15.
- **LibreTexts, *Personal Finance for College Students***, Sarah Maokosy (Fresno City College), Lizenz **CC BY 4.0**. Das ist die Zweitquelle, Fundstelle ist die PDF-Seite.

Die PDFs liegen in `quellen/` und werden nicht veröffentlicht (siehe `.gitignore`).

## Ordner
| Ordner/Datei | Inhalt |
|---|---|
| `index.html` | die eine HTML-Seite der App |
| `css/style.css` | Aussehen (Farben stehen oben als Variablen) |
| `js/app.js` | gesamte App-Logik, ohne Framework |
| `content/` | **alle Lerninhalte als JSON**, getrennt vom Code |
| `sw.js`, `manifest.json`, `icons/` | PWA: Offline-Betrieb, App-Symbol |
| `docs/inhaltsformat.md` | Aufbau der JSON-Dateien |
| `docs/modul-vorlage.md` | verbindliche Vorlage für jedes Modul |
| `docs/quellenregister.md` | alle Quellen mit Lizenz und Rolle |
| `docs/pruefliste.md` | alle Abschnitte mit Fundstellen und Markierung „2 Quellen / 1 Quelle“ |
| `docs/begriffe.md` | Begriff → eingeführt in → benutzt in |
| `docs/fallbeispiel-lena.md` | Lenas Steckbrief und Verlauf |
| `docs/luecken.md` | Themen, die in den Quellen fehlen, und Unstimmigkeiten |
| `docs/anleitung-online-stellen.md` | Schritt für Schritt: GitHub Pages und Installation aufs Handy |
| `tools/pruefen.py` | prüft die Inhalte und erzeugt Prüfliste, Begriffsliste, Karteikarten, Offline-Liste |
| `quellen/` | die Quell-PDFs und später gesicherte Webseiten (nicht veröffentlicht) |

## Lokal starten (am Computer)
Die App lädt ihre Inhalte per `fetch`. Ein Doppelklick auf `index.html` reicht deshalb nicht, sie braucht einen kleinen Webserver:

```bash
cd "/home/lucas/Schreibtisch/Trading App /C - Daten Basis"
python3 -m http.server 8000
```
Danach im Browser `http://localhost:8000` öffnen.

## Inhalte ändern oder ein Modul hinzufügen
1. JSON-Dateien in `content/` bearbeiten oder neu anlegen. Das Format steht in `docs/inhaltsformat.md`, der Aufbau in `docs/modul-vorlage.md`.
2. Für ein neues Modul `status` in `content/module.json` auf `"available"` setzen.
3. `python3 tools/pruefen.py` ausführen. Das Skript meldet fehlende Quellen, Vorgriffe und Fehler und aktualisiert alle abgeleiteten Dateien.
4. Bei einer neuen Version: in `sw.js` den Namen `CACHE` erhöhen, in `js/app.js` `version` und `date` anpassen und in `index.html` die Endung `?v=…` hinter `css/style.css` und `js/app.js` auf die neue Nummer setzen (damit Handys sicher die neuen Dateien laden).

## Fortschritt
Der Fortschritt wird nur auf dem Gerät gespeichert (`localStorage`, Schlüssel `tla-state-v3`), automatisch nach jeder Antwort und beim Scrollen. Status je Aufgabe: unbearbeitet · richtig · offen · nachgeholt. Im Hintergrund speichert die App zusätzlich das Ergebnis des **ersten Versuchs** und die **Zahl der Versuche** je Aufgabe sowie die aktive Lernzeit (zählt nur, solange die App benutzt wird; nach 2 Minuten ohne Eingabe pausiert sie).
Zurücksetzen über Start → Einstellungen → „Fortschritt zurücksetzen“.
