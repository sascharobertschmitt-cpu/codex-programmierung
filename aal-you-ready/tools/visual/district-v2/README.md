# AFTERHOURS — District V2 / asset-first visual experiment
**This is an actual imported-asset art study, not a finished game or an approved art direction.**
Use the separate lab `aal-you-ready/play/labs/afterhours-district-v2.html`, served over HTTP. The canonical board, economy, cards and existing labs are unchanged. The 12 test labels are not canonical IDs or approved rules. Rotate the scene and select/advance demo fields; the selection marker is not a finished avatar.

![Actual Blender render of the district study](district-preview.jpg)

## What's different
Three original Quaternius Downtown City MegaKit buildings (small, medium, large), adapted scale and placement, on a deliberately readable 12-field isometric diorama. The club is our previous authored model. The real source glTFs were downloaded at mirror commit 85064399bbdacc0e8cc50807179490314bc4ff1c, and each downloaded file checked against its Git blob SHA before resizing source texture images to 768px. The free Standard package license explicitly says CC0; included here. Only selected geometry/textures used, no paid package or third-party game content. Actual road tiles were evaluated but not retained because the crossing decals did not fit this layout.

The model still has relatively plain roofs, limited clutter and four main buildings. It is not the final premium scene. Final art direction must improve architectural variety, club-specific silhouettes, facade lights, sidewalks/props, player figures and map readability. No claim that these buildings constitute a nightclub-specific pack.

## Reviewed new candidate sources
| Candidate | Role | Decision |
|---|---|---|
| https://github.com/tilakpatell/tilakverse-assets | Downtown City MegaKit free subset mirror | Downloaded, original CC0 license verified, selected models and textures imported; see manifest |
| https://quaternius.com/packs/downtowncitymegakit.html | Original asset author | Source of free Standard pack; paid source not acquired |
| https://github.com/wsparcie/procedural_buildings | Blender Geometry Nodes factory and facade variants | MIT per README, evaluate selected .blend offline; no runtime installation |
| https://github.com/petroulacl/fps-buildings-env-kit | street props/materials | CC0 claimed by repo; audit upstream asset files before use |
| https://3dassets.dev/packs/nightclub-and-dj-booth | club equipment/interior | site claims CC0 and AI-generated; visual and actual license review before import, not used yet |
| https://github.com/iruizsalinas/tevy | optimized props and DJ booth | published models CC0, evaluate LODs and license per asset |
| https://github.com/lo-th/3d.city | 3D city composition/rendering reference | reference only, retain Babylon and original board; no copied game assets/rules |
| https://github.com/TuriaArt/3d-gen-TU | alternative character creator | audit code/assets/animation rights and compare with already pinned Ara/MPFB; not used |
| https://github.com/microsoft/TRELLIS | optional image-to-mesh source | local GPU feasibility and rights check, not installed or required for release |

For unimported sources, pin exact reviewed commits/check licenses before copying. The asset manifest is an independent pinned supplement to SOURCES.lock.json, not a new runtime dependency.

## Reproducibility
```sh
cd aal-you-ready/tools/visual/district-v2
python fetch_kit.py kit
blender -b -t 8 --python build_board.py -- kit out ../../../play/labs/assets/venues
python split_glb.py out/afterhours-district-pilot.glb ../../../play/labs/assets/district-v2
```
Requires Blender 4.3+, Python/Pillow and Internet for the source asset fetch. The output glTF is split into eight external buffers (lossless, all buffer views compared byte-for-byte); not a size optimization. About 12 MB, 142,714 triangles and 139 Babylon meshes in this proof. JPEG texture export is used for smaller payload; review transparency and materials in actual WebGL. Don't scale repeating this payload across a whole game; optimize shared atlases, LODs and instances.

## Verification
- Blender 4.3.2 actual imports and rendered PNG; JPEG preview from render (not a browser screenshot).
- Actual Babylon.js 7.54.3 NullEngine with glTF loader, all external buffer sizes/ranges and 12 field mesh names verified. From repo root after installing matching local test deps: `npm install --no-save babylonjs@7.54.3 babylonjs-loaders@7.54.3`; `node aal-you-ready/tools/visual/district-v2/test_district.cjs`. No WebGL/GPU or real handset measurements performed.
- Original production entry, DB, prior lab and release branch unmodified.

## Next large work package (isolated branch, not production)
1. Open V2 lab on real WebGL, screenshot overview on desktop and phone, validate field picking/rotation, materials, text, fit and camera. Fix any import/render failures first. This prototype is not automatically approved.
2. Build an art-led playable district by arranging real source components, not another static street demo: varied industrial brick warehouses, club entrances, distinctive roofs, bar/club progression, a connected route, visible ownership and separately viewable club interiors. Evaluate the club equipment and procedural building candidates using real asset previews before deciding. Preserve original game rules and stable field IDs; map the current canonical route before integration. Read existing skills and visual scorecard; owner approves art direction, no arbitrary mass expansion.
3. Build one recognizable synthetic rigged avatar with proper dance/walk/idle and coherent scale; use authorized private delivery for real cards, never upload portraits. Prefer proven existing generator/MPFB over brand-new pipeline unless quality demonstrably better.
4. Optimize actual art assets. Instancing, mesh batching, shared materials, levels of detail, low-tier appropriate lighting. Measure 15-minute FPS and memory on real devices, target stable 30 FPS phone; do not assume. Maintain 2D fallback.
5. Connect visual board to existing state contract only after visual gate; demonstrate a full offline turn with buy/upgrade, avatar movement and selection. Existing rules/test branches remain independent, no production mutation or release merge without approval. Use the existing HANDOFF/skills gates and actual screenshots.

The user disliked the dark, developer-oriented street demo. Do not spend another batch polishing that lab. This experiment provides an asset-first alternative, not a final approved style.


---
## District V3 — hybrid reference location (current work, owner approval pending)
Lab: `play/labs/afterhours-district-party.html` (serve `play/` over HTTP). The old street demo and the V2 art-study lab are untouched.
**Scope of this step:** one reference location only — **Kesselhaus (f08)** with the three build stages *Grundstück → Bar → Club* (+ equipment levels). All other lots still use the previous modular/procedural builders on purpose, so the quality gap is visible; they are **not** converted until the owner approves the look. `?legacy=1` restores the old Kesselhaus; `?only=f08&focus=f08&half=9&alpha=-2.356&hud=0&stage=N&equip=M` reproduces the identical-perspective screenshots.

**Approach (approved hybrid):** prefab `Building_Medium_2_001` (Quaternius) is the shell, trimmed at runtime to the stage height (`clipY`); modular facade (side bays, Cornice, Roof_Slate mansard with dormers, canopy built from Roof/Cornice modules) and imported props complete it. Code: `js/dv3-ref.js`.
**Finding that drove it:** the free Quaternius subset contains only 5 props. Imported extras: Kenney barrier/cone (CC0), Quaternius fern (CC0 per mirror README), repo-own speakers (decimated) and sofa. The Kenney awnings, lamps, AC unit and the other plants were evaluated and **rejected** (flat pastel low-poly colormap, red/purple foliage; clash with the PBR style).
**Global calming (applies to all lots):** signs (charcoal plate, thin frame, no halo), pools/beams/lasers/glow layer/owner-flag emissive reduced, hemisphere and exposure raised, vignette reduced.

### Reproduce the asset kit
```sh
cd aal-you-ready
python3 tools/visual/district-v2/fetch_modules.py /tmp/kitraw 512        # SHA-verified download (+ extras), needs Pillow
python3 tools/visual/district-v2/pack_kit.py /tmp/kitraw play/labs/assets/district-v3   # needs numpy + fast-simplification
```
Verified: a fresh fetch+pack produced **byte-identical** `kit.bin`, `kit.json` and all 45 textures. The raw `assets/district-v3/kit/` directory (253 files, ~9 MB) was therefore removed from the tree and git-ignored; history is untouched.

### Known gaps (honest)
- Stage 1 (bar) is still a plain flat roof with terrace furniture; the roof surface texture is bland. Sign is small. Rooftop sofas read as dark blobs.
- Only one prefab (25.6k tris) used; the two other prefabs are in the manifest but not packed. Kesselhaus costs 19.1k (bar) / 29.5k (club) triangles + 6–7k per equipment level; scaling this to eight lots needs a budget decision.
- Neighbouring lots (Nachtschicht, Dachboden) share the mansard typology; typology table for the rollout is not done.
- Plaza chimney/Lagerhalle chimney can occlude the Kesselhaus entrance from the home camera. Lasers (equip 3) remain visually busy.
- No real-device or 15-minute performance measurement; no canonical state contract on this branch (mock adapter only).

