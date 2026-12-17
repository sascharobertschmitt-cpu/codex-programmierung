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
