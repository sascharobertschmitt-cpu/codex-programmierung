#!/usr/bin/env node
/*
 * AFTERHOURS — Mehrspieler-Tests gegen den lokalen Testserver (isoliert, keine Supabase).
 *  Teil 1: Raum-Engine mit simulierter Uhr (Fristen, Duplikate, verdeckte Wahl, Rechte).
 *  Teil 2: echte HTTP-Clients (ayt-net.js, wie auf dem Handy) spielen komplette Partien mit 2, 4 und 8 Spielern,
 *          inklusive doppelter Eingaben, veralteter Revision, Verbindungsabbruch, Wiedereinstieg und Server-Neustart.
 *   node tools/test_ayt_multiplayer.js [--quick]
 */
'use strict';
const assert = require('assert');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Room = require('../aal-you-ready/play/ayt/ayt-room.js');
const Net = require('../aal-you-ready/play/ayt/ayt-net.js');
const Game = require('../aal-you-ready/play/js/game-state.js');
const Bots = require('../aal-you-ready/play/js/bots.js');
const Rng = require('../aal-you-ready/play/js/rng.js');
const Board = require('../aal-you-ready/play/js/board-rules.js');
const { createApp } = require('./ayt-server.js');

const QUICK = process.argv.includes('--quick');
let passed = 0;
const results = [];
async function test(name, fn) {
  try { await fn(); passed++; console.log('ok ' + name); }
  catch (e) { console.log('FAIL ' + name + '\n   ' + (e.stack || e).toString().split('\n').slice(0, 4).join('\n   ')); process.exitCode = 1; }
}
let seq = 0; const rnd = () => ((seq = (seq * 1103515245 + 12345) >>> 0) / 4294967296);

// ---------------- Teil 1: Engine mit simulierter Uhr ----------------
function lobby(n, t0) {
  const { room, session } = Room.createRoom({ name: 'Host', now: t0, rand: rnd, code: 'TEST01' });
  const tokens = [session.token];
  for (let i = 1; i < n; i++) tokens.push(Room.join(room, { name: 'P' + (i + 1), now: t0, rand: rnd }).token);
  return { room, session, tokens };
}
function tokenOfCurrent(room, tokens) {
  const pid = Game.currentId(room.game);
  const m = room.members.find(x => room.pidOf[x.id] === pid);
  return tokens[room.members.indexOf(m)];
}