### Revision 2 (after owner feedback "visual quality not sufficient yet")
Changes: warm lit windows (numbered prefab FakeInterior materials were previously not driven by the night lighting), red-brick upper floors on the side walls with stone corner pilasters (corner seam removed), mansard roof kept, club sign moved onto the facade frieze (canopy removed), bar terrace with marble deck and railing instead of a bare roof, darker roof gravel, softer field tile plate, 2 lasers instead of 3 and dimmer, Lagerhalle chimney moved to its far end, one street lamp removed in front of the Kesselhaus entrance.
Screenshots (identical camera, `?only=f08&focus=f08&half=9&alpha=-2.356&hud=0&stage=N`): `screenshots/ref-1-grundstueck-perspektive.png`, `ref-2-bar-perspektive.png`, `ref-3-club-perspektive.png`; close-ups (`&at=-0.3,24&half=4&beta=.9`) `ref-N-*-nahaufnahme-eingang.png`; `ref-club-nahaufnahme-dach.png`; equipment `ref-club-equip1..3.png`; context `ref-kontext-strasse.png`, `ref-kontext-uebersicht.png`.
Still weak: bar stage (flat terrace roof with heavy brown cornice, dark sofas), vacant plot is plain, white Kenney barriers look toy-like, ground shopfront interiors are dark, field tile still covers the entrance base. The old list of known gaps above remains valid except the chimney, lamp and laser points.

### Revision 3
Bar stage: stone cornice (matches the stone shopfront) instead of the heavy brown brick cornice, marble terrace deck with railing, dark-interior window variant replaced by a lit one so shopfronts glow, field tile plate smaller. Vacant plot unchanged apart from fewer clutter items (a sheet-metal hoarding and a dirt ground were tried and rejected: dark slabs / black ground). Same screenshot names and camera parameters as Revision 2 (all screenshots regenerated).
Remaining: terrace sofas still read as dark blobs (tint override had no visible effect), plot is plain, white Kenney barriers look toy-like, other lots unchanged.

## Architektur-Prototyp V4 (Generatoren) — 17.12.2026
Zweck: prüfen, ob deterministische Python-Generatoren (numpy + Pillow, kein Blender) die Qualität der Konzeptbilder erreichen können. Vor dem vollständigen Kesselhaus. Plan: `GAP_ANALYSIS_KESSELHAUS_V4.md`.
- **Code:** `gen/genlib.py` (Mesh-Builder, Bars mit Fase, prozedurale PBR-Texturen), `gen/gen_modules.py` (Composer: `facade`, `roof_gable`), Parameter im Abschnitt `generated` von `modules.manifest.json`, Einbindung in `pack_kit.py`. Module sind parametrisch (Breite, Traufhöhe, Neigung, beliebig viele Rund-/Bogen-/Rechteckfenster, Pilaster, Giebel oder Kranzgesims) und für andere Lots wiederverwendbar.
- **Neue Kit-Module:** `Gen_Front_Hall3` (3846 Tris), `Gen_Side_Hall9` (728), `Gen_Roof_Gable_12p6x9_P32` (280). Neue Materialien `GEN_Brick/Stone/RoofSeam/Paving/Steel/Glass/Emi*`, 14 generierte Texturen (396 KB). Bestehende 116 Module bytegleich (Präfix von `kit.bin` identisch); zwei frische Packläufe und das Repo-Ergebnis sind byte-identisch.
- **Kit-Loader:** `dv3-kit.js` kennt jetzt unlit-PBR-Emissivkarten (`emissive:true`). Hinweis: Das StandardMaterial nahm trotz `disableLighting` die Umgebungsreflexion auf und verschleierte Silhouetten; deshalb unlit-PBR.
- **Prototyp-Seite:** `play/labs/afterhours-arch-proto.html` + `js/dvp-proto.js` (Ortho-Kamera wie im Spiel, Parameter `alpha, beta, half, at, light, wash, env, hide`).
- **Screenshots (Headless-Chromium/SwiftShader, kein Gerät):** `screenshots/proto-1-spielwinkel-uebersicht.png`, `proto-2-referenzwinkel-uebersicht.png`, `proto-3-nahaufnahme-fenster.png`, `proto-4-nahaufnahme-dach-giebel.png`, `proto-5-nahaufnahme-seitenwand.png`, `proto-6-licht-varianten-…png`.
- **Messung (Headless, Zählwerte):** 14 aktive Meshes, 4864 Dreiecke, 11 Materialien, 4 Lichter (2 global, 2 Punktlichter). Der Draw-Call-Zähler der Engine ist hier nicht belastbar interpretierbar.
- **Tests:** `test_club_rules.js` 8/8, `test_state.cjs` ok, `test_reference.cjs` ok (Kit nun 119 Module), `node --check` aller `dv3-*.js`/`dvp-proto.js` ok.
- **Bekannte Schwächen des Prototyps:** Dachmaterial zu blau/flach, Klinker ohne Patina-Makrovariation, Publikums-Silhouetten grob (eckige Torsi), Boden/Beleuchtung noch weit von R1, keine Tür/Vordach/Schornstein, kein Efeu. Kein Gerätetest.

## Kesselhaus V4 — vollständiges Referenz-Lot aus dem Generator-Baukasten (17.12.2026)
**Status: Owner-Abnahme (visuelle Referenztreue) steht aus. Kein Rollout auf andere Lots.** Ersetzt die Fertigbau-Variante (Revision 1–3) für Lot f08. Nur Venue `kessel` nutzt diesen Pfad; `?legacy=1` stellt die alten generischen Builder wieder her. Spielmechanik (`dv3-state.js`, Zugschleife, HUD, Lot-Stufen-API) unverändert.

### Die fünf freigegebenen Anpassungen aus dem Prototyp-Review
1. **Klinker:** dunkler, verwittert (Palette gebrannt-rot bis fast schwarz, Stein-zu-Stein-Varianz, Chargen-Drift über `macro`, Regenstreifen `soot`, Salzausblühungen `efflor`, verschmutzter Mörtel). `gen/genlib.py:brick`.
2. **Fassadenlicht:** keine Waschstreifen und keine Punktlichter mehr. Stattdessen lokale Wandleuchten (`Gen_Lamp_Wall`) mit **Lichtkegel-Decal** an der Wand (`Gen_Cone_Wall`) und weichem Lichtfleck am Boden (`Gen_Pool_Floor`), additiv, ohne zusätzliche Szenenlichter. Globales Budget bleibt bei 3 Lichtern.
3. **Fenster:** geschichteter Innenraum. Rückwand-Karte aus **einem** Atlas (`GEN_Interior`, 7 Lichtstimmungen: violett/magenta/blau für den Club, amber/warm/foyer für Bar und Foyer, attic für Dachfenster), Seitenlaibung mit passendem Verlauf, **Publikumsschicht** davor (`GEN_Crowd`, Alpha-Cut, Parallaxe im 45°-Blick), Glasscheibe, Tür-Zone mit eigenem warmem Foyer. Jedes Fenster ist unterschiedlich beleuchtet (Mitte violett, links blau, rechts magenta, Seitenwand gedämpft warm).
4. **Dachfenster:** echtes Loch in der Dachfläche, beleuchteter Schacht (0,95 m) mit Sparren-Karte, aufgekanteter Rahmen mit Anschlussblech, Glas plus dünne Sprossen. Kein flaches orangefarbenes Quad mehr.
5. **Boden:** große warme Natursteinplatten (`GEN_Slabs`) auf Vorplatz und Gehsteigstreifen, rissiger Beton (`GEN_Concrete`) für das Grundstück, nasser Asphalt (`GEN_Asphalt`, im Baukasten vorhanden, **noch nicht** in der Straße verbaut, siehe offen).

### Gebaut (alles generierte, wiederverwendbare Module, `gen/gen_modules.py`, `gen/genarch.py`, `gen/gentex.py`)
- **Architektur:** `facade` (jetzt mit frei definierbarem Dachprofil: Giebel, flach, Fronton; Rundbogen-/Rechteck-/Rundfenster, Tür-Zone), `roof_gable`, `canopy` (Pultdach auf Stahlstützen mit Lichterkette), `chimney` (Drehkörper, Klinker, Kragkrone), `roof_vent`, `lamp_street`, `lamp_wall`, `sign_frame`.
- **Grundstück:** `fence_panel`, `gate_leaf`, `rebar_footing`, `cable_drum`, `pipe_stack`, `traffic_cone`, `puddle`.
- **Terrasse/Vegetation:** `bistro_table`, `bistro_chair`, `planter`, `shrub` (Blattkarten), `ivy` (Blattkarten, auf jede Wand anwendbar), `person` (stilisierte Statisten ~200–320 Dreiecke, rein synthetisch).
- **Boden:** `ground_tile`, `curb`, `decal`.
- Kit jetzt 161 Module (116 Quaternius unverändert + 45 generiert), `kit.bin` 4,2 MB. Reproduzierbar (Pack zweimal byte-identisch, siehe Prüfung unten).

### Aufbau je Stufe (Lot-lokal, Front bei z = −6)
- **Grundstück (7,6k Dreiecke):** Wellblechzaun auf vier Seiten, zwei offene Torflügel, Fundamente mit Bewehrung, Kabeltrommel, Rohrstapel, Pfützen, Unkraut, Leitkegel, Laternen, Poller.
- **Bar (10,9k):** eingeschossiger Klinkerbau, Fronton mit Namensschild, Pultvordach, zwei Rundbogenfenster, Stehfalz-Satteldach (First entlang x) mit Dachfenster, Kamin, zwei Aufsätze, Bistro-Terrasse mit Gästen, Pflanzkübel, Gooseneck-Leuchte über dem Schild.
- **Club (12,9k):** Giebelhalle 12,6 × 9 m mit drei Rundbogenfenstern, Okulus, Namensschild im Giebel, Vordach mit Lichterkette, Seitenwand mit zwei Fensterreihen, Satteldach mit zwei Dachfenstern, Klinkerschornstein (≈ 19 m), zwei Dachaufsätze, Efeu, Pflanzkübel, Warteschlange (5 Statisten).
- **Ausbaustufen (Spielanforderung, in der Referenz nicht abgebildet):** Lautsprecher, Subs, volle PA am Vorplatz; Strahlen/Laser des Lot-Controllers sind für dieses Lot über `REF.kessel.fx` stark abgeschwächt.

