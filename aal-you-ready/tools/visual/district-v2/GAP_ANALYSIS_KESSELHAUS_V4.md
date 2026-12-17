# Kesselhaus V4 — Gap-Analyse gegen die verbindlichen Konzeptbilder

Stand 17.12.2026, Branch `claude/zealous-feynman-7l2evv` (auf `feature/ayr-district-v2`). **Nur Analyse und Plan. Keine Implementierung, keine Änderung an Spielmechanik, kein Rollout auf andere Lots, keine Produktionsänderung.**

Referenzen (vom Owner geliefert, verbindlich): `Kesselhaus – Drei Ausbaustufen zum Techno-Club.png` (R1) und `Nächtliches Industrieviertel voller Clubleben.png` (R2). Die Bilder liegen **nicht** im öffentlichen Repo (Rechte-/Privatsphärenfrage ungeklärt, siehe Entscheidung E7); dieses Dokument beschreibt sie nur.

Kennzeichnung: **[gemessen]** = aus Repo/Lauf ermittelt, **[geschätzt]** = aus dem Bild abgeleitet (Maßstab Person = 1,75 m, Fehler ca. ±25 %), **[unverifiziert]** = Annahme, noch zu prüfen. R1 und R2 sind Konzeptbilder (kein technisches Modell): Effekte wie Efeu, Pfützenspiegelungen oder Menschenmengen sind Zielstimmung, keine Geometrievorgabe.

---

## 1. Kernbefund

1. **Der aktuelle Stand ist weit von R1 entfernt**, nicht nur „etwas zu schwach". Meine bisherige Scorecard (11/16) war gegen die Checkliste der Skills, nicht gegen R1. Gegen R1 liegt der Stand deutlich darunter.
2. **Der Fertigbau `Building_Medium_2_001` ist der falsche Typ für das Kesselhaus.** Er ist ein dreigeschossiger Beaux-Arts-Block mit Mansard-/Flachdach (15,1 × 13,1 m, 25 m hoch [gemessen]) und füllt das 14 × 12 m große Lot vollständig aus. R1 zeigt eine **Giebelhalle mit großen Rundbogenfenstern, Metall-Satteldach und Schornstein**, die nur ca. 70 % der Lotfläche belegt und einen Vorplatz lässt. Die Hybridlösung „Fertigbau als Rohbau" trägt für das Kesselhaus nicht. Das Gebäude eignet sich dagegen für das neoklassische Steinhaus in R2 (spätere Lots).
3. **Es fehlen mehrere tragende Architekturteile**, die sich nicht aus vorhandenen Modulen zusammensetzen lassen: Rundbogen-Hallenfenster (6–9 m), Satteldach, Treppengiebel mit Okulus, Schornstein, Vordach, Bistro-Möbel, Wandleuchten, glaubwürdige Menschen. Das sind die größten Aufgaben.
4. **Das Licht ist der zweitgrößte Hebel.** R1 ist lokal beleuchtet (Lichtinseln, Wandfluter, leuchtende Fenster, nasser Boden, dunkelblauer Umgebungston). Die aktuelle Szene ist gleichmäßig blaugrau ausgeleuchtet.
5. **Der Ist-Zustand der Szene ist schon schwer** [gemessen, siehe 8]: ca. 148k aktive Dreiecke im Kesselhaus-Fokus, 292 Materialien, 354 Texturen. Mehr Detail erfordert zuerst Batching und Materialreduktion, sonst reißt das Mobilbudget.
6. **Zeitrisiko:** Freeze ist 28.12., Party 31.12. (laut AGENTS.md), „korrektes Spielschleife vor Visuals". Ein vollständiger Neubau des Kesselhauses plus Rollout auf sieben weitere Lots ist bis dahin nicht gesichert. Deshalb enthält der Plan ein Gate nach dem Kesselhaus und einen Fallback (Abschnitt 9).

---

## 2. Auswertung der Referenzen

### 2.1 Gemeinsame Bildsprache (R1 und R2)

| Aspekt | Beobachtung | Folgerung |
|---|---|---|
| Kamera | R1: Kachel-Diorama, ca. 30–35° Elevation, Gierwinkel nur ca. 20–25° zur Frontfassade [geschätzt]. R2: echte 45°-Diagonale (Raute). | Das Spiel nutzt 45° (`alpha=-2.356`). Fassade **und** Seitenfassade müssen unter 45° tragen. Abnahme in beiden Winkeln. |
| Kachel | Sichtbarer Sockel/Plinthe (ca. 1 m, Betonstein), Gehsteig aus großen warmen Steinplatten, Bordstein, nasse Asphaltstraße mit gestrichelter Mittellinie und Gullydeckel. | Eigener Bodenaufbau je Lot (WP2). Aktueller Boden: blaugraues Rauschen. |
| Material | Dunkelroter bis orangeroter Klinker mit hellem Mörtel und Verschmutzung, Naturstein-Kappen an Pilastern, dunkelblaugraues Stehfalz-Metalldach, schwarz pulverbeschichtete Stahlprofile, rostiges Wellblech (Zaun). | Klinker-Albedo heller/wärmer, Dach neues Material (Stehfalz), Stahl schwarz mit Spec. |
| Licht | Dominant warm (Natrium-Laternen, Wandfluter, Fensterglut), **ein** gesättigter Akzent pro Gebäude (Club: Violett hinter Glas), kühles Mondlicht nur als Rand. Kein Bloom-Nebel, Lichtkegel nur lokal. Nasse Böden spiegeln Laternen als Streifen. | Lichtinseln als Decals, Fensteremission statt Realtime-Lichter, Boden-Roughness, Colorgrading Navy/Orange. |
| Detaildichte | Kleine Requisiten überall: Poller (ca. 8 pro Front), 2–3 Laternen pro Lot, Pflanzkübel, Unkraut, Kabeltrommel, Rohre, Pfützen, Fahrräder, Autos (R2). | Props-Set (WP2/WP7). |
| Menschen | R1: 4–6 Personen pro Stufe (Bar: 2 Tische mit Gästen, Club: Warteschlange von 5–6). R2: Dutzende. | Crowd-Lösung nötig (Abschnitt 4, Lücke L9). |
| Hintergrund | Einheitliches Dunkelnavy, kein Boden-Fade. | Kachelrand/Hintergrund in Szene klären. |

