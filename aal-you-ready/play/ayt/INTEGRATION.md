# AFTERHOURS Integration (Branch `feature/ayr-integration`)

Stand 17.12.2026, 21:45. Ziel: 2 bis 8 Spieler auf eigenen Handys, 40-Felder-Regeln aus Batch A **unverändert**, 3D-Baukasten aus dem Visual-Branch, Build 9.2 bleibt Rückfall.

## Ausgangsstände (gesichert)
| Quelle | SHA | Remote |
| --- | --- | --- |
| Visual `claude/zealous-feynman-7l2evv` | `fcf8a75` | Branch unverändert |
| Batch A `claude/confident-keller-vhedpj` | `471ea70` | Branch unverändert |
| Batch B `claude/optimistic-hamilton-wwkacj` | `87bb2be` | Branch unverändert |
| Build 9.2 `main` | `9a4e674` | unverändert |
| Release `feature/silvester-release` | `07ef67c` | unverändert |

Lokale Tags `base/2026-12-17/*` existieren; Tag-Push wurde vom Proxy abgewiesen. Rückfall = diese SHAs.
Integrationsbranch: Visual + Merge Batch A + Merge Batch B. Konflikte nur in `HANDOFF.md`/`THIRD_PARTY_NOTICES.md`, gelöst durch Anhängen der Branch-Abschnitte.

## Architektur
```
Handy (play/ayt/index.html + ayt-app.js)
  └─ ayt-net.js  rpc() 12 s, Sitzung im localStorage, Abfrage 1,8 s, Aktions-ID bei Wiederholung gleich
        │ POST /api/ayt/{create,join,avatar,preset,start,action,snapshot}
Server  tools/ayt-server.js (lokal, isoliert)  ──►  später Supabase Edge Function (gleiche Funktionen)
  └─ ayt-store.js  eine JSON-Datei je Raum, Sperre je Raum (wie select … for update)
  └─ ayt-room.js   Lobby, Token→Spieler, Fristen, Minispiel-Abgaben, öffentliche Sicht
        └─ play/js/game-state.js (Batch A Reducer, UNVERÄNDERT) + board-rules, economy, characters, battle, minigame-adapter
```

### Entscheidungen (umgesetzt, Owner-Freigabe teils offen)
1. **Regeln nur im Reducer.** `ayt-room.js` ruft ausschließlich `Game.apply` auf, auch für Fristen (`timeout`, `playerId: 'system'`) und Minispiel-Ergebnis (`minigame_result` im Namen des aktiven Spielers). Keine Regel wurde geändert.
2. **Identität:** Client sendet Token, nie `playerId` (`client_value_not_allowed`). Aktions-IDs sind je Mitglied eindeutig (`m2:<id>`), Wiederholung = `duplicate:true` ohne Wirkung. `expectedRevision` → `stale_revision`.
3. **Fristen (E3, vorläufig):** roll 45 s, buy 30 s, manage 60 s, minigame 30 s, battle_pick 30 s, battle 20 s (`DEFAULT_DEADLINES`). Ausgelöst bei jeder Anfrage (`tick`), wie 9.2. Frist neu nur bei neuer Phase/neuem Zug.
4. **Minispiel (E2, vorläufig):** jedes Handy sendet `minigame_submit {matchId, reactionMs | falseStart}`; Server rechnet `scoreReaction`. Alle abgegeben → sofort Ergebnis. Frist abgelaufen → vorhandene Abgaben zählen, fehlende `null`; niemand abgegeben → Reducer-`timeout` (Abbruch ohne Belohnung). Reaktionszeit misst das Handy (Vertrauensgrenze, für Party vertretbar).
5. **Öffentliche Sicht:** kein `seed`, `rng`, `applied`, `xpLedger`; gegnerische Duellwahl als `'hidden'`. `config` ist öffentlich (Preise sind ohnehin sichtbar). `legal` = `legalActions` für den Anfragenden.
6. **Feldzuordnung (E4, Vorschlag):** `ayt-board-map.js`: 16 Grundstücke = 8 Designs je zweimal, Feldname als Schild, Nicht-Grundstücke → Module `gate/duel/arcade/event/lounge`. Positionen: Rechteck 4×10 Felder, 6 m Abstand.
7. **Ausrüstungsstufen** des 3D-Labors haben keine Regel-Entsprechung → bleiben aus (equip 0).