### Änderungen an geteiltem Code (alle Lots betroffen, sonst nur Kesselhaus)
- `dv3-kit.js`: Materialien werden **bei erster Nutzung** erzeugt; neue Materialarten (unlit-PBR mit Alpha-Test, additiv, per-Material-Reflexion); `GEN_*`-Reflexionswürfel nur an generierten Materialien, nicht szenenweit.
- `dv3-lots.js`: Schildgröße aus `REF.<lot>.sign` (nur falls gesetzt) und `REF.<lot>.fx`. Andere Lots haben keine solchen Einträge. Pixelvergleich der anderen Lots wurde **nicht** durchgeführt.

### Screenshots (Headless-Chromium/SwiftShader, kein Gerät) in `screenshots/kh4-*.jpg`
Drei Stufen aus identischer Kamera: `kh4-1-grundstueck-`, `kh4-2-bar-`, `kh4-3-club-` jeweils `spielwinkel` (45°, wie im Spiel) und `referenzwinkel` (alpha −1,97 wie R1), plus `nahaufnahme-eingang`; außerdem `kh4-club-nahaufnahme-fenster`, `kh4-club-nahaufnahme-dach`, `kh4-club-ausbau-1..3`. Die älteren `ref-*`/`proto-*` Bilder gehören zu verworfenen Ständen.

### Messung und Prüfung (Headless, **keine** Gerätewerte)
- Dreiecke je Stufe (NullEngine, `test_reference.cjs`): plot 7.558 · bar 10.867 · club 12.931 (vorher Fertigbau-Variante 2,5k / 23,0k / 26,9k). Ausrüstung je Stufe 6,2–7,3k (unverändert).
- Spielszene (Übersicht, Club Stufe 3, Chromium/SwiftShader): 249,6k aktive Dreiecke (vorher 263,5k), 417 aktive Meshes, 313 Materialien, 361 Texturen, 3 Lichter. Draw-Call-Zähler weiterhin nicht belastbar (Mehrfachpass).
- **Materialien/Texturen (Auftrag 5):** Von 313 Materialien sind in der Übersicht 230 an aktive Meshes gebunden; von 361 Textur-Objekten verweisen nur 151 auf verschiedene Bilddateien (Rest sind Klone). Größte Gruppen: `MI_*` 99 (Pro-Venue-Tönungsklone in `styleFor`), `GEN_*` 29, `Own_*` 18, je Lot ~6 Einzelmaterialien (Schild, Brett, Fahne, Pool, Strahl, Laser, Feldplatte, Ring). 30 verschiedene Shader-Varianten. Die lazy Materialerzeugung hat den Kit-Teil bereinigt; die eigentlichen Hebel liegen in `styleFor` (Tönung per Vertex-Farbe statt Klon) und in den lot-weisen Einzelmaterialien. Das betrifft **alle** Lots und wurde bewusst nicht umgebaut. Die tatsächliche Performancewirkung ist ohne Gerät nicht belegt.
- Tests: `node tools/test_club_rules.js` 8/8; `test_state.cjs` ok; `test_reference.cjs` ok (Budgetprüfung club ≤ 60k, Generatormodule vorhanden); `node --check` aller `dv3-*.js` ok.

### Abnahme getrennt (nach Auftrag 4)
**A. Visuelle Referenztreue (Autor-Einschätzung, nicht die Owner-Abnahme):** übereinstimmend: Giebelhalle mit drei Rundbogenfenstern und violettem Innenlicht mit Silhouetten, Okulus, Klinker mit Natursteinkappen, dunkles Stehfalzdach mit Dachfenstern, Schornstein, Vordach mit Lichterkette, Efeu, Warteschlange, Zaun-Grundstück mit Tor, Bar mit Fronton, Terrasse. Abweichend oder fehlend: Treppengiebel (hier Schrägprofil mit Konsolen), Fenstersprossung feiner als R1, Boden nur gerasterte Platten statt unregelmäßiger Steine, nasser Asphalt/Spiegelungen auf der Straße, Schornstein nicht orange angestrahlt, deutlich weniger Pflanzen und Kleindetails, Menschen als stilisierte Figuren, Straße/Nachbar-Lots im alten Stil (harter Übergang am Lot-Rand).
**B. Technische Qualität:** Tests grün (siehe oben), Pack reproduzierbar, Module wiederverwendbar parametrisiert, keine Boxen als sichtbare Details außer Betonpflanzkübel und Fundamentblöcke (bewusst Betonteile).
**C. Mobile Performance:** nicht gemessen (kein Gerät). Budget bleibt vorläufig.
**8-Punkte-Scorecard (Autor, keine Freigabe):** World composition 1 · Architecture 2 · Materials 2 · Lighting 2 · Character identity 1 (nicht neu geprüft) · Game readability 2 · Quality and fit 1 · Interface 1 (nicht neu geprüft) = **12/16**, unter 14/16. Eine gute Scorecard ersetzt keine Freigabe.

## Globale Überarbeitung und Kesselhaus V4.1 (Freigabe des Owners: Architektur Kesselhaus grundsätzlich freigegeben; visuelle Abnahme und Rollout stehen aus)

Jede globale Änderung ist ein eigener Commit **und** zur Laufzeit per URL abschaltbar: `?off=<schalter>[,<schalter>]` an `labs/afterhours-district-party.html`. Rückgängig im Code = `git revert` des genannten Commits.

| Schalter | Wirkung (global, außer wo vermerkt) | Commit |
|---|---|---|
| `mats` | Materialkonsolidierung `styleFor`: Venue-Tönung als Vertexfarbe auf einem geteilten Materialklon je Basismaterial statt Klon je Venue. Soll **keine** sichtbare Änderung haben (Pixelvergleich: 0,2 % der Pixel > 8 Stufen, auf Rauschniveau von Avataranimation und Strahlen; Aus-Pfad vs. Vorher gleich) | `6a8b7ea` |
| `wet` | Straße: dunkler, glänzender Asphalt mit Nachthimmel-Reflexion, 10 flache Pfützen, weiche Laternenreflexionen (instanziierte Streifen) `git log --grep=Straße` |
| `walk` | Gehwege und Land in warmem Steinton, passend zum Vorplatz | „Gehwege" |
| `tiles` | Feldmarkierung als bündige Steinplatte (opak, gemalte Nummer/Beschriftung, keine Glaskarte); Pick-Fläche unverändert; Poller-Lücke am Kesselhaus | „Feldmarkierungen" |
| `light` | Szenenlicht ruhiger (Hemi 1,05→0,95, Mond 1,9→1,75, Warmfüllung 0,55→0,38), Fensterglut Bar/Club 0,5/0,8 → 0,62/1,0 | „Beleuchtung" |
| `chim` | warme Aufhellung des Kesselhaus-Schornsteins (Modul `Gen_Wash_Chimney`), Plaza-Schornsteinleuchte rot → warmes Orange | „Schornstein" |
| `veg` | Straßenbäume (8), Sträucher in den Plaza-Pflanzkästen, Grasbüschel an Bordsteinen, Pflanzbeet am Kesselhaus | „Vegetation" |
| `door` | nur Kesselhaus Club: roter Läufer, Messingpfosten mit Samtseil, Türsteher, warmer Lichtschein | „Eingangsbereich" |

Statisten (`genpeople.py`, Kesselhaus-spezifisch, kein Schalter; `?legacy=1` zeigt das alte Kesselhaus): neue Proportionen (breitere Schultern, größerer Kopf, Mantel/Hoodie/Kleid/Jacke, Frisuren, Accessoires), 10 Posen (stehen, Tasche, verschränkt, Gespräch, Telefon, jubeln, anlehnen, drei Sitzvarianten), glatt schattierte Gliedmaßen, **ein** Palettenmaterial `GEN_Folk` statt sieben Farbmaterialien. Sie sind statisch; die Spieler-Avatare bleiben die animierten.

Neue generierte Module (alle wiederverwendbar, original, siehe `THIRD_PARTY_NOTICES.md`): `Gen_Wash_Chimney`, 16 Personenmodule, `Gen_Tree_A/B/C`, `Gen_TreePit`, `Gen_Tuft_A/B`, `Gen_Shrub_C/D`, `Gen_Carpet_1p7x3p4`, `Gen_Stanchion`, `Gen_Rope_1p2/1p6`. Kit: 182 Module, `kit.bin` 5,45 MB (vorher 4,21 MB), Packen weiterhin byte-identisch reproduzierbar.

