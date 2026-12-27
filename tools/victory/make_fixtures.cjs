/* Erzeugt Testpartien für die Siegerzeremonie mit dem ECHTEN Reducer (game-state.js) und den vorhandenen Bots.
 * Aufruf: node tools/victory/make_fixtures.cjs  ->  play/victory/fixtures/game-<n>.json (Endzustand + Recorder-Export) */
const fs = require('fs'), path = require('path');
const P = path.join(__dirname, '../../aal-you-ready/play'), Game = require(P + '/js/game-state.js'), Bots = require(P + '/js/bots.js'), Data = require(P + '/victory/js/vc-data.js');
const CAST = [['Jule', 'nova'], ['Matteo', 'rico'], ['Aylin', 'mimi'], ['Bruno', 'bruno'], ['Kaan', 'zed'], ['Lotta', 'lotta'], ['Henrik', 'kuro'], ['Maximiliane-Sophie', 'pepe']];
function play(n, seed, rounds) {
  const rec = Data.createRecorder({ standings: Game.standings }), orig = Game.apply;
  // Recorder hängt am Reducer-Ergebnis, genau wie später am Server-Snapshot
  Game.apply = (s, a) => { const r = orig(s, a); if (r.ok) rec.observe(r.state); return r; };
  let g; try { g = Bots.playGame({ seed, rounds, players: CAST.slice(0, n).map(c => ({ name: c[0], avatarId: c[1] })), policies: ['balanced', 'aggressive', 'cautious', 'balanced'].filter(k => Bots.POLICIES[k]), skills: [280, 320, 260, 300, 340, 270, 310, 290] }).state; } finally { Game.apply = orig; }
  // Auslieferungsform = öffentliche Sicht (ayt-room publicGame): kein seed, rng, applied, xpLedger
  const game = { boardId: g.boardId, revision: g.revision, rounds: g.rounds, round: g.round, order: g.order, phase: g.phase, players: g.players, sites: g.sites, result: g.result, config: g.config };
  return { note: 'Testpartie: Bots mit echtem Reducer, keine reale Partie', seed, game, record: rec.export() };
}
module.exports = { play, CAST };
if (require.main === module) for (const [n, seed, rounds] of [[2, 'ceremony-2', 20], [3, 'ceremony-3', 20], [4, 'ceremony-4', 20], [8, 'ceremony-8', 12]]) {
  const f = play(n, seed, rounds); fs.writeFileSync(`${P}/victory/fixtures/game-${n}.json`, JSON.stringify(f));
  console.log(n, 'Spieler:', f.game.result.table.map(r => `${r.rank}.${f.game.players[r.playerId].name} ${r.netWorth}`).join('  '), '| Rundenstände', f.record.frames.length, 'lückenlos', f.record.gapless);
}
