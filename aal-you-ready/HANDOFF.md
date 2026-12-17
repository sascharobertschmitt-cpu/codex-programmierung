# AFTERHOURS — shared handoff (17 December 2026)

> **WP04 Gate-Prüfung Avatar und Duelle (17.12.2026, Claude, `feature/ayr-integration`):** Die WP04-Regeln (Budget 300, Level 1 bis 5, +6 Punkte/Level, Cap +8/+24, Duell, XP einmalig, Timeout, 10k-Simulation) waren bereits mit Batch A umgesetzt und getestet (`test_takeover` 38/38, `SIMULATION_REPORT.md`). Neu geschlossen: Zwei-Client-Duell über echtes HTTP, `tools/test_ayt_duel.js` **4/4 bestanden** (Fremdwerte `winner`/`xp` abgelehnt, Wahl des Gegners verdeckt, doppelte Aktion wirkt einmal, beide Clients sehen identischen Stand, XP exakt 2 x 25 + ggf. 15, Duellergebnis genau einmal, späte Wahl abgelehnt). Nur lokal/headless. **Weiterhin offen:** echte (private) Avatar-Bilder und -Profile brauchen die Owner-Lieferung, Balance bleibt provisorisch, Duell-Darstellung in 3D (Inszenierung) nicht gebaut, Gerätetest. Keine Änderung an Spielregeln, `main`, Live-DB, `play/index.html`. WP05 nicht begonnen.

> **WP03 Multiplayer-Teststand vorbereitet (17.12.2026, Claude, `feature/ayr-integration`): NICHT deployt, Hosting-Freigabe offen.** Empfehlung: eigener Cloudflare-Worker `afterhours-test` + SQLite-Durable-Object je Raum (Free-Tarif), Raumlogik und Reducer unverändert (`ayt-room.js` nicht angefasst). Unterlagen in `deploy/ayt-test/` (außerhalb von `aal-you-ready/`, damit ein Merge auf `main` nichts produktiv ausliefert): `README.md` (Owner-Schritte, Deployment), `HOSTING_ENTSCHEIDUNG.md` (Optionen, Sicherheit, Restrisiken), `TESTABLAUF_4_HANDYS.md`. Neu: `play/ayt/ayt-api.js` (Eingabeprüfung, Aktionsfelder-Whitelist, Rate-Limit, Einladungsschlüssel für Raumanlage, fail closed), `ayt-perf.js` (bestehendes `dv3-perf.js`-Panel mit `?perf=1`, plus Netz-/Spielstand), Raumlimit und 24-h-Aufräumen. Details: `play/ayt/INTEGRATION.md` Abschnitt „WP03".
> **Tests (alle lokal/headless, kein Gerät, nichts gegen echte Cloudflare-Plattform):** `test_club_rules` 8/8, `test_takeover` 38/38, `test_ayt_multiplayer` 11/11, `test_ayt_hardening` 12/12 (Node-Server) und 11/11 gegen `wrangler dev` (Worker + Durable Object, inkl. echter Frist 46 s bei 45 s, 6 parallele Spiele mit 2 bis 8 Spielern, Neustart mit erhaltenem Zustand), `test_ayt_hosted_browser` mit 4 Handys bestanden (Einladung ohne Schlüssel, 3D == Server auf allen 4, Panel nur mit `?perf=1`, Neuladen, keine JS-Fehler), `test_ayt_browser` bestanden. FPS und Ladezeiten dort sind Software-Rendering, nicht aussagekräftig. `play/index.html` (9.2), `main`, Live-DB, Spielregeln unverändert.
> **Blocker/Owner-Schritte:** (1) Hosting-Lösung freigeben, (2) Cloudflare-Konto (Free) und Deployment durch den Owner oder API-Token nur mit *Workers Scripts: Edit*, (3) Einladungsschlüssel als Secret setzen, (4) Echtgeräte-Test mit 4 Handys, (5) optional WAF-Regel gegen Raumcode-Raten. Restrisiken: 6-stelliger Code erratbar (nur Lobby), `reactionMs` client-gemessen, kein Host-Wechsel. Free-Tarif-Limits vor Deploy erneut prüfen. **WP04 nicht begonnen.**

> **WP01 3D-Integration erledigt (17.12.2026, Claude, `feature/ayr-integration`):** `play/ayt/` zeigt das Spiel standardmäßig in 3D (`ayt-3d.js`), gespeist nur aus dem Server-Snapshot, 2D-Brett als Umschalter und automatischer Rückfall. 40 Felder: 16 Grundstücke aus den 8 Clubdesigns (je 2x, `dv3-*` unverändert wiederverwendet), 24 temporäre Platzhalter, Feldplatten-Atlas. Abnahmetest `tools/test_ayt_3d.mjs` **bestanden**: 4 Handys, komplette Partie in 3D, 6 Prüfpunkte 3D == Server auf allen Handys, Wiedereinstieg, Kauf/Ausbau/Gebühr/Spielende. Regression grün. Nur headless, **kein Gerätetest**. Details, Messwerte, offene Punkte: `aal-you-ready/play/ayt/INTEGRATION.md` Abschnitt „WP01“. WP02 nicht begonnen. Keine Änderung an Produktion, Live-DB, `main`, `play/index.html`.

> **AKTUELL (17.12.2026, 21:50, Claude/Opus, Branch `feature/ayr-integration`, gepusht):** Integrationsbranch aus Visual (`fcf8a75`) + Batch A (`471ea70`) + Batch B (`87bb2be`). Neu: autoritativer Raumserver um den **unveränderten** Batch-A-Reducer (`play/ayt/ayt-room.js`), Netzschicht nach 9.2-Muster (`ayt-net.js`), isolierter lokaler Testserver (`tools/ayt-server.js`), spielbarer Handy-Client mit 2D-Brett aller 40 Felder (`play/ayt/`), Feldzuordnung 40 → Baukasten (`ayt-board-map.js`). Tests: `tools/test_ayt_multiplayer.js` 11/11 (2/4/8 Clients, Duplikate, Fristen, Wiedereinstieg, Server-Neustart), `tools/test_ayt_browser.mjs` bestanden (3 Handys, headless). **Keine** Änderung an Live-DB, Produktion, `main`, `play/index.html`. **Nächster Schritt und alle Entscheidungen: `aal-you-ready/play/ayt/INTEGRATION.md`** (3D-Ansicht an Snapshot hängen, dann Supabase-Port nach Backup).