### Screenshots (Headless-Chromium/SwiftShader, kein Gerät)
- Vorher/Nachher des ganzen Viertels, identische Kamera, gleicher Spielstand (`demo=1&seed=7`): `screenshots/global/vergleich-1-uebersicht.jpg`, `-2-kesselhaus-strasse`, `-3-plaza-schornstein`, `-4-sued-lots` (Einzelbilder `before-*.jpg` / `after-*.jpg`; *before* = Stand `473e000` plus Schalter noch nicht vorhanden).
- Schalter-Vergleich (alle an, alle aus, je einer aus): `screenshots/global/schalter-vergleich.jpg`.
- Kesselhaus drei Stufen, identische Kamera: `screenshots/kh5-{1-grundstueck,2-bar,3-club}-spielwinkel.jpg`.

### Messung (Headless, Zählwerte, keine FPS; Übersicht, Club Stufe 2, Ausbau 3)
| | alle Schalter aus | alle an |
|---|---|---|
| aktive Dreiecke | 252.606 | 265.446 (+5 %) |
| aktive Meshes | 410 | 450 |
| Materialien | 306 | 276 |
| Texturobjekte | 362 | 262 |

Interpretation: Die Konsolidierung spart Materialien und Texturobjekte (JS-Overhead), ändert aber **nicht** die Zahl der Meshes/Drawgruppen; die GPU-Textur wird per URL ohnehin geteilt. Ob das auf einem Gerät messbar schneller ist, ist **nicht** gemessen. Die neuen Bäume/Personen kosten rund 13k Dreiecke.

### Abnahme (getrennt)
- **A visuelle Referenztreue:** Owner-Urteil offen. Autor-Einschätzung: Straße, Gehwege, Schornstein, Statisten, Eingang deutlich näher an R1/R2; weiter fehlend: Treppengiebel, unregelmäßige Steinplatten, Fensterlicht der Nicht-Kesselhaus-Lots (nur Pegelanpassung), Schornsteine der übrigen Lots nicht beleuchtet, Pflanzen bleiben Kartenlaub.
- **B technische Qualität:** `node tools/test_club_rules.js` 8/8, `test_state.cjs`, `test_reference.cjs` (Club 19,5k / Bar 12,2k / Grundstück 7,2k Dreiecke, Budget ≤ 60k), Syntaxprüfung aller `dv3-*.js`, Packen byte-identisch.
- **C mobile Performance:** nicht gemessen. Budget bleibt vorläufig.

## Rendering-Pipeline-Lab (Rendering-Referenzpaket V1)
**Status: Lab und Profile A–D gebaut, Owner-Entscheidung zum Profil AUSSTEHEND. Architektur, Spielmechanik, Spiel-Lab (`afterhours-district-party.html`) und andere Lots unverändert; kein Rollout.** Referenzbilder des Pakets liegen bewusst nicht im öffentlichen Repo.

**Dateien (neu, additiv):** `play/labs/afterhours-render-lab.html` (Kopie der Spielseite + ein Script), `play/labs/js/dv3-render.js` (Effekte, Profile, `RENDER.metrics()/freeze()/set()`), `tools/visual/district-v2/render_shot.cjs` (Capture-Harness). Keine neuen Assets, kein CDN, keine neue Lizenz: Umgebung, Rauheitsmaske und Kontaktmasken werden zur Laufzeit per Canvas erzeugt.

**Ist-Zustand der Pipeline (Profil A, gemessen/gelesen):** Babylon 7.54.3 (Spiel-Lab wie Architekturprototyp), WebGL2, PBR-Kit-Materialien, Mond-`DirectionalLight` mit ShadowGenerator (2048, PCF auf `high`), Hemi + warmes Fülllicht, ACES, Exposure 1,4, Kontrast 1,18, Vignette 1,3, GlowLayer (512, Blur 24, 0,35) nur auf `high`, **keine** Szenen-Environment-Textur (die generierte Nachtkubus-Textur hängt nur an einzelnen Materialien), `hardwareScaling` 1 (1,5 auf `low`). Der Engine-Canvas ignoriert DevicePixelRatio: bei 390×844 CSS-px und DPR 2 rendert er 390×844 Pixel und wird hochskaliert (weich) — Befund, nicht geändert. Kit-Channel-Layout (ORM/Normal) und Texturfarbräume habe ich in diesem Schritt **nicht** neu verifiziert.

**Schalter:** `?profile=A|B|C|D`, `?fx=a,b` / `?nofx=a,b`, Feintuning `exp con envi wetscale wetenv lampi lampr glowi ssaor ssaos select=<feld>`, `?fx=testplane` (Materialkugeln). Effekte: `ip` (Exposure 1,3/Kontrast 1,12/Vignette 1,1), `env` (generierter Nachtkubus als Szenen-IBL, 0,55), `wetmask` (kachelbare Rauheitsmaske für die Straße), `contact` (Kontaktmasken, 2 Instanz-Draws), `tilecalm` (ruhigere Feldmarker, Auswahl über `select`), `glowoff` (Glow aus), `lamps` (4 Spotlights an den Pilastern, nur Kesselhaus-Fassade), `glowsel` (Glow nur für Emitter, Feldmarker/Lichtpools ausgeschlossen), `ssao` (SSAO2, halbe Auflösung). Profile: B = ip+env+wetmask+contact+tilecalm+glowoff; C = ip+env+wetmask+contact+lamps+glowsel+tilecalm; D = C+ssao. Jeder Effekt hat einen Disposer (`RENDER.set(name,false)`).

**Screenshots** (`screenshots/render/`, Headless-WebGL/SwiftShader, Kamera eingefroren, Rest-Rauschen A↔A ≈ 1 % > 8 Stufen): `1-profile-ABCD-uebersicht.jpg` (A oben links, B oben rechts, C unten links, D unten rechts), `2-detail-1..5-*-A-links-C-rechts.jpg`, `3-viertel-…jpg`, `4-portrait-390x844-dpr2-…jpg` (mit HUD).

**Messung** (Standardkamera, 1280×720, DPR 1; Zählwerte; Draw-Call-Zähler headless nur grob):
| | A | B | C | D |
|---|---|---|---|---|
| aktive Dreiecke | 149.334 | 149.396 | 149.396 | 149.396 |
| Meshes (aktiv) | 369 (170) | 402 (201) | 402 (201) | 402 (201) |
| aktive Materialien | 136 | 138 | 138 | 138 |
| Texturobjekte / Bilddateien | 262 / 103 | 265 / 103 | 265 / 103 | 274 / 109 |
| Lichter / Schatten-Quellen | 3 / 1 | 3 / 1 | 7 / 1 | 7 / 1 |
| Post-Pipelines / Glow-Layer | 0 / 1 | 0 / 1 (aus) | 0 / 1 | 1 / 1 |
| Draw Calls (Engine-Zähler) | 1942 | 963 | 1017 | 1273 |
Renderauflösung 1280×720 in allen Profilen. Keine FPS/GPU-Zeit (SwiftShader ist nicht aussagekräftig). Der niedrige B-Wert entsteht vor allem durch das abgeschaltete Glow-Layer (zusätzliche Szenendurchläufe); das ist die Hypothese, nicht auf einem Gerät bestätigt.

**Pro Referenz (Bildvergleich, keine Eigenwertung):**
1. Fassadenbeleuchtung — **teilweise**: Profil C zeigt warme, einzeln erkennbare Lichtkegel an den Pilastern mit dunklen Lücken und sichtbarer Klinkerstruktur. Abweichung: nur die vier Wandlampen wirken, Kegel sind weich statt klar begrenzt, keine Lampenköpfe-Aufwertung.
2. Fensterbeleuchtung — **offen**: Fensterebenen unverändert; die Pipeline-Effekte ändern die Tiefenwirkung nicht erkennbar. Selektiver Glow ist schwach.
3. Straßenmaterial — **offen/teilweise**: Rauheitsmaske und Umgebungsspiegelung sind aktiv, aber im Bild kaum sichtbar; keine warmen gebrochenen Lampenreflexe, Pfützen wie vorher (blaue Flecken).
4. Materialqualität — **teilweise**: mehr Kontrast macht den Klinker lesbarer; Kanalmapping/Farbräume/Texeldichte nicht geprüft.
5. Schatten und Tiefe — **teilweise**: Kontaktmasken erden Wartende, Pflanzenkübel, Poller, Bäume und Vordach sichtbar; an Pollern etwas hart.
6. Farbmanagement — **teilweise**: kühler Rahmen und wärmere Akzente deutlicher; Himmels-/IBL-Trennung vom Direktlicht, ACES-vs-Standard-Vergleich und gestufte Emission fehlen.

**Feldmarker:** `tilecalm` (Ring 0,3, Einlage 0,5; Auswahl `?select=f08` Ring 0,85) — Wirkung sichtbar, aber Auswahlzustand nur im Lab-Schalter, das Spiel hat keinen eigenen. Pick-Meshes und Spielzustände wurden nicht verändert; Klick/Touch-Fläche nicht erneut getestet.

**Profil D (SSAO2):** erzeugt zusätzliche dunkle Ränder, im Bild kein erkennbarer Gewinn gegenüber C bei zusätzlichem Pass und 9 Texturobjekten. Empfehlung: nicht verfolgen, solange kein Gerätevorteil belegt ist.