async function engineTests() {
  await test('Lobby: 2..8 Spieler, Name/Avatar eindeutig, nur Host startet', () => {
    const { room, session, tokens } = lobby(8, 0);
    assert.throws(() => Room.join(room, { name: 'X', now: 0, rand: rnd }), /room_full/);
    assert.throws(() => Room.setAvatar(room, tokens[1], 'nova') || Room.setAvatar(room, tokens[2], 'nova'), /avatar_taken/);
    assert.throws(() => Room.start(room, { hostToken: 'falsch', now: 0, rand: rnd }), /host_only/);
    Room.start(room, { hostToken: session.hostToken, now: 0, rand: rnd, seed: 's' });
    assert.strictEqual(room.status, 'playing');
    assert.strictEqual(room.game.boardId, 'ayt-40');
    assert.strictEqual(Board.COUNT, 40);
    assert.throws(() => Room.join(room, { name: 'Spät', now: 0, rand: rnd }), /game_running/);
    const one = Room.createRoom({ name: 'Solo', now: 0, rand: rnd });
    assert.throws(() => Room.start(one.room, { hostToken: one.session.hostToken, now: 0, rand: rnd }), /not_enough_players/);
  });

  await test('Zugsteuerung: nur der aktive Spieler, playerId nicht fälschbar, timeout nicht vom Client', () => {
    const { room, session, tokens } = lobby(3, 0);
    Room.start(room, { hostToken: session.hostToken, now: 0, rand: rnd, seed: 'z' });
    const cur = tokenOfCurrent(room, tokens), other = tokens.find(t => t !== cur);
    assert.strictEqual(Room.action(room, other, { id: 'a1', type: 'roll' }, 1).error, 'not_your_turn');
    assert.strictEqual(Room.action(room, cur, { id: 'a2', type: 'roll', playerId: 'p1' }, 1).error, 'client_value_not_allowed');
    assert.strictEqual(Room.action(room, cur, { id: 'a3', type: 'timeout' }, 1).error, 'unknown_action');
    assert.strictEqual(Room.action(room, cur, { id: 'a4', type: 'roll', dice: [6, 6] }, 1).error, 'client_value_not_allowed');
    assert.throws(() => Room.action(room, 'fremd', { id: 'a5', type: 'roll' }, 1), /no_access/);
    assert.ok(Room.action(room, cur, { id: 'a6', type: 'roll' }, 1).ok);
  });

  await test('Doppelte Eingabe: gleiche Aktions-ID wirkt genau einmal; veraltete Revision wird abgelehnt', () => {
    const { room, session, tokens } = lobby(2, 0);
    Room.start(room, { hostToken: session.hostToken, now: 0, rand: rnd, seed: 'd' });
    const cur = tokenOfCurrent(room, tokens);
    const rev = room.game.revision;
    const r1 = Room.action(room, cur, { id: 'x1', type: 'roll', expectedRevision: rev }, 1);
    const st = JSON.stringify(room.game);
    const r2 = Room.action(room, cur, { id: 'x1', type: 'roll', expectedRevision: rev }, 2);
    assert.ok(r1.ok && !r1.duplicate); assert.ok(r2.ok && r2.duplicate);
    assert.strictEqual(JSON.stringify(room.game), st);
    const r3 = Room.action(room, cur, { id: 'x2', type: 'end_turn', expectedRevision: rev }, 3);
    assert.strictEqual(r3.error, 'stale_revision');
  });

  await test('Fristen: abgelaufene Phase löst Standardaktion aus, Spiel blockiert nie', () => {
    const { room, session, tokens } = lobby(4, 0);
    Room.start(room, { hostToken: session.hostToken, now: 0, rand: rnd, seed: 'f' });
    let t = 0, guard = 0;
    while (room.status === 'playing' && guard++ < 5000) { t += 61000; Room.snapshot(room, tokens[0], t); }
    assert.strictEqual(room.status, 'finished');
    assert.ok(room.game.result && room.game.result.winnerId);
    assert.deepStrictEqual(Game.checkInvariants(room.game), []);
  });

  await test('Snapshot: kein Seed/RNG, Duellwahl des Gegners verdeckt, unchanged bei gleicher Revision', () => {
    const { room, session, tokens } = lobby(2, 0);
    Room.start(room, { hostToken: session.hostToken, now: 0, rand: rnd, seed: 'geheim' });
    const s = Room.snapshot(room, tokens[0], 1);
    const txt = JSON.stringify(s);
    assert.ok(!/geheim/.test(txt) && !('rng' in s.game) && !('seed' in s.game) && !('applied' in s.game));
    assert.ok(Room.snapshot(room, tokens[0], 2, s.rev).unchanged);
    // Duell künstlich herbeiführen: Reducer-Zustand direkt in Duellphase bringen ist nicht erlaubt -> simuliere Ablauf bis battle
    let t = 10, guard = 0, saw = false;
    while (room.status === 'playing' && guard++ < 3000) {
      const g = room.game;
      if (g.phase === 'battle') {
        const [a] = Object.keys(g.pending.choices);
        const ta = tokens[room.members.findIndex(m => room.pidOf[m.id] === a)];
        Room.action(room, ta, { id: 'bc' + guard, type: 'battle_choose', useMagic: true }, t);
        const other = tokens.find(x => x !== ta);
        const view = Room.snapshot(room, other, t);
        if (room.game.phase === 'battle') { assert.strictEqual(view.game.pending.choices[a], 'hidden'); saw = true; break; }
      }
      const cur = tokenOfCurrent(room, tokens), pid = Game.currentId(g);
      const next = Bots.nextAction(g, pid, Bots.POLICIES.balanced, Rng.fromSeed('b' + guard));
      if (next && next.type === 'battle_challenge') { Room.action(room, cur, Object.assign({ id: 'q' + guard }, next), t); continue; }
      t += 61000; Room.snapshot(room, tokens[0], t);
    }
    assert.ok(saw, 'kein Duell erreicht');
  });

  await test('Minispiel: jedes Handy gibt ab, Server rechnet Punkte; Frist wertet vorhandene Abgaben', () => {
    for (const mode of ['all', 'partial']) {
      const { room, session, tokens } = lobby(3, 0);
      Room.start(room, { hostToken: session.hostToken, now: 0, rand: rnd, seed: 'm' + mode });
      let t = 1, guard = 0;
      while (room.game.phase !== 'minigame' && room.status === 'playing' && guard++ < 4000) { t += 61000; Room.snapshot(room, tokens[0], t); }
      assert.strictEqual(room.game.phase, 'minigame');
      const mid = room.mini.matchId, cashBefore = Object.values(room.game.players).map(p => p.cash).reduce((a, b) => a + b);
      assert.strictEqual(Room.action(room, tokens[0], { id: 'm1', type: 'minigame_submit', matchId: 'falsch', reactionMs: 300 }, t).error, 'wrong_match');
      assert.strictEqual(Room.action(room, tokens[0], { id: 'm2', type: 'minigame_submit', matchId: mid, reactionMs: 'x' }, t).error, 'invalid_input');
      assert.ok(Room.action(room, tokens[0], { id: 'm3', type: 'minigame_submit', matchId: mid, reactionMs: 250 }, t).ok);
      assert.strictEqual(Room.action(room, tokens[0], { id: 'm4', type: 'minigame_submit', matchId: mid, reactionMs: 10 }, t).error, 'already_submitted');
      if (mode === 'all') { Room.action(room, tokens[1], { id: 'm5', type: 'minigame_submit', matchId: mid, reactionMs: 400 }, t); Room.action(room, tokens[2], { id: 'm6', type: 'minigame_submit', matchId: mid, falseStart: true }, t); }
      else Room.snapshot(room, tokens[0], t + 31000);
      assert.notStrictEqual(room.game.phase, 'minigame');
      const done = room.game.log.filter(e => e.type === 'minigame_done').pop();
      assert.ok(done && done.matchId === mid, 'Ergebnis fehlt');
      const cashAfter = Object.values(room.game.players).map(p => p.cash).reduce((a, b) => a + b);
      assert.ok(cashAfter > cashBefore);
      if (mode === 'partial') assert.strictEqual(Object.values(done.scores).filter(v => v === null).length, 2);
    }
  });
}

