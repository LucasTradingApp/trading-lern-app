# Inhaltsformat (JSON)

Alle Lerninhalte liegen in `content/`. Der Code in `js/` enthält **keine** Inhalte.
Ein neues Modul entsteht nur durch neue JSON-Dateien und einen Eintrag in `content/module.json`.

```
content/
  module.json                 Liste aller Module (Lernpfad)
  glossar.json                alle Glossareinträge
  modul-01/
    modul.json                Titel + Liste der Lektionen dieses Moduls
    lektion-01.json … lektion-16.json
  karteikarten/
    modul-01.json             Karteikarten-Stapel Modul 1
```
Der Gesamtstapel wird in der App automatisch aus allen Modul-Stapeln gebildet.

## Quellenangabe (`source`) – Pflicht bei JEDER Karte, Aufgabe, Karteikarte, jedem Glossareintrag

```json
"source": {
  "chapter": "10 Bonds and Bond Valuation",
  "section": "10.1 Characteristics of Bonds",
  "bookPage": 285,
  "pdfPage": 300
}
```
- `bookPage` = Seitenzahl, die im Buch gedruckt ist.
- `pdfPage` = Seite in `quellen/principles-of-finance-1e-2022.pdf` (immer `bookPage + 15`).

## Lektion (`content/modul-01/lektion-XX.json`)

```json
{
  "id": "m01-l08",
  "title": "Was ist eine Anleihe?",
  "summary": "Genau ein Satz, der die Lektion zusammenfasst.",
  "cards": [ … ]
}
```

### Kartentypen

**Infokarte** – ein Gedanke, kurz (max. ca. 60 Wörter).
```json
{ "id": "m01-l08-01", "type": "info", "title": "Was ist eine Anleihe?",
  "text": "Ein [[Bond]] ist ein Kredit an …\n\nZweiter Absatz.",
  "source": { … } }
```
Fachbegriffe, die im Glossar stehen, werden mit `[[Glossar-ID]]` oder `[[angezeigter Text|Glossar-ID]]` markiert.
Sie sind in der App antippbar. Fett: `**Text**`.

**Multiple Choice**
```json
{ "id": "m01-l08-05", "type": "mc", "question": "…?",
  "options": ["A", "B", "C", "D"], "answer": 2,
  "explanation": "Kurze Erklärung.", "source": { … } }
```
`answer` = Index der richtigen Option (0 = erste).

**Wahr/Falsch**
```json
{ "id": "…", "type": "tf", "statement": "Aussage.", "answer": true,
  "explanation": "…", "source": { … } }
```

**Begriffe zuordnen** (3–4 Paare)
```json
{ "id": "…", "type": "match", "question": "Ordne zu.",
  "pairs": [ { "left": "Broker", "right": "vermittelt Käufer und Verkäufer" }, … ],
  "explanation": "…", "source": { … } }
```

**Rechenaufgabe**
```json
{ "id": "…", "type": "calc", "question": "…",
  "answer": 1102.50, "tolerance": 0.5, "unit": "$",
  "explanation": "Rechenweg: 1.000 × 1,05² = 1.102,50 $", "source": { … } }
```
Eingabe mit Komma oder Punkt wird akzeptiert. Richtig, wenn |Eingabe − answer| ≤ tolerance.

## Glossar (`content/glossar.json`)
```json
[ { "id": "Bond", "term": "Bond (Anleihe)", "definition": "Ein Satz.", "source": { … } } ]
```
`id` ist das, was in `[[…]]` steht. Die Liste wird in der App alphabetisch nach `term` sortiert.

## Karteikarten (`content/karteikarten/modul-01.json`)
```json
{ "id": "modul-01", "title": "Modul 1 – Finanz-Grundlagen",
  "cards": [ { "id": "m01-f001", "front": "Was ist ein Broker?", "back": "Ein Satz.", "source": { … } } ] }
```

## Modulliste (`content/module.json`)
```json
{ "modules": [
  { "id": "modul-01", "nr": 1, "title": "Finanz-Grundlagen", "status": "available" },
  { "id": "modul-02", "nr": 2, "title": "Börse & Marktpraxis", "status": "soon" } ] }
```
Neues Modul freischalten: `status` auf `"available"` setzen und den Ordner `content/modul-0X/` anlegen.