## Tests (alle lokal, kein Gerät)
| Befehl | Ergebnis 17.12. |
| --- | --- |
| `node tools/test_ayt_multiplayer.js` | 11/11: Engine (Lobby, Zugrecht, Duplikate, Fristen bis Spielende, verdeckte Wahl, Minispiel voll/teilweise) + HTTP-Partien 2/4/8 Clients mit Doppelklicks (alle abgefangen), Abbruch + Fristen + Wiedereinstieg + Server-Neustart, Fehlerfälle |
| `node tools/test_ayt_browser.mjs 3 <dir>` | bestanden: 3 Browser-Kontexte (= 3 Handys), Lobby, Avatarwahl, Länge, komplette Partie per Klick, Neuladen mitten im Spiel, identischer Endstand, keine JS-Fehler (Headless Chromium) |
| `node tools/test_takeover.js` / `test_club_rules.js` / district `test_state.cjs` | 38/38, 8/8, ok |

Screenshots: `aal-you-ready/tools/ayt/screenshots/`.

## Lokal spielen (isoliert)
```
node tools/ayt-server.js                      # http://127.0.0.1:8787/play/ayt/
node tools/ayt-server.js --host 0.0.0.0       # Handys im eigenen WLAN: http://<Laptop-IP>:8787/play/ayt/
node tools/ayt-server.js --fast               # alle Fristen 3 s
```
Daten in `.ayt-data/` (gitignored). Keine Verbindung zu Supabase.

## WP01: 3D-Integration (17.12.2026, abgeschlossen bis auf Gerätetest)
**Ergebnis:** Die Handy-Seite `play/ayt/` zeigt das Spiel standardmäßig in 3D (`ayt-3d.js`), gespeist nur aus dem Server-Snapshot. Umschalter „2D“ oben rechts; fehlt WebGL oder scheitert das Laden, schaltet die Seite automatisch auf das 2D-Brett. `?view=2d` erzwingt 2D, `?tier=low|mid|high`, `?cull=0` schaltet die Sichtbarkeitssteuerung ab.

**Architektur**
- `ayt-3d.js` hat keinen eigenen Spielstand und keine Regeln. `render(snap)` vergleicht nur, was sich geändert hat: Grundstück (Besitzer, Stufe 0/1/2) -> `lot.setState`, Besitzerring auf der Feldplatte, Spielerfeld -> Laufweg Feld für Feld (ab 15 Feldern oder verstecktem Tab direkt gesetzt), aktiver Spieler -> Pfeil, Log-Ereignisse -> kurze Animation (Kauf/Ausbau/Level: Cheer, Gebühr: Hit_reaction, Sieger: Dance). Logischer Stand wird sofort übernommen, die Animation läuft hinterher.
- **Wiedereinstieg:** erste Darstellung setzt alle Figuren direkt auf ihr Feld und alle Gebäude auf ihre Stufe, nichts wird nachgespielt.
- **Ausstattung:** die 40-Felder-Regeln haben keine. Die Ausstattungsstufen der Clubmodelle bleiben auf 0. Keine erfundene Mechanik.
- **Wiederverwendet ohne Änderung:** `labs/js/dv3-kit, dv3-venues, dv3-venues2, dv3-ref, dv3-ref2, dv3-lots, dv3-camera, dv3-avatars` und `labs/assets/district-v3`. `git diff` gegen den Visual-Stand zeigt für `dv3-*` und die Assets keine Änderung. **Nicht** verwendet: `dv3-state.js` (Mock), `dv3-world.js` (12-Felder-Welt), `dv3-corners.js`, `dv3-play.js`. Den Plakatpreis liest `dv3-lots` aus `DV3State.LOTS`; `ayt-3d.js` füllt das mit den echten Preisen aus `board-rules.js`.
- **Welt:** Straßenring 80 x 80 m (Feldabstand 8 m, `ayt-board-map.js`), Gehwege, 40 Feldplatten mit Nummer und Name in **einem** Mesh mit einer Atlas-Textur, Besitzerringe ebenfalls ein Mesh (Vertexfarben).
- **Grundstücke:** 16 Grundstücke aus 8 Clubdesigns je zweimal. Alle Fassaden zeigen nach Süden oder Westen, zur Kamera. Süd- und Westseite stehen innen am Ring, Nord- und Ostseite außen. `placeLots` verteilt die Gebäude überlappungsfrei und ohne Straßenfläche. Größter Versatz Gebäude zu Feldplatte: 8,4 m auf der Südseite (fünf breite Clubs auf einer Seite). Der Besitzerring auf der Feldplatte macht die Zuordnung eindeutig.
- **Nicht-Grundstücke (TEMPORÄRE Platzhalter, ein Build):** Einlass als Torbogen, Duell als kleiner Ring, Minispiel als Container, Nachtpost als Kiosk, Lounge mit Bänken und Pflanzkübel. Stehen auf der den Gebäuden gegenüberliegenden Straßenseite.
- **Avatare:** 8 Regel-Avatare auf die 4 vorhandenen GLBs (je zweimal), Ringfarbe = Avatarfarbe. Ein `AssetContainer` je GLB, `instantiateModelsToScene` klont Skelett und Animation, Geometrie und Texturen werden geteilt.
- **Sichtbarkeit:** In „Folgen“ sind nur Grundstücke im Umkreis des Kameraziels aktiv (Radius aus Zoom), in „Übersicht“ alle. Messung siehe unten: Draw Calls sinken kaum, weil Babylon Unsichtbares ohnehin per Frustum aussortiert; der Effekt ist CPU-seitig (weniger Meshes in der Auswahl) und muss auf dem Gerät gemessen werden. Instancing: Feldplatten, Ringe, Platzhalter und Straßen sind zusammengeführte Meshes; die Clubs sind bereits je Material zusammengeführt (dv3-kit). Echte GPU-Instanzen lohnen erst für Requisiten, die vielfach gleich vorkommen.
- **Auflösung:** Pixelverhältnis auf 1,5 (mid/low) bzw. 2 (high) begrenzt.