**Offen/nicht verifiziert:** echte iOS-/Android-Geräte (Testpfad: `afterhours-render-lab.html?profile=C` mit `?tier=mid`, `RENDER.metrics()` in der Konsole, 15 min Lauf, Median/p95 aus `engine.getFps`/Frame-Zeit), Dachfenster-/Fenstertiefe, warme Straßenreflexe, Kanal-/Farbraumprüfung, Kontaktmasken für andere Lots (bewusst nicht übertragen), DPR-Skalierung.

## Rendering-Pipeline-Lab — Iteration 2 (Profil C freigegeben)
Profile: **A** Baseline · **C1** erstes C (Iteration 1, für den Vergleich erhalten) · **C** optimiertes C (neu: `aofix`, `streetrefl`, `windows`, überarbeitete `contact`/`tilecalm`) · D = C + SSAO. Bilder (Headless-SwiftShader, Kamera eingefroren): `screenshots/render2/vergleich-0..6-*-A-C1-C2.jpg` (links A, Mitte C1, rechts neues C), `tonemapping-ACES-Standard-KHR.jpg`. Kosten-Skript: `render_cost.cjs`.

**1. Kanalbelegung/Farbräume/Parameter (Pixelstatistik der Kit-Texturen, `assets/district-v3/textures`):** Alle `*_ORM.jpg` entsprechen der Ladeannahme R = AO, G = Rauheit, B = Metall (z. B. `T_RedBrick_ORM` Mittel 230/214/2: AO hell, rau ≈ 0,84, Metall 0). Normalmaps sind Tangentenraum mit Blau ≈ 245–253 (plausibel); Vorzeichen (`invertNormalMapX = true`) ist nur visuell plausibel, nicht gegen eine Referenz geprüft. Farbräume: Albedo/Emission laufen über Babylons `gammaSpace` (sRGB), ORM/Normal werden roh gelesen — korrekt so. **Fund 1:** `T_Dirt_ORM` hat R = 0 überall; mit AO-aus-R verliert jede Dirt-Fläche (Plaza) das gesamte Umgebungs-/IBL-Licht → Fix `aofix` schaltet R-AO nur für diese Materialien ab. **Fund 2:** Asphalt (`T_Concrete_ORM`) hat nahezu konstante Rauheit (G ≈ 224 ± 9) — deshalb kein Nass/Trocken-Kontrast ohne Maske (`wetmask`). **Fund 3:** `T_MetalConcrete_ORM` hat B = 53 ± 63 (Metallflecken, Gehweg): ohne Environment schwarz, mit `env` korrekt reflektierend. Texeldichte/Mipmaps (an, Anisotropie per Kit) nicht weiter vermessen.
**2. Kontaktschatten:** Ursache der fehlenden Einzel-Deckkraft: `InstancedMesh.visibility` wirkt nicht pro Instanz. Jetzt je Deckkraftstufe (0,30/0,45/0,62) eine Quelle mit Materialalpha; Poller 0,30, Bäume/Kübel/Vordach 0,45, Wartende/Ständer 0,45–0,62.
**3. Fenstertiefe (`windows`):** Das Interieur-Atlas (1024², 7 Zellen) wird zur Laufzeit mit Laibungsschatten (seitlich/oben), Bodenglut und leicht gedimmter Emission neu komponiert (keine neue Datei). Wirkung: dunkle Fensterlaibung, mehr Tiefe; Abweichung zur Referenz: kein echter Parallax, Publikumsebene unverändert → **teilweise**.
**4. Straße (`streetrefl`):** blaue Pfützenflecken neutralisiert (dunkel, schwache Umgebungsspiegelung), Lampenreflexe wärmer/stärker/variiert, sieben warme/violette Streifen vor dem Kesselhaus entlang der Sichtvertikalen. Wirkung dezent sichtbar; Abweichung: Streifen sind analytisch und nicht mit dem echten Licht verknüpft, Länge/Lage an einer Straße des Kesselhauses ausgerichtet → **teilweise**.
**5. Tonemapping (C, Exposure auf gleiche Mittelhelligkeit ≈ 56–65 abgestimmt):** ACES 1,3 (Mittel 56,3; p5 18; p95 118) · Standard 0,8 (64,8; 29; 114) · KHR-PBR-Neutral 1,0 (55,1; 19; 113). Standard wirkt flach/entsättigt, Dach und Klinker verlieren Kontrast; KHR-Neutral ist farbtreuer, Klinker oranger/gesättigter, etwas weniger Schattentiefe; ACES hat die stärkste Tiefe. Empfehlung: **ACES beibehalten** (KHR als Alternative, falls der Klinker zu rot wirkt).
**6. Feldmarker:** Ring 0,14 (vorher Original 0,6, C1 de facto unverändert), Einlage 0,36; Auswahl `?select=<id>` Ring 0,7/Einlage 0,9. Ehrliche Korrektur: in C1 hatte `tilecalm` **keine Wirkung** (Materialien entstehen erst nach `DV3.boot`); jetzt wird beim ersten Frame angewendet. Besitzerfarbe bleibt schwach erkennbar; Lesbarkeit der Nummernplatte gut.
**7. Kosten der vier Spots (Headless, relativ, kein Gerät; `render_cost.cjs`, Median von 12 Frames, 960×540):** A 5,4–6,0 ms · C ohne Spots 6,0–7,3 · C mit 4 Spots 5,1–6,3 · 2 Spots 6,4 · Wash-Karten 6,9 — Unterschiede liegen im Rauschen (min/median streuen mehr als die Differenz), also **kein messbarer Frame-Unterschied headless**. Messbar ist: Spots erzeugen +3 kompilierte Shadervarianten (44 vs 41) und erhöhen die Lichtzahl pro betroffenem Mesh von 3 auf 7 (nur ca. 7 Kesselhaus-Meshes). Alternativen: `lampx=-4.3,4.3` (2 Spots, halbe Lichtanzahl), `lampwash` (4 additive Karten, keine Lichter/Varianten, aber flacher Look). Entscheidung nur nach Gerätemessung; bis dahin 4 Spots für Qualität beibehalten und 2 Spots / Wash als Rückfall.
**8. Direktvergleich** A / C1 / C: siehe `render2/vergleich-*`. Unverändert: Architektur, Spielmechanik, Spiel-Lab, andere Lots; keine Geräte-/FPS-Messung, kein Rollout.

## Mobiler Teststand (Profil C2 = vorläufiger Renderingstandard)
Freigabe: **C2 (= `C` in `dv3-render.js`) ist vorläufiger Standard, ACES und die reduzierten Feldmarker bleiben.** Keine weiteren Fenster-/Straßenexperimente. Spiel-Lab, Produktion und andere Lots unverändert.

**Seite:** `aal-you-ready/play/labs/afterhours-mobile-test.html` (neu; Spiel-Lab unberührt), Panel `js/dv3-perf.js`. Ohne Parameter startet sie mit `demo=1&seed=7&hud=0&profile=C2&focus=f08`. Kein Deployment erfolgt — erreichbar ist sie nur, wo jemand `aal-you-ready/play` ausliefert:
1. Am PC (gleiches WLAN): `cd aal-you-ready/play && python3 -m http.server 8765`, am Handy `http://<PC-IP>:8765/labs/afterhours-mobile-test.html` (Babylon kommt vom CDN, Handy braucht Internet). Für eine Adresse ohne PC wäre ein Preview-Deployment nötig — das ist eine Freigabe des Owners, nicht erfolgt.
2. Bedienung ohne Konsole: Live-Anzeige FPS / Median / p95 / max (Frame-zu-Frame, rot > 33,3 ms, gelb > 16,7 ms), Umschalter **A / B Mobil / C2 Standard** im laufenden Betrieb (Effekte werden sauber entsorgt/neu angewendet), Kamera Übersicht/Kesselhaus, Auflösung 1× oder nativ (DPR), Tier low/mid/high (Neuladen, Profil bleibt), **Test B/C2×2** (B, C2, B, C2 je 60 s nach 5 s Aufwärmen, 4 min), **15-Minuten-Dauertest** (eine Zeile pro Minute inkl. Heap, wenn der Browser ihn meldet), **Bericht** (Textfeld, wird in die Zwischenablage kopiert, sonst markieren und kopieren). Der Bericht enthält Gerät/GPU-String, DPR, interne Auflösung, Tier, Metriken und Statistik je Profil/Tier/Skalierung.
3. Messhinweise: Bildschirm anlassen, Energiesparmodus aus, vor jeder Serie Akku-/Temperaturzustand notieren, Test zweimal wiederholen; Zielwerte bleiben vorläufig 30 FPS (33,3 ms), optional 60 FPS (16,7 ms). Touch/HUD: `?hud=1` blendet das Spiel-HUD ein (Panel dann per „Panel“ einklappen).

**Headless geprüft (390×844, DPR 2, Mobil-UserAgent, SwiftShader):** Seite lädt, Profilwechsel A→B→C2 wendet die erwarteten Effekte an (B: 3 Lichter, glowoff; C2: 7 Lichter), Bericht erzeugt. Die dort angezeigten FPS (≈ 4) sind Software-Rendering und **keine** Gerätewerte. Nicht geprüft: echte Geräte, Dauertestlauf bis 15 min, Panel auf iOS Safari. Bild: `screenshots/render2/mobiler-teststand-390x844-dpr2.png`.

