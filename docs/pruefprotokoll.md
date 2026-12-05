# Prüfprotokoll Version 0.3.0 (05.12.2026)

Was bei der Überarbeitung von Modul 1 geprüft und geändert wurde. Dieser Teil wird von Hand gepflegt und von `tools/pruefen.py` an die Prüfliste angehängt.

## Was geprüft wurde
- **Jede Aufgabe und jede Antwortmöglichkeit** (285 Aufgaben in den Lektionen, 20 im Modultest) auf logische und begriffliche Korrektheit, zweimal:
  1. von den Bearbeitern bei der Überarbeitung,
  2. danach von drei unabhängigen Prüfern, die jede Lösung gegen den Lerntext nachgelesen und nachgerechnet haben (Ergebnisse unten).
- **Alle Rechenaufgaben** mit Python nachgerechnet. Zusätzlich eine eigene Stichprobe von 12 Aufgaben, alle korrekt.
- **Lesetexte** gegen die PDF-Seiten der Quellen.
- **Automatisch** (`tools/pruefen.py`):
  - Quellennennungen im Text
  - Rückblicke auf die eigene Lektion
  - Vorgriffe
  - Rechenergebnisse, die schon im Text stehen
  - Zuordnen-Aufgaben mit 3–6 Paaren
  - Lena-Markierungen
  - Quellenangaben

## Was sich allgemein geändert hat
- **Quellennennungen im Lesetext entfernt**, rund 200 Stellen (z. B. „Laut OpenStax …“, „LibreTexts nennt …“, „beide Bücher“, „Hauptbuch/Zweitbuch“), auch in Erklärungen, Tabellen und im Glossar.
  - Wissen steht jetzt als Tatsache da, US-Bezüge als „In den USA …“.
  - Bei Widersprüchen steht neutral: „Dazu gibt es unterschiedliche Definitionen: …“
- **Aufgaben etwas anspruchsvoller**: rund 250 Aufgaben inhaltlich überarbeitet oder neu geschrieben.
  - Mehr Anwenden, Details und Verknüpfen von zwei Aussagen, plausible falsche Antworten.
  - Etwa ein Drittel bleibt bewusst einfach.
- **Rechenaufgaben** nutzen nie die Zahlen oder die Fragestellung der Beispielrechnungen im Text.
- **Zuordnen**: 3–6 Paare je nach Inhalt (z. B. SMART mit allen 5 Buchstaben).
- **Rückblicke auf die eigene Lektion entfernt**: L1-A3 → L1-A2 und L2-A3 → L2-A1. Der Rückblick in L9-A1 ist jetzt allgemein formuliert, nicht mehr als Lena-Box.
- **Antwortreihenfolge**: Die richtige Antwort stand bei 73 von 117 Auswahlaufgaben an erster Stelle. Die App mischt die Antworten jetzt je Aufgabe fest.

## Gefundene und korrigierte inhaltliche Fehler

**Lektion 1**
- Lenas SMART-Ziel „mindestens 10 Jahre, also bis 38“ ist keine Frist. Neu: „bis zu meinem 38. Geburtstag“ (fester Endpunkt). Die SMART-Mehrfachauswahl hatte die falsche Fassung als richtig markiert; das ist korrigiert.
- „Langfristig = mehr als 10 Jahre“ war ungenau, die Quelle sagt „10 Jahre und mehr“. Damit wäre Lenas 10-Jahres-Ziel sonst mittelfristig gewesen. Der Mittelbereich „3 bis 10 Jahre“ ist ergänzt, ebenso im Glossar unter Zeithorizont.
- Die SMART-Zuordnung hatte nur 4 Paare, R (Relevant) fehlte.

**Lektion 3**
- „Am wichtigsten, dass das Geld erhalten bleibt“ übertrieb die Quelle. Neu: „besonders wichtig“, auch im Glossar unter Sparen.

**Lektion 4**
- In der Ablese-Tabelle standen die Monate in falscher Reihenfolge.

**Lektion 5**
- „Die oberste Bank eines Landes“ (Zentralbank) war nicht durch die Quellen gedeckt und wurde gestrichen.
- Eine Aufgabe fragte nach Einflüssen, die nur über den Quellennamen zuzuordnen waren. Außerdem hatte sie eine absurde Option.

**Lektion 6**
- „Fallende Preise gab es nur selten und kurz“: Die Quelle sagt „mehrmals, aber jeweils nur kurz“.
- Der Verbraucherpreisindex bezieht sich laut Quelle auf eine typische Familie in der Stadt, nicht auf „einen typischen Haushalt“.

**Lektion 7**
- Das Beispiel 6 % Zins bei 1 % Inflation wurde abgefragt, stand aber nicht im Text. Jetzt steht es im Text.
- Eine Reihenfolge-Aufgabe war nicht eindeutig, weil zwei Schritte austauschbar waren.

**Lektion 8**
- Eine Zuordnung fragte die Formelzeichen r und n ab, die erst in Lektion 9 eingeführt werden.

**Lektion 10**
- „Bei 3 % verliert Geld in 24 Jahren die Hälfte seiner Kaufkraft“ war missverständlich. Neu: Die Preise verdoppeln sich, also halbiert sich die Kaufkraft.

**Lektion 11**
- Eine Erklärung im Lückentext war rechnerisch unlogisch. Jetzt wird gerechnet: 19.000 € × 1,05 = 19.950 €, das reicht nicht.

**Lektion 13**
- Eine Aufgabe fragte nach „Prozentpunkten“, die Antworten waren aber in „%“ angegeben.

**Lektion 14**
- Die Zuordnung der Risikoarten ließ das Inflationsrisiko aus.
- Die Fundstelle zu „market risk“ war auf Buchseite 301 angegeben, sie steht aber auf Seite 302.