**Abnahmetest** `BABYLON_NM=<node_modules mit babylonjs@7.54.3> node tools/test_ayt_3d.mjs 4 <bildordner>`: 4 getrennte Browser-Kontexte, Lobby, komplette Partie in 3D, Prüfpunkte (Start, nach Wiedereinstieg, Runden, Spielende) vergleichen die 3D-Szene jedes Handys mit dem Serverzustand, Neuladen von Handy 2 in Runde 3, Kauf/Ausbau/Gebühr/Spielende, Messwerte. Babylon wird im Test aus dem lokalen npm-Paket geliefert (CDN in der Testumgebung gesperrt). Die Testhandys lösen Knöpfe über deren Klick-Handler aus; Playwright-Klicks kosten unter Software-WebGL rund 2 s und ließen die Fristen ablaufen. Testfristen 15 s.

**Ergebnis Abnahmelauf 17.12.2026** (`aal-you-ready/tools/ayt/wp01-test-log.txt`, Headless Chromium + SwiftShader, Stufe low, kein Gerät):

| Kriterium | Ergebnis |
| --- | --- |
| 40 Felder eindeutig zugeordnet | ja: 40 Platten, 16 Grundstücke (8 Designs je 2x), 24 Platzhalter; keine Überlappung, nichts auf der Straße |
| 4 getrennte Clients spielen komplett in 3D | ja: 147 Aktionen, 10 Runden, 926 s (Testfristen 15 s, 20 Fristabläufe) |
| alle Clients zeigen den Serverstand | ja: 6 Prüfpunkte (Start, nach Wiedereinstieg, Runde 3/6/9, Ende), Besitzer, Stufe, Spielerfeld, aktiver Spieler je Handy == Server |
| Kaufen / Ausbauen / Gebühren / Spielende | 10 / 16 / 1 / ja, Endstand auf allen Handys identisch |
| Wiedereinstieg | Handy 2 lädt in Runde 3 neu, Szene aus dem Serverstand rekonstruiert, nächster Prüfpunkt grün |
| JS-Fehler | keine |
| Regression | Clubregeln 8/8, Batch A 38/38, Mehrspieler 11/11, Batch B 8/14/5, District `test_state` und `test_reference` ok, Syntax aller `dv3-*`/`ayt-*` ok |

**Messwerte (Zählwerte headless; FPS unter Software-Rendering nicht aussagekräftig):**