## Performance-Analyse nach erstem iPhone-Test (17 December 2026)

**Stand:** Messwerkzeug und Ladeanzeige gebaut, Engpässe eingegrenzt. **Keine Grafikqualität reduziert**, Spiel-Lab, Produktion, Architektur unverändert. Alle Zeiten unten stammen aus Headless-Chromium/SwiftShader, optional mit CDP-Simulation (CPU 4×, 9 Mbit/s, RTT 170 ms). Das ist **keine Gerätemessung**; Größen und Zählwerte sind exakt, Zeiten nur relativ.

**Neu (nur Teststand):** `labs/js/dv3-phases.js` (Ladefortschritt mit Balken, Phasenmarken, Netz aus Resource Timing, Texturen-Decode, Shader-Compile-Zähler, Frame-CPU über `SceneInstrumentation`; Canvas bleibt bis `scene.whenReadyAsync()` versteckt, damit keine halb aufgebaute Welt sichtbar wird), `labs/js/dv3-opt.js` (Schalter `?opt=freeze`, standardmäßig aus), Panel-Button „Ladephasen“ und Block im Bericht.

**Netz (exakt, Übersicht, ohne Kompression gemessen; Babylon kommt vom CDN bereits komprimiert):** 155 Requests. Babylon 2 Dateien 1,01 MB übertragen (6,75 MB entpackt), Game-JS 16 Dateien 0,16 MB, Kit 5,24 MB (gzip-9 lokal ≈ 1,1 MB), Texturen 62 Requests 1,95 MB, Avatar-GLBs 4 Dateien 7,43 MB (gzip nur ≈ 46 %, enthält WebP). Größter Posten: Avatare, danach Kit.

**Phasen (simuliert 4× CPU, 9 Mbit/s):** Skripte 1,9 s · Kit 5,2 s (Netz) · Welt+Lots+Marker 2,5 s · Avatare (parallel) bis 19,0 s, also ≈ 10 s nach Weltaufbau · Warten auf Texturen+Shader 2,2 s · bereit nach ≈ 21 s. Unsimuliert lokal: 3,2 s. Der Szenenaufbau (Welt/Lots) ist klein, der Rest ist Netz und Avatar-Laden.

**Texturspeicher (Schätzung w·h·4·1,33, 193 GPU-Texturen ≈ 248 MB):** Kit-Texturen 51 Dateien ohne GPU-Duplikate; Avatare ≈ 90 MB (4× je 2 × 1024² plus ≈ 9 × 512² für Augen, Zähne, Zunge, Wimpern, Schuhe); Schattenkarte 2048² auf Tier high 21 MB (mid 1024² ≈ 5 MB); Fensteratlas 5 MB. Texturen nur für ausgeblendete Ausbaustufen: ≈ 13 MB, **lazy Stage-Laden lohnt sich also nicht**. Hebel: kleine Avatar-Teiltexturen (Augen, Zähne usw.) in der Auflösung reduzieren und KTX2/Basis (Encoder hier nicht verfügbar, nur Empfehlung, noch nicht umgesetzt).

**Shader:** 41 (B) bis 50 (C2) Programme, CPU-Zeit zum Verlinken headless ≈ 0,6 s (auf iOS nicht übertragbar). C2 kostet gegenüber B ≈ +9 Programme.

**Draw Calls / CPU je Frame (headless, 4× gedrosselt, nur relativ):** ≈ 300–320 Draw Calls, 215–222 aktive Meshes (von 654, 257 deaktiviert), 38 Instanzen. Schatten-Pass ≈ 20–25 % der Frame-CPU, aktive-Mesh-Auswertung ≈ 20 %. Schatten-Renderliste 321 Meshes. `?opt=freeze` (511 statische Meshes eingefroren) brachte **keinen messbaren Gewinn** in dieser Umgebung (Rauschen); nicht aktiviert.

**Ursache „unvollständige Spielwelt“ (Hypothese, nicht auf dem Gerät bestätigt):** Materialien/Texturen werden lazy angelegt, Babylon rendert Meshes mit nicht fertigen Materialien nicht, bei langsamer Leitung erscheint die Welt stückweise. Mit dem Gate (Canvas versteckt bis `whenReadyAsync`) ist das im Teststand behoben. Zweite mögliche Ursache: Speicherdruck auf iOS (≈ 250 MB Texturen plus Schattenkarte), ggf. Context Loss; **ungeprüft**.

**Empfehlungen in Reihenfolge Nutzen/Aufwand (nichts davon umgesetzt, Qualität bleibt):** (1) Preview mit gzip/Brotli ausliefern (Vercel automatisch) – spart ≈ 4 MB beim Kit; (2) Avatare nach dem ersten Frame laden (Spiel-Skript `dv3-play.js` betrifft das Spiel-Lab, braucht Freigabe) und GLB-Texturen verkleinern; (3) Avatar-Teiltexturen 512→128/256 px (Art-Abnahme nötig); (4) Texturen KTX2; (5) Skripte bündeln (16 Requests, bei HTTP/2 unkritisch); (6) Gerätemessung mit „Ladephasen“-Bericht, bevor weiter optimiert wird.

## Optimierungen nach Freigabe (17 December 2026)

Jede Änderung ist einzeln abschaltbar. **Standardverhalten des Spiel-Labs (`afterhours-district-party.html`) unverändert**; der mobile Teststand setzt die Schalter per Default. Alle Zeiten Headless/simuliert (CPU 4×, 9 Mbit/s, 170 ms, Tier mid), **keine Gerätewerte**.

| Schalter | Wirkung | Rückgängig |
|---|---|---|
| `?avlate=1` (`dv3-play.js`, `dv3-avatars.js` Option `defer`) | Avatar-Root/Ring/Pfeil sofort, GLB streamt nach dem ersten Frame nach; Zugeingabe gesperrt bis alle Avatare da sind | `?avlate=0` |
| `?lod=mobile.lite` | `<name>.mobile.lite.glb` mit kleineren Teiltexturen (Original bleibt) | `?lod=mobile` |
| `?opt=shadowcull` (`dv3-opt.js`) | unlit/transparente/additive Meshes und flache Decals aus der Mondschatten-Liste | `?opt=` leer |
| `?opt=freeze` | statische Meshes einfrieren (kein Gewinn messbar, aus) | – |

**1 Avatare spät:** Weltaufbau bis erstes Bild 17,7 s → 9,6 s, Teststand „bereit“ (Welt vollständig, ohne Avatare) 20,5 s → 14,2 s. Gate wartet nur auf Welt (Texturen + `isReady` aller Meshes). **Preis:** Die Avatare sind erst nach ≈ 28 s da (vorher ≈ 20 s), weil Rendern und Decodieren sich den gedrosselten Hauptthread teilen. Das ist nur simuliert; auf dem Gerät prüfen.

**2 Avatar-Teiltexturen** (`gen/shrink_avatar_textures.py`, reproduzierbar): Augen, Brauen, Wimpern, Zähne, Zunge, Schuhfarbe und Haut-Metallic-Roughness 512 → 256, einfarbige Stoff-/Riemenfarben (≤ 5 KB) 512 → 128; 1024er-Haut, Haare, Normalmaps unverändert. GPU-Texturspeicher gesamt (Tier mid, Schätzung) **221,9 → 179,2 MB (−42,7 MB)**; GLB-Download 7,43 → 7,01 MB. Vergleichsbilder: `screenshots/perf/avatar-texturen-{spielperspektive,nah,detail}-vorher-nachher.png`. Im Bild nicht unterscheidbar; **Einschränkung:** die Spielkamera zeigt die Avatare von hinten, Gesichter (Augen/Zähne) sind nicht zu sehen, ein Frontal-Nahbild habe ich nicht erzeugt.

**3 Schattenwerfer:** Mond-Schattenkarte hat 321 Werfer, davon 127 aktiv (194 gehören zu ausgeblendeten Stufen und werden von Babylon übersprungen). Von den aktiven sind 20 unlit/transparent/additiv (4,4k Dreiecke) und 6 flache Decals; `shadowcull` nimmt sie heraus (gesamt 81 inkl. ausgeblendeter). Messbar bleibt die Frame-CPU headless im Rauschen; Pixeldifferenz zum Standard 0,6 % (nur bewegte Laserstrahlen und Zeitanzeige, keine Schattenänderung). Kleine Requisiten (< 0,8 m) gibt es nicht in der Liste; es bleiben 101 relevante Werfer. Der Gewinn ist klein und nicht belegt; Aufwandshebel wäre eine zweite statische Schattenkarte, nicht umgesetzt.

**4 KTX2:** `ktx2/encode_kit.mjs` mit `ktx2-encoder` 0.6.0 (MIT, Basis-Universal-wasm, läuft in Node, hier getestet). Alle 73 Kit-Texturen codiert in 69 s (Normal/ORM UASTC, Farbe ETC1S): **GPU 91,3 → ≈ 22,8 MB** (ASTC/BC7 8 bpp, Rechenschätzung), Download 2,2 → 7,6 MB roh (UASTC ohne Zstd; Feintuning möglich: ORM auf ETC1S, Zstd). **Nicht in den Loader eingebaut und im Browser nicht getestet:** Babylon 7.54 braucht den KTX2-Decoder (jsdelivr `babylonjs-ktx2decoder` ist erreichbar, `cdn.babylonjs.com` gesperrt) und `KhronosTextureContainer2.URLConfig`. Avatar-GLBs bräuchten `KHR_texture_basisu` (gltf-transform). Ausgabeordner wird nicht committet.