### 2.2 Stufe 1 — Grundstück (R1 links)

- Wellblech-/Holzbohlenzaun mit Pfosten alle ca. 3 m auf **allen vier Seiten**, ca. 2 m hoch [geschätzt], rostige Streifen, Unkraut am Fuß.
- Zwei Tore als schräg geöffnete Flügel an der Straßenfront.
- Rissige Betonplatte mit **Fundamentsockeln und Bewehrungsstäben** (angedeutetes Bauvorhaben), Schotter, zwei Pfützen, Unkraut.
- Kabeltrommel, gestapelte Rohre (mit orangen Gurten), zwei orange-weiße Leitkegel.
- 3 Straßenlaternen (ca. 4,8 m [geschätzt]), ca. 8 schwarze Poller, Gullydeckel in der Straße.

### 2.3 Stufe 2 — Bar (R1 Mitte)

- Eingeschossiger Klinkerbau, ca. 4,2 m Traufe, flacher Satteldach-First ca. 6,5 m [geschätzt]. Mittelgiebel mit Natursteinkappen über dem Eingang.
- Zwei Rundbogenfenster (ca. 3 m hoch) mit schwarzen Sprossen, warm hinterleuchtet, plus Rechteckfenster an der Seitenwand.
- Schild „KESSELHAUS" (goldene Versalien auf dunkler Tafel) im Giebelfeld, Gooseneck-Wandleuchte darüber.
- Metall-Vordach (Pultdach, dunkel) auf schlanken Stahlstützen mit Lichterkette; Glas-Doppeltür mit Stahlrahmen.
- Dach: dunkles Stehfalzmetall, langes Oberlicht (Fensterband), kleiner Kamin und ein Technikaufsatz.
- Vorplatz: zwei Bistrotische mit Stühlen und je drei Gästen, zwei Pflanzkübel mit Buschwerk, Laternen und Poller.

### 2.4 Stufe 3 — Club (R1 rechts)

- **Dreibahnige Giebelfassade:** mittleres Rundbogenfenster (Scheitel ca. 9 m, 2 Geschosse hoch [geschätzt]) mit feiner Stahlsprossung, zwei seitliche, schmalere Rundbogenfenster, Violett-Licht dahinter mit sichtbaren Silhouetten.
- **Treppengiebel** mit Zahnfries/Konsolen, Okulus (Rundfenster), Natursteinkappen auf Pilastern, Fassadengesims in Klinker. Giebelspitze ca. 11 m, Traufe ca. 7 m [geschätzt]; Grundfläche ca. 11–12 × 9–10 m [geschätzt], Vorplatz ca. 3,5–4 m.
- **Seitenfassade:** zwei Geschosse Rechteckfenster mit Sprossen, Klinkergesims dazwischen, Efeu an der Ecke.
- Dach: dunkles Stehfalzmetall mit Oberlicht und drei Dachaufsätzen (Lüfter); **hoher Klinkerschornstein** (ca. 17–20 m [geschätzt]) mit Kragkrone, orange angestrahlt.
- Vordach: größeres Metall-Pultdach auf Stahlstützen mit Lichterkette; Warteschlange (5–6 Personen) davor; Wandfluter (orange) an den Pilastern.
- In R1 gibt es **keine sichtbaren Ausbaustufen** und **keine sichtbare Namensschrift** am Club. Beides sind Spielanforderungen, die R1 nicht abdeckt (Entscheidungen E4, E5).

### 2.5 R2 — Quartier (für später, nur Hinweise für das Kesselhaus)

R2 zeigt acht Gebäudetypen: Kesselhaus (oben Mitte), Betonbau mit Dachterrasse und Gewächshaus, Betonbunker mit cyanfarbener Tür, Sheddachhalle (rechts, Violett), Graffiti-Werkstatt (links), Klinkerbar mit Terrasse (unten), neoklassisches Steinhaus mit roter Tür, Mittelplatz mit Bühne, DJ und Menge. Dazu geschwungene Straßen, Bäume, Autos, Fahrräder, Mond. **Folgerung:** Das Straßenraster des aktuellen Bretts (gerade Straßen, ein Rechteckring) weicht von R2 ab. Das ist **kein** Teil dieses Plans; er betrifft nur die Kesselhaus-Kachel. Die Lot-Typologie für den Rollout (acht Typen, Dachformen) leitet sich später aus R2 ab.