| Ansicht | Draw Calls | aktive Meshes | aktive Dreiecke | Auswahl aktiver Meshes |
| --- | --- | --- | --- | --- |
| Start, Folgen | 122 | 126 | 115k | 3,6 ms |
| Spielende, Folgen, Sichtbarkeit an (9 von 16 Grundstücken aktiv) | 220 | 223 | 165k | 3,0 ms |
| Spielende, Folgen, Sichtbarkeit aus | 219 | 222 | 163k | 2,4 ms |
| Spielende, Übersicht | 379 | 383 | 246k | 7,3 ms |

Szene gesamt: 1.550 Meshes, 341 Materialien, 218 Texturen. Ladezeit Welt + 16 Clubs headless 3,5 s (Kit 0,3 s, Clubs 3,0 s), bis alle 4 Szenen bereit 17 s inklusive Lobby.
**Befund Sichtbarkeit:** kein messbarer Gewinn headless. Draw Calls bleiben gleich, weil Frustum-Culling Unsichtbares ohnehin aussortiert; die Mesh-Auswahl ist im Rauschen. Teuer ist die **Übersicht** (alle Clubs ausgebaut: 379 Draw Calls, 246k Dreiecke). Hebel für WP02 nach Gerätemessung: Übersicht mit vereinfachten Clubs (nur Stufe ohne Requisiten), Schatten auf mid aus (ist es bereits), Materialien der 16 Clubs teilen (341 Materialien).

Screenshots: `aal-you-ready/tools/ayt/screenshots/wp01-*.jpg` (Start, Mitte Folgen/Übersicht, Ende Folgen/Übersicht).

## WP03: Isolierter Multiplayer-Teststand (17.12.2026, vorbereitet, nicht deployt)
Ziel: dauerhaft erreichbare, isolierte Umgebung für 2 bis 8 echte Handys. Unterlagen: `deploy/ayt-test/` (`README.md` Deployment und Owner-Schritte, `HOSTING_ENTSCHEIDUNG.md` Optionen und Sicherheit, `TESTABLAUF_4_HANDYS.md`).
- **Empfehlung:** eigener Cloudflare-Worker `afterhours-test` + SQLite-Durable-Object je Raum (Free-Tarif). `ayt-room.js` und Reducer unverändert, nur die Ablage ist getauscht. Freigabe und Cloudflare-Zugang stehen aus.
- **Neu:** `play/ayt/ayt-api.js` (gemeinsame API-Schicht für Node-Server und Durable Object: Eingabeprüfung, Aktionsfelder-Whitelist, Rate-Limit je Token, Einladungsschlüssel für die Raumanlage), `ayt-perf.js` (bindet das bestehende `dv3-perf.js`-Panel mit `?perf=1` an, ohne es zu ändern, ergänzt Netz- und Spielstand), `ayt-store.js` (Raumlimit, Aufräumen), `tools/ayt-server.js` auf `createApi` umgestellt (Signatur gleich), `ayt-app.js`/`ayt-net.js` (Schlüssel aus `?key=`, Fehlertexte, Adresse bleibt sauber).
- **Tests (lokal/headless, keine Geräte):** `test_ayt_hardening.js` 12/12 Node, 11/11 gegen `wrangler dev`; `test_ayt_multiplayer.js` 11/11; `test_ayt_hosted_browser.mjs` mit 4 Handys bestanden (inkl. Neuladen); Regeln 8/8, `test_takeover` 38/38.
- **Offen:** Owner-Freigabe Hosting, Cloudflare-Zugang, echter Gerätetest, WAF-Regel gegen Code-Raten, Host-Wechsel/Rauswerfen fehlen, `reactionMs` vom Client gemessen.

## WP05 (Start): Tap-Rennen als zweites Minispiel (18.12.2026)
Minispiele wechseln je Partie abwechselnd (Reaktionsrunde, Tap-Rennen, …), Auswahl in `game-state.js` über `minigameSeq`. Tap-Rennen: Client zählt 10 s, sendet `taps`; Server: ganze Zahl 0..1000, Wertung 0 bei mehr als 12/s, Abgabe nicht früher als `deadlines.tapMinMs` (Standard 7000 ms) nach Phasenstart. Tests in `tools/test_ayt_tap.js`; lokale Test-Server setzen `tapMinMs: 0`. Offen: Air-Hockey, Gruppenspiel, Gerätetest, Anti-Cheat bleibt Vertrauensgrenze.