**Lektion 15**
- (80,53 − 6,06) / 2 = 37,235 ließ sich nicht eindeutig runden. Die Aufgabe ist ersetzt.
- Eine Zuordnung fragte Eigenschaften ab, die nicht im Abschnitt standen. Der Text ist ergänzt (aus der Quelle).

**Lektion 16**
- „Anleihen werden oft vor Laufzeitende verkauft“ stand so nicht in der Quelle. Neu: „können … verkauft werden“.
- Die vierteljährliche Kuponzahlung (Kupon ÷ 4) ist ergänzt, auch im Glossar.

**Lektion 17**
- Im Glossar unter Geldmarkt stand „meist über Geldmarktfonds“. Das ging über die Quelle hinaus und ist korrigiert.

**Rechenaufgaben, deren Ergebnis schon im Text stand** (wurden durch neue Zahlen oder eine andere gesuchte Größe ersetzt)
- L1, L4: 166,67 · 38 · 3.600 · 3 · 7.200
- L5–L7: 1.000 € zu 3 % · 104,04 · 160 % · 50 € · 15 % − 12 % u. a.
- L9–L11: 219,58 · 6.500 · 24 Jahre · 29.949 · 12 · 950,22 · 5.175,65
- L12–L14: 1.756,66 · 2 % · 20 %
- L16: Kuponsumme · 1.030 €

**Modultest**
- Ganz neu geschrieben: 20 Aufgaben aus allen 17 Lektionen und allen 10 Typen, viele verknüpfen zwei Lektionen.
- Korrigiert:
  - eine Quellennennung in einer Erklärung
  - eine falsche Toleranz bei ganzen Jahren
  - fachfremde Fundstellen bei einer Aufgabe
  - der alte Test war unausgewogen (7 Rechenaufgaben, viel reines Wiedererkennen)

## Unabhängige Zweitprüfung (drei Prüfer, alle 305 Aufgaben)
**Ergebnis:**
- Keine Lösung war falsch markiert.
- Alle Rechnungen, Toleranzen und Einheiten stimmen.
- Keine Erklärung verweist auf eine Position wie „Antwort B“.

**Gefunden und behoben** (13 Punkte):
- **L1-A2:** Bei der zweiten Einteilung des Zeithorizonts gehörten genau 10 Jahre zu zwei Klassen. Neu: „1 bis unter 3, 3 bis unter 10, 10 Jahre und mehr“. Drei Aufgaben hingen daran und sind jetzt eindeutig.
- **L3-A2:** „Am Ende bekommst du den Betrag zurück“ war zu absolut. Neu: Die Rückzahlung ist **vertraglich zugesagt** (Text und Aufgabe).
- **L5-A1, Merke-Box:** „Wer leiht, zahlt ihn“ war doppeldeutig. Neu: „Wer sich Geld leiht, zahlt ihn. Wer Geld verleiht, bekommt ihn.“
- **L6-A2:** Die durchschnittliche Inflation stand als „rund 2,5 %“ da, nachgerechnet sind es etwa 2,6 %. Neu: „gut 2,5 %“.
- **L7-A1:** „6 % Zinsen, halb so viel wie 1980“ war falsch, 1980 waren es 15 %. Neu: „deutlich weniger als 1980“.
- **L9-A3, Erklärung:** Sie rechnete mit dem Fünffachen statt mit dem Verdoppeln. Neu ist ein Beispiel mit 20 Jahren (2.191 $ statt 2.960 $).
- **L11-A1:** „Beispiel aus den USA (dort in Dollar)“ passte nicht zu einem Betrag in Euro. Der Zusatz ist gestrichen.
- **L12-A1, Lena-Box:** Jetzt klar formuliert: 100 € im Monat, gesammelt am Jahresende eingezahlt.
- **L12-A3:** Neuer Satz: „Der Effektivzins zeigt hier nur die Wirkung von Zinsen auf Zinsen. Gebühren sind darin nicht enthalten.“ So bleibt die falsche Option „wegen Gebühren“ eindeutig falsch, auch im Vergleich zur APR.
- **L14-A2:** „Das Risiko wächst, je länger man eine Anleihe hält“ wirkte wie ein Widerspruch zu Lektion 16. Neu, quellentreu: Wer länger investiert bleibt, ist dem Risiko länger ausgesetzt (Text, Aufgabe und Erklärung).
- **L15-A2 und Modultest a20:** Der Satz „in etwa jedem vierten Jahr im Minus“ stand unter dem Diagramm 1981–2020. Die Quelle meint die lange Sicht, deshalb steht jetzt „US-Daten ab 1928“ dabei.
- **L17-A3:** Die Mehrfachauswahl zählte Geldmarktfonds zum Geldmarkt, der Text beschreibt sie aber als Zugang. Neue Frage: „Was gehört zum Geldmarkt **oder verschafft Privatanlegern Zugang** zu ihm?“
- **Modultest a18:** „nur, wenn du vorher verkaufst“ neu formuliert zu „vor allem“, wie im Lerntext.

**Geprüft und nicht geändert** (beide Aussagen sind quellentreu):
- **L6-A3:** Zweistellige Inflation gab es zwischen 1947 und 2020 nur in den 1970ern und frühen 1980ern. So steht es wörtlich in OpenStax 3.2 (S. 78). Ein Prüfer hielt das mit Wissen von außerhalb der Quellen für falsch. Übernommen wird nur, was in den Quellen steht.
- **L12-A3:** Deutsche Regeln zum „effektiven Jahreszins“ bei Krediten stehen in keiner der beiden Quellen. Sie sind in `docs/luecken.md` vermerkt und kommen später aus BaFin oder den Gesetzen.
