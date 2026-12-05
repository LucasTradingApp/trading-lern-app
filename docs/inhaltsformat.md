# Inhaltsformat (Version 0.2.0)

Alle Lerninhalte liegen als JSON in `content/`. Der Code (`js/app.js`) enthält keine Lerninhalte.

```
content/
  module.json                 Lernpfad: 8 Module, Status "available" oder "soon", Schalter "fallbeispiel"
  quellen.json                Quellenregister
  glossar.json                alle Begriffe (einzige gültige Definition)
  fallbeispiel-lena.json      Steckbrief von Lena (nur für die Lena-Boxen)
  karteikarten/modul-01.json  Karteikarten Modul 1
  modul-01/modul.json         Modulstart, Teile, Lektionsliste, Modulende (Zusammenfassung, Brücke)
  modul-01/lektion-01.json …  Lektionen
  modul-01/modultest.json     Modultest
```

## Text-Auszeichnung (in allen Textfeldern)
- `**fett**` für Kernaussagen
- `!!Text!!` färbt Text pink (Verluste, „Schlechtes“). Minuswerte wie „−150 €“ oder „-2 %“ färbt die App automatisch pink; Rechenzeichen zwischen zwei Werten nicht.
- `[[glossar-id]]` zeigt den Begriff so, wie er im Glossar heißt, türkis und antippbar
- `[[angezeigter Text|glossar-id]]` zeigt eigenen Text (z. B. Mehrzahl), verlinkt aber auf den Glossareintrag
- Leerzeile = neuer Absatz; Zeilen mit `- ` am Anfang = Aufzählung

## Quellenangabe (`sources`, immer eine Liste)
```json
{ "q": "openstax", "chapter": "7 Time Value of Money I", "section": "7.2 Time Value of Money (TVM) Basics", "bookPage": 194, "pdfPage": 209 }
{ "q": "libretexts", "chapter": "6 Applying Time Value of Money Concepts", "section": "6.2 The Role of Compounding and Discounting in Financial Decisions", "pdfPage": 51 }
```
- `q` = ID aus `quellen.json`
- openstax: `pdfPage` = `bookPage` + 15 (wird geprüft)
- libretexts: nur `pdfPage` (Datei `quellen/libretexts-personal-finance/personal-finance-for-college-students.pdf`)
- Webquellen (ab Modul 2): `{ "q": "bafin", "url": "…", "abruf": "2026-12-05", "title": "…" }`

## Lektion (`modul-01/lektion-NN.json`)
```json
{
  "id": "m01-l09",
  "title": "Einfacher Zins und Zinseszins",
  "summary": "Ein Satz Zusammenfassung für den Abschluss.",
  "sections": [
    {
      "id": "m01-l09-s1",
      "title": "Einfacher Zins",
      "blocks": [ … ],
      "sources": [ … ],
      "tasks": [ … ]
    }
  ]
}
```

### Blöcke (`blocks`)
| type | Felder | Zweck |
|---|---|---|
| `text` | `text` | Fließtext (darf mehrere Absätze enthalten) |
| `box` | `kind`, `title` (optional), `text`, `link` (nur Rückblick) | `kind`: `merke`, `lena`, `rueckblick`, `beispiel`, `ausblick` |
| `chart` | `kind` (`line`/`bar`), `title`, `x` (Beschriftungen), `series` [`{name, values}`], `unit`, `caption` | schlichtes, selbst gezeichnetes Diagramm |
| `table` | `head` [..], `rows` [[..]], `caption` | kleine Tabelle |

- **Rückblick:** `{"type":"box","kind":"rueckblick","text":"…","link":"m01-l03-s2"}` → Box „Rückblick“ mit Link direkt zum Abschnitt.
- **Ausblick:** `{"type":"box","kind":"ausblick","text":"Mehr dazu in Modul 4."}`
- **Fallbeispiel Lena:** Alles mit Lena-Bezug wird markiert, damit es abschaltbar ist: Box `kind: "lena"`, sonst `"lena": true` an Block, Aufgabe oder ganzem Abschnitt. Mit `"fallbeispiel": false` in `module.json` blendet die App all das aus. `tools/pruefen.py` warnt bei unmarkierten Lena-Stellen und listet alle Stellen in der Prüfliste.