**5 Vorher/Nachher (Tier mid, simuliert):**

| | vorher | nachher |
|---|---|---|
| erstes Bild | 17,7 s | 9,6 s |
| Welt bereit | 20,5 s | 14,2 s |
| Avatare fertig | ≈ 20 s | ≈ 28 s |
| GPU-Texturen (Schätzung) | 221,9 MB | 179,2 MB |
| Download Avatare | 7,43 MB | 7,01 MB |
| Shader-Programme | 50 | 48 |


## REAKTOR 23 (f04) — zweite Referenzlocation und neue Clubnamen (17 December 2026)
**Status: umgesetzt, visuelle Abnahme durch den Owner AUSSTEHEND. Kein Rollout auf f01, f02, f05, f07, f09, f11; Spielmechanik, Produktion, DB unverändert.** Vorgabe: `AFTERHOURS_Art_Direction.zip` (Bilder privat, nicht im Repo).
- **Namen (nur Anzeige, Keys/IDs unverändert):** `dv3-venues.js` → AFTERWERK (fruh), ARKADE (markt), REAKTOR 23 (fabrik), DEPOT (hof), ECHO (loft), KESSEL (kessel), KATHODE (nacht), HALLE 09 (lager). Schilder, HUD-Karte, Toasts, Feldmarker, Innenraum-Schild und der Kamera-Button des Teststands folgen automatisch.
- **Umsetzung:** `REF.fabrik` in `js/dv3-ref.js` (Grundstück/Bar/Club/Ausbau), gleicher Lot-Footprint 14×10 m in allen Stufen. Abschaltbar per `?off=reaktor` (dann der bisherige generische Builder dieses Lots); `?legacy=1` wie bisher.
- **Neue, wiederverwendbare Baukasten-Module** (`gen/genarch2.py`, Parameter in `modules.manifest.json`): `roof_flat` (Flachdach mit Attika/Abdeckung, Dachlichtern, Wasserspeier), `water_tank` (Holzfass auf Stahlgestell mit Leiter), `fire_escape` (Stahl-Feuertreppe über n Geschosse), `ac_unit`, `pipe_run`, `panel_fence`, `rubble`; neues Material `GEN_Panel` (verwitterte Betonfertigteil-Platten, `gentex.panel`); `facade` kennt jetzt `wall` (Wandmaterial), `piers`, `belts`. Spezifische Module: `Gen_Front_Fab3`, `Gen_Side_Fab7`, `Gen_Front_FabBar`, `Gen_Side_FabBar6`, `Gen_Roof_Flat_Club/Bar`, `Gen_Canopy_FabClub/Bar`, Fence/Rubble/Tank/FireEscape/AC/PipeRun.
- **Stufen:** Grundstück = Betonplatten-Bauzaun mit offenen Torflügeln, Fundamentreste mit Bewehrung, rostige Rohre, Kabeltrommel, Betonbruch, Leitkegel, Pfützen, Unkraut. Bar = eingeschossiger Betonbau, Flachdach mit sechs warmen Dachlichtern, Klimagerät, Vordach mit Lichterkette, Schild, Terrasse mit Tischen/Gästen/Pflanzkübeln. Club = dreigeschossig, Stahlfenster-Raster mit warmem Innenlicht, Betonpfeiler/Gurte, Flachdach mit Wassertank, Klimageräten, Rohrstrang, kleinem Abluftkamin, Feuertreppe an der Seitenwand, Vordach, Warteschlange, Efeu.
- **Bilder** (Headless-Chromium/SwiftShader, kein Gerät): `r4-{0,1,2}-spielwinkel.jpg` und `r4-{0,1,2}-nah-referenzwinkel.jpg` (identische Kamera je Stufe 0/1/2 = Grundstück/Bar/Club), `r4-club-nahaufnahme-dach.jpg`, `r4-club-nahaufnahme-feuertreppe.jpg`, `r4-club-ausbau-3.jpg`, `r4-quartier-uebersicht.jpg` (Demo-Zustand), `r4-{bar,club}-hochformat.jpg` (390×844, DPR 2, mit HUD).
- **Tests (headless, kein Gerät):** `test_club_rules.js` 8/8; `test_state.cjs` ok; `test_reference.cjs` ok und neu erweitert (14 neue Module im Pack, alle 8 Anzeigenamen, REF.fabrik registriert, Stufenwachstum Plot < Bar < Club, Budget ≤ 60k, Panel-Geometrie liegt im Lot-Footprint, Kessel unverändert); `node --check` aller `dv3-*.js` ok; Pack zweimal byte-identisch, die 182 bisherigen Module und 77 Materialien unverändert (nur `GEN_Panel` + 14 Module neu).
- **Zählwerte (Headless, keine FPS), nur Lot f04 aktiv sichtbar:** Grundstück 5,1k / Bar 10,2k / Club 18,4k Dreiecke; 14 / 19 / 22 Meshes; 14 / 19 / 22 Materialien. Ganzes Viertel, alle Lots auf Stufe 2 (Übersicht): 243,1k aktive Dreiecke, 344 Meshes (mit `?off=reaktor`: 238,6k, 334 Meshes → +4,5k Dreiecke, +10 Meshes). Materialien gesamt 278 (276), Texturobjekte 268 (262). Keine zusätzlichen Lichtquellen. `kit.bin` 5,4 → 6,3 MB.
- **Abweichungen zur Referenz (ehrlich):** Fassade ist Platten-Beton mit sandfarbenen Steingurten/-pfeilern (Referenz: Pfeiler im Wandmaterial, großflächigere Stahl-Raster-Fenster); Fenster sind kleiner und weniger „industriell" als im Bild; Bar-Dachlichter wirken als dunkle Rahmen zu präsent; Dachaufbauten (Tank, Kamin) sind schlicht; die Feuertreppe läuft an der von der Spielkamera sichtbaren Seitenwand, in der Referenz an der linken; Efeu/Pflanzen sind sparsam; Statisten statisch; Kamin klein statt „nur Abluft"; Schild-Schrift ist Laufzeit-UI, keine Gestaltungsarbeit; B vs. C2 nicht getrennt verglichen (Aufnahmen im Standardprofil des Spiel-Labs); iPhone-Messung steht aus.
- **Autor-Scorecard (keine Freigabe):** World composition 1 · Architecture 2 · Materials 2 · Lighting 1 · Character identity 1 (nicht neu geprüft) · Game readability 2 · Quality and fit 1 · Interface 1 (Namen übernommen, HUD nicht neu bewertet) → **11/16, unter der 14/16-Schwelle.**