// ---------------- Teil 2: echte HTTP-Clients ----------------
function memStorage() { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; }
function listen(app) { return new Promise(r => { const s = http.createServer(app.handler).listen(0, '127.0.0.1', () => r(s)); }); }

/** Ein simulierter Spieler: fragt ab, handelt mit Bot-Strategie, sendet gelegentlich doppelt. */
async function clientStep(c, r, stats) {
  const snap = await c.refresh(true);
  if (snap && snap.game) snap.game.log.forEach(e => { if (e.type === 'timeout') stats.timeouts.add(e.rev); });
  if (!snap || snap.status !== 'playing') return snap;
  const g = snap.game, me = snap.you.playerId;
  if (g.phase === 'minigame' && g.minigame && g.minigame.submitted.indexOf(me) < 0) {
    await c.act('minigame_submit', g.pending.gameId === 'tap' ? { matchId: g.minigame.matchId, taps: 30 + r.int(60) } : { matchId: g.minigame.matchId, reactionMs: 180 + r.int(500) }).catch(e => { stats.err[e.code] = (stats.err[e.code] || 0) + 1; });
    return snap;
  }
  const a = Bots.nextAction(g, me, Bots.POLICIES.balanced, r);
  if (!a || a.type === '__minigame__') return snap;
  const params = Object.assign({}, a); delete params.type;
  try {
    if (r.next() < 0.15) {                      // Doppelklick: dieselbe Aktion zweimal gleichzeitig mit gleicher ID
      const id = c.uid();
      const body = { code: c.session.code, token: c.session.token, action: Object.assign({ id, type: a.type, expectedRevision: g.revision }, params) };
      const [x, y] = await Promise.all([c.rpc('action', body), c.rpc('action', body)]);
      stats.doubles++; if (x.duplicate || y.duplicate) stats.dupCaught++;
    } else await c.act(a.type, params);
  } catch (e) { stats.err[e.code || e.message] = (stats.err[e.code || e.message] || 0) + 1; }
  return snap;
}

