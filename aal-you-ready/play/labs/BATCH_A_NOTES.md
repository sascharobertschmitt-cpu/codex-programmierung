# AFTERHOURS – Batch A: Entscheidungen, Regeln, Grenzen

Branding: **AFTERHOURS** mit Claim **OWN THE NIGHT.** (Startbildschirm), nur Titel bei Platzmangel. Technische Namen (`takeover-lab`, Modulpräfix `Takeover*`, Ordner `aal-you-ready/`) sind Legacy-/Arbeitsbezeichner und bewusst unverändert.

Alle Zahlen sind **provisorische Testwerte**, keine finalen Regeln. Lokal, ohne Netzwerk, ohne Produktion.

## Starten / Testen
- Lab: `aal-you-ready/play/labs/takeover-lab.html` (Datei direkt im Browser öffnen oder statisch ausliefern; keine Abhängigkeit außer den eigenen Modulen).
- Alle Tests: `bash tools/test_all.sh` → `node tools/test_club_rules.js` (8), `node tools/test_takeover.js` (38), Browser: `node tools/test_takeover_browser.mjs [screenshot-ordner]` (11, braucht Playwright/Chromium).
- Simulation: `node tools/simulate_takeover.js --games 400 --duels 10000 --md aal-you-ready/play/labs/SIMULATION_REPORT.md`.

## Entscheidungen (reversibel, alle in Konfiguration)
| Thema | Entscheidung | Begründung / Änderbar in |
|---|---|---|
| Route | Eigene 40-Felder-Route `ayt-40`, IDs `f00`–`f39`. Weder 64er (Rundkurs) noch 80er-Route; nie mischen. | Spezifikation erlaubt 40–64; kürzere Runde bei 2–8 Spielern. `play/js/board-rules.js` |
| Felder | 1 Start, 16 Grundstücke (4 Viertel), 6 Reaktionsrunde, 4 Duell, 8 Nachtpost, 5 Lounge | Spielerzahl-unabhängige Landungshäufigkeit: ca. 8 Kauf-/Gebührenlandungen, 3 Minispiele, 2 Duelle je Spieler und 20 Runden |
| Würfel | 2 × W6, serverseitig aus dem Zustandszufall (Aktion enthält keinen Wurf) | `economy.js` |
| Wirtschaft | Start 1000 ¢, Start passieren +150, genau darauf +50, Lounge +40. Ausbau Bar 60 %, Club 100 % des Grundstückspreises. Gebühr 20 % / 50 % / 120 % des Grundstückspreises (Grundstück / Bar / Club). 1 Ausbau pro Zug. | `economy.js` DEFAULT_CONFIG |
| Keine Schulden | Reicht das Geld nicht für eine Gebühr, wird alles Vorhandene gezahlt, der Rest erlassen („Gnadenfrist“). Kein Ausscheiden. Zu teure Grundstücke werden übersprungen. Jede wartende Phase hat eine Standardaktion (`timeout`). | Kein Deadlock, kein Bankrott |
| Siegbedingung | Nach gleich vielen Zügen für alle (10/20/30 Runden) höchstes Vermögen = Bargeld + investierter Wert (Kaufpreis + Ausbauten). Tie-Break: Bargeld → XP → **späterer** Sitz (gleicht Startvorteil aus). | `game-state.js` standings() |
| Sitzausgleich | Sitz k (0-basiert) erhält Startgeld-Zuschlag k × 80 × Spielerzahl/4 × min(Runden,20)/20. Ohne Ausgleich gewann Sitz 1 bei 8 Spielern ≈ 21 % vs. Sitz 8 ≈ 6 %. | Messung siehe Bericht 1b; `seatCashBonus` |
| Minispiel | Alle Spieler nehmen teil (Hot-Seat nacheinander). Bar nach Rang 120/70/40/20, XP 6 + 4 für Rang 1 (nur bei ≥ 2 gewerteten). Ohne Wertung (Timeout/Abbruch) keine Belohnung. | `economy.js`, `characters.js` XP |
| Duell | Herausforderer wählt Gegner (nicht erneut dieselbe Paarung in derselben Runde, ausgleich gegen XP-Farming). Best of three, 3 verschiedene Kategorien ohne Zurücklegen, Rundenwert = Wert × 0,35 + W20 + Effekt. Rundengleichstand: ein Wiederwurf, dann Unentschieden. Gleichstand der Rundensiege: Punktvorsprung, sonst Unentschieden. Sieger +100 ¢. XP 25 beide + 15 Sieger (je Duell-ID einmalig). | `battle.js` DUEL_CONFIG |
| Magie/Defizit | Pro Avatar eine Magie (einmal pro Duell, 3 Ladungen pro Spiel, Ladung wird nur verbraucht, wenn sie wirkte) und ein Defizit. Alle Effekte klein, fest und ohne Dauerwirkung. | `characters.js`; Wirkungen gemessen in Bericht 3 |
| Charaktere | 8 synthetische Avatare. Rohwerte (beliebige Skala) werden getrennt von den normalisierten Kampfwerten (5 Kategorien, Summe exakt 300, je 25–90) geführt. Extras wirken nur als Flavor, benachteiligen keinen Fehlenden. | `normalizeProfile` |
| Level | 1–5 bei 0/60/140/240/360 XP; je Level +6 verteilbare Punkte (+24 max), je Wert höchstens +8, Verteilung jederzeit außer im laufenden Duell. | `characters.js` LEVELS |
| Minispiel-Schnittstelle | Sitzung mit init/start/submit/tick/cancel/dispose, genau ein typisiertes Ergebnis, Reducer prüft Match-ID, Spiel, Teilnehmer und Punktegrenzen erneut und leitet den Rang selbst ab. | `minigame-adapter.js` |
| Zufall | mulberry32, Zustand im Spielstand => deterministisch/reproduzierbar. | `rng.js` |

