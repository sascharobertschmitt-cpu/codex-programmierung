#!/usr/bin/env node
/* AFTERHOURS WP05: Tap-Rennen (zweites Minispiel). Adapter, Plausibilität, Serverprüfung im Raum, Bots, Wechsel der Spiele. */
'use strict';
const assert = require('assert');
const Mini = require('../aal-you-ready/play/js/minigame-adapter.js');
const Room = require('../aal-you-ready/play/ayt/ayt-room.js');
const Game = require('../aal-you-ready/play/js/game-state.js');
const Bots = require('../aal-you-ready/play/js/bots.js');
const Rng = require('../aal-you-ready/play/js/rng.js');
let ok = 0, bad = 0, seq = 7; const rnd = () => ((seq = (seq * 1103515245 + 12345) >>> 0) / 4294967296);
function t(n, f) { try { f(); ok++; console.log('ok ' + n); } catch (e) { bad++; console.log('FAIL ' + n + '\n   ' + String(e.stack || e).split('\n').slice(0, 3).join('\n   ')); } }

t('Punkte: Taps zählen, über 12/s, negativ, Bruch und Nicht-Zahl = 0', () => {
  assert.strictEqual(Mini.scoreTaps(57), 57); assert.strictEqual(Mini.scoreTaps(120), 120);
  for (const v of [121, 5000, -1, 3.5, NaN, Infinity, '50', null, undefined]) assert.strictEqual(Mini.scoreTaps(v), 0, String(v));
});
t('Adapter: Lebenszyklus, einmalige Abgabe, Fremder abgelehnt', () => {
  const s = Mini.createSession({ matchId: 'm', gameId: 'tap', participants: ['p1', 'p2'], seed: 'x' }).start(0);
  assert.strictEqual(s.submit('p1', { taps: 50 }, 1).score, 50);
  assert.strictEqual(s.submit('p1', { taps: 60 }, 2).error, 'already_submitted');
  assert.strictEqual(s.submit('zz', { taps: 60 }, 2).error, 'not_participant');
  s.dispose();
});
// Raum mit simulierter Uhr bis zum zweiten Minispiel (Tap-Rennen)
function toMinigame(room, tokens, wantSeq) {
  let t0 = 10, guard = 0;
  while (room.status === 'playing' && guard++ < 4000) {
    const g = room.game;
    if (g.phase === 'minigame' && g.minigameSeq === wantSeq) return t0;
    t0 += 61000; Room.snapshot(room, tokens[0], t0);
  }
  throw new Error('Minispiel nicht erreicht');
}
function lobby(n) {
  const { room, session } = Room.createRoom({ name: 'H', now: 0, rand: rnd, code: 'TAPTST' });
  const tokens = [session.token];
  for (let i = 1; i < n; i++) tokens.push(Room.join(room, { name: 'P' + (i + 1), now: 0, rand: rnd }).token);
  Room.start(room, { hostToken: session.hostToken, now: 0, rand: rnd, seed: 'tap-seed' });
  return { room, tokens };
}
t('Spielwahl: erstes Minispiel Reaktion, zweites Tap-Rennen (abwechselnd, deterministisch)', () => {
  const order = [];
  Bots.playGame({ players: 3, seed: 'wechsel', rounds: 14, onEvent: e => { if (e.type === 'minigame_done') order.push(e.gameId); } });
  assert.ok(order.length >= 2, 'zu wenige Minispiele: ' + order.length);
  order.forEach((id, i) => assert.strictEqual(id, i % 2 === 0 ? 'reaction' : 'tap', 'Reihenfolge ' + order));
});
t('Raum: Tap-Abgabe prüft Typ, Obergrenze, Mindestdauer; Server rechnet die Punkte', () => {
  const { room, tokens } = lobby(2);
  const dl = room.settings.deadlines; dl.tapMinMs = 7000;
  // Minispiel-Phase direkt erzwingen, ohne Regeln zu ändern: Room-Zustand setzen wie afterChange es täte
  room.game.phase = 'minigame'; room.game.pending = { matchId: 'mg-2', gameId: 'tap', participants: room.game.order.slice() };
  room.mini = { matchId: 'mg-2', scores: {}, startedAt: 1000 };
  const A = (tok, id, extra, now) => Room.action(room, tok, Object.assign({ id, type: 'minigame_submit', matchId: 'mg-2' }, extra), now);
  assert.strictEqual(A(tokens[0], 'a1', { taps: 50 }, 2000).error, 'too_early');
  assert.strictEqual(A(tokens[0], 'a2', { taps: 'x' }, 9000).error, 'invalid_input');
  assert.strictEqual(A(tokens[0], 'a3', { taps: 2.5 }, 9000).error, 'invalid_input');
  assert.strictEqual(A(tokens[0], 'a4', { taps: -3 }, 9000).error, 'invalid_input');
  assert.ok(A(tokens[0], 'a5', { taps: 999 }, 9000).ok);                   // gültiger Typ, aber über 12/s: Server wertet 0
  assert.strictEqual(room.mini.scores[room.pidOf[room.members[0].id]], 0);
  assert.strictEqual(A(tokens[0], 'a6', { taps: 50 }, 9000).error, 'already_submitted');
});
t('Raum: beide Abgaben lösen das Minispiel einmal auf, Ranking nach Taps, Belohnung einmal', () => {
  const { room, tokens } = lobby(2);
  room.settings.deadlines.tapMinMs = 0;
  room.game.phase = 'minigame'; room.game.pending = { matchId: 'mg-2', gameId: 'tap', participants: room.game.order.slice() };
  room.mini = { matchId: 'mg-2', scores: {}, startedAt: 0 };
  const cash = () => JSON.stringify(Object.values(room.game.players).map(p => p.cash));
  Room.action(room, tokens[0], { id: 'b1', type: 'minigame_submit', matchId: 'mg-2', taps: 40 }, 100);
  Room.action(room, tokens[1], { id: 'b2', type: 'minigame_submit', matchId: 'mg-2', taps: 80 }, 100);
  const done = room.game.log.filter(e => e.type === 'minigame_done');
  assert.strictEqual(done.length, 1);
  assert.strictEqual(done[0].gameId, 'tap');
  const ranks = done[0].ranks, p0 = room.pidOf[room.members[0].id], p1 = room.pidOf[room.members[1].id];
  assert.strictEqual(ranks[p1], 0); assert.strictEqual(ranks[p0], 1);
  const c = cash(); Room.action(room, tokens[1], { id: 'b3', type: 'minigame_submit', matchId: 'mg-2', taps: 80 }, 200);
  assert.strictEqual(cash(), c);
});
t('Bots: kompletter Lauf mit beiden Minispielen ohne abgelehnte Aktion', () => {
  const games = new Set();
  const r = Bots.playGame({ players: 4, seed: 'tap-bots', rounds: 12, onEvent: e => { if (e.type === 'minigame_done') games.add(e.gameId); } });
  assert.strictEqual(r.rejected.length, 0, JSON.stringify(r.rejected[0]));
  assert.ok(games.has('reaction') && games.has('tap'), 'beide Spiele erwartet, gespielt: ' + [...games]);
});
console.log(`\n${ok} bestanden, ${bad} fehlgeschlagen`); process.exit(bad ? 1 : 0);