async function playMatch(n, opts) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ayt-'));
  let app = createApp({ dataDir: dir, seed: 'match' + n, deadlines: Object.assign({ tapMinMs: 0 }, opts.deadlines), perTokenPerWindow: 1e9 });
  let server = await listen(app);
  const base = () => `http://127.0.0.1:${server.address().port}/api/ayt/`;
  const mk = st => Net.createClient({ base: base(), fetch, storage: st, retries: 1 });
  const storages = Array.from({ length: n }, memStorage);
  let clients = storages.map(mk);
  await clients[0].create('Host');
  for (let i = 1; i < n; i++) await clients[i].join(clients[0].session.code, 'Spieler ' + (i + 1));
  await clients[0].setPreset(opts.preset || 'short');
  await clients[0].start();
  const stats = { timeouts: new Set(), doubles: 0, dupCaught: 0, err: {}, steps: 0, dropped: 0, rejoined: 0, restarted: 0 };
  const rs = clients.map((_, i) => Rng.fromSeed('c' + n + ':' + i));
  const offline = new Set();
  const t0 = Date.now();
  let snap;
  while (Date.now() - t0 < opts.maxMs) {
    stats.steps++;
    // Verbindungsabbruch: Spieler 2 ist eine Weile weg, dann Wiedereinstieg mit neuer Client-Instanz aus dem Speicher
    if (opts.dropout && stats.steps === 40) { offline.add(1); stats.dropped++; }
    if (opts.dropout && stats.steps === 90) { offline.delete(1); clients[1] = mk(storages[1]); clients[1].resume(); stats.rejoined++; }
    // Server-Neustart mitten im Spiel: Zustand muss aus der Datei kommen
    if (opts.restart && stats.steps === 60) {
      await new Promise(r => server.close(r));
      app = createApp({ dataDir: dir, seed: 'egal', deadlines: Object.assign({ tapMinMs: 0 }, opts.deadlines), perTokenPerWindow: 1e9 }); server = await listen(app);
      clients = clients.map((c, i) => { const nc = mk(storages[i]); nc.resume(); return nc; });
      stats.restarted++;
    }
    for (let i = 0; i < n; i++) if (!offline.has(i)) snap = await clientStep(clients[i], rs[i], stats) || snap;
    if (snap && snap.status === 'finished') break;
    if (offline.size) await new Promise(r => setTimeout(r, 40));
  }
  const final = await clients[0].refresh(true);
  // Alle Clients sehen denselben Endstand
  const views = await Promise.all(clients.map(c => c.refresh(true)));
  await new Promise(r => server.close(r));
  fs.rmSync(dir, { recursive: true, force: true });
  return { final, views, stats, ms: Date.now() - t0 };
}

async function httpTests() {
  const sizes = QUICK ? [2, 4] : [2, 4, 8];
  for (const n of sizes) {
    await test(`HTTP: komplette Partie mit ${n} Clients (Doppelklicks, Abfrage, Endstand identisch)`, async () => {
      const r = await playMatch(n, { maxMs: 60000, preset: 'short' });
      assert.strictEqual(r.final.status, 'finished', 'Partie nicht beendet: ' + JSON.stringify(r.stats));
      assert.ok(r.final.game.result.winnerId);
      const ends = new Set(r.views.map(v => JSON.stringify(v.game.result)));
      assert.strictEqual(ends.size, 1, 'Clients sehen unterschiedliche Endstände');
      assert.ok(r.stats.doubles > 0 && r.stats.dupCaught === r.stats.doubles, 'Doppelklick nicht abgefangen ' + JSON.stringify(r.stats));
      results.push({ n, rounds: r.final.game.rounds, actions: r.final.game.revision, ms: r.ms, doubles: r.stats.doubles, errors: r.stats.err });
    });
  }
  await test('HTTP: Verbindungsabbruch, Fristablauf, Wiedereinstieg und Server-Neustart', async () => {
    const dl = { roll: 250, buy: 250, manage: 250, minigame: 250, battle_pick: 250, battle: 250 };
    const r = await playMatch(3, { maxMs: 60000, preset: 'short', deadlines: dl, dropout: true, restart: true });
    assert.strictEqual(r.final.status, 'finished', JSON.stringify(r.stats));
    assert.ok(r.stats.dropped === 1 && r.stats.rejoined === 1 && r.stats.restarted === 1);
    const timeouts = r.stats.timeouts.size;
    assert.ok(timeouts > 0, 'keine Frist ausgelöst');
    results.push({ n: 3, scenario: 'dropout+restart', actions: r.final.game.revision, timeoutsSeen: timeouts, ms: r.ms });
  });
  await test('HTTP: Fehlerfälle (falscher Code, falsches Token, unbekannte Funktion)', async () => {
    const app = createApp({}); const server = await listen(app);
    const c = Net.createClient({ base: `http://127.0.0.1:${server.address().port}/api/ayt/`, fetch, storage: memStorage() });
    await assert.rejects(c.join('ZZZZZZ', 'X'), e => e.code === 'room_not_found');
    await c.create('A');
    await assert.rejects(c.rpc('snapshot', { code: c.session.code, token: 'nope' }), e => e.code === 'no_access');
    await assert.rejects(c.rpc('drop_table', {}), e => e.code === 'unknown_function');
    await new Promise(r => server.close(r));
  });
}

(async () => {
  await engineTests();
  await httpTests();
  console.log(`\n${passed} Tests bestanden`);
  if (results.length) console.log(JSON.stringify(results, null, 1));
})();
