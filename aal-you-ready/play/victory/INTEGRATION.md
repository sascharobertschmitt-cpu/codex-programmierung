# Siegerzeremonie: Integration

> **Überholt (28.12.2026), nicht einbauen.** Diese Fassung kennt den Stand ab V50 nicht (Punktewertung, Teams, echte Figuren). Die gültige Siegerzeremonie liegt im privaten Spiel-Repository. Hier bleibt nur das Bühnenbild als Vorlage.

Eigenständiges Modul, Ordner `play/victory/`. Babylon.js 7.54.3 wie im Spiel, kein Bundler, keine weitere Laufzeitbibliothek. **Nicht in das Spiel eingehängt**, `ayt-app.js`, Server, Regeln und `play/index.html` sind unverändert.

## 1. Teststand

Statischen Server auf `aal-you-ready/play/` richten (z. B. `npx serve aal-you-ready/play`) und `/victory/` öffnen.

| Parameter | Werte |
|---|---|
| `players` | 2, 3, 4, 8 (Bot-Partien des echten Reducers, `fixtures/`) |
| `tier` | `high` (TV/PC), `mid` (Handy-Standard), `low` |
| `t` | Standbild bei Sekunde t |
| `motion=0` | reduzierte Bewegung |
| `ui=0` | Testleiste aus |
| `lib=/pfad/` | Babylon lokal statt CDN |

Bedienung: Klick/Tippen, Leertaste, Enter oder Pfeil rechts springt zum nächsten Kapitel. `Esc`, `S` oder „Überspringen“ führt direkt in den Endscreen.

## 2. Einbau in `play/ayt/`

**a) Skripte** nach `characters.js` laden (Babylon lädt `ayt-3d.js` bereits, sonst vorher laden), dazu `victory.css`:

```html
<link rel="stylesheet" href="../victory/victory.css">
<script src="../victory/js/vc-data.js"></script>      <script src="../victory/js/vc-timeline.js"></script>
<script src="../victory/js/vc-geo.js"></script>       <script src="../victory/js/vc-materials.js"></script>
<script src="../victory/js/vc-stage.js"></script>     <script src="../victory/js/vc-characters.js"></script>
<script src="../victory/js/vc-crowd.js"></script>     <script src="../victory/js/vc-fx.js"></script>
<script src="../victory/js/vc-led.js"></script>       <script src="../victory/js/vc-ui.js"></script>
<script src="../victory/js/victory-ceremony.js"></script>
```

Ab Spielbeginn gebraucht werden `vc-data.js` und `js/game-state.js` (für `standings`). `game-state.js` setzt `battle.js` und `minigame-adapter.js` voraus. Alle drei lädt `ayt/index.html` heute nicht, also nach `characters.js` ergänzen. Der Rest kann erst in der letzten Runde nachgeladen werden, nur in dieser Reihenfolge und nach Babylon.

**b) Verlauf mitschreiben.** `result` enthält nur den Endstand. Punkteentwicklung, Minispielsiege und Auszeichnungen brauchen einen Recorder, der jeden Snapshot sieht:

```js
const recorder = VCData.createRecorder({ standings: TakeoverGame.standings });   
net.on(s => { if (s && s.game) recorder.observe(s.game); });
```

Der Server schickt nur die letzten 30 Log-Einträge. Fehlen Einträge (Wiedereinstieg, lange offline), setzt der Recorder `gapless: false`. Dann zeigt die Tafel bei Minispielen „–“ und es gibt **keine** Auszeichnungen, statt falsche Zahlen zu nennen. Dauerhaft sauber wäre ein kleiner Zählerblock im Server-Snapshot (Reducer-Änderung, Owner-Entscheidung).

**c) Starten**, wenn `game.phase === 'finished'`:

```js
let show = null;
async function ceremony(game) {
  if (show) return; show = 'lädt';
  // Spielszene vorher anhalten oder freigeben: zwei WebGL-Szenen parallel sind auf Handys nicht vorgesehen
  const data = VCData.build(game, recorder.export(), { avatar: id => TakeoverCharacters.avatar(id), appearance: characterStudioConfigs });
  show = await VictoryCeremony.create({
    host: document.getElementById('victory'),      // leeres <div> direkt im <body>
    base: '../victory/', data, tier: isTv ? 'high' : 'mid',
    reducedMotion: matchMedia('(prefers-reduced-motion:reduce)').matches,
    onNext: startNextMatch, onExit: backToLobby, onCue: (name, t) => sound.play(name),
  });
  show.play();
}
```

