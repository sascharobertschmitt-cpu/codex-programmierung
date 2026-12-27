# Abnahmebericht: Siegerzeremonie

Stand 27.12.2026, Branch `claude/intelligent-ride-pgjl31`. Entscheider: Owner. **Status: Prototyp in Testqualität bei den Figuren, Bühne und Regie zur Abnahme. Nicht im Spiel eingebaut, nicht deployt.**

## 1. Grundlage

Der Quellcode von V50 mit dem kritisierten Podest liegt in keinem erreichbaren Branch, Repo oder Artefakt. `aal-you-ready/babylon-v50-fullscreen` ist ein älteres Rennspiel. Gebaut wurde deshalb gegen den neuesten verfügbaren Stand (`feature/ayr-integration`, 18.12.). Ein direkter Vorher/Nachher-Vergleich mit V50 fehlt.

## 2. Umsetzung

- **Bühne:** Halle mit Klinker, Galerie und Rolltor, Riffelblechdeck, Vierpunkt-Traversen, Lichtring, LED-Wand mit Flügeln, LED-Laufband, Line-Arrays, Absperrung. Podeste sind Plattenteller auf Lamellensockeln mit Messingkanten. Nur so viele Plätze wie Personen.
- **Licht:** drei echte Lichter plus bis zu 18 bewegte Scheinwerfer als Strahlgeometrie. Blackout und Lichtschlag beim Sieg.
- **Effekte:** 1.500 / 600 / 240 Folienstücke je Stufe, beleuchtet, landen auf Deck und Tellern. Kaltfunken in `high` und `mid`.
- **Figuren:** vorhandenes 69-Knochen-Skelett, eigene Jubelposen je Avatar, Verlierer drehen sich zum Sieger und klatschen.
- **Publikum:** 34 / 14 / 8 Personen mit denselben Modellen und Gesichtern wie die Figuren.
- **Ergebnis:** Tafel mit Verlauf, Auszeichnungen, Endscreen. Werte aus `game.result`.

## 3. Geprüft

| Prüfung | Ergebnis |
|---|---|
| `test_victory_data.cjs` | 7/7. 60 Partien identisch mit `Game.standings` |
| `test_victory_browser.cjs` mit 2 / 4 / 8 Spielern | 11/11, 12/12, 11/11 (Stufe `low`) |
| Bodenkontakt, gehäutete Schuhpunkte über die ganze Zeitachse | 1.104 Messungen, größte Abweichung 5,9 mm. Siegersprung gewollt, bis 13 cm |
| Füße innerhalb des Tellers | bestanden |
| TV-Rand 5 % und Schriftgröße bei 1080p | bestanden, kleinste Schrift in Tafel und Endscreen 23,5 px (Name mit 17 Zeichen), sonst ab 25 px |
| Hochkant 390 × 844 | Tafel und Endscreen gesichtet |
| Bestehende Tests | Regeln 8/8, Takeover 38/38, Tap 6/6, Duell 4/4, Multiplayer 11/11 |

Alles headless mit Software-Rendering. Lesbarkeit am echten Fernseher wurde nur über Schriftgröße und Rand geprüft, nicht an einem Gerät.

## 4. Kritische Bewertung (1 bis 5, Einschätzung des Bearbeiters)

| Dimension | Note | Begründung |
|---|---|---|
| Komposition | 4 | Totale und Siegerbild tragen. Bei 8 Spielern verdeckt die Bauchbinde mit langem Namen teils die Nachbarfigur |
| Licht | 4 | Klare Dramaturgie. Tiefe Schwärzen, auf dunklen Fernsehern Blackout sehr dunkel (0,95 s) |
| Material | 3 | Stahl, Messing, LED überzeugen. Hallenboden schlicht |
| Farbe, Spielerfarben | 4 | Umgebung Bernstein und Warmweiß, Spielerfarbe nur an Figur, Podest und Siegerlicht, zusätzlich Symbol und Name |
| Lesbarkeit | 4 | siehe Abschnitt 3 |
| **Figuren** | **2** | **Testfiguren, keine Referenzqualität** |

Größte Schwächen:

