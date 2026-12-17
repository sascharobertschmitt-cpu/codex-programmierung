# AFTERHOURS — Paket B: Ergebnisbericht (Stand 17.12.2026)

**Status: technisch lauffähig, visuell NICHT freigegeben.** Der Owner hat die gestalterische Weiterentwicklung pausiert; die Welt besteht aus prozeduralen Platzhaltern. Eine verbindliche Art Direction + hochwertige externe Assets stehen aus. Branch: `claude/optimistic-hamilton-wwkacj` (von `feature/silvester-release`). Paket A war auf dem Remote nicht vorhanden; alles liegt isoliert unter `play/labs/`, `play/assets/avatars/`, `tools/` — keine bestehende Datei geändert (außer Ergänzungen in diesem Ordner/HANDOFF).

## Geprüfte Quellen (tatsächliche Eignung)
| Quelle | Ergebnis |
|---|---|
| Ara 3D Gen (`Jijjy/humanoid-maker` @1e647c9, MIT) | **Genutzt.** Lokal installiert (`npm i --ignore-scripts`), CLI-Export lief; Basisdaten (CC0 MakeHuman) von `files.makehumancommunity.org` (Host von Owner freigegeben; Node-`fetch` braucht `NODE_USE_ENV_PROXY=1`). 4 Looks exportiert. **Auffälligkeiten:** README verweist auf anderes Repo (`olatunde85/3d-gen`) → Herkunft/Pin vor Release klären; Export 34–60k Tris (über Budget) → eigener Mobile-LOD; Ara-Locomotion stammt aus CMU-Mocap (eigene Bedingungen) → **verworfen**, nur Ara-eigene Emotes Cheer/Wave/Laugh behalten; Studio-Audio/Studio nicht verwendet. Gesichter sind realistisch (MakeHuman), nicht stilisiert. |
| Quaternius UAL Free (`J-Ponzo/gltf-universal-animation-library` @e24c23c, CC0) | **Genutzt.** 46 Clips, Rig `DEF-*`. Per eigenem Retarget (`tools/avatar/build_avatars.mjs`, Welt-Raum-Delta für Rumpf/Kopf, Richtungs-Retarget für Arme/Beine) auf Ara-Mixamo-Rig: Idle, Walk, Run, Dance, Punch, Hit_reaction, Sit_idle, Talk, Interact. Sichtprüfung: Beine/Arme plausibel; Hände durchdringen den Körper bei breiten Körpertypen leicht; Fingerbewegung/Twist nicht übertragen. |
| Hartwich Tap Race / Air Hockey / Light Trails (Apache-2.0) | **Nicht importiert.** Alle drei sind TypeScript-Module der Open-Party-Lab-Plattform (Host/Controller/Server, Three.js/Phaser, ImageGen-Assets); „not a standalone app". Import würde Plattform-SDK + zweites Framework erfordern. Ersatz: drei **originale** Module (`ah3d-minigames.js`), Konzept (Tap-Mash, 1v1-Puck mit Dämpfung, Trail-Survival) übernommen, kein Code. |
| MPFB2, MPFB-MCP, ProcGen Maps, Poly Haven | **Nicht genutzt** (kein Blender in der Umgebung, polyhaven.com nicht erreichbar). Materialien daher prozedural (Canvas + Normal-Maps). Für die finale Qualität ungeeignet — externe PBR-Scans/Modelle nötig. |
| glTF-Transform (MIT) / meshoptimizer | Genutzt (Offline-Tool in `tools/avatar`, nicht im Spiel). |
| Kenney City Kits | Nicht geprüft (kenney.nl nicht in der Netzfreigabe). |

## Gemessene Artefakte (`play/assets/avatars/avatars.report.json`, SHA-256 dort)
| Avatar (Körper) | Voll: Größe / Tris | Mobile-LOD: Größe / Tris | Clips |
|---|---|---|---|
| raver_m (athletisch) | 3056 KB / 47.8k | 2358 KB / 28.6k | 12 |
| diva_f (schlank) | 2046 KB / 33.8k | 1331 KB / 14.8k | 12 |
| brute_m (kräftig) | 3329 KB / 59.4k | 2273 KB / 30.8k | 12 |
| lean_f (zierlich) | 2380 KB / 35.9k | 1649 KB / 15.6k | 12 |
Texturen WebP (Haut 1024, Rest 512), Morph-Targets entfernt. Mobile-LOD sichtbar kaum schlechter (Sichtprüfung Raver). Ziel „5 Looks, 8 anstreben": **4 erreicht**.

## Tests (ausgeführt, alle grün)
`node tools/test_club_rules.js` (8) · `node tools/test_ah3d_minigames.js` (14) · `node tools/test_ah3d_assets.js` (5) · `node tools/test_ah3d_board.js` (8)
Browser (Chromium/SwiftShader, `node tools/ah3d_shots.cjs <out> "<query>"`, `LAB=<seite>`): 3D-Lab (Avatare laden, Clips, Parzellen-Stufen, Ausbaustufen) OK; Avatar-Lab (4 Avatare: Höhe, Füße am Boden, keine NaN-Skinmatrizen über 20 Clip-Samples) OK; Slot-Swap-Test (`?manifest=fixtures/manifest.test.json`: GLB ersetzt Bar-Stufe, Anker/Collider unverändert, fehlendes GLB ⇒ Fallback) OK; Board-Lab (`?autoplay=14&uimg=1`: 64 Felder, 3D-Zustand = 2D-Beschreibung, Besitzmarker, Steuerung nach Minispiel frei, Minispiel-Overlay-Abbruch) OK.

## Nicht nachgewiesen / offen (ehrlich)
- **Keine echte Gerätemessung.** SwiftShader liefert 2–7 fps (nicht aussagekräftig). Weder 30 fps auf Phone noch 15-Minuten-Stabilität, iOS/Android-Safari/Chrome ungetestet. Draw-Calls Slice: ~100 (low) – 365 (high); Board-Lab ca. 210 Meshes; Mobile-Budget unbewiesen.
- Visuelle Qualität: laut Owner unzureichend (Boxen-Geometrie, prozedurale Texturen, Avatare realistisch statt stilisiert). Keine Freigabe der Art Direction.
- Minispiele: Logik getestet (deterministisch, Rewards einmalig, Timeout/Cancel/Dispose). Overlay-UI nur Abbruchpfad im Browser getestet, nicht ein vollständiger UI-Durchlauf. Air-Hockey-KI ist **leicht** (skriptgesteuerter Angreifer schlägt sie 18:0) — Tuning offen. Rewards clientseitig; Server muss neu ableiten/validieren (Batch C). Zeichnen/Schätzen/Imposter nicht umgesetzt; Activity/SLF-Altpfade nicht in die neue Schleife integriert (Batch A fehlt).
- Spielmechanik im Board-Lab ist ein **Mock** (Kauf/Ausbau/Gebühr/Würfel), keine Batch-A-Regeln. Feldarten/Anzahl (31 Parzellen, 8 Minigame, 8 Battle, …) sind provisorisch.
- CharacterController/NippleJS nicht integriert (Automatik-Bewegung + feste Kamera sind primär). Keine Club-Innenräume. Keine Privat-/Personenbilder im Repo.
