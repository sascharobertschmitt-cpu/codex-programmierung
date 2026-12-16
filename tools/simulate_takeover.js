// Reproduzierbare Simulation fuer AFTERHOURS.  node tools/simulate_takeover.js [--games N] [--duels N] [--md datei]
// Gleiche Parameter => gleiche Ausgabe (fester Seed). Alle Werte stammen von synthetischen Bots, keine Spielerdaten.
const fs = require('fs'), path = require('path');
const J = path.join(__dirname, '../aal-you-ready/play/js/');
const Rng = require(J + 'rng.js'), Chars = require(J + 'characters.js'), Battle = require(J + 'battle.js'), Eco = require(J + 'economy.js');
const Board = require(J + 'board-rules.js'), G = require(J + 'game-state.js'), Bots = require(J + 'bots.js');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const GAMES = +arg('games', 400), DUELS = +arg('duels', 10000), MD = arg('md', null), SEATGAMES = +arg('seatgames', 1000);
const out = [];
const P = s => out.push(s);
const pct = x => (x * 100).toFixed(1) + ' %';
const mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);

P('# AFTERHOURS – Simulationsbericht (Batch A)');
P('');
P(`Erzeugt von \`node tools/simulate_takeover.js --games ${GAMES} --duels ${DUELS}\`. Deterministisch (fester Seed). Alle Zahlen sind PROVISORISCHE Testwerte mit synthetischen Bots (Strategien balanced/aggressive/cautious/random im Wechsel) – kein Beleg für Fairness mit echten Spielern.`);
P('');

// ---------- 1. Spielsimulation ----------
P('## 1. Gesamtspiel (Bots, gemischte Strategien)');
P('');
P('Hinweis: Die Spalte „Sieganteil Sitz 1“ ist hier durch die wechselnden Strategien verzerrt (siehe 1b für die saubere Sitzmessung).');
P('');
P('| Spieler | Preset | Spiele | Ø Aktionen | Sieganteil Sitz 1 (fair = 1/n) | Ø Level | Level-5-Anteil | Gnadenfrist-Fälle je Spiel | Grundstücke verkauft | davon Club | Ø Vermögen Sieger / Letzter');
P('|---|---|---|---|---|---|---|---|---|---|---|');
const policyCycle = ['balanced', 'aggressive', 'cautious', 'random'];
const winsByPolicy = {};
for (const n of [2, 4, 8]) for (const preset of ['short', 'standard']) {
  let acts = [], seat1 = 0, lv = [], l5 = 0, players = 0, grace = 0, owned = [], clubs = [], wl = [];
  const games = Math.max(40, Math.round(GAMES / (n / 2)));
  for (let g = 0; g < games; g++) {
    const r = Bots.playGame({ seed: `sim|${n}|${preset}|${g}`, players: n, preset, policies: policyCycle, inPlace: true, onEvent: e => { if (e.type === 'fee' && e.shortfall > 0) grace++; } });
    const s = r.state; acts.push(r.actions);
    if (r.rejected.length) throw new Error('Bot-Aktion abgelehnt: ' + JSON.stringify(r.rejected[0]));
    const w = s.result.winnerId; if (w === s.order[0]) seat1++;
    const idx = Object.keys(s.players).indexOf(w); const pol = policyCycle[idx % 4];
    winsByPolicy[pol] = (winsByPolicy[pol] || 0) + 1;
    Object.values(s.players).forEach(p => { lv.push(p.level); if (p.level === 5) l5++; players++; });
    const sites = Object.values(s.sites); owned.push(sites.filter(x => x.owner).length / sites.length); clubs.push(sites.filter(x => x.tier === 2).length / sites.length);
    wl.push([s.result.table[0].netWorth, s.result.table[n - 1].netWorth]);
  }
  P(`| ${n} | ${preset} (${G.ROUND_PRESETS[preset]} R.) | ${games} | ${mean(acts).toFixed(0)} | ${pct(seat1 / games)} (${pct(1 / n)}) | ${mean(lv).toFixed(2)} | ${pct(l5 / players)} | ${(grace / games).toFixed(2)} | ${pct(mean(owned))} | ${pct(mean(clubs))} | ${mean(wl.map(x => x[0])).toFixed(0)} / ${mean(wl.map(x => x[1])).toFixed(0)} |`);
}
P('');
P('Siege nach Bot-Strategie (alle Läufe): ' + Object.keys(winsByPolicy).map(k => `${k} ${winsByPolicy[k]}`).join(', ') + '.');
P('');

// ---------- 1b. Sitzfairness ----------
P('## 1b. Sitzfairness (alle Bots „balanced“, ' + SEATGAMES + ' Spiele je Zeile, Sieganteil je Sitzplatz in Zugreihenfolge)');
P('');
P('Ausgleich: Sitz k erhält Startgeld-Zuschlag k × 80 × Spielerzahl/4 × min(Runden,20)/20. Ohne Ausgleich (Messung beim Entwickeln, standard): 8 Spieler Sitz 1 ≈ 21 %, Sitz 8 ≈ 6 %.');
P('');
P('| Spieler | Preset | Sieganteil Sitz 1 … n | fair |'); P('|---|---|---|---|');
for (const n of [2, 4, 8]) for (const preset of ['short', 'standard']) {
  const w = Array(n).fill(0);
  for (let g = 0; g < SEATGAMES; g++) {
    const s = Bots.playGame({ seed: `seat|${n}|${preset}|${g}`, players: n, preset, policies: ['balanced'], inPlace: true }).state;
    w[s.order.indexOf(s.result.winnerId)]++;
  }
  P(`| ${n} | ${preset} | ${w.map(x => (x / SEATGAMES * 100).toFixed(1)).join(' / ')} % | ${(100 / n).toFixed(1)} % |`);
}
P('');

