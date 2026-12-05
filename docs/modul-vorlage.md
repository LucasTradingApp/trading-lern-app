# Modul-Vorlage (verbindlich für alle Module)

## 1. Modulstart
- **Was du schon kannst:** Wissen aus früheren Modulen, mit Links zu den Lektionen
- **Was jetzt neu dazukommt:** 3–5 Punkte

## 2. Lektionen
- Je ca. **15–20 Minuten**, an natürlichen Stellen endend
- Jede Lektion ist **ein durchgehender Text zum Runterscrollen**, gegliedert in **Abschnitte**
- Ein Abschnitt hat **150–300 Wörter** (1–2 Handy-Bildschirme)
- Nach jedem Abschnitt **4–6 Aufgaben** nur zu diesem Abschnitt, mindestens **3 verschiedene Aufgabentypen**
- Jede Aufgabe: sofortige Rückmeldung mit kurzer Erklärung und Quelle
- Am Ende: **Abschnitts-Abschluss** mit einem Satz Zusammenfassung (kein Pausen-Hinweis)
- Boxen sparsam: **Merke** · **Lena** · **Rückblick** · **Beispielrechnung** · **Ausblick**
- Grafiken nur, wenn sie wirklich etwas erklären; bevorzugt selbst gezeichnet (Block `chart`)

## 3. Modulende
1. Kurze Zusammenfassung
2. **Brücke zum nächsten Modul:** „Jetzt weißt du X, als Nächstes brauchst du Y, weil …“
3. **Modultest:** ca. 20 gemischte Aufgaben; ab Modul 2 auch Fragen aus früheren Modulen

## Roter Faden
- **Heimat-Modul:** Jedes Thema wird in genau einem Modul ausführlich erklärt.
- **Rückblick-Box:** Kommt ein Thema später wieder, gibt es 1–2 Sätze „Rückblick aus Modul X“ mit Link zur Original-Lektion, keine neue Erklärung.
- **Ausblick-Hinweis:** „Mehr dazu in Modul X“, nur wenn das Thema hier noch nicht nötig ist.
- **Kein Vorgriff:** Ein Begriff wird erst benutzt, wenn er eingeführt ist. `tools/pruefen.py` prüft das und schreibt `docs/begriffe.md`.
- **Glossar = einzige Definition:** Lektionstexte verlinken mit `[[id]]` auf den Glossareintrag statt eine zweite Definition zu schreiben.

## Quellen
- Nur Inhalte aus dem Quellenpool (`content/quellen.json`), Rollen beachten.
- Mindestens 2 Quellen pro Thema anstreben. Nur 1 Quelle ist erlaubt, wird aber in der Prüfliste markiert.
- Bei Widerspruch gilt die Leitquelle; der Unterschied wird im Text kurz erwähnt.
- Eigene Formulierungen, keine wörtlichen Übersetzungen ganzer Passagen.
- US-spezifische Inhalte als solche kennzeichnen.
- Was fehlt, kommt in `docs/luecken.md`.

## Fallbeispiel Lena
- Eigene Box (`kind: "lena"`) und Aufgabentyp `case`; alles andere mit Lena-Bezug bekommt `"lena": true` (Block, Aufgabe oder ganzer Abschnitt). Abschaltbar über `"fallbeispiel": false` in `content/module.json`
- Zahlen müssen zu `docs/fallbeispiel-lena.md` passen; neue Ereignisse dort eintragen
- Keine echten Firmen- oder Produktnamen
