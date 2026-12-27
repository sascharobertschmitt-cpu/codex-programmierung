/* node tools/victory/test_victory_data.cjs — Ergebnisse kommen unverändert aus dem Reducer */
const assert = require('assert'), P = require('path').join(__dirname, '../../aal-you-ready/play');
const Game = require(P + '/js/game-state.js'), Eco = require(P + '/js/economy.js'), Data = require(P + '/victory/js/vc-data.js'), TL = require(P + '/victory/js/vc-timeline.js'), { play } = require('./make_fixtures.cjs');
let n = 0; const ok = (name, f) => { f(); n++; console.log('ok', name); };
ok('60 Partien (2..8 Spieler): Sieger, Reihenfolge, Vermögen, Bargeld identisch mit Game.standings', () => {
  for (let i = 0; i < 60; i++) {
    const k = 2 + i % 7, f = play(k, 'v' + i, 6), vm = Data.build(f.game, f.record), st = Game.standings(f.game);
    assert.equal(vm.winnerId, f.game.result.winnerId);
    assert.deepEqual(vm.players.map(p => [p.id, p.rank, p.netWorth, p.cash]), st.map(r => [r.playerId, r.rank, r.netWorth, r.cash]));
    vm.players.forEach(p => { let v = 0; for (const s in f.game.sites) if (f.game.sites[s].owner === p.id) v += Eco.investedValue(f.game.config, s, f.game.sites[s].tier); assert.equal(p.property, v, 'Grundstückswert'); });
    assert.deepEqual(vm.frames[vm.frames.length - 1].rows.map(r => r.netWorth), st.map(r => r.netWorth));
    assert.ok(f.record.gapless); assert.equal(vm.frames.length, 7, 'Start + 6 Runden');
  }
});
ok('Recorder: Log-Ausschnitt (30 Einträge) mit Überlappung zählt gleich wie volles Log', () => {
  const a = Data.createRecorder({ standings: Game.standings }), b = Data.createRecorder({ standings: Game.standings }), Bots = require(P + '/js/bots.js'), o = Game.apply;
  Game.apply = (s, x) => { const r = o(s, x); if (r.ok) { a.observe(r.state); b.observe(Object.assign({}, r.state, { log: r.state.log.slice(-30) })); } return r; };
  Bots.playGame({ seed: 'z', rounds: 8, players: 4 }); Game.apply = o; assert.deepEqual(a.export(), b.export());
});
ok('Lücke im Log wird erkannt, dann keine Auszeichnungen und keine Zähler statt falscher Werte', () => {
  const f = play(4, 'gap', 6), r = Data.createRecorder({ standings: Game.standings }); r.observe(Object.assign({}, f.game, { log: [{ rev: f.game.revision, type: 'x', text: '' }] }));
  const vm = Data.build(f.game, r.export()); assert.equal(r.export().gapless, false); assert.equal(vm.awards.length, 0); assert.equal(vm.players[0].minigameWins, null);
});
ok('ohne Recorder: Zeremonie möglich, nur Endstand', () => { const f = play(3, 'q', 4), vm = Data.build(f.game, null); assert.equal(vm.hasHistory, false); assert.equal(vm.frames.length, 1); });
ok('unfertiges oder widersprüchliches Ergebnis wird abgelehnt', () => {
  const f = play(2, 'e', 3); assert.throws(() => Data.build(Object.assign({}, f.game, { phase: 'roll' })));
  const bad = JSON.parse(JSON.stringify(f.game)); bad.result.winnerId = bad.result.table[1].playerId; assert.throws(() => Data.build(bad));
});
ok('Podestplan 2..8: genau n Plätze, keine Überlappung, Platz 1 am höchsten', () => {
  for (let k = 2; k <= 8; k++) { const l = Object.values(TL.layout(k)); assert.equal(l.length, k);
    l.forEach((a, i) => { assert.ok(Math.abs(a.x) + a.r < 7.9); if (a.rank > 1) assert.ok(a.h < TL.layout(k)[1].h); l.slice(i + 1).forEach(b => assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > a.r + b.r + .1, k + ': ' + a.rank + '/' + b.rank)); }); }
});
ok('Timeline: Kapitel aufsteigend, Show bis Endscreen höchstens 32 s', () => {
  for (let k = 2; k <= 8; k++) { const t = TL.build(k); t.chapters.reduce((a, c) => { assert.ok(c.at >= a); return c.at; }, 0); assert.ok(t.end <= 32, k + ': ' + t.end); console.log('   ', k, 'Spieler', t.end.toFixed(1), 's bis Endscreen'); }
});
console.log(n + '/' + n + ' bestanden');