### Aufgaben (`tasks`), alle mit `id`, `type`, `explanation`, `sources`
| type | Name | Felder |
|---|---|---|
| `mc` | Multiple Choice | `question`, `options` [..], `answer` (Index ab 0) |
| `multi` | Mehrfachauswahl | `question`, `options`, `answers` [Indizes] |
| `tf` | Wahr/Falsch | `statement`, `answer` (true/false) |
| `gap` | Lückentext mit Auswahl | `text` mit `{0}`, `{1}` …, `gaps` [`{options:[..], answer: Index}`] |
| `match` | Zuordnen | `question`, `pairs` [`{left, right}`] (3–6 Paare, je nachdem, was inhaltlich passt) |
| `order` | Reihenfolge | `question`, `items` [..] in **richtiger** Reihenfolge (App mischt) |
| `calc` | Rechnen | `question`, `answer` (Zahl), `unit`, `tolerance` (Standard 0,01) |
| `error` | Fehler finden | `question` (z. B. „Welche Aussage stimmt nicht?“), `options`, `answer` (Index der falschen Aussage) |
| `case` | Fallfrage Lena | wie `mc`, zusätzlich `"lena": true` |
| `read` | Grafik/Tabelle ablesen | `table` {`head`,`rows`} oder `chart` (wie Block), dazu `question`, `options`, `answer` |

## Glossar (`glossar.json`)
```json
{ "id": "zinseszins", "term": "Zinseszins", "en": "Compound Interest",
  "definition": "…", "short": "ein Satz für die Karteikarte",
  "home": "m01-l09-s2", "sources": [ … ], "usedIn": ["m01-l10-s1", …] }
```
- `home` = Abschnitt, in dem der Begriff eingeführt wird (Heimat)
- `usedIn` trägt `tools/pruefen.py` automatisch ein

## Prüfen
`python3 tools/pruefen.py` prüft alles (Quellen, Aufgaben, Glossar, Vorgriffe) und erzeugt `docs/pruefliste.md`, `docs/begriffe.md`, `usedIn` im Glossar, die Karteikarten und die Offline-Liste in `sw.js`.

## Modultest (`modultest.json`)
```json
{ "id": "m01-test", "title": "Modultest Modul 1", "intro": "…", "tasks": [ { …Aufgabe…, "ref": "m01-l04-s2" } ] }
```
- `ref` = Abschnitt, auf dem die Aufgabe beruht. Er wird bei falscher Antwort zum Nachlesen verlinkt.

## Regeln für Texte und Aufgaben (ab 0.3.0)
- **Keine Quellennamen im Lesetext** („Laut OpenStax …“). Wissen wird als Tatsache formuliert, die Herkunft steht nur hinter „Wo steht das?“. Bei Widerspruch: „Dazu gibt es unterschiedliche Definitionen: …“. `tools/pruefen.py` meldet Quellennamen als Fehler.
- **Rückblick-Boxen** nur auf **frühere Lektionen** (wird geprüft).
- **Rechenaufgaben** nie mit denselben Zahlen oder derselben Fragestellung wie die Beispielrechnung im Text (das Prüfskript warnt, wenn das Ergebnis schon im Text steht).
- `explanation` nie auf Positionen beziehen („Antwort B“), denn im Bereich „Aufgaben wiederholen“ werden die Antworten gemischt.

## Speicherstand (localStorage `tla-state-v3`)
- `lessons[lektionsId].res[aufgabenId]` bzw. `tests[modulId].res[…]` = `{ s, n, first, v }`
  - `s`: `r` richtig (auf Anhieb) · `o` offen (falsch, noch nicht nachgeholt) · `n` nachgeholt (zählt als richtig)
  - `n`: Zahl der Versuche · `first`: erster Versuch `{ok, v}` (für ein späteres Statistik-Dashboard)
- `act`: Lernzeit in Sekunden pro Tag (`d`) und pro Stunde der letzten 48 Stunden (`h`), gelöste Aufgaben pro Tag (`sd`) und Stunde (`sh`)
