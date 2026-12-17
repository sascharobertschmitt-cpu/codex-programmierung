# AFTERHOURS – Simulationsbericht (Batch A)

Erzeugt von `node tools/simulate_takeover.js --games 400 --duels 10000`. Deterministisch (fester Seed). Alle Zahlen sind PROVISORISCHE Testwerte mit synthetischen Bots (Strategien balanced/aggressive/cautious/random im Wechsel) – kein Beleg für Fairness mit echten Spielern.

## 1. Gesamtspiel (Bots, gemischte Strategien)

Hinweis: Die Spalte „Sieganteil Sitz 1“ ist hier durch die wechselnden Strategien verzerrt (siehe 1b für die saubere Sitzmessung).

| Spieler | Preset | Spiele | Ø Aktionen | Sieganteil Sitz 1 (fair = 1/n) | Ø Level | Level-5-Anteil | Gnadenfrist-Fälle je Spiel | Grundstücke verkauft | davon Club | Ø Vermögen Sieger / Letzter
|---|---|---|---|---|---|---|---|---|---|---|
| 2 | short (10 R.) | 400 | 78 | 54.0 % (50.0 %) | 2.01 | 0.0 % | 0.14 | 37.5 % | 29.8 % | 1804 / 1485 |
| 2 | standard (20 R.) | 400 | 148 | 49.8 % (50.0 %) | 3.00 | 0.3 % | 0.56 | 56.0 % | 50.7 % | 2672 / 2157 |
| 4 | short (10 R.) | 200 | 158 | 23.5 % (25.0 %) | 2.26 | 0.0 % | 0.19 | 62.5 % | 54.0 % | 2207 / 1446 |
| 4 | standard (20 R.) | 200 | 299 | 18.5 % (25.0 %) | 3.46 | 4.5 % | 0.70 | 87.0 % | 84.7 % | 3488 / 2010 |
| 8 | short (10 R.) | 100 | 317 | 7.0 % (12.5 %) | 2.63 | 0.1 % | 0.14 | 88.3 % | 82.9 % | 2865 / 1239 |
| 8 | standard (20 R.) | 100 | 587 | 13.0 % (12.5 %) | 4.03 | 22.6 % | 0.19 | 98.6 % | 98.4 % | 4848 / 1751 |

Siege nach Bot-Strategie (alle Läufe): aggressive 574, balanced 555, cautious 125, random 146.

## 1b. Sitzfairness (alle Bots „balanced“, 1000 Spiele je Zeile, Sieganteil je Sitzplatz in Zugreihenfolge)

Ausgleich: Sitz k erhält Startgeld-Zuschlag k × 80 × Spielerzahl/4 × min(Runden,20)/20. Ohne Ausgleich (Messung beim Entwickeln, standard): 8 Spieler Sitz 1 ≈ 21 %, Sitz 8 ≈ 6 %.

| Spieler | Preset | Sieganteil Sitz 1 … n | fair |
|---|---|---|---|
| 2 | short | 54.4 / 45.6 % | 50.0 % |
| 2 | standard | 52.6 / 47.4 % | 50.0 % |
| 4 | short | 24.3 / 26.0 / 26.5 / 23.2 % | 25.0 % |
| 4 | standard | 24.5 / 27.0 / 25.2 / 23.3 % | 25.0 % |
| 8 | short | 11.3 / 11.3 / 11.8 / 11.9 / 11.2 / 13.2 / 13.9 / 15.4 % | 12.5 % |
| 8 | standard | 10.3 / 11.2 / 12.0 / 12.8 / 12.4 / 13.0 / 14.0 / 14.3 % | 12.5 % |

## 2. Duell-Fairness auf gleichem Level (10000 Duelle je Paar und Magie-Einstellung)

Erwartungswert Gewinnquote des Herausforderers (Unentschieden = ½). Ziel 45–55 %.

| Einstellung | Paare | niedrigste Quote | höchste Quote | Ø Unentschieden |
|---|---|---|---|---|
| ohne Magie | 28 | 45.8 % (kuro vs pepe) | 55.4 % (bruno vs kuro) | 0.0 % |
| mit Magie | 28 | 45.6 % (rico vs pepe) | 55.1 % (bruno vs kuro) | 0.0 % |

## 3. Wirkung einzelner Effekte (Spiegelduell gegen Neutral, 60000 Duelle)

| Effekt | Parameter | Wirkung auf Gewinnquote |
|---|---|---|
| Magie: Aufwind: +2 auf den Rundenwert, sobald du zurückliegst | {"kind":"boost","bonus":2} | +7.1 Pkt. |
| Defizit: Kaltstart: −2 in der ersten Runde | {"kind":"slowStart","penalty":2} | -5.0 Pkt. |
| Magie: Ruhige Hand: dein Würfel ist in jeder Runde mindestens 6 | {"kind":"steady","floor":6} | +6.1 Pkt. |
| Defizit: Schwachstelle: −4 in Kognition-Runden | {"kind":"weakCat","cat":"cognition","penalty":4} | -5.6 Pkt. |
| Magie: Zweite Chance: wirf deinen Würfel neu (Ergebnis −4) und nimm den besseren, sobald du zurückliegst | {"kind":"reroll","penalty":4} | +6.3 Pkt. |
| Defizit: Nervenflattern: Würfel höchstens 15 | {"kind":"jitter","cap":15} | -5.9 Pkt. |
| Magie: Konter: Gegner −2 in der Runde, sobald du zurückliegst | {"kind":"counter","penalty":2} | +7.4 Pkt. |
| Defizit: Schwachstelle: −4 in Klarheit-Runden | {"kind":"weakCat","cat":"clarity","penalty":4} | -6.0 Pkt. |
| Defizit: Schwachstelle: −4 in Ausdauer-Runden | {"kind":"weakCat","cat":"stamina","penalty":4} | -5.8 Pkt. |

## 4. Level-Vorteil (gleicher Avatar „zed“, Herausforderer mit verteilten Level-Punkten, ohne Magie)

| Level (Punkte) | Verteilung | Gewinnquote |
|---|---|---|
| 2 (+6) | breit gestreut | 53.4 % |
| 2 (+6) | gestreut | 52.7 % |
| 3 (+12) | fokussiert | 56.9 % |
| 5 (+24) | fokussiert (Maximum, 3×+8) | 60.8 % |
| 5 (+24) | gleichmäßig | 61.3 % |

„Bounded“-Kriterium der Tests: Maximum-Vorsprung bleibt unter 80 %.