---

## 3. Ist-Zustand gegen Referenz (Kesselhaus)

| Merkmal | R1 | Ist (Revision 3) | Abstand |
|---|---|---|---|
| Baukörper | Giebelhalle, 3 Fassadenbahnen, ca. 11 × 9 m | Beaux-Arts-Block, Mansarddach, füllt Lot | Typ falsch |
| Fenster | Rundbögen 3 m (Bar) und 7–9 m (Club) | Rechteckfenster 2 × 3 m | fehlt |
| Dach | Stehfalz-Satteldach, Oberlicht, Lüfter | Mansard mit Gauben bzw. flaches Dach (Bar) | falsch |
| Schornstein | ja, Landmarke | nein | fehlt |
| Vordach | ja, beleuchtet | bewusst entfernt (verdeckte Schild) | fehlt |
| Vorplatz/Terrasse | ca. 3,5–4 m Vorplatz mit Möbeln/Menschen | Dachterrasse oben, Vorplatz leer | falsch |
| Boden/Straße | warme Platten, nasser Asphalt, Plinthe | blaugraues Rauschen | fehlt |
| Plot | Zaun, Fundamente, Pfützen, Trommel, Rohre | Betonplatte, weiße Barrieren, Farne | falsch |
| Licht | lokal, warm, ein Akzent | gleichmäßig blaugrau | falsch |
| Menschen | 4–6 je Stufe | keine | fehlt |

Hinweis zu „Plot": Die weißen Kenney-Barrieren und die Farne wirken in R1-Maßstab falsch (Spielzeug bzw. Palme). Sie entfallen.

---

## 4. Asset-Abgleich

Bestand: 116 Module im Kit (`kit.json`, [gemessen]), 4 Avatare (`play/assets/avatars`), 3 eigene GLBs (Lautsprecher, Sub, Sofa), 24 gepinnte Quellen in `SOURCES.lock.json`. Das Kit ist ein reiner Fassaden-/Straßenbaukasten (Quaternius Downtown, CC0): nur 5 Props (Klimagerät, Poller, Gully, Kanaldeckel, Pflanzkasten), keine Laternen, Möbel, Fahrzeuge, Vegetation (außer Farn) oder Menschen.

Legende: **K** = aus vorhandenen Modulen komponierbar, **N** = neu zu modellieren/generieren (original, lizenzfrei), **Q** = aus lizenzierter Quelle beschaffbar, **✗** = ungeeignet.

