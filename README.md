# Trading-Lern-App · Version 0.1.0

Eine Lern-App fürs Handy (PWA), mit der man Finanz- und Trading-Grundlagen lernt: wischbare Infokarten, Aufgaben, Karteikarten und Glossar.
Version 0.1.0 enthält **Modul 1 „Finanz-Grundlagen“** mit 16 Lektionen. Modul 2–7 sind als „kommt bald“ sichtbar.

## Quelle
Alle Inhalte stammen aus **OpenStax, *Principles of Finance*, 1. Auflage (2022)**, von Julie Dahlquist, Rainford Knight u. a. (Rice University), Lizenz **CC BY 4.0**.
Download: https://openstax.org/details/books/principles-finance. Die verwendete PDF liegt in `quellen/`.
Jede Karte nennt Kapitel, Abschnitt, Buchseite und PDF-Seite (**PDF-Seite = Buchseite + 15**).

## Ordner
| Ordner/Datei | Inhalt |
|---|---|
| `index.html` | die eine HTML-Seite der App |
| `css/style.css` | Aussehen (Farben stehen oben als Variablen) |
| `js/app.js` | gesamte App-Logik, ohne Framework |
| `content/` | **alle Lerninhalte als JSON**, getrennt vom Code |
| `sw.js`, `manifest.json`, `icons/` | PWA: Offline-Betrieb, App-Symbol |
| `docs/inhaltsformat.md` | wie die JSON-Dateien aufgebaut sind |
| `docs/pruefliste.md` | alle Karten mit Fundstelle, für Stichproben gegen das Buch |
| `docs/luecken.md` | Themen, die in der Quelle fehlen, und Unstimmigkeiten im Buch |
| `docs/anleitung-online-stellen.md` | Schritt für Schritt: GitHub Pages und Installation aufs Handy |
| `tools/pruefen.py` | prüft die Inhalte und erzeugt Prüfliste + Offline-Liste |
| `quellen/` | das Quell-PDF (wird nicht veröffentlicht, siehe `.gitignore`) |

## Lokal starten (am Computer)
Die App lädt ihre Inhalte per `fetch`. Ein Doppelklick auf `index.html` reicht deshalb nicht, sie braucht einen kleinen Webserver:

```bash
cd "/home/lucas/Schreibtisch/Trading App /C - Daten Basis"
python3 -m http.server 8000
```
Danach im Browser `http://localhost:8000` öffnen.

## Inhalte ändern oder ein Modul hinzufügen
1. JSON-Dateien in `content/` bearbeiten oder neu anlegen (Format: `docs/inhaltsformat.md`).
2. Für ein neues Modul `status` in `content/module.json` auf `"available"` setzen.
3. `python3 tools/pruefen.py` ausführen. Es meldet fehlende Quellen und Fehler und aktualisiert Prüfliste und Offline-Liste.
4. Bei einer neuen Version in `sw.js` den Namen `CACHE` erhöhen (z. B. `tla-0.2.0`). Neue Inhalte lädt die App mit Internet ohnehin automatisch.

## Fortschritt
Wird nur auf dem Gerät gespeichert (`localStorage`, Schlüssel `tla-state-v1`), automatisch nach jeder Karte.
Zurücksetzen über ⓘ → „Fortschritt zurücksetzen“.