### REAKTOR 23 — Revision 2 und Generatorfehler `facade()` (17 December 2026)
**Status: umgesetzt, erneute visuelle Abnahme AUSSTEHEND. Kein weiteres Lot umgebaut; Spielmechanik, Produktion, DB unverändert.**
- **Generatorfehler behoben:** `facade()` wählte pro horizontalem Streifen mit `next()` nur die *erste* Öffnung. Übereinanderliegende Fenster gleicher X-Position wurden dadurch nicht aus der Wand ausgespart (die Wand lief über die höheren Fenster; in den „vorher“-Bildern sieht man nur ein Fenster je Spalte). Jetzt schneiden alle Öffnungen eines Streifens, sortiert nach Unterkante, die Wandstücke dazwischen füllen die Lücken. Regressionstest `gen/test_facade.py`: drei Geschosse bei gleicher X-Position, unsortierte Öffnungsliste, Bogentür mit Rundfenster darüber (Layout `Gen_Front_Hall3`), Einzelöffnung. Mit dem alten Code schlägt er fehl (125 von 252 Stichpunkten in Öffnungen von Wand überdeckt), mit der Korrektur besteht er.
- **KESSEL nicht unbeabsichtigt verändert — Prüfung:** Inhaltsvergleich (Hash über Positionen/Normalen/UVs/Indizes je Modul) aller bisherigen 182 Module gegen den Stand vor der Änderung: unverändert sind alle außer `Gen_Front_Hall3` (Okulus über dem Bogenfenster jetzt tatsächlich ausgeschnitten, Club +52 Dreiecke) und `Gen_Side_Hall9` (zwei Geschosse Seitenfenster jetzt ausgespart). Bildvergleich KESSEL (Profil B, identische Kamera, ohne HUD): 0,22 % (Front) bzw. 0,63 % (Seitenansicht) der Pixel weichen um > 12 Stufen ab, nur Okulus/Seitenfenster. Das ist die gewollte Korrektur, aber eine sichtbare Änderung an einem bereits „grundsätzlich freigegebenen“ Lot → **Owner bitte bestätigen** (Bilder `v2-kessel-regression-*`). Der Facade-Parameter `trim` (Standard `stone`) ändert Bestandsmodule nicht.
- **Gestaltung REAKTOR 23:** (1) große Stahl-Rasterfenster (Bay 3,3 m breit, 2,5 m hoch je Geschoss, Club; Bar 2,0–2,3 m); (2) einheitliches Stahlbeton-Raster: Pfeiler im Wandmaterial, Gurte, Laibungen, Gesimse und Attika-Abdeckung alle `GEN_Panel` (neuer Facade-Parameter `trim`, auch `chimney` bekommt `trim` → `Gen_Chimney_Concrete`), kein `GEN_Stone` mehr im Lot; (3) `GEN_Panel` wärmer (Basis 180/164/140), weniger Streifen; (4) Innenlicht überwiegend warm/amber, zwei dezente cyanfarbene Fenster im Club und eines in der Bar (neue Atlas-Art `cyan`, Bestandskarten unverändert); (5) Schilder auf der Dachkante (Club 4,4 × 0,7, Bar 3,2 × 0,52) statt hinter dem Vordach; (6) sechs Bar-Dachfenster → ein großes Industrieoberlicht 5,4 × 2,8 m mit Sprossenraster; (7) Boden: Betonplatten/Asphalt/Platten gemischt und gedreht je Stufe, Grasbüschel/Unkraut/Betonbruch auf dem Grundstück, kleine Begrünung an den Gebäudefüßen. Wassertank, Feuertreppe, Silhouette, Spielmechanik erhalten.
- **Bilder (ohne HUD, identische Kamera, Headless-SwiftShader, kein Gerät)** in `screenshots/reaktor/`: `v2-vorher-nachher-{1-grundstueck,2-bar,3-club}-profil{B,C2}.jpg` (links vorher `e38b5e1`, rechts nachher), `v2-nachher-*` einzeln, Nahaufnahmen `v2-club-nahaufnahme-eingang`, `-feuertreppe-fenster`, `v2-bar-nahaufnahme-oberlicht`, `v2-grundstueck-nahaufnahme`, Hochformat `v2-{club,bar}-hochformat-ohne-hud` (390×844, Profil C2), KESSEL-Regression `v2-kessel-regression-vorher-nachher-{front,seite}.jpg`. Hinweis: Profil C2 wirkt per Render-Lab-Code nur am Kesselhaus-Schatten/Spotlights; für f04 gelten die globalen Anteile von C2 (Tonemapping, Belichtung, Straße), die lokalen Effekte nicht. B und C2 sind pro Stufe getrennt aufgenommen.
- **Tests (headless):** `test_club_rules.js` 8/8; `test_state` ok; `test_reference.cjs` ok (erweitert um: kein `GEN_Stone` in REAKTOR-Bar/Club, `Gen_Chimney_Concrete`); `gen/test_facade.py` ok; `node --check` aller `dv3-*.js` ok; Pack reproduzierbar, Bestandsmodule bis auf die zwei KESSEL-Module und die zwei Flachdach-Module (Abdeckung jetzt Panel) unverändert.
- **Zählwerte (Headless, keine FPS), Lot f04 sichtbar:** Grundstück 5,8k (vorher 5,1k) / Bar 9,8k (10,2k) / Club 19,0k (18,4k) Dreiecke; 15 / 18 / 21 Meshes und Materialien (14 / 19 / 22). Gesamtes Viertel, alle Lots Stufe 2: 243,7k aktive Dreiecke, 343 Meshes, 278 Materialien, 268 Texturobjekte (identisch zu vorher bis auf +0,6k Dreiecke). Keine zusätzlichen Lichtquellen. Provisorisches Budget (≤ 60k je Club-Stufe) eingehalten. `kit.bin` 6,4 MB.
- **Offen / ehrlich:** Boden des Grundstücks wirkt als Patchwork mit sichtbaren Kachelkanten und Textur-Streifen, Gras und Unkraut kaum erkennbar (Tufts zu klein); Fenster sind größer, aber der Club zeigt Fenster mit gleichem Raster in jedem Geschoss (wenig Variation); das Cyan wirkt im Club weiter relativ kräftig; Schilder sind Laufzeit-UI, schweben leicht über der Kante; Statisten statisch; B-vs.-C2-Messung auf Gerät und FPS stehen aus; iPhone-Bericht weiter erwartet.
- **Autor-Scorecard (keine Freigabe):** World composition 1 · Architecture 2 · Materials 2 · Lighting 2 · Character identity 1 · Game readability 2 · Quality and fit 2 · Interface 1 → **13/16, unter der 14/16-Schwelle.**


### REAKTOR 23 — Revision 3 (17 December 2026)
**Status: umgesetzt, visuelle Abnahme AUSSTEHEND. Nur `REF.fabrik` in `play/labs/js/dv3-ref.js`; kein Pack-Rebuild, kein neues Material/Textur/Licht.**
- `facade()`-Korrektur aus Revision 2 nachgeprüft (`gen/test_facade.py` ok).
- Boden: zusammenhängende Flächen ohne gedrehte Kacheln (die Drehung brach die welt-projizierten UVs, daher das Flickenmuster). Grundstück: Asphalt mit einem Rest Hallenboden. Bar/Club: Platten vorn, Beton hinten. Sträucher am Bauzaun.
- Warme Aufwärtsstrahler an den Betonpfeilern (additive Karten `Gen_Wash_Chimney`), Schildrahmen `Gen_SignFrame_Bar/Club` hinter den Dachschildern.
- Bilder `screenshots/reaktor/v3-*` (Headless-SwiftShader, kein Gerät): drei Stufen in B und C2, Vorher/Nachher, B/C2 nebeneinander, Nahaufnahmen, Quartier, Hochformat ohne/mit HUD. Hinweis wie bisher: die lokalen C2-Effekte (Spots) gelten nur fürs Kesselhaus.
- Tests: rules 8/8, test_state ok, test_facade ok, test_reference ok (Grundstück 7,6k / Bar 9,9k / Club 19,1k Dreiecke), `node --check` ok. Der Draw-Call-Zähler schwankt headless stark und wird nicht als Messwert gewertet.
- Offen: Asphalt wirkt kühl-blau, Betontextur mit diagonalen Streifen, Grasbüschel aus Spielkamera kaum sichtbar, gleiches Fensterraster je Geschoss, Duell-Ring verdeckt den Gebäudefuß rechts, Statisten statisch, keine Gerätemessung.
- **Autor-Scorecard (keine Freigabe):** World composition 1 · Architecture 2 · Materials 2 · Lighting 2 · Character identity 1 · Game readability 2 · Quality and fit 2 · Interface 1 → **13/16.** Die drei Einsen betreffen Viertel, Figuren und HUD und sind innerhalb eines reinen Lot-Umbaus nicht lösbar.


## Rollout der sechs übrigen Locations (17.12.2026)

**Status: umgesetzt, visuelle Abnahme ausstehend.** AFTERWERK (f01), ARKADE (f02), DEPOT (f05), ECHO (f07), KATHODE (f09), HALLE 09 (f11), je drei Baustufen nach den privaten Referenzen. Code: `play/labs/js/dv3-ref2.js`, Generatoren in `gen/`. Abschaltbar mit `?off=rollout`. Feld-IDs, Venue-Keys, Spielmechanik und Ausrüstungsstufen unverändert.

Bilder (Headless-WebGL, SwiftShader, Profil C2, kein Gerät): `screenshots/rollout/`.

**KESSEL:** Die ungewollten Änderungen durch den Fassadengenerator (Okulus, Seitenfenster) sind zurückgenommen; alle Module aus dem Stand `abd4aa5` sind im Pack inhaltsgleich.

**Zählwerte (keine FPS), ganzes Viertel, alle Clubs, Übersicht, vorher (`?off=rollout`) → nachher**

| | vorher | nachher |
|---|---|---|
| aktive Dreiecke (C2) | 155,8k | 145,5k |
| aktive Meshes (B / C2) | 303 / 310 | 354 / 361 (+17 %) |
| `kit.bin` roh / gzip | 6,40 / 1,27 MB | 9,77 / 1,72 MB |

Der Draw-Call-Zähler schwankt headless zwischen Läufen (C2 nachher 1810 bis 2420) und ist nicht belastbar. Die höhere Mesh-Zahl ist ein echtes Risiko auf schwachen Handys und muss dort gemessen werden. Größtes Club-Gebäude: 19,6k Dreiecke (Budget 60k).

**Gebäudebezogene Schwächen (Autor-Einschätzung):** AFTERWERK und DEPOT haben flachere Wandflächen als die Vorlage; das KATHODE-Seitenschild sitzt leicht abgesetzt; die Silhouetten im HALLE-09-Tor sind dunkel. Alle Gebäude wirken dunkler und kühler als die Referenzen (Licht und Straße sind der spätere gemeinsame Schritt). Die Feldtafeln verdecken Teile der Eingänge.

**Übertragenes aus den Unity-Leitfäden (Unreal: nichts, der Plugin steuert nur den Editor):** Schattenwerfer zuerst reduzieren (flache Böden und Lichtkarten der neuen Lots werfen keinen Schatten), ein gemeinsames Lackmaterial für alle Farben. Offen: KTX2/Basis (Encoder liegt in `ktx2/`, braucht Transcoder und Gerätetest) und Messung in echten Browsern inkl. iOS Safari. Instancing/LOD bringen bei der festen Iso-Kamera wenig (Einschätzung, nicht gemessen).
