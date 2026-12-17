# AFTERHOURS — Asset-Slots (modularer Austausch von Geometrie durch GLB)

Ziel: Die procedural gebaute Welt ist nur **Platzhalter**. Jedes ersetzbare Element ist ein benannter Slot; ein GLB aus `play/assets/manifest.json` ersetzt die Geometrie, ohne Regeln, Anker, Collider, Zustand oder Updates zu berühren.

## Ablauf
1. GLB nach den Konventionen unten bauen, nach `play/assets/world/` legen.
2. In `play/assets/manifest.json` unter `slots` eintragen (Schema siehe unten). Ungültiges Manifest ⇒ nichts wird angewendet (Fehlerliste im `slotReport`).
3. Lädt ein GLB nicht oder fehlt es: **automatischer Fallback auf den Platzhalter** (kein Spielabbruch).
4. Prüfen: `?manifest=…` im 3D-Lab; `TEST_RESULT.slots` listet applied/fallback inkl. Tris und Maße; Warnung bei Überschreitung der `bounds`.

```json
{ "schemaVersion": 1, "slots": { "parcel.bar": { "url": "world/bar.glb", "scale": 1, "offset": [0,0,0], "rot": [0,0,0],
  "bounds": {"w": 11, "d": 14, "h": 11}, "license": "CC0 – Quelle/Commit" } } }
```
`url`: relativ, nur `.glb`, kein `..`, keine absoluten/entfernten URLs (Validator `tools/test_ah3d_assets.js`).

## Slots (live = verdrahtet, reserved = Platzhalter bleibt, Verdrahtung folgt mit dem Asset)
| Slot | Status | Ersetzt |
|---|---|---|
| `parcel.plot` / `parcel.bar` / `parcel.club` | live | komplette Stufe (leere Parzelle / Bar / Club) einer Parzelle, gilt für alle Parzellen |
| `parcel.club.equip1..3` | live | Ausbaustufen des Clubs (LED-Wand+Boxen / Subs+VIP / Truss+Beams) |
| `prop.streetlight`, `prop.speaker_pa212`, `prop.speaker_sub118`, `prop.sofa`, `building.frontage.north/south` | reserved | Requisiten / Fassaden |

## GLB-Konventionen (verbindlich)
- Einheit Meter, +Y oben, **Vorderseite zeigt nach −Z (zur Straße)**. Ursprung = Parzellen-Vorderkante Mitte am Boden; Footprint max. 11 × 14 m.
- Stufen liegen auf **demselben Anker** (`Parcel.anchor`, `Parcel.collider`); Stufenwechsel ändert nur Sichtbarkeit.
- Materialien mit Präfix `EMIT_` sind Neon/Leuchtflächen (für Bloom; Animation später per Name). Keine Lichter im GLB (Lichter setzt die Engine, max. 4–6).
- Budget je Parzellenstufe (Mobile-Richtwert, noch nicht am Gerät verifiziert): ≤ 25k Tris, ≤ 6 Materialien, Texturen ≤ 1024 (WebP/KTX2), gesamt ≤ 3 MB.
- Quelle, Lizenz, Prüfsumme je Asset in `THIRD_PARTY_NOTICES.md` eintragen, bevor es ins Manifest kommt.

## Spielzustand ↔ Darstellung (keine Regeln im View)
`BoardView.apply(snapshot)` rendert nur: `{tokens:{playerId:fieldId}, props:{fieldId:{owner,stage 0..2,equip 0..3}}}`. `Board.describe(snapshot)` ist die gemeinsame Wahrheit für 2D und 3D. Parzellen-Darstellung läuft über den `ParcelVisualProvider` (`create(field, scene, ctx) → {setStage, setOwner, dispose}`): Standard = Platzhalter-Boxen; ein GLB- oder `WorldKit`-Provider ersetzt sie, ohne Rules-Code anzufassen.
