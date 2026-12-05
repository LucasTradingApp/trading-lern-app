# Lücken und Unstimmigkeiten in den Quellen

Stand Version 0.2.0. Quellen für Modul 1: OpenStax *Principles of Finance* (Leitquelle) und LibreTexts *Personal Finance for College Students* (Zweitquelle).
Was hier steht, ist **nicht** in die App eingeflossen, weil nur Inhalte aus dem Quellenpool verwendet werden. Vieles davon kommt später aus BaFin, Gesetzen, SEC oder CFTC (siehe `docs/quellenregister.md`).

## Allgemein
- **Beide Bücher sind US-Bücher.** Deutsche und europäische Regeln, Behörden und Produkte fehlen ganz, z. B.:
  - EZB und deutscher Verbraucherpreisindex
  - Einlagensicherung für Bankguthaben (das Buch nennt nur die US-Versicherung FDIC)
  - Girokonto und Tagesgeld nach deutschem Verständnis, deutsche Altersvorsorge
  - deutsche Börsen und Steuern
  - Pflichtangaben zum Effektivzins in Deutschland (das Gegenstück zur US-APR)

  US-Beispiele sind im Text als solche gekennzeichnet.
- **Formeln stehen bei OpenStax oft nur als Bild.** Sie wurden aus dem Fließtext und den Zahlenbeispielen erschlossen und mit den Buchergebnissen gegengerechnet. Die Formel „Realzins = Nominalzins − Inflationsrate“ wurde auf PDF-Seite 102 direkt geprüft.
- **Abschnitte mit nur einer Quelle** (in der Prüfliste markiert):
  - m01-l06-s3: Inflation in der US-Geschichte, nur OpenStax
  - m01-l10-s2: 72er-Regel, nur OpenStax
  - m01-l13-s3: Durchschnittliche Rendite, nur OpenStax

## Modul 1 nach Lektionen
- **L1 Finanzziele:** Die Zeithorizonte sind innerhalb von LibreTexts uneinheitlich (siehe Unstimmigkeiten).
- **L2 Märkte:** Namen und Funktionsweise deutscher Börsen fehlen. Broker und Händler kommen in Modul 2.
- **L3 Finanzinstrumente:** Keines der Bücher definiert „Finanzinstrument“ klar. Die Definition ist aus OpenStax 1.7 und LibreTexts 12.1 („Investment Vehicle“) zusammengesetzt.
- **L4 Liquidität:** Für Cashflow im Sinn eines Haushalts gibt es nur eine LibreTexts-Stelle (PDF-Seite 81).
- **L5 Zins:** Die Zentralbank wird nur am Rand erklärt. Es gibt keinen eigenen Abschnitt zu Leitzins und Geldpolitik.
- **L6/L7 Inflation, Realzins:** LibreTexts behandelt Nominal- und Realzins nicht. Kerninflation wird nur kurz erwähnt (OpenStax S. 77).
- **L9 Einfacher Zins:** Die Formel für mehrere Jahre (Zinsen = Kapital × Zinssatz × Jahre) steht in keinem Buch ausdrücklich. Sie wurde aus den Ein-Jahres-Beispielen beider Bücher abgeleitet. „Kapital (Principal)“ ist nur im Text erklärt, nicht im Glossar.
- **L12 Annuität:** Die Annuität im Sinne einer Kreditrate (Tilgung plus Zins), wie man das Wort in Deutschland oft benutzt, ist nicht behandelt. LibreTexts behandelt weder die Annuitäten-Formel noch Zinshäufigkeit oder Effektivzins.
- **L14 Risiko:** Für die Risikoprämie gibt es keinen Glossarbegriff. Sie ist im Text umschrieben und kommt in Modul 6.
- **L15 Historische Renditen:** Es gibt keine deutschen oder europäischen Vergleichsdaten.
- **L17 Fonds, Sachwerte:** Diese Themen fehlen in beiden Büchern:
  - wie man einen klassischen Fonds im Unterschied zu einem ETF kauft, verkauft und was das kostet
  - Nachteile und Risiken von Sachwerten
  - Geldmarktfonds in Europa

## Unstimmigkeiten in den Quellen (so gelöst)
- **Zeithorizont (LibreTexts):** Kapitel 1.2 (PDF S. 10) nennt bis 1 Jahr kurz-, 1–5 Jahre mittel- und über 5 Jahre langfristig. Kapitel 12.1/13.1 (S. 117, 129) nennen 1–3, 3–10 und 10+ Jahre. Beide Einteilungen stehen im Text. Lenas 10+ Jahre gelten in beiden als langfristig.
- **Notgroschen:** OpenStax (S. 449) nennt 6 Monatsausgaben, LibreTexts 3–6. Das widerspricht sich nicht und steht so im Text.
- **„Market risk“:** OpenStax 10.4 (S. 302) setzt es mit dem Zinsänderungsrisiko gleich. LibreTexts und OpenStax 15.2/15.3 meinen damit Schwankungen des ganzen Marktes. Die App nutzt die zweite Bedeutung und erwähnt den Unterschied.
- **Gründe für den Zeitwert des Geldes:** OpenStax nennt Zinsen, Ausfall und die Vorliebe für Konsum heute. LibreTexts nennt Zinsen, Inflation und Unsicherheit. Beides steht im Text.
- **APR:** LibreTexts (PDF S. 101) definiert die APR als jährliche Gesamtkosten eines Kredits einschließlich Gebühren. OpenStax benutzt den Begriff nur nebenbei. Beide Angaben stehen im Text, als US-Begriff gekennzeichnet.
- **„Nominal“:** OpenStax nennt den angegebenen Zins teils „nominal (stated)“. Das kollidiert mit dem Nominalzins aus Lektion 7, deshalb gibt es in Lektion 12 einen kurzen Hinweis.
- **Rundung (OpenStax S. 218/219):** 1.000 $ bei 6 % mit monatlicher Verzinsung ergeben laut Buch 1.061,67 $. Nachgerechnet sind es 1.061,68. Die App verwendet 1.061,68 €.
- **Laufzeit von Treasury Notes (OpenStax):** 10.1 nennt 1 bis 10 Jahre, 1.7 und 12.1 nennen 2 bis 10 Jahre. Die App verwendet diese Zahl nicht.
- **Fed-Glossar (OpenStax S. 314):** Dort steht, die Fed sei für die Fiskalpolitik zuständig. Das widerspricht dem Fließtext (S. 298/299, 362) und wurde nicht übernommen.
- **S. 458/459 (Beispiel einer US-Fluggesellschaft):** Der Text nennt andere Werte als die Tabellen, z. B. −35,15 % statt −35,79 % für 2011. Die App verwendet die Tabellenwerte.
