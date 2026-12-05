# Quellenregister

Lesbare Fassung von `content/quellen.json`. Maßgeblich ist die JSON-Datei, die App liest sie für „Über & Quellen“.

| ID | Quelle | Autor / Herausgeber | Auflage / Stand | Lizenz | Abruf | Rolle | Module |
|---|---|---|---|---|---|---|---|
| openstax | [Principles of Finance](https://openstax.org/details/books/principles-finance) | Julie Dahlquist, Rainford Knight; OpenStax, Rice University | 1. Auflage 2022 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 04.12.2026 | **Leitquelle** | 1, 4, 6 |
| libretexts | [Personal Finance for College Students](https://biz.libretexts.org/@go/page/150239) | Sarah Maokosy, Fresno City College; LibreTexts | Stand 07.05.2026 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 05.12.2026 | Zweitquelle | 1, 4, 6 |
| sec | [Investor.gov / sec.gov](https://www.investor.gov/) | U.S. Securities and Exchange Commission | Webseiten | US-Regierungswerk, gemeinfrei | noch nicht | Zweitquelle | 2, 3, 4, 7 |
| cftc | [CFTC Learning Resources](https://www.cftc.gov/LearnAndProtect) | U.S. Commodity Futures Trading Commission | Webseiten | gemeinfrei, Quellenangabe erbeten | noch nicht | Zweitquelle | 3, 6, 7 |
| bafin | [BaFin Verbraucherseiten](https://www.bafin.de/DE/Verbraucher/verbraucher_node.html) | Bundesanstalt für Finanzdienstleistungsaufsicht | Webseiten | Wiedergabe erlaubt (außer Inhalte Dritter) | noch nicht | Zweitquelle, deutscher Rahmen | 2, 3, 4, 6, 7 |
| gesetze | [EStG, InvStG](https://www.gesetze-im-internet.de/) | Bundesministerium der Justiz | aktuelle Fassung | amtliche Werke, frei | noch nicht | Zweitquelle | 6 |
| wikipedia | [Wikipedia](https://de.wikipedia.org/) | Wikipedia-Autorinnen und -Autoren | Artikelversion | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | noch nicht | Zweitquelle, nur Module 5 und 7 | 5, 7 |

## Lizenzprüfung (05.12.2026)
- **openstax:** Lizenzseite des PDFs: „licensed under a Creative Commons Attribution 4.0 International License (CC BY 4.0)“. Kein NonCommercial, kein KI-Verbot. → richtige Auflage.
- **libretexts:** Abschnitt „Detailed Licensing“ (PDF-Seite 185 ff.): alle 84 Inhaltsseiten CC BY 4.0. 8 Seiten „Undeclared“ (Titelblatt, Inhaltsverzeichnis, Index usw.), 1 Seite „Other“ (InfoPage von LibreTexts). Diese Seiten werden nicht genutzt.
- Bilder in den Büchern haben teils eigene Lizenzen (in der Bildunterschrift). Grafiken werden nur übernommen, wenn die Bildunterschrift eine freie Lizenz zeigt. Stattdessen zeichnet die App eigene, schlichte Diagramme.

## Fundstellen
- **openstax:** Kapitel, Abschnitt, Buchseite und PDF-Seite (PDF-Seite = Buchseite + 15).
- **libretexts:** Kapitel, Abschnitt und PDF-Seite. Das Buch nummeriert Seiten je Abschnitt neu (z. B. „6.2.1“), deshalb zählt die PDF-Seite.
- **Webquellen:** URL und Abrufdatum, Kopie in `quellen/web/`.