**Approved final title:** AFTERHOURS. **Claim:** OWN THE NIGHT. (no former name or subtitle in new player-facing UI). Keep legacy repo/folder names, Supabase project name, live URL and old fallback technically unchanged.
**Release branch:** `feature/silvester-release`. **Main:** build 9.2, commit `9a4e67440076a9f1abc9f1313c82a8d8c26e37ae`. Cloudflare production unchanged.
**Current assignment:** Claude should take Batch A, the complete offline gameplay vertical slice, on `feature/ayr-batch-a` (or its existing session branch from updated release). ChatGPT/owner handles WP01 backup/isolation logistics. Do not wait for database approval to finish independent local features.

## Verified baseline / previous sessions
- Release baseline commit `6aaa67ddf5bd2b139c34da67b8f8f52545fcefc3` and joint instructions commit `3e4f09bfd065e89c2fd1aeabe76110bb56d81790`.
- Supabase production project ACTIVE_HEALTHY, existing data confirmed by exact read-only counts (not empty; metadata row estimates inaccurate). No data or schema written. Missing 9.3 layout/time columns, migration not applied. Latest listed live migration `20261121195145 task_catalog_v92`.
- Claude inspected LIVE read-only in a dedicated session branch `claude/adoring-bell-q4fr9i`, commit `47ede283f04c174f10dedb8750981580d67f1930`. Diff verified: HANDOFF.md only, no game code. Relevant findings incorporated here; no production merge. Existing private operational/security specifics should be reviewed through authorized tools rather than copied into new public files.
- Repo migration inventory has 3 files versus 26 live migrations; current base schema cannot be reconstructed from checked-in migrations alone. Restore/schema export and secure owner backup required. RPC security findings require review before release; token ownership and helper execution grants must be tested on isolated DB. Do not treat RLS enabled as sufficient.
- PR #12 build 9.3 (`df63587483466912827342d67d0ecb169fe9c309`) remains open; one entry HTML and one SQL migration. Syntax passed; string-pattern function patch requires matching definitions. Do not blindly apply or adopt 9.3 as mandatory if it puts new release at risk.
- Existing rule tests 8/8 pass; no browser, real device, current multiplayer smoke or production backup verified. WP01 remains OPEN.
- 24 pinned references in SOURCES.lock.json; no new dependencies integrated. Existing 80-field circuit and own GLBs must be selectively reused.
- Personal original avatar portraits and profile data have not been committed: repo is public. Use synthetic stand-ins, then owner-approved private delivery.

## Visual source update
- User explicitly requested premium 3D avatars and world. Added VISUAL_PIPELINE.md and six pinned visual tooling/asset-source candidates. Batch B now requires a visual-quality lab before scaling; no imported assets or tested generator yet. Keep Batch A independent and mobile performance measurable.

## Current gates / decisions
1. WP01: secure production backup outside Git. Separate test DB consent/possible cost unresolved; no new paid resources, new project, production room creation, SQL writes or migrations authorized. Current Claude environment has no Docker/Postgres; check owner-managed machine or approved hosted test environment. Export schema only via authorized owner-controlled route, test restoration; do not copy existing personal data into test.
2. Batch A is authorized as offline development and isolated lab (current task in CLAUDE_NEXT_TASK.md). If backend unavailable, implement all pure rules, UI, local mock adapter, tests, and draft schema contract (not applied) without waiting. Claim branch/files before work, avoid concurrent overlap, commit intermediate milestones.
3. Before any release integration, review diff and tests and obtain approved staging/backup. Future batches in EXECUTION_BATCHES.md. No production deployment until owner approval and verified end-to-end.
4. Final title and claim apply to the new title screen; title applies to all new screens, docs and narrative. Existing live branding intentionally unchanged until deployment. Final pricing, duration, combat balance are testable provisional assumptions; record decisions, don't ask for every parameter.

## Session log format
Date / agent / branch / starting SHA; claimed batch and files; commits; actual commands/test evidence; local vs staging vs production; blockers/decisions; next specific action; readiness (not claimed until proven).

## Branch-specific update — premium venue pilot and Claude skills (17 December 2026)
- Base branch `feature/ayr-premium-venues`, pilot commit `935a07ae4b83577705c229dd9f517b35edeefa31`: two authored GLBs, isolated new asset lab, Blender build/provenance and real NullEngine import/stage tests. Actual WebGL/mobile visual gate is still OPEN. Read `aal-you-ready/tools/visual/README.md`. The independent Batch A assignment above still applies to its own branch; on this visual branch use the pilot work package instead.
- Added eight scoped Claude Code skills in `.claude/skills/`, root CLAUDE.md skill selection instructions and `aal-you-ready/tools/visual/SKILLS_WORKFLOW.md` with scorecard, evidence and branch-specific procedure. No new runtime dependencies or permissions. Current change is documentation only; no new gameplay, render, browser or device tests performed for this change. Next action: open actual asset lab, perform WebGL quality audit then implement the visual package with matching skills. No release merge, private input publication, paid resource or production writes.