## Ergebnisse (siehe `SIMULATION_REPORT.md`)
- Duelle gleiches Level, 10.000 je Paar (28 Paare): ohne Magie 45,8–55,4 %, mit Magie 45,6–55,1 %. Ziel 45–55 % **knapp um bis zu 0,4 Punkte verfehlt** (kuro/bruno 55,4 %); die Testschwelle liegt bei 44–56 % und ist als Toleranz für Stichprobenrauschen (±1 Punkt) zu lesen, nicht als bewiesene Fairness. Avatar-Werte wurden dafür einmal nachjustiert.
- Level-Vorteil: Level 2 ≈ 53 %, Level 5 (+24, Maximum) ≈ 61 %. Bounded, kein Snowball in den Duellen. Das spielt nur mit gleichem Avatar; verschiedene Avatare werden dadurch nicht erneut kalibriert.
- Spiel: Ø Level nach 20 Runden bei 2/4/8 Spielern 3,0 / 3,5 / 4,0. Level 5 nur selten außer bei 8 Spielern (viele Minispiele). Bei 8 Spielern sind am Ende ca. 98 % der Grundstücke verkauft, 98 % davon Club – die Wirtschaft sättigt bei großer Runde; Gebühren sind nicht „zu schwach“, aber Entscheidungen werden spät unwichtig. **Offene Balancing-Frage** für Batch D (z. B. mehr Felder oder höhere Ausbaukosten bei 8 Spielern).
- Bot-Strategien: Kaufen und Ausbauen schlägt Zurückhaltung klar (aggressive/balanced ≫ cautious/random). Das ist gewollt, zeigt aber, dass Passivität keine Gewinnstrategie ist.

## Bekannte Lücken / nicht belegt
- Keine echten Spieler, keine Spielzeit-Messung (nur Aktionszahlen; 45–75 Minuten sind weiter ungetestet).
- Browser-Test nur Headless-Chromium mit Software-Rendering; **keine** echten iOS/Android-Geräte, **kein** WebGL (Lab ist reines HTML/CSS, 2D).
- Reaktionsspiel misst Zeit im Client; später muss der Server Plausibilität selbst herleiten (Mindestzeit 100 ms wird bereits geprüft).
- Duell-Magie wird in Hot-Seat offen gewählt (beide am selben Gerät). Verdeckte Wahl braucht getrennte Clients (Batch C).
- Nicht angefasst: Classic-Spiel, `play/index.html`, alte Routen, Supabase, Deployment.
