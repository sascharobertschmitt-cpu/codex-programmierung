// Pure-logic tests for the AFTERHOURS minigame adapter and the three original minigames. Run: node tools/test_ah3d_minigames.js
const assert = require('assert'); const MG = require('../aal-you-ready/play/labs/js/ah3d-minigames.js');
let n = 0; const t = (name, fn) => { try { fn(); n++; console.log('PASS', name); } catch (e) { console.log('FAIL', name, '\n   ', e.message); process.exitCode = 1; } };
const run = (a, id, dt = 1 / 30, maxT = 200) => { let s = 'running', el = 0; while (s === 'running' && el < maxT) { s = a.tick(id, dt); el += dt; } return s; };

t('tap-race: bots+player finish with valid ranking and exactly one reward', () => {
  const a = new MG.Adapter({ seed: 5 }); const id = a.start('tap-race', ['p1', 'p2'], { bots: ['b1', 'b2'] }); let k = 0;
  for (let i = 0; i < 400; i++) { a.input(id, 'p1', 'tap'); if (a.tick(id, 1 / 30) !== 'running') break; k++; }
  assert.strictEqual(a.result(id).reason, 'complete'); const r = a.result(id).ranking; assert.deepStrictEqual(r.map(x => x.id).sort(), ['p1', 'p2']);
  r.forEach(x => assert(x.rank >= 1 && x.rank <= 4 && Number.isInteger(x.score)));
  const rw = a.claimReward(id); assert(rw && rw.length === 2); assert.strictEqual(a.claimReward(id), null, 'second claim must be rejected');
});
t('tap-race: tap rate limit stops auto-clickers (<= 12 taps/s)', () => {
  const a = new MG.Adapter({ seed: 6 }); const id = a.start('tap-race', ['p1'], { bots: [] }); let ok = 0; for (let i = 0; i < 3000; i++) { if (a.input(id, 'p1', 'tap')) ok++; if (i % 10 === 9 && a.tick(id, 0.001) !== 'running') break; }
  assert(ok <= 8 * 12 + 2, 'accepted ' + ok); assert(ok > 0);
});
t('adapter: unknown participant, invalid action, after-finish input rejected', () => {
  const a = new MG.Adapter({ seed: 7 }); const id = a.start('tap-race', ['p1'], { bots: [] }); assert.strictEqual(a.input(id, 'evil', 'tap'), false); assert.strictEqual(a.input(id, 'p1', 'cheat'), false);
  run(a, id); assert.strictEqual(a.input(id, 'p1', 'tap'), false); assert.strictEqual(a.input('nope', 'p1', 'tap'), false);
});
t('adapter: cancel yields no reward; cancel after finish is a no-op', () => {
  const a = new MG.Adapter({ seed: 8 }); const id = a.start('light-trails', ['p1'], {}); assert.strictEqual(a.cancel(id, 'user'), true); assert.strictEqual(a.claimReward(id), null); assert.strictEqual(a.result(id).ranking.length, 0);
  const b = a.start('tap-race', ['p1'], {}); run(a, b); assert.strictEqual(a.cancel(b), false); assert(a.claimReward(b));
});
t('adapter: timeout path finishes a stalled match (wall-clock limit)', () => {
  const a = new MG.Adapter({ seed: 9 }); const id = a.start('tap-race', ['p1'], {}); const s = a.sessions[id]; s.limit = 0.5; s.game.step = function () {}; // simulate a game that never advances
  assert.strictEqual(a.tick(id, 0.4), 'running'); assert.strictEqual(a.tick(id, 0.4), 'finished'); assert.strictEqual(a.result(id).reason, 'timeout');
});
t('adapter: dispose blocks new matches and drops sessions', () => { const a = new MG.Adapter({ seed: 1 }); const id = a.start('tap-race', ['p1']); a.dispose(); assert.strictEqual(a.snapshot(id), null); assert.throws(() => a.start('tap-race', ['p1'])); });
t('adapter: duplicate participants collapsed, unsupported counts rejected', () => { const a = new MG.Adapter({ seed: 2 }); const id = a.start('tap-race', ['p1', 'p1']); assert.deepStrictEqual(a.sessions[id].participants, ['p1']); assert.throws(() => a.start('air-hockey', ['a', 'b', 'c'])); assert.throws(() => a.start('nope', ['a'])); });
t('air-hockey: deterministic for same seed + input script', () => {
  const sim = () => { const a = new MG.Adapter({ seed: 11 }); const id = a.start('air-hockey', ['p1'], { bots: ['bot1'] }); let i = 0; while (a.tick(id, 1 / 60) === 'running' && i++ < 60 * 80) a.input(id, 'p1', { x: 15 + 10 * Math.sin(i / 20), y: 30 + 20 * Math.cos(i / 17) }); return JSON.stringify(a.result(id)) + JSON.stringify(a.snapshot(id)); };
  assert.strictEqual(sim(), sim());
});
t('air-hockey: puck stays in table, scores bounded, game ends (AI vs AI over 20 seeds)', () => {
  for (let seed = 1; seed <= 20; seed++) { const a = new MG.Adapter({ seed }); const id = a.start('air-hockey', ['x', 'y'], { bots: ['x', 'y'] }); let guard = 0; let st; while ((st = a.tick(id, 1 / 60)) === 'running' && guard++ < 60 * 80) { const p = a.sessions[id].game.puck; assert(isFinite(p.x) && isFinite(p.y) && p.y >= 0 && p.y <= 60 && p.x > -10 && p.x < 110); } assert.strictEqual(st, 'finished', 'seed ' + seed); const sc = a.sessions[id].game.score; assert(sc.x <= 3 + 1 && sc.y <= 3 + 1); }
});
t('air-hockey: human paddle input is clamped to own half', () => { const a = new MG.Adapter({ seed: 3 }); const id = a.start('air-hockey', ['p1'], {}); assert(a.input(id, 'p1', { x: 999, y: -50 })); const p = a.sessions[id].game.pad.p1; assert(p.tx <= 50 && p.ty >= 3); assert.strictEqual(a.input(id, 'p1', { x: NaN, y: 1 }), false); });
t('air-hockey: AI plays (AI-vs-AI produces goals) and is a beatable casual opponent (documented tuning item)', () => {
  let goals = 0; for (let s = 1; s <= 30; s++) { const a = new MG.Adapter({ seed: s }); const id = a.start('air-hockey', ['x', 'y'], { bots: ['x', 'y'] }); let i = 0; while (a.tick(id, 1 / 60) === 'running' && i++ < 60 * 80); const sc = a.sessions[id].game.score; goals += sc.x + sc.y; }
  const match = seed => { const a = new MG.Adapter({ seed }); const id = a.start('air-hockey', ['p1'], {}); let i = 0; while (a.tick(id, 1 / 60) === 'running' && i++ < 60 * 80) { const k = a.sessions[id].game.puck; a.input(id, 'p1', { x: k.x < 50 ? Math.max(5, k.x - 5) : 20, y: k.y }); } return a.sessions[id].game.score; };
  let hum = 0, ai = 0; for (let s = 1; s <= 30; s++) { const r = match(s); hum += r.p1; ai += r.bot1; }
  console.log('     AI-vs-AI goals in 30 matches:', goals, '| scripted attacker vs AI: human', hum, 'AI', ai, '(AI is EASY; tuning open)');
  assert(goals >= 10, 'AI must be able to score'); assert(hum > ai, 'a competent human should beat the casual AI');
});
t('light-trails: bots-only run is deterministic, ends, rank = survival order', () => {
  const sim = seed => { const a = new MG.Adapter({ seed }); const id = a.start('light-trails', ['a', 'b', 'c', 'd'], { bots: ['a', 'b', 'c', 'd'] }); run(a, id, 0.05); return a.result(id); };
  const r1 = sim(21), r2 = sim(21); assert.deepStrictEqual(r1, r2); const ranks = r1.allRanking.map(x => x.rank); assert(Math.min(...ranks) === 1); assert.strictEqual(r1.allRanking.length, 4);
  for (let s = 1; s <= 30; s++) assert.strictEqual(sim(s).reason, 'complete');
});
t('light-trails: human turning works, cannot steer after crash, trail occupies cells', () => {
  const a = new MG.Adapter({ seed: 4 }); const id = a.start('light-trails', ['p1'], {}); const g = a.sessions[id].game; const d0 = g.riders.p1.dir; assert(a.input(id, 'p1', 'left')); a.tick(id, 0.12); assert.strictEqual(g.riders.p1.dir, (d0 + 3) % 4);
  assert.strictEqual(a.input(id, 'p1', 'up'), false); let guard = 0; while (g.riders.p1.alive && guard++ < 400) a.tick(id, 0.12); assert.strictEqual(g.riders.p1.alive, false); assert.strictEqual(a.input(id, 'p1', 'left'), false);
  assert(Array.from(g.grid).filter(v => v >= 0).length > 3);
});
t('rankBy: ties share rank, deterministic order', () => { const r = MG.rankBy(['a', 'b', 'c'], id => ({ a: 5, b: 9, c: 5 })[id]); assert.deepStrictEqual(r.map(x => [x.id, x.rank]), [['b', 1], ['a', 2], ['c', 2]]); });
console.log(`\n${n} tests passed${process.exitCode ? ' — WITH FAILURES' : ''}`);