Schlägt `create` fehl (kein WebGL, Netz), das bisherige 2D-Endpanel stehen lassen. `dispose()` räumt Szene, Engine, Canvas, DOM und Tasten auf.

**d) Offener Punkt „Nächste Partie“:** `onNext` meldet nur den Klick. `ayt-room.js` kennt keine Revanche mit denselben Personen. Bis der Server das kann, sollte der Knopf in eine neue Lobby führen.

## 3. Daten: verbindlich aus der Spiellogik

`VCData.build` liest Reihenfolge, Sieger, Vermögen und Bargeld aus `game.result` und sortiert nichts. Widerspricht sich etwas (z. B. `winnerId` ist nicht Platz 1), wird ein Fehler geworfen. Grundstückswert = `netWorth − cash`. Die Zwischenstände rechnet `Game.standings`, nicht die Zeremonie. Auszeichnungen zählen nur Ereignisse und ändern keine Platzierung.

## 4. Echte Charaktere: `characterProvider`

Die Testfiguren kommen aus `VCChars.testProvider`. Character Studio und Animation Studio liefern stattdessen:

```js
characterProvider: {
  async load({ scene, player, config, lod }) {   // config = appearance[player.id], lod = 'avatar' | 'mobile' | 'mobile.lite'
    return { root, nodes, clips, meshes, skeletons, light };
  }
}
```

| Feld | Bedeutung |
|---|---|
| `root` | TransformNode, Füße auf y = 0, Blick nach +z, Maßstab Meter |
| `nodes` | Knochenname → TransformNode. Pflicht: Namen in `VCChars.BONES` (gemeinsames 69-Knochen-Skelett) |
| `clips` | Name → AnimationGroup, gestoppt, 60 fps. Pflicht: `Idle`, `Dance` |
| `meshes` | alle Meshes, eigenes Material je Figur (die Lichtregie dimmt je Figur) |
| `light` | optional, Belichtungsausgleich nach Hautton, 1 = neutral |

Jubel: Armposen liegen als kleine Funktionen in `STYLES`, die Zuordnung je Avatar in `PERSONA` (`[Sieg, Platzierung]`). Fertige Clips des Animation Studios ersetzen `Dance` im `clips`-Objekt oder bekommen in `actors()` (`victory-ceremony.js`) einen eigenen Eintrag. Der Bodenkontakt wird nach jeder Pose neu berechnet und gilt damit auch für neue Clips.

## 5. API

`create(options)` → `{ play, pause, seek(t), skip, nextChapter, stats, dispose, timeline, time, playing }`

Cues für Ton: `open`, `place-8` … `place-2`, `place-1` (gleichzeitig mit `winner`), `blackout`, `winner`, `results`, `end`, `skip`, `next`. **Ton ist nicht enthalten.**

## 6. Ablauf

Jedes Bild ist eine Funktion der Zeit. Überspringen, Zurückspulen und Videorendern nutzen denselben Weg (`seek`).

| Kapitel | Inhalt |
|---|---|
| Übergang | Stahllamellen schließen das Spielbild und öffnen auf die Bühne |
| Kamerafahrt | über das Publikum zur Bühne, LED-Wand startet |
| Platzierungen | letzter Platz zuerst, Podest fährt aus dem Boden; ab Platz 4 kürzer |
| Sieg | Blackout, Lichtschlag, Kaltfunken, Folienkonfetti, Publikum, Gegenschuss, Totale |
| Ergebnis | Vermögensverlauf Runde für Runde, dann Endstand |
| Endscreen | Auszeichnungen, Rangliste, „Nächste Partie“ |

Bis zum Endscreen: 23 s (2 Spieler), 27 s (4), 31 s (8).

## 7. Abhängigkeiten

Figuren aus `../assets/avatars/`, Klinker/Beton/Wellblech aus `../labs/assets/district-v3/textures/` (über `paths` umstellbar). Wer `labs/` vom Deployment ausschließt, muss diese Texturen mitnehmen. Schriften: Bebas Neue und Inter, OFL 1.1, Lizenztexte in `fonts/`.