1. **Figuren:** nur vier Modelle für acht Avatare und das ganze Publikum, Wiederholungen sind sichtbar. Haut sticht stellenweise durch Kleidung, Knöchel wirken ausgefranst, bei einem Modell verdecken Haare das Gesicht. Keine Mimik außer Kieferbewegung. Provenienz der Modelle ist laut `THIRD_PARTY_NOTICES.md` noch offen.
2. **Bewegung:** Jubelposen sind prozedural über Tanz- und Ruheclips gelegt. Sauber geerdet, aber kein Ersatz für aufgenommene Animationen.
3. **Halle hinter dem Publikum** ist im Gegenschuss leer.

## 5. Performanceinformationen

Headless Chromium mit SwiftShader. **Nur Zählwerte, keine FPS, keine Ladezeiten.** Höchstwert über sieben Einstellungen:

| Messwert | high, 4 | high, 8 | mid, 4 | mid, 8 | low, 4 | Spielansicht zum Vergleich high / mid |
|---|---|---|---|---|---|---|
| Dreiecke (Hauptbild) | 673.552 | 693.588 | 314.748 | 413.942 | 240.212 | 390.620 / 200.702 |
| Schatten-Pass, Dreiecke | 182.944 | 200.664 | 0 | 0 | 0 | |
| Draw Calls gesamt | 292 | 497 | 188 | 300 | 187 | 520 / 331 |
| davon Schatten-Pass | 93 | 186 | 0 | 0 | 0 | |
| Materialien | 301 | 329 | 301 | 379 | 234 | |
| Texturen | 60 | 60 | 59 | 68 | 48 | |
| Echte Lichter | 3 | 3 | 3 | 3 | 3 | 3 |
| Figuren-Dateien, MB | 18,0 | 9,8 | 14,4 | 14,4 | 7,0 | |

Dazu 0,24 MB Texturen, 0,06 MB Schriften, rund 41 KB Modulcode (gzip) und Babylon, das im Spiel ohnehin geladen ist. Dieselben Figuren-Dateien nutzt teils schon die Spielansicht.

- Draw Calls liegen unter der Spielansicht, **Dreiecke in `mid` 57 % (4 Spieler) bis 106 % (8 Spieler) darüber**. Hauptkosten sind die dichten Testfiguren. Hebel: Figuren mit echten Detailstufen, weniger Publikum, `low` ab 6 Spielern.
- Spielszene vor dem Start freigeben, nicht parallel laufen lassen.
- **Mobile Freigabe: nicht freigegeben, Gerätetest ausstehend.** Referenz iPhone 11 in Safari, Ziel stabile 60 FPS, Minimum stabile 30 FPS, mindestens 20 Minuten. Android-Referenzgerät offen.

Nachmessen: `node tools/victory/measure.cjs --tier mid --players 8`

## 6. Bibliotheken

| Paket | Lizenz | Entscheidung |
|---|---|---|
| `@theatre/core` 0.7.2 | Apache-2.0 | nicht genutzt. 225 KB für Kurven, die hier 53 Zeilen Code sind. Dauer hängt von der Spielerzahl ab, das passt schlecht zu festen Studio-Sequenzen |
| `@theatre/studio` 0.7.2 | **AGPL-3.0-only** | nur als lokales Autorenwerkzeug denkbar, nie ausliefern |
| `@tweenjs/tween.js` 25.0.0 | MIT | nicht nötig, Zustand = Funktion der Zeit |
| `canvas-confetti` 1.9.4 | ISC | zeichnet eine 2D-Ebene über das Bild. Kein Bühnenlicht, keine Landung auf dem Podest |
| `party-js` 3.0.0 | MIT | gleiche Einschränkung, DOM-Partikel |
| Babylon.js 7.54.3 | Apache-2.0 | genutzt, Version des Spiels |
| BabylonJS/Assets | nicht im Detail geprüft | nichts übernommen, Bühne ist eigene Geometrie |

## 7. Freigaben, die noch fehlen

- Owner-Abnahme von Bühne, Regie und Anzeige
- echte Charaktere (Character Studio) und Jubelclips (Animation Studio)
- Schriften und Farbwerte (Designsystem V1, vorläufig), finales Logo (derzeit nur Schriftzug)
- „Nächste Partie“ auf dem Server, Ton
- Gerätetest, Test am Fernseher

[ ] abgenommen  [ ] Änderungen:
