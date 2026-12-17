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

## Offene Aufgaben in Reihenfolge (für Sonnet)
1. **3D-Ansicht an den Snapshot hängen** (größter Brocken). Neues Modul `play/ayt/ayt-3d.js`, geladen per `?view=3d`, 2D-Brett bleibt Standard/Rückfall.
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
- Raum-Aufräumen (alte Räume löschen) fehlt.
- Wer „Verlassen" drückt, kann nicht als dieselbe Person zurück (Token weg); Fristen spielen für ihn weiter.
- Host-Wechsel gibt es nicht; ist für Start/Länge nur in der Lobby nötig.