| # | Bedarf (R1) | Vorhanden | Eignung | Lücke / Beschaffung |
|---|---|---|---|---|
| L1 | Klinkerwand-Flächen, Pilaster, Gesimse | `Brick_Plain_*` (2×3/4 m), `Brick_CornerColumn_*`, `Cornice_Brick_*`, `Brick_Ornament_Horizontal`, `Trim_Column_*` | **gut**. Material `T_RedBrick` ist zu dunkel/braun; Tönung und Mörtelkontrast anpassen. | **K** + Materialanpassung |
| L2 | Kleine Rundbogenfenster (Bar, 3 m) | `Brick_Window_CurvedDouble` (4×3 m, 1137 Tri), `Brick_Inset_Window_Curved` (4×3 m) | **teilweise**: Bogenform und Sprossen prüfen (im Render noch nicht verifiziert). Sprossen zu grob für R1 [unverifiziert]. | **K** nach Test, sonst **N** |
| L3 | Große Rundbogen-Hallenfenster (Club, 7–9 m, Stahlsprossung, Violett) | keine. `Metal_Window` ist rechteckig 4×3. | **✗** | **N** (Generator: Bogenring aus Klinker, Stahlraster, Glas, Interior-Karte) |
| L4 | Treppengiebel mit Zahnfries/Konsolen, Okulus, Natursteinkappen | `Cornice_Brick_*` (gerade), `Brick_TopTrim`, `Brick_CornerColumn_Cap` | **teilweise**: gerade Gesimse lassen sich geneigt am Giebelrand anlegen; Giebeldreieck, Treppung und Okulus fehlen. | **K + N** (Giebelfläche und Okulus generieren) |
| L5 | Satteldach, Stehfalzmetall, Traufüberstand, Firstkappe, Oberlicht, Lüfter | `Roof_Slate_*` sind steile Mansardmodule (3 m Anstieg auf 2 m Lauf, ca. 56° [gemessen]), `Roof_Slate_Window_1` ist Gaube. | **✗** für Pultform/Neigung ca. 30–35° [geschätzt] | **N** (Dachgenerator, neues Stehfalz-PBR-Material, Oberlicht-Rahmen, Lüfterhauben) |
| L6 | Hoher Klinkerschornstein mit Kragkrone | keiner | **✗** | **N** (Drehkörper mit Klinker-UV, Kragen, Bänder; kein Quader) |
| L7 | Vordach auf Stahlstützen mit Lichterkette | `Metal_Column_*` (Stützen), keine Dachfläche | **teilweise** | **K + N** (Pultdach-Platte mit Stehfalz, Randprofil; Lichterkette als Emissiv-Instanzen) |
| L8 | Glas-Doppeltür mit Stahlrahmen | `DoorFrame_Metal_Single` (2×3 m, 239 Tri), `Door_2/3` (Glas) | **teilweise**, Qualität im Render ungeprüft | **K**, Test in WP0 |
| L9 | Menschen (Warteschlange, Bar-Gäste), animiert | 4 Avatare, aber 59k (voll) bzw. 30,7k Tris (mobile) je Figur [gemessen, `avatars.report.json`] | **zu schwer** für 6–12 Statisten (6 × 30,7k = 184k Tris). Clips vorhanden: Idle, Talk, Sit_idle, Dance u. a. | **N/K**: Statisten ≤ 2,5k Tris aus bestehenden Avataren (Pose backen + Decimation) oder Sprite-Impostoren, siehe Spike S2 |
| L10 | Bistrotische und -stühle | keine (`Own_Sofa` ist ein Sofa) | **✗** | **N** (je ca. 400–700 Tris) oder **Q** (CC0-Möbelkit, Lizenz zu prüfen) |
| L11 | Straßenlaternen (Natrium, schlank) | keine (im Code prozedurale Zylinder) | **✗** (Boxen/Zylinder als sichtbares Detail untersagt) | **N** (Mast, Ausleger, Leuchtenkopf; instanziert) |
| L12 | Wand-Gooseneck-Leuchten | keine | **✗** | **N** (klein, instanziert) |
| L13 | Pflanzen: Buschwerk in Kübeln, Gräser/Unkraut, Efeu | nur `Pl_Fern` (liest sich als Palme, in R1-Kontext falsch); Kenney/Bush/PlantBig wurden getestet und verworfen. | **✗** | **N** (Blattkarten-Atlas, prozedural gezeichnet; Alpha-Test statt Blend) oder **Q** (Quaternius Stylized Nature enthält weitere Pflanzen, im Mirror vorhanden, Auswahl und Lizenz upstream **[unverifiziert]**) |
| L14 | Wellblech-/Bohlenzaun mit Pfosten, Tore | keiner (Metal_Plain_1 ergab dunkle Platten) | **✗** | **N** (Zaunfeld-Modul, Wellblech-PBR, Rostmaske) |
| L15 | Fundamentsockel mit Bewehrung, Kabeltrommel, Rohrstapel, Schotter, Pfützen | `Floor_4x4`, `Entrance_Concrete_*` (Sockel-Formen), `Prop_Drain` | **teilweise** | **N** für Trommel, Rohre, Bewehrung; Pfützen als Decal |
| L16 | Gehsteigplatten (warm, groß), Bordstein, Plinthe | `Sidewalk_*` (3 m), `T_Concrete*` | **teilweise**, Textur kühl/rauschig | **N** (Textur) + **K** (Module) |
| L17 | Nasser Asphalt mit Markierung | `Street_2Lane`, `Decal_*`, `MI_Asphalt` | **gut** (Geometrie), Roughness/Reflexion fehlt | Material **N** |
| L18 | Poller, Gully | `Prop_Bollard`, `Prop_ManholeCover`, `Prop_Drain` | **gut** | **K** |
| L19 | Pflanzkübel | `Prop_Planter_Single` (2×0,6×2 m) | **teilweise**: zu groß/Inhalt (Dirt) | **K** skaliert + L13 |
| L20 | Wandfluter, Lichtinseln, Fensterglut, Violett-Glas | `MI_FakeInterior_*`, Pool-Decals in `dv3-lots.js` | **teilweise**, Look zu flach | Material/Decal **N** (kein Realtime-Licht) |
| L21 | Lautsprecher, Subs, Sofa | `Own_*` | **gut**, aber in R1 nicht sichtbar | Platzierung neu (E4) |
| L22 | Autos, Fahrräder (nur R2) | keine | — | außerhalb Kesselhaus-Scope |

**Zusammenfassung:** Aus vorhandenen Modulen direkt nutzbar sind nur die Fassadenflächen, Pilaster, Gesimse, Poller, Gully, Straße. Neu erzeugt werden müssen die **architekturprägenden** Teile (L3, L5, L6, L7), die **Atmosphäre** (L11–L15) und die **Menschen** (L9). Das sind 12 von 22 Positionen.

### Beschaffungswege im Vergleich

| Weg | Nutzen | Aufwand | Risiko | Empfehlung |
|---|---|---|---|---|
| Komposition aus Kit | Konsistenter Stil, reproduzierbar | gering | begrenzt auf L1, L2, L4 (teilweise), L8, L16–L19 | wo möglich |
| Neumodellierung/Generator | Passt exakt zu R1, keine Lizenzfrage | hoch | Qualität hängt am Werkzeug | für alle tragenden Teile |
| Externe CC0-Quellen | schnell für Möbel, Pflanzen, Statisten | mittel (Prüfung) | Lizenz-/Stilbruch; **Host-Zugriff**: Poly Haven, ambientCG, Sketchfab, Kenney.nl sind in dieser Umgebung nicht erlaubt (Allowlist); nur GitHub-/npm-/PyPI-Hosts | nur über bereits gepinnte Mirrors oder nach Owner-Freigabe weiterer Hosts |