// ---------- 2. Duelle ----------
P('## 2. Duell-Fairness auf gleichem Level (' + DUELS + ' Duelle je Paar und Magie-Einstellung)');
P('');
P('Erwartungswert Gewinnquote des Herausforderers (Unentschieden = ½). Ziel 45–55 %.');
P('');
function pairRate(A, B, magic, up) {
  const rng = Rng.fromSeed(`duel|${A.id}|${B.id}|${magic}`); let w = 0, d = 0;
  for (let k = 0; k < DUELS; k++) {
    const r = Battle.runDuel(rng, Battle.fighter('a', A, up || {}, magic), Battle.fighter('b', B, {}, magic));
    if (r.winner === 'a') w++; else if (!r.winner) d++;
  }
  return { rate: (w + d / 2) / DUELS, draw: d / DUELS };
}
let worst = { lo: 1, hi: 0 };
const rows = [];
for (const magic of [false, true]) {
  let lo = 1, hi = 0, lopair = '', hipair = '', draws = [];
  for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) {
    const A = Chars.AVATARS[i], B = Chars.AVATARS[j], r = pairRate(A, B, magic);
    draws.push(r.draw);
    if (r.rate < lo) { lo = r.rate; lopair = A.id + ' vs ' + B.id; }
    if (r.rate > hi) { hi = r.rate; hipair = A.id + ' vs ' + B.id; }
  }
  rows.push(`| ${magic ? 'mit Magie' : 'ohne Magie'} | 28 | ${pct(lo)} (${lopair}) | ${pct(hi)} (${hipair}) | ${pct(mean(draws))} |`);
}
P('| Einstellung | Paare | niedrigste Quote | höchste Quote | Ø Unentschieden |'); P('|---|---|---|---|---|'); rows.forEach(r => P(r));
P('');

// ---------- 3. Effekt-Wirkung ----------
P('## 3. Wirkung einzelner Effekte (Spiegelduell gegen Neutral, ' + (DUELS * 6) + ' Duelle)');
P('');
const flat = { resist: 60, clarity: 60, stamina: 60, cognition: 60, shield: 60 };
function impact(magic, deficit) {
  const rng = Rng.fromSeed('eff|' + JSON.stringify([magic, deficit])); let w = 0, d = 0; const N = DUELS * 6;
  for (let k = 0; k < N; k++) {
    const r = Battle.runDuel(rng, { id: 'a', stats: flat, magic, deficit, useMagic: !!magic }, { id: 'b', stats: flat, magic: null, deficit: null, useMagic: false });
    if (r.winner === 'a') w++; else if (!r.winner) d++;
  }
  return ((w + d / 2) / N - 0.5) * 100;
}
P('| Effekt | Parameter | Wirkung auf Gewinnquote |'); P('|---|---|---|');
const seen = new Set();
Chars.AVATARS.forEach(a => {
  [['Magie', a.magic, c => impact(c, null)], ['Defizit', a.deficit, c => impact(null, c)]].forEach(([k, e, f]) => {
    const key = JSON.stringify(e); if (seen.has(key)) return; seen.add(key);
    const v = f(e); P(`| ${k}: ${Chars.describeEffect(e)} | ${key} | ${v >= 0 ? '+' : ''}${v.toFixed(1)} Pkt. |`);
  });
});
P('');

// ---------- 4. Level-Vorteil ----------
P('## 4. Level-Vorteil (gleicher Avatar „zed“, Herausforderer mit verteilten Level-Punkten, ohne Magie)');
P('');
P('| Level (Punkte) | Verteilung | Gewinnquote |'); P('|---|---|---|');
const zed = Chars.avatar('zed');
[['2 (+6)', { resist: 6 }, 'breit gestreut'], ['2 (+6)', { resist: 2, clarity: 2, stamina: 2 }, 'gestreut'], ['3 (+12)', { resist: 6, clarity: 6 }, 'fokussiert'],
  ['5 (+24)', { resist: 8, clarity: 8, stamina: 8 }, 'fokussiert (Maximum, 3×+8)'], ['5 (+24)', { resist: 5, clarity: 5, stamina: 5, cognition: 5, shield: 4 }, 'gleichmäßig']].forEach(([l, up, d]) => {
  P(`| ${l} | ${d} | ${pct(pairRate(zed, zed, false, up).rate)} |`);
});
P('');
P('„Bounded“-Kriterium der Tests: Maximum-Vorsprung bleibt unter 80 %.');
P('');

const text = out.join('\n');
console.log(text);
if (MD) fs.writeFileSync(MD, text + '\n');