## District V3 hybrid reference — evidence report (17 December 2026, branch `claude/zealous-feynman-7l2evv`, on top of `feature/ayr-district-v2` `3fc7ecc`)
**Status: reference location delivered, owner visual approval PENDING. Not rolled out to other lots.** Detail: `tools/visual/district-v2/README.md` (section "District V3").
- **What:** Kesselhaus (f08) rebuilt as hybrid — Quaternius prefab building shell + modular facade/mansard roof/canopy + imported props. Game mechanics untouched (`dv3-state.js`, turn loop, HUD). Other 7 lots still legacy builders.
- **Screenshots (real WebGL, headless Chromium/SwiftShader, not a device):** `tools/visual/district-v2/screenshots/ref-kesselhaus-1-grundstueck.png`, `-2-bar.png`, `-3-club.png` (identical camera), `ref-kesselhaus-club-equip1..3.png`, `ref-context-lot-in-street.png`, `ref-context-overview.png`, `prefab-v2.png` (unmodified imported prefabs).
- **Tests run:** `node tools/test_club_rules.js` 8/8; `node tools/visual/district-v2/test_state.cjs` pass; `NODE_PATH=<babylonjs@7.54.3> node tools/visual/district-v2/test_reference.cjs` pass (NullEngine: pack loads, 116 modules, stage meshes/tris: plot 2.5k, bar 19.1k, club 29.5k, equipment 6.2k/7.3k/6.2k); `node --check` on all `dv3-*.js` ok. Asset reproducibility: fresh fetch+pack byte-identical (kit.bin, kit.json, 45 textures). Raw `kit/` removed from tree (history intact).
- **Provisional scorecard for the Kesselhaus reference only (author's estimate from the headless screenshots; not owner approval):** World composition 1 (rest of the district still legacy) · Architecture 2 for the club stage (prefab + mansard + dormers + entrance), 1 for bar and plot · Materials 2 (PBR brick/trim/slate readable) · Lighting 1 (calmer and brighter, but plaza/hall chimney occlusion and busy lasers at equip 3) · Character identity 1 (unchanged from before, not re-reviewed) · Game readability 1 (stages and equipment distinguishable; the field tile covers the entrance) · Quality and fit 1 (corner seam fixed, sofas/sign small, bar roof bland) · Interface 1 (portrait HUD not re-screenshotted in this step). Total 10/16 → **below the 14/16 threshold; no scaling before owner review.**
- **Not verified:** real device / mobile FPS / memory, 15-minute run, iOS/Android, canonical state contract (absent on this branch), owner approval, other lots' conversion, license upstream check of the fern.
- **Next action:** owner reviews the three stage screenshots; on approval transfer the approach lot by lot (typology table first, triangle budget per lot), then measure on a real phone. No production, deploy or DB change was made.

### Update: Kesselhaus revision 2 (17 December 2026) — still NOT approved, not rolled out
Owner feedback: visual quality insufficient (the itemised list in the message did not arrive; this revision addresses the author's own known gaps). See README "Revision 2" for changes and screenshot names. Tests rerun: rules 8/8, test_state pass, test_reference pass, syntax ok (headless only, no device).
Author's scorecard now (not owner approval): World composition 1 · Architecture 2 (club) / 1 (bar, plot) → 1.5 rounded down to 1 for the reference as a whole · Materials 2 · Lighting 2 (warm windows, calm neon; chimney/laser issues reduced) · Character identity 1 (not re-reviewed) · Game readability 1 · Quality and fit 1 · Interface 1 (not re-checked) → **10–11/16, below 14/16.** No transfer to other lots.

### Update: Kesselhaus revision 3 (17 December 2026) — NOT approved, not rolled out
The owner's itemised feedback list again did not arrive (empty attachment); revision 3 addressed the author's remaining gaps (README "Revision 3"). Tests rerun headless: rules 8/8, test_state pass, test_reference pass, syntax ok. Author's scorecard (not owner approval): World composition 1 · Architecture 2 · Materials 2 · Lighting 2 · Character identity 1 (not re-reviewed) · Game readability 1 · Quality and fit 1 · Interface 1 (not re-checked) → **11/16, below 14/16.** No transfer to other lots until owner approval and ≥14/16.


### Update: Kesselhaus V4 — Gap-Analyse gegen die verbindlichen Konzeptbilder (17 December 2026) — nur Analyse
Owner hat zwei Konzeptbilder (Kesselhaus in drei Ausbaustufen; Industriequartier) als verbindliche Referenz geliefert; die bisherige Kesselhaus-Gestaltung wird ersetzt. **Keine Implementierung, keine Mechanikänderung, kein Rollout.** Dokument: `tools/visual/district-v2/GAP_ANALYSIS_KESSELHAUS_V4.md` (Referenzanalyse, Asset-Abgleich 22 Positionen, Konzept je Stufe, P1/P2/P3-Liste, Abnahmekriterien, vorläufiges Mobilbudget, Arbeitsplan WP0–WP10 mit Spikes und Gates, Entscheidungen E1–E8). Referenzbilder bewusst nicht im öffentlichen Repo.
- **Hauptbefunde:** Fertigbau `Building_Medium_2_001` ist für die Giebelhalle der Referenz der falsche Typ (Mansard-Block 15,1×13,1×25 m); es fehlen Rundbogen-Hallenfenster, Satteldach, Schornstein, Vordach, Möbel, Laternen, Menschen; 12 von 22 Positionen müssen neu erzeugt werden.
- **Gemessen (Headless/SwiftShader, nur Zählwerte):** Übersicht ca. 264k aktive Dreiecke, 292 Materialien, 354 Texturen; Fokus Kesselhaus ca. 148k Dreiecke. Keine FPS, kein Gerät.
- **Offen:** Owner-Freigabe des Arbeitsplans, Entscheidungen E1–E8, Gerätemessung, Lizenz-Upstream Pflanzen, Blender nicht verfügbar (Spike S1).
- **Nächste Aktion:** Freigabe des Plans abwarten, dann WP0 und Spikes S1–S4.


### Update: Kesselhaus V4 — Architektur-Prototyp mit Python-Generatoren (17 December 2026) — Prototyp, NICHT das Kesselhaus
Owner hat den Arbeitsplan freigegeben (E1–E3 bestätigt) und verlangt zuerst einen kleinen technischen Prototyp (Rundbogenfenster, Klinkerfassade, Metalldach, Beleuchtung). Umgesetzt: `tools/visual/district-v2/gen/` (Generatoren), `afterhours-arch-proto.html`, Screenshots `screenshots/proto-*.png`, Details in `tools/visual/district-v2/README.md` ("Architektur-Prototyp V4"). Gebaut wurde bewusst **kein** vollständiges Kesselhaus; Spielmechanik, `dv3-state.js` und andere Lots unberührt.
- **Tests (headless, kein Gerät):** rules 8/8, test_state ok, test_reference ok (119 Module), syntax ok; Packen reproduzierbar (byte-identisch), die 116 bestehenden Module unverändert.
- **Offen:** Owner-Urteil zum Prototyp (Werkzeugweg ja/nein), Dach-/Klinker-/Lichtqualität, Statisten, Gerätemessung, Materialkonsolidierung (292 Materialien / 354 Texturen, Untersuchung der Performancewirkung steht aus). Performancebudget bleibt vorläufig. Keine Reduktion des Zielbilds ohne Abstimmung.
- **Nächste Aktion:** Prototyp-Review durch Owner abwarten; danach entweder Generator-Weg fortsetzen (WP4) oder Alternativen prüfen.


### Update: Kesselhaus V4 — vollständiges Referenz-Lot + fünf Prototyp-Anpassungen (17 December 2026, branch `claude/zealous-feynman-7l2evv`)
**Status: Referenz-Lot gebaut, Owner-Abnahme der visuellen Referenztreue AUSSTEHEND. Kein Rollout auf andere Lots, keine Produktions-/DB-Änderung, Spielmechanik unberührt.** Details: `tools/visual/district-v2/README.md` Abschnitt "Kesselhaus V4".
- **Umgesetzt:** (1) dunkler verwitterter Klinker mit Makrovariation, (2) lokales Licht statt Waschstreifen/Punktlichtern (Wandleuchten + Lichtkegel-/Pool-Decals, 3 globale Lichter), (3) geschichtete Fenster (Atlas-Rückwand, Laibung, Publikumsschicht mit Alpha-Cut, Foyer hinter der Tür, je Fenster andere Lichtstimmung), (4) echte Dachfenster mit Schacht, (5) Bodenmaterial (Natursteinplatten, Beton, nasser Asphalt im Kit). Danach Kesselhaus in allen drei Stufen aus 45 generierten, wiederverwendbaren Modulen: Giebelhalle mit Rundbogenfenstern, Okulus, Vordach, Schornstein, Dachfenster, Efeu, Warteschlange; Bar mit Fronton, Terrasse, Gästen; Grundstück mit Wellblechzaun, Fundamenten, Trommel, Rohren, Pfützen.
- **Screenshots (Headless-Chromium/SwiftShader, kein Gerät):** `tools/visual/district-v2/screenshots/kh4-*.jpg` (drei Stufen aus identischer Kamera im Spielwinkel und im Referenzwinkel, Nahaufnahmen Eingang, Fenster, Dach, Ausbaustufen 1–3).
- **Tests:** `node tools/test_club_rules.js` 8/8; `test_state.cjs` ok; `test_reference.cjs` ok (club 12.931 / bar 10.867 / plot 7.558 Dreiecke, Budgetprüfung ≤ 60k); `node --check` aller `dv3-*.js`/`dvp-proto.js` ok. Pack zweimal byte-identisch, Repo-Ausgabe identisch mit frischem Pack, die 116 Quaternius-Module bytegleich unverändert. Veraltete Prototyp-Texturen entfernt.
- **Messung Spielszene (Headless, Zählwerte, keine FPS):** Übersicht 249,6k aktive Dreiecke (vorher 263,5k), 417 Meshes, 313 Materialien (230 aktiv gebunden), 361 Texturen (151 verschiedene Bilddateien), 30 Shader-Varianten. Materialkonsolidierung: nur der Kit-Teil gelöst (lazy); Hebel `styleFor` (99 MI-Tönungsklone) und lot-weise Einzelmaterialien betreffen alle Lots und sind **nicht** umgebaut.
- **Geteilter Code geändert:** `dv3-kit.js` (lazy Materialien, Alpha-Test/additiv/Reflexion), `dv3-lots.js` (Schildgröße und `fx` nur wenn `REF.<lot>` sie setzt). Andere Lots visuell nicht pixelverglichen.
- **Abnahme getrennt:** A visuelle Referenztreue: Teilübereinstimmung (Autor-Einschätzung, Abweichungen im README). B technische Qualität: Tests grün, reproduzierbar. C mobile Performance: nicht gemessen. 8-Punkte-Scorecard Autor **12/16** (<14), keine Freigabe.
- **Offen / nicht verifiziert:** Owner-Urteil; Gerätemessung und FPS; Treppengiebel statt Schrägprofil; unregelmäßige Steinplatten; nasse Straße mit Spiegelungen (betrifft die globale Straße, braucht Abstimmung); Schornstein-Anstrahlung; Pflanzenvielfalt; Statisten sind statisch (die Spieler-Avatare bleiben die animierten); Übergang Lot-Rand/Nachbarn; 15-Minuten-Lauf; iOS/Android; Charakter/HUD nicht neu geprüft.
- **Nächste Aktion:** Owner prüft `kh4-*`-Screenshots; danach gezielte Nachbesserung gegen R1 oder Freigabe, dann erst Typologie für weitere Lots. Gerätemessung sobald ein Gerät verfügbar ist.


### Update: Globale Überarbeitung + Kesselhaus V4.1 (17 December 2026, branch `claude/zealous-feynman-7l2evv`)
**Status: umgesetzt, Owner-Abnahme AUSSTEHEND. Kein Architektur-Rollout auf andere Lots, keine Spielmechanik-, Produktions- oder DB-Änderung.** Details und Schalter-Tabelle: `tools/visual/district-v2/README.md` („Globale Überarbeitung und Kesselhaus V4.1").
- **Global, je eigener Commit und per `?off=` abschaltbar:** `mats` (styleFor-Konsolidierung), `wet` (nasse Straße), `walk` (Gehweg/Boden), `tiles` (Feldmarkierung bündig), `light` (Szenen-/Fensterlicht), `chim` (warmer Schornstein), `veg` (Vegetation), `door` (Eingang, nur Kesselhaus). Statisten neu (`genpeople.py`, nur Kesselhaus).
- **Vorher/Nachher ganzes Viertel:** `tools/visual/district-v2/screenshots/global/vergleich-*.jpg`, `schalter-vergleich.jpg`; Kesselhaus-Stufen `screenshots/kh5-*.jpg` (Headless-WebGL, kein Gerät).
- **Tests:** rules 8/8, test_state ok, test_reference ok, Syntax ok, Pack byte-identisch (182 Module). `mats` visuell neutral (Pixelvergleich 0,2 % > 8 Stufen).
- **Messung (Zählwerte, keine FPS):** Materialien 306 → 276, Texturobjekte 362 → 262, Dreiecke 252,6k → 265,4k, Meshes 410 → 450. `kit.bin` 4,2 → 5,4 MB.
- **Offen:** Owner-Urteil; Gerätemessung/FPS/iOS/Android; Treppengiebel, unregelmäßige Steinplatten; Fensterlicht-Differenzierung der anderen Lots; Bar-Eingang unverändert; Statisten statisch; Charakter-/HUD-Prüfung; `kit.bin`-Größe (Personenmodule) ggf. reduzieren.
- **Nächste Aktion:** Owner prüft Vergleichsbilder; danach gezielte Nachbesserung oder Freigabe des Typologie-Rollouts.


### Update: Rendering-Pipeline-Lab (17 December 2026, branch `claude/zealous-feynman-7l2evv`)
**Status: separates Render-Lab mit Profilen A–D gebaut, Owner-Entscheidung zum Profil AUSSTEHEND. Architektur, Spielmechanik, Spiel-Lab und andere Lots unverändert, kein Rollout, keine Produktions-/DB-Änderung.** Details, Schalter, Messung und Pro-Referenz-Bewertung: `tools/visual/district-v2/README.md` („Rendering-Pipeline-Lab“).
- **Neu:** `play/labs/afterhours-render-lab.html`, `play/labs/js/dv3-render.js`, `tools/visual/district-v2/render_shot.cjs`, Screenshots `screenshots/render/` (Headless-SwiftShader, kein Gerät). Referenzbilder des Pakets nicht im Repo.
- **Ergebnis:** Profil C zeigt sichtbar mehr Licht-/Materialkontrast (warme Pilasterkegel, Kontaktschatten); Fenstertiefe und warme Straßenreflexe **offen**; Profil D (SSAO2) ohne erkennbaren Gewinn. Draw-Call-Zähler headless nur grob, keine FPS.
- **Tests:** rules 8/8, test_state ok, test_reference ok, `node --check` aller `dv3-*.js` ok (alles headless).
- **Befund:** Engine rendert ohne DPR-Anpassung (390×844 intern bei DPR 2).
- **Nicht verifiziert:** Geräte iOS/Android, 15-Minuten-Lauf, Kanal-/Farbraumprüfung, Klick/Touch der Marker.
- **Nächste Aktion:** Owner wählt Profil nach Bildvergleich; dann Fensterlicht/Straßenreflexe nachziehen und auf echtem Gerät messen.


### Update: Rendering-Lab Iteration 2 — Profil C optimiert (17 December 2026)
**Status: umgesetzt, Owner-Urteil AUSSTEHEND. Architektur, Spielmechanik, Spiel-Lab, andere Lots unverändert; kein Rollout, keine Produktions-/DB-Änderung.** Details: README „Rendering-Pipeline-Lab — Iteration 2“.
- **Befunde:** ORM = R/G/B → AO/Rauheit/Metall bestätigt; `T_Dirt_ORM` hat AO = 0 (Fix `aofix`); Asphalt-Rauheit nahezu konstant; Instanz-`visibility` wirkte nicht (Kontakt-Deckkraft jetzt je Stufe); `tilecalm` hatte in Iteration 1 keine Wirkung (Zeitpunkt), jetzt behoben.
- **Neu/geändert (nur Lab):** `dv3-render.js` (Profile A, C1, C, D; Schalter `aofix`, `windows`, `streetrefl`, `lampwash`, `tm=aces|std|khr`, `lampx`), `render_cost.cjs`; Bilder `screenshots/render2/` (A | C1 | C, Tonemapping-Vergleich).
- **Ergebnis:** blaue Pfützen weg, warme dezente Straßenstreifen, Fensterlaibung mit Tiefe, Feldmarker deutlich ruhiger, ACES bleibt (Standard flach). Spotlight-Kosten headless nicht unterscheidbar (+3 Shadervarianten); Gerätemessung offen.
- **Offen:** Fenster ohne echten Parallax, Straßenstreifen analytisch, iOS/Android, 15-Minuten-Lauf, Normalmap-Vorzeichen nicht referenzgeprüft, Rest-Lots.


### Update: Mobiler Teststand für Profil C2 (17 December 2026)
**Status: Teststand gebaut, Geräteprüfung AUSSTEHEND.** C2 (= Profil C) ist vom Owner als vorläufiger Renderingstandard freigegeben (ACES, reduzierte Feldmarker bleiben). Neu: `play/labs/afterhours-mobile-test.html` + `js/dv3-perf.js` (Live-FPS/Median/p95/max, Umschalter A/B/C2, Auflösung, Tier, A/B-Test, 15-min-Test, Bericht); `dv3-render.js` um `RENDER.apply(profil)` und Alias `C2` erweitert. Bedienung/Erreichbarkeit: README „Mobiler Teststand“. Spiel-Lab, Produktion, andere Lots unverändert; kein Deployment (Preview-Hosting braucht Owner-Freigabe).
- **Headless geprüft:** Laden, Profilwechsel, Bericht (390×844, DPR 2); FPS dort Software-Rendering, nicht aussagekräftig. Tests rules 8/8, test_state, test_reference, Syntax siehe Commit.
- **Nächste Aktion:** Owner misst auf iOS/Android (B vs C2, Tier mid), sendet den Bericht; danach Entscheidung über die nächste Referenzlocation.


### Update: Preview-Hosting für den mobilen Teststand (17 December 2026) — BLOCKIERT
Owner hat ein separates Preview-Deployment freigegeben. Bestandsaufnahme: Produktion = Cloudflare Worker `codex-programmierung` (`wrangler.jsonc`, Assets `./aal-you-ready`, Auto-Deploy bei Merge auf `main`) — **nicht verwendet**, da er auch die Produktionsseiten mit Datenbankanbindung ausliefern würde. Vercel (Hobby, Team `sascharobertschmitt-cpu`) hat nur fremde Projekte (`sascha-und-luna`, `koko-world`); der Vercel-Connector der Session darf **kein Projekt anlegen** (403), ausgehender Zugriff auf vercel/netlify/cloudflare-API ist gesperrt, GitHub-Pages-API ebenfalls. Vorbereitet: `aal-you-ready/play/vercel.json` (baut `dist/` nur aus `labs/` + `assets/`, Weiterleitung `/` → Teststand, noindex; keine Spielseiten, keine Datenbankanbindung). Nächste Aktion: Owner legt in Vercel ein neues Projekt `afterhours-render-test` an (GitHub-Repo, Root `aal-you-ready/play`, Vercel Authentication aus, Production Branch `claude/zealous-feynman-7l2evv`) oder erteilt dem Connector die Berechtigung „Projekte anlegen“.


### Update: Performance-Analyse nach iPhone-Test (17 December 2026)
Optimierung hat Vorrang vor Grafik. **Keine Qualitätsreduktion, nichts am Spiel-Lab/Produktion/Architektur geändert.** Neu im mobilen Teststand: Ladebalken mit Gate (Canvas erst nach `whenReadyAsync`), Panel-Button „Ladephasen“ (Skripte, Kit, Welt, Lots, Avatare, Warten; Netz je Kategorie; Texturen; Shader; Frame-CPU) und Bericht-Block; `dv3-opt.js` (`?opt=freeze`, aus). Details/Zahlen: README „Performance-Analyse nach erstem iPhone-Test“.
- **Befunde (Headless/simuliert, Größen exakt):** Avatare 7,4 MB und Kit 5,2 MB (entpackt) dominieren den Download, Texturspeicher ≈ 248 MB (davon Avatare ≈ 90 MB), nur ≈ 13 MB für ausgeblendete Stufen (lazy Stages bringt wenig), ≈ 300 Draw Calls, Schatten-Pass ≈ 20–25 % Frame-CPU, Freeze statischer Meshes ohne messbaren Gewinn. Ladedauer simuliert ≈ 21 s, davon Avatare ≈ 10 s.
- **Tests (headless):** rules 8/8, test_state ok, test_reference ok, `node --check` aller `dv3-*.js` ok.
- **Nicht verifiziert:** Gerätewerte, Ursache der unvollständigen Welt auf dem iPhone (Hypothese: Lazy-Material-Pop-in, evtl. Speicherdruck), Effekt von Kompression auf dem Gerät.
- **Nächste Aktion:** Owner sendet iPhone-Bericht inkl. „Ladephasen“; dann Avatare nach erstem Frame laden und GLB-Teiltexturen verkleinern (beides braucht Freigabe, da `dv3-play.js`/Asset-Änderung).


### Update: Optimierungen nach Freigabe (17 December 2026)
Umgesetzt je per Schalter (Details/Tabelle README „Optimierungen nach Freigabe“): `?avlate=1` Avatare nach erstem Bild, `?lod=mobile.lite` kleinere Avatar-Teiltexturen (`gen/shrink_avatar_textures.py`), `?opt=shadowcull`; KTX2-Encoder geprüft (`ktx2/encode_kit.mjs`, **nicht verdrahtet**). Spiel-Lab-Standard, Produktion, Mechanik unverändert; Teststand setzt die Defaults.
- **Simuliert (Headless, keine Gerätewerte):** erstes Bild 17,7 → 9,6 s, Welt bereit 20,5 → 14,2 s, Avatare dafür später (≈ 28 s statt ≈ 20 s), GPU-Texturen 222 → 179 MB, KTX2 würde Kit-Texturen ≈ 91 → 23 MB bringen (Rechnung).
- **Tests (headless):** rules 8/8, test_state ok, test_reference ok, `node --check` ok; Spiel-Lab lädt mit Standard und mit `avlate=1`.
- **Offen:** iPhone-Messung, Frontal-Nahbild Avatar, KTX2-Loader + Browser-Test, Schatten-Gewinn nicht belegt.

### Update: Frontalvergleich Avatar-Texturen + Preview-Prüfung (17 December 2026)
- **Frontal-Nahaufnahme** (Headless, hohe Kamera, links `mobile`, rechts `mobile.lite`): `screenshots/perf/avatar-frontal-{raver,diva}-vorher-nachher.png`; Augen, Brauen, Wimpern, Bart/Zähne-Bereich visuell nicht unterscheidbar. Teiltexturen-Reduktion damit bestätigt (Headless, kein Gerät).
- **Preview:** Der Vercel-Connector sieht im Team `sascharobertschmitt-cpu` nur `sascha-und-luna` und `koko-world`, **kein** Projekt `afterhours-render-test` und keine Deployments zum Commit `5c69b75`. Ob das Preview aktualisiert wurde, ist von hier **nicht prüfbar** (Host `*.vercel.app` ist für die Session gesperrt). Nächste Aktion: Owner nennt die Preview-URL bzw. prüft im Vercel-Dashboard, ob Projekt, Git-Verbindung und Production Branch `claude/zealous-feynman-7l2evv` stehen.


### Update: Art Direction V1 — Clubnamen und REAKTOR 23 als zweite Referenzlocation (17 December 2026, branch `claude/zealous-feynman-7l2evv`)
**Status: umgesetzt, Owner-Abnahme AUSSTEHEND. Kein Rollout auf die anderen Lots, keine Spielmechanik-/Produktions-/DB-Änderung.** Details/Zahlen/Abweichungen: `tools/visual/district-v2/README.md` („REAKTOR 23 (f04)“). Art-Direction-Bilder bleiben privat.
- Anzeigenamen aller acht Clubs gemäß Vorgabe (`dv3-venues.js`), Venue-Keys/IDs unverändert. REAKTOR 23: Grundstück/Bar/Club aus dem Baukasten, 7 neue wiederverwendbare Generatoren + Material `GEN_Panel`; per `?off=reaktor` abschaltbar.
- Tests (headless): rules 8/8, test_state ok, test_reference ok (erweitert), `node --check` ok, Pack byte-identisch. Screenshots `screenshots/reaktor/`. Autor-Scorecard 11/16 (<14).
- **Nicht verifiziert:** Gerät/FPS (B vs. C2), iOS/Android, Vergleich der anderen Lots pixelweise.
- **Nächste Aktion:** Owner-Abnahme der REAKTOR-23-Bilder; erst danach f01, f02, f05, f07, f09, f11 einzeln. iPhone-Bericht des Teststands weiter erwartet.


### Update: REAKTOR 23 Revision 2 + Generatorfehler `facade()` (17 December 2026)
**Status: umgesetzt, erneute visuelle Abnahme AUSSTEHEND. Keine weiteren Lots umgebaut, keine Spielmechanik-/Produktions-/DB-Änderung.** Details: `tools/visual/district-v2/README.md` („REAKTOR 23 — Revision 2“).
- **Bugfix:** `facade()` schnitt pro Streifen nur die erste Öffnung aus (`next()`); übereinanderliegende Fenster waren von Wand überdeckt. Behoben, Regressionstest `gen/test_facade.py` (schlägt mit altem Code fehl). **Nebenwirkung auf KESSEL (zu bestätigen):** nur `Gen_Front_Hall3` (Okulus) und `Gen_Side_Hall9` (Seitenfenster) ändern sich, 0,2–0,6 % Pixel; alle übrigen Bestandsmodule inhaltsgleich.
- REAKTOR 23: Stahl-Rasterfenster, einheitliches Betonraster ohne Stein, wärmerer Beton, warme/cyan Innenlichter, Schilder auf der Dachkante, ein großes Bar-Oberlicht, natürlicherer Boden. Vorher/Nachher ohne HUD in B und C2 unter `screenshots/reaktor/v2-*`.
- Tests (headless): rules 8/8, test_state ok, test_reference ok, test_facade ok, `node --check` ok. Budget eingehalten (Club 19,0k Dreiecke). Autor-Scorecard 13/16 (<14).
- **Nicht verifiziert:** Gerät/FPS, iOS/Android; Boden/Vegetation noch schwach.
- **Nächste Aktion:** Owner-Abnahme von REAKTOR 23 und Bestätigung der KESSEL-Änderung; erst danach weitere Lots.


### Update: REAKTOR 23 Revision 3 (17 December 2026)
Ausgangs-SHA `697a028`. Nur `play/labs/js/dv3-ref.js` (REF.fabrik) + Bilder/Doku: ruhiger Boden, Pfeiler-Aufwärtslicht, Schildrahmen, Sträucher. Tests headless grün. Scorecard Autor 13/16; 14 erst mit Arbeit an Viertel, Figuren oder HUD erreichbar. **Offen:** Owner-Abnahme (inkl. KESSEL-Okulus/Seitenfenster aus Revision 2), Gerätemessung, `AFTERHOURS_Art_Direction.zip` lag der Session nicht vor. Details: District-V2-README.


### Update: Rollout sechs Locations (17 December 2026, branch `claude/zealous-feynman-7l2evv`)
**Status: AFTERWERK, ARKADE, DEPOT, ECHO, KATHODE, HALLE 09 built in three stages; KESSEL generator side effects reverted. Owner visual approval PENDING.** No mechanics, production, DB or main change. Details/numbers: district-v2 README "Rollout".
- Tests (headless only): `test_club_rules.js` 8/8, `test_state.cjs`, `test_facade.py`, `test_reference.cjs` pass; `node --check` of `dv3-*.js`.
- Risk: +17% active meshes in the all-clubs overview, `kit.bin` +3.4 MB raw (+0.45 MB gzip). Not measured on any device.
- Master package received by owner (private, not committed): inventory against the implementation is the next step; no global changes (HUD, quarter, special fields, characters) without approval. Priority per package: playable game for 31.12 (freeze 28.12).

## Merged from origin/claude/confident-keller-vhedpj (471ea70) — Abschnitte dieses Branches
**Current assignment:** Batch A (offline gameplay vertical slice) is **implemented and locally tested on session branch `claude/confident-keller-vhedpj`** (see Batch A session log below); awaiting review. Next: Batch B (3D + minigame content) on top of the Batch A API; Batch C needs WP01 (backup + isolated test DB). ChatGPT/owner handles WP01 backup/isolation logistics. Do not wait for database approval to finish independent local features.

## Session log — Batch A (Claude, 16 Dec 2026 session clock)
- **Branch / start:** `claude/confident-keller-vhedpj`, from `feature/silvester-release` (`ab226b1`, then merged `787328b` AFTERHOURS branding). Pushed to origin on that branch only; **not merged** into release or main.
- **Claimed files (all new, no overlap with production entry):** `aal-you-ready/play/js/{rng,board-rules,economy,characters,battle,minigame-adapter,game-state,bots}.js`, `aal-you-ready/play/labs/{takeover-lab.html,takeover-lab.js,BATCH_A_NOTES.md,SERVER_CONTRACT_DRAFT.md,SIMULATION_REPORT.md}`, `tools/{test_takeover.js,test_takeover_browser.mjs,simulate_takeover.js,test_all.sh}`. Existing files only changed by the branding merge. `play/index.html`, Classic, Supabase, Cloudflare untouched.
- **Delivered:** 40-field board `ayt-40` (stable ids f00–f39); pure reducer with action ids, revisions, replay safety, forbidden client values, timeout path for every phase; plot→bar→club economy with fees, no debt (grace), equal turns, deterministic winner/tie-break; 8 synthetic avatars (300-point budget, raw vs normalized), levels 1–5 (+6/level, +8/stat cap), XP once per event; best-of-three duel engine with bounded magic/deficit; minigame adapter + original reaction game; hot-seat lab UI with bots, snapshot restore (explicit reset), keyboard/touch; server contract draft (not applied).
- **Commands and actual results (this session):**
  - `bash tools/test_all.sh` → club rules 8/8, `node tools/test_takeover.js` 38/38, browser `node tools/test_takeover_browser.mjs` 11/11.
  - `node tools/simulate_takeover.js --games 400 --duels 10000 --md aal-you-ready/play/labs/SIMULATION_REPORT.md` → report committed.
  - Bug found by tests and fixed: profile normalization produced 195 instead of 300 points for extreme raw values.
- **Honest limits:** Equal-level duel win rates 45.8–55.4 % (target 45–55 %; 0.4 pt over for kuro/bruno), not proof of fairness. 8-player games saturate (≈98 % sites sold). Seat compensation is a measured heuristic (2-player seat 1 still 52–54 %). Browser test = headless Chromium software rendering only; no real iOS/Android, no WebGL (lab is 2D HTML). No two-client or network test (Batch C). 45–75 min target untested. All numbers provisional.
- **Local vs staging vs production:** local only. No SQL, no migration, no room creation, no paid resources, no deployment.
- **WP01 / blockers:** still open (owner/ChatGPT: backup, isolated test DB). Not needed for Batch A.
- **Next action:** review the branch; then Batch B (3D board using ids f00–f39, more minigames through `TakeoverMinigame` contract) and Batch C once WP01 is done.
- **Readiness:** Gate A reached locally (setup → winner, buy/build/pay/duel/level, restore state, tests). Release readiness NOT claimed.

## Merged from origin/claude/optimistic-hamilton-wwkacj (87bb2be) — Abschnitte dieses Branches

## Session log — Batch B (3D + Minispiele), 17 Dec 2026
- **Agent/Branch:** Claude, `claude/optimistic-hamilton-wwkacj` (Basis `feature/silvester-release` 07ef67c). Batch A nicht auf dem Remote → Arbeit isoliert in `play/labs/`, `play/assets/avatars/`, `play/assets/manifest.json`, `tools/` (File-Claims). Keine Produktions-/DB-/Deploy-Aktionen, keine Personenbilder. Owner gab `files.makehumancommunity.org` für die Session-Umgebung frei.
- **Owner-Entscheidung:** Gestalterische Weiterentwicklung der 3D-Welt **pausiert** (Qualität nicht ausreichend). Nächster Schritt: verbindliche Art Direction + hochwertige externe GLB-Assets festlegen, dann über Asset-Slots einsetzen (`play/labs/ASSET_SLOTS.md`). Spielmechanik/Zustandsvertrag bleibt unberührt.
- **Geliefert:** Avatar-Pipeline (Ara-Export → CC0-UAL-Retarget → WebP/Prune/Mobile-LOD, `tools/avatar/build_avatars.mjs`), 4 Avatare, prozeduraler Welt-Ausschnitt (Straße, Plot/Bar/Club + Ausbaustufen, Qualitätsstufen low/mid/high), Asset-Slot-System mit Fallback + Test, 64-Felder-Layout (`ah3d-board-layout.js`), `BoardView` (rendert nur Snapshots) mit `ParcelVisualProvider`, Board-Lab mit Mock, Minigame-Adapter + 3 originale Spiele + Overlay-UI.
- **Tests (alle grün):** `node tools/test_club_rules.js` · `node tools/test_ah3d_minigames.js` · `node tools/test_ah3d_assets.js` · `node tools/test_ah3d_board.js`. Browser: `node tools/ah3d_shots.cjs <outDir> "<query>"` (`LAB=afterhours-avatar-lab|afterhours-board-lab`), Details/Grenzen in `PACKAGE_B_REPORT.md`.
- **Lokal vs. Staging vs. Produktion:** nur lokal/SwiftShader. Keine Gerätemessung, kein iOS/Android-Test, keine 15-min-Stabilität → **nicht release-reif**.
- **Offen / Entscheidungen für ChatGPT/Owner:** (1) Art Direction (stilisiert vs. semi-realistisch; Ara-Gesichter sind realistisch) und Asset-Quellen/Budget (ggf. Kauf = Freigabe nötig); (2) Ara-Provenienz (README → anderes Repo) klären; (3) Batch A liefern → Board-Mock durch echten Reducer ersetzen (`BoardView.apply(snapshot)` Schema in ASSET_SLOTS.md); (4) Air-Hockey-KI tunen, weitere Minispiele (Zeichnen/Schätzen), Activity/SLF integrieren; (5) echte Gerätetests; (6) Server-Validierung der Minispiel-Ergebnisse (Batch C).
- **Nächste konkrete Aktion:** Art-Direction-Dokument + Asset-Liste abnehmen, erste GLBs per `manifest.json` in `parcel.bar`/`parcel.club` einhängen und mit `?manifest=` prüfen.