**Werkzeug für N:** Blender ist in dieser Umgebung **nicht installiert** [gemessen: `which blender` leer]. Zwei Wege: (a) `bpy` über PyPI prüfen **[unverifiziert, Spike S1]**, (b) deterministische Python-Generatoren (numpy) im Packschritt `pack_kit.py`, die glTF-Module schreiben. Empfehlung: (b) als Standard, weil reproduzierbar ohne Blender und passend zum bestehenden Baukasten; (a) nur, falls S1 klappt und Bevel/Weighted-Normals den sichtbaren Unterschied machen.

---

## 5. Umsetzungskonzept

### 5.1 Grundprinzip

- **Feste Parzelle:** Lot 14 × 12 m, Front bei z = 22 (Straße), Anker und Collider bleiben für alle Stufen identisch (Vorgabe aus 3d-world-design). Der Baukörper belegt **ca. 11,5 × 8,5 m** (Ziel, [geschätzt] aus R1) und lässt 3,5 m Vorplatz. Das ersetzt den Fertigbau (15,1 × 13,1 m).
- **Mechanik unverändert:** `dv3-state.js`, Zugschleife, HUD-Logik, Feldpreise bleiben. Das Feldschild („08 KESSELHAUS") muss lesbar bleiben (Spielanforderung), wird aber als **bündig eingelassene Gehsteigmarkierung** statt schwebender Platte ausgeführt (E3).
- **Kit bleibt:** `fetch_modules.py` → `pack_kit.py` → `kit.bin/json`, byte-identisch reproduzierbar. Neue, generierte Module werden im Packschritt erzeugt (Generator-Skripte im Repo, deterministisch) und in `modules.manifest.json` als `generated` geführt.
- **Rendering:** ein Mesh pro Material, Instanzen für Wiederholungen, keine Realtime-Lichter pro Lot, Fenster/Fluter/Lichtinseln als Emission/Decals.

### 5.2 Stufe 1 — Grundstück

- Boden: Plinthe, Gehsteigplatten (warm), Bordstein, nasser Asphalt, Poller ×8, Laternen ×3.
- Zaun auf vier Seiten (Zaunmodul L14, ca. 2 m), zwei geöffnete Torflügel an der Front.
- Innenfläche: rissige Betonplatte, Fundamentsockel mit Bewehrung, Schotter, Pfützen-Decals, Kabeltrommel, Rohrstapel, zwei Leitkegel (vorhanden: `Kn_Cone`), Unkraut-Karten am Zaunfuß.
- Entfallen: weiße Barrieren, Farne, kachelförmige Feldplatte.

### 5.3 Stufe 2 — Bar

- Baukörper 11,5 × 8,5 m, Wandhöhe ca. 4,2 m aus Klinkermodulen (L1), Mittelgiebel über dem Eingang mit Natursteinkappen und Schild (gold auf dunkel, nicht neonfarben).
- Zwei Rundbogenfenster (L2) an der Front, Rechteckfenster an der Seite; Oberlicht im Dach, Kamin und Technikaufsatz klein.
- Satteldach (L5), flacher als beim Club, Stehfalzmetall.
- Vordach (L7) mit Lichterkette, Glas-Doppeltür (L8), zwei Wandleuchten.
- Vorplatz: zwei Bistrotische mit Stühlen (L10), Kübel mit Buschwerk (L13/L19), Laternen und Poller; Gäste als Statisten (L9).

### 5.4 Stufe 3 — Club

- Gleicher Grundriss, Wandhöhe ca. 7 m, Frontgiebel ca. 11 m. Dreibahnige Fassade: mittleres Rundbogenfenster (L3, XL), seitliche Rundbogenfenster (L3, L), Pilaster mit Natursteinkappen, Treppengiebel mit Okulus (L4).
- Seitenfassade zwei Geschosse (L1/Rechteckfenster aus Kit), Gesims dazwischen.
- Satteldach mit Oberlicht und drei Lüftern (L5), **Schornstein** (L6) hinten rechts.
- Vordach groß (L7), Warteschlange (L9), Wandfluter orange als Emissiv-Decals, Violett-Interieur hinter dem Glas (Emissionskarte mit Silhouetten, kein Lichtquellenobjekt).
- Efeu an der linken Ecke (L13, Detail P2).

### 5.5 Licht und Look (alle Stufen)

- Basis: Hemisphäre sehr dunkelblau, Mond nur als Kante, keine Realtime-Schatten in Tier „low".
- Lichtinseln unter Laternen und Fluten als additive Decals; Fensterglut aus Emission; ein Akzent pro Gebäude (Club Violett, Bar Amber).
- Nasser Boden: Roughness 0,25–0,4, kleine Umgebungs-Cubemap (generiert) für PBR-Reflexe; Laternenstreifen als Decals. Echte Spiegel/Planar-Reflexion entfällt (teuer).
- Farbgrading (Navy-Schatten, Orange-Lichter), Tonemapping, GlowLayer nur für Emissivfenster, niedrig.

### 5.6 Sichtbare Ausbaustufen (Spielanforderung, Entscheidung E4)

R1 zeigt keine Ausbaustufen. Vorschlag, der R1 nicht stört: Stufe 1 stärkere Fenstereinstrahlung und mehr Menschen, Stufe 2 Dach-Lichtbalken im Oberlicht und Außenlautsprecher flankierend am Vorplatz (`Own_SpeakerPA`), Stufe 3 Subwoofer-Stacks und Lichtstrahlen aus dem Oberlicht. Die Zuordnung ist ein Gestaltungsvorschlag, kein Bildinhalt von R1.

---

## 6. Zwingende Merkmale und vereinfachbare Details

**P1 = zwingend für die Bildübereinstimmung** (nicht wegoptimieren), **P2 = vereinfachbar** (reduzierbar, wenn Budget es verlangt), **P3 = kann entfallen**.

| Merkmal | Prio | Vereinfachung, falls nötig |
|---|---|---|
| Giebelhallen-Silhouette (Club), Satteldach, Schornstein | P1 | — |
| Rundbogenfenster mit Stahlsprossung und Violett-Interieur | P1 | Sprossung als Textur + Normalmap statt Geometrie, Bogenring bleibt Geometrie |
| Treppengiebel mit Okulus und Natursteinkappen | P1 | Zahnfries als Textur/Normalmap statt Geometrie |
| Klinker mit hellem Mörtel, Gesimse, Pilaster | P1 | — |
| Vordach mit Stützen und Lichterkette | P1 | Lichterkette als 6–8 Emissiv-Instanzen |
| Stehfalz-Metalldach mit Oberlicht und Lüftern | P1 | Falzung als Textur; Lüfter 3 → 2 |
| Wärmere Lichtstimmung, lokale Lichtinseln, nasser Boden | P1 | Reflexstreifen als Decals |
| Plot: Zaun allseitig, offene Tore, Fundamente mit Bewehrung | P1 | Bewehrung nur an 4 Sockeln |
| Bar: Rundbogenfenster, Schild, Vordach, Bistrotische mit Gästen | P1 | Gäste 6 → 3 |
| Gehsteig, Plinthe, Bordstein, nasse Straße, Poller, Laternen | P1 | Laternen 3 → 2 |
| Warteschlange vor dem Club | P1 | 6 → 4 Personen, statische Pose |
| Kabeltrommel, Rohrstapel, Leitkegel | P2 | Rohrstapel entfällt zuerst |
| Pfützen, Schotter, Unkraut | P2 | Decals/Karten |
| Wandleuchten (Gooseneck) | P2 | 8 → 4 |
| Efeu | P2 | 2 Streifen statt 4 |
| Dachaufsätze (Kamin der Bar, Technikbox) | P2 | — |
| Kleine Rechteckfenster an der Seitenfassade mit Innenleben | P2 | Innenleben nur Emissionsfarbe |
| Gully, Kanaldeckel, Fahrbahnmarkierung | P2 | Decals |
| Mond/Hintergrundwolken (nur R2) | P3 | entfällt |
| Autos, Fahrräder (nur R2) | P3 | nicht im Kesselhaus-Scope |

---

## 7. Abnahmekriterien (gesamt)

- **A1 Bildabgleich:** Seite-an-Seite-Tafel (R1 links, Render rechts) für drei Stufen aus Referenzwinkel (ca. 22° Gier) **und** Spielwinkel (45°). Checkliste mit allen P1-Merkmalen (Abschnitt 6) = jeweils erfüllt/teilweise/fehlt, **alle P1 erfüllt oder mit Owner-Zustimmung als Abweichung dokumentiert**.
- **A2 Scorecard:** ≥ 14/16, keine Kategorie 0 (Selbsteinschätzung) **und** Owner-Freigabe (Selbsteinschätzung ersetzt sie nicht).
- **A3 Keine sichtbaren Primitive:** automatischer Test prüft, dass in der Kesselhaus-Gruppe keine unbenannten `Box`/`Cylinder`/`Sphere`-Meshes sichtbar sind (Collider ausgenommen). Erweiterung von `test_reference.cjs`.
- **A4 Budget:** Zählwerte im Rahmen von Abschnitt 8 (Headless-Messung reproduzierbar), Gerätemessung offen markiert.
- **A5 Reproduzierbarkeit:** frischer `fetch_modules.py` + `pack_kit.py` ergibt byte-identische Artefakte, einschließlich der generierten Module.
- **A6 Mechanik unverändert:** `dv3-state.js` ohne Diff, `test_club_rules.js` (8/8) und `test_state.cjs` grün, Stufenwechsel Plot → Bar → Club → Ausbau 1–3 spielbar.
- **A7 Lesbarkeit:** Feldmarkierung, Eigentümerhinweis und Preis bleiben im 45°-Spielwinkel erkennbar (HUD-Screenshot Hoch- und Querformat).
- **A8 Lizenzen:** jede neue Quelle in `THIRD_PARTY_NOTICES.md` mit Commit/Lizenz; generierte Assets als Eigenwerk ausgewiesen.
- **Nicht ersetzbar:** Gerätemessung (≥ 30 FPS, 15 Minuten) bleibt offen, bis ein echtes Telefon verfügbar ist.

---

## 8. Vorläufiges Performancebudget (Mobil)

### 8.1 Ist [gemessen, Headless-Chromium/SwiftShader, nur Zählwerte, keine FPS]

| Ansicht | aktive Meshes | aktive Dreiecke | Materialien | Texturen | Lichter | Draw Calls (Zähler des letzten Frames) |
|---|---|---|---|---|---|---|
| Quartier-Übersicht, Club Ausbau 3 | 410 | ca. 264k | 292 | 354 | 3 | 2034 |
| Fokus Kesselhaus (andere Lots entfernt) | 175 | ca. 148k | 292 | 354 | 3 | 1224 |

Vorsicht: Der Draw-Call-Zähler enthält vermutlich Zusatzdurchläufe (GlowLayer, ggf. Schatten); Dreiecksummen zählen nur aktive Meshes. Für das Budget zählt der Trend, nicht die absolute Zahl. Schatten: nicht ermittelt **[unverifiziert]**.

**Folgerung:** 292 Materialien und über 2000 Draw Calls sind für ein Mobilgerät bereits zu viel, bevor das Kesselhaus detaillierter wird. Material-/Textur-Konsolidierung (Atlas, geteilte Materialien) ist Voraussetzung (WP9, Teil davon vorab in WP1).

### 8.2 Vorschlag (provisorisch, per Gerätemessung zu bestätigen; Zielwert ≥ 30 FPS auf schwachem Telefon)

| Größe | Hoch (Desktop/starkes Handy) | Niedrig (schwaches Handy) |
|---|---|---|
| Dreiecke Kesselhaus Club-Stufe (Gebäude, Dach, Fenster, Schornstein) | ≤ 45k | ≤ 25k |
| Dreiecke Vorplatz, Props, Zaun, Möbel | ≤ 12k | ≤ 6k |
| Statisten gesamt je Lot | ≤ 10k (8 × 1,2k) | ≤ 4k (4 × 1k) oder Impostoren |
| Dreiecke je Lot Endstufe gesamt | ≤ 60k | ≤ 30k |
| Dreiecke Gesamtbrett sichtbar | ≤ 400k | ≤ 200k |
| Draw Calls Gesamtbrett | ≤ 250 | ≤ 150 |
| Materialien Gesamtbrett | ≤ 60 | ≤ 40 |
| Realtime-Lichter | ≤ 3 (global) | ≤ 2 |
| Schatten | 1 Quelle, 2048 | keine oder 1024 |
| Texturen je Lot (GPU, dekodiert) | ≤ 24 MB | ≤ 12 MB |
| Zusätzlicher Download Kesselhaus | ≤ 6 MB | gleich |

Herleitung: Hero-Asset-Tabelle des Repos (≤ 25k Tris, hart 40k), Avatarbudget 10–30k laut `VISUAL_PIPELINE.md`; die übrigen Werte sind **Vorschläge ohne Messgrundlage**. Reduktionshebel in dieser Reihenfolge: Zahnfries/Sprossung als Normalmap, Statisten → Impostoren, Lots außerhalb des Fokus mit abgespeckter Geometrie (LOD), Props in Tier „low" ausblenden.

---

## 9. Arbeitsplan

Aufwand grob (S ≈ halber Tag, M ≈ 1 Tag, L ≈ 2 Tage Arbeit, [geschätzt, ohne Gewähr]); Abhängigkeiten mit `←`.

| WP | Inhalt | Abhängigkeit | Aufwand | Abnahme |
|---|---|---|---|---|
| **WP0** | Vorbereitung: Messskript (Tris, Draw Calls, Materialien) als Testwerkzeug, zwei Kamerapresets (Referenzwinkel, Spielwinkel), Seite-an-Seite-Tafel-Skript, Tests für A3 | — | S | Skripte laufen; Basiswerte dokumentiert |
| **S1** | Spike Werkzeugweg: `bpy` per PyPI prüfen vs. numpy-Generatoren | — | S | Entscheidung dokumentiert, Beispielmodul (Bogenfenster-Rohling) byte-reproduzierbar |
| **S2** | Spike Statisten: (a) Pose backen + Decimation ≤ 2,5k, (b) Sprite-Impostoren | — | M | 1 Figur im Render erkennbar, Triangle/Draw-Zahl gemessen, Entscheidung |
| **S3** | Spike Texturen: Stehfalzdach, Gehsteig, Wellblech/Rost, nasser Asphalt, Klinker-Tönung (prozedural, Pillow) | — | M | Materialmuster im Render neben R1 bewertet |
| **S4** | Spike Look: Colorgrading, Cubemap, Lichtinsel-Decals, Fensteremission auf vorhandenem Block | — | M | Vorher/Nachher-Screenshot, Kostenzählung |
| **WP1** | Konsolidierung: geteilte Materialien, Atlas, Merge je Material (Basis für Budget) | WP0 | M | Materialzahl und Draw Calls messbar gesunken, keine optische Regression |
| **WP2** | Kachel: Plinthe, Gehsteig, Bordstein, Straße, Poller, Laternen (L11), Lichtinseln | S3, S4, WP1 | M | Kachel allein erinnert an R1 (Unterkante der Bilder), Budget ok |
| **WP3** | Stufe Plot: Zaun (L14), Tore, Sockel/Bewehrung, Trommel, Rohre, Pfützen, Unkraut | WP2 | M | Plot-Screenshot neben R1 links, P1-Checkliste |
| **WP4** | Kesselhaus-Modulsatz: Rundbogenfenster S/L/XL (L3), Giebel + Okulus (L4), Satteldach + Oberlicht + Lüfter (L5), Schornstein (L6), Vordach (L7), Tür-Set (L8), Wandleuchten (L12) | S1, S3 | L | Modulgalerie im Render, Dreiecksbudget je Modul, Reproduzierbarkeitstest |
| **WP5** | Stufe Bar | WP2, WP4 | M | Bar-Screenshot neben R1 Mitte, P1-Checkliste |
| **WP6** | Stufe Club inkl. Seitenfassade, Wandfluter, Violett-Interieur, Efeu | WP4, WP5 | L | Club-Screenshot neben R1 rechts, P1-Checkliste |
| **WP7** | Möbel (L10), Pflanzen (L13), Statisten (L9) | S2, WP2 | M | Szene belebt, Budget je Tier eingehalten |
| **WP8** | Ausbaustufen 1–3 sichtbar, Feldmarkierung bündig, Namensschild Club (Entscheidungen E3–E5), Tier-Fallbacks | WP6, WP7 | M | A6 und A7 erfüllt, Stufenwechsel getestet |
| **WP9** | Performancedurchlauf: Zählwerte, LOD/Tier, optional Gerätemessung | WP8 | M | A4; Gerätemessung offen, sofern kein Telefon |
| **WP10** | QA und Doku: Screenshots (3 Stufen × 2 Winkel + Nahaufnahmen), Scorecard, Tests, README, HANDOFF, THIRD_PARTY_NOTICES | WP9 | S | A1–A8, Freigabeanfrage an Owner |

Parallelisierbar: S1–S4 und WP0 sofort; WP2 und WP4 parallel nach den Spikes; WP3 parallel zu WP4.

**Gate G1 (nach WP0–S4, Lookdev):** Der Plot-Block (WP2+WP3) wird zuerst fertig gemacht und dem Owner gezeigt. Das bestätigt Boden, Licht und Materialrichtung mit dem geringsten Aufwand, bevor die Architektur gebaut wird.
**Gate G2 (nach WP10):** Owner-Freigabe + ≥ 14/16. Erst danach Typologie-Tabelle der übrigen Lots (Dachformen, Dreiecksbudget je Lot) und Rollout-Plan. Kein Rollout vorher.

**Fallback bei Zeitnot (Freeze 28.12.):** Reihenfolge der Lieferung = Plot → Bar → Club; P2 entfällt zuerst; Statisten über Impostoren; Rollout auf höchstens zwei zusätzliche Typen, übrige Lots bleiben Legacy. Das Kesselhaus muss im Spiel aufbaubar bleiben (Mechanik unverändert), auch wenn nur Teile fertig sind.

---

## 10. Entscheidungen, die ich von dir brauche

| # | Frage | Meine Empfehlung |
|---|---|---|
| E1 | Fertigbau als Kesselhaus-Rohbau aufgeben und stattdessen modular + generierte Teile bauen? | **Ja**, er passt nicht (Typ, Größe). Er bleibt für das neoklassische Steinhaus (R2) reserviert. |
| E2 | Werkzeugweg: numpy-Generatoren im Packschritt (kein Blender) oder erst `bpy` prüfen (S1)? | Generatoren als Standard, S1 nur als Spike. |
| E3 | Feldmarkierung „08 KESSELHAUS": bündig in den Gehsteig eingelassen statt schwebender Platte? | Ja (Spiellesbarkeit bleibt, R1-Ästhetik bleibt). |
| E4 | Ausbaustufen 1–3 sichtbar machen, obwohl R1 sie nicht zeigt (Vorschlag 5.6)? | Ja, wie beschrieben. |
| E5 | Namensschrift am Club (R1 zeigt keine): kleine Tafel am Pilaster oder Vordachfries? | Kleine, dezente Tafel am Vordach. |
| E6 | Externe Quellen für Möbel/Pflanzen/Statisten: weitere Hosts freigeben (z. B. Kenney, Poly Haven, ambientCG) oder alles selbst erzeugen? | Erst selbst erzeugen; Hosts nur bei Qualitätsproblem freigeben. |
| E7 | Dürfen R1/R2 ins öffentliche Repo (Rechte, falls KI-generiert)? | Nein, privat halten; ich arbeite mit den lokalen Kopien. |
| E8 | Zeitplan: Ist das Kesselhaus-Gate (G2) vor dem Freeze 28.12. realistisch gewollt, oder hat die spielbare Schleife (Batch A) Vorrang? | Du entscheidest; ich weise nur darauf hin, dass Visuals laut AGENTS.md hinter der Spielschleife stehen. |

---

## 11. Was ich nicht weiß

- Ob die Bogenform von `Brick_Window_CurvedDouble` für R1 reicht (im Render nicht geprüft).
- Ob `bpy` hier lauffähig ist, ob die Statisten-Decimation animierte Köpfe/Hände ausreichend erhält.
- Reale FPS und Speicher auf Telefonen (kein Gerät verfügbar); alle Budgetwerte oben sind Vorschläge.
- Lizenz-Upstream für Pflanzen aus dem Quaternius-Mirror; Lizenz/Herkunft von R1/R2 (E7).
- Welche Kamera-Orbit-Freiheit das Spiel dem Spieler lässt (Impostoren würden bei Drehung stören).