## Offene Aufgaben in Reihenfolge (für Sonnet)
1. ~~3D-Ansicht an den Snapshot hängen~~ erledigt in WP01 (siehe oben). Rest daraus: echter Gerätetest (FPS, Speicher, Ladezeit auf iPhone und Android im WLAN über `--host 0.0.0.0`), Ladezeit verkürzen (Clubs bauen dauert headless 3 bis 4 s), Ringmitte gestalten (WP02, nicht WP01). Ursprüngliche Planung zur Einordnung: Neues Modul `play/ayt/ayt-3d.js`, geladen per `?view=3d`, 2D-Brett bleibt Standard/Rückfall.
   - Welt: `dv3-world.js` ist fest auf 12 Felder/Ringstraße (bounds, `FIELDS`) verdrahtet. Nicht umbauen, sondern eine zweite Weltfunktion `createWorld40(scene, kit, shadow)` neben `createWorld` anlegen, die aus `AytBoardMap.FIELDS` (x, z, yaw, outward) Straße/Gehweg legt.
   - Grundstücke: `DV.buildLots` iteriert `world.fields` mit `f.lot = {c, front, yaw}` und liest `DV3State.LOTS[f.id].plot` für das Preisschild. Für 40 Felder `world.fields` aus der Map erzeugen und `DV3State.LOTS` vorher durch ein Objekt aus `Board.FIELDS` (Preis) ersetzen oder `plotBoard` den Preis direkt übergeben. Schildtext = Feldname (`f.name`) statt `V[venue].name`.
   - Zustand: je Snapshot `lot.setState({stage: sites[id].tier, equip: 0, owner, ownerColor})`, Avatare auf `players[pid].pos` (Feldindex). Laufweg Feld für Feld wie `dv3-play.js` (`spot()`), nie teleportieren.
   - Leistung: nur Grundstücke des Bezirks des aktiven Spielers aktiv (`root.setEnabled`), Rest ausgeblendet; vorher Ziel 30 FPS auf echtem Gerät prüfen. 16 Lots statt 8.
   - Avatare: 8 Regel-Avatare (nova…pepe) auf 4 GLBs abbilden (je 2, unterschiedliche Ringfarbe = `Chars.avatar(id).color`).
2. **Module Nachtpost und Lounge** (`dv3-corners.js` hat gate/duel/event/arcade). `event` als Nachtpost wiederverwenden; Lounge neu klein (Sofas aus dem Kit).
3. **Supabase-Port** erst nach Backup (WP01) und Freigabe. Vorschlag, nicht angewendet:
   ```sql
   create table public.ayt_rooms (code text primary key check (code ~ '^[A-Z0-9]{6}$'), room jsonb not null, updated_at timestamptz not null default now());
   alter table public.ayt_rooms enable row level security;  -- keine Policies, kein Grant an anon/authenticated
   ```
   Edge Function `ayt` (Deno): lädt `ayt-room.js` + `play/js/*.js` (UMD, als Skript evaluieren oder als ESM-Bundle bauen), je Anfrage `select room from ayt_rooms where code=$1 for update` in einer Transaktion (service role, nur in der Function), Funktion aus `tools/ayt-server.js` `api` 1:1, speichern, `commit`. Client: `?api=https://<projekt>.supabase.co/functions/v1/ayt/` (Pfad `…/ayt/<fn>`). Nichts an `party_*` ändern.
4. Owner-Entscheidungen E2 bis E5 (siehe Integrationsplan-Dokument) einholen; Werte sind in `DEFAULT_DEADLINES` und `finishMinigame`/`tick` zentral.
5. Gerätetest mit echten Handys im WLAN über `--host 0.0.0.0` (keine Produktion nötig).
6. Vor Merge: `.assetsignore` für `tools/`, `play/labs/` prüfen; `play/index.html` (9.2) bleibt byteidentisch (geprüft: unverändert in diesem Branch).

## Bekannte Grenzen
- Kein echtes Gerät, keine Mobilfunk-/WLAN-Latenz getestet. Browsertest headless.
- `seen`-Liste (Aktions-IDs) wächst je Partie (einige hundert Einträge, unkritisch).
- Raum-Aufräumen: im Teststand nach 24 h Inaktivität (WP03), im lokalen Server über `roomTtlMs`.
- Wer „Verlassen" drückt, kann nicht als dieselbe Person zurück (Token weg); Fristen spielen für ihn weiter.
- Host-Wechsel gibt es nicht; ist für Start/Länge nur in der Lobby nötig.
