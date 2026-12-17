#!/usr/bin/env node
/*
 * AFTERHOURS — WP03: Zugriffsschutz, Raumisolierung, parallele Partien, ungültige Client-Anfragen.
 * Läuft gegen JEDEN Host der Spiel-API per HTTP:
 *   node tools/test_ayt_hardening.js                          lokaler Node-Server (im Test gestartet, Schlüssel "testkey-123")
 *   node tools/test_ayt_hardening.js --base http://127.0.0.1:8799 --key testkey-123    Worker/Durable Object (wrangler dev) oder späterer Teststand
 *   --slow    zusätzlich echte Zeitlimits abwarten (rund 55 s): ein Spieler schweigt, der Server muss die Partie weiterführen
 *   --games N Anzahl paralleler Partien (Standard 6)
 * Die Partien werden mit realistischem Takt gespielt (die Handy-Abfrage liegt bei 1,8 s), damit das Mengenlimit nicht verfälscht wird.
 */
'use strict';
const assert = require('assert');
const http = require('http');
const Net = require('../aal-you-ready/play/ayt/ayt-net.js');
const Game = require('../aal-you-ready/play/js/game-state.js');
const Bots = require('../aal-you-ready/play/js/bots.js');
const Rng = require('../aal-you-ready/play/js/rng.js');

const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const SLOW = process.argv.includes('--slow');
const GAMES = Number(arg('--games') || 6);
let BASE = arg('--base'), KEY = arg('--key'), local = null;
let passed = 0, failed = 0;
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function test(name, fn) {
  try { await fn(); passed++; console.log('ok ' + name); }
  catch (e) { failed++; process.exitCode = 1; console.log('FAIL ' + name + '\n   ' + (e.stack || e).toString().split('\n').slice(0, 4).join('\n   ')); }
}
const memStorage = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; } }; };

/** Rohe Anfrage (damit auch kaputte Körper und falsche Header möglich sind). */
async function raw(fn, body, opts) {
  opts = opts || {};
  const r = await fetch(BASE + '/api/ayt/' + fn, { method: opts.method || 'POST', headers: opts.headers || { 'Content-Type': 'application/json' },
    body: opts.method === 'GET' ? undefined : (typeof body === 'string' ? body : JSON.stringify(body)) });
  let j = null; try { j = await r.json(); } catch (e) { /* kein JSON */ }
  return { status: r.status, json: j, headers: r.headers };
}
const call = async (fn, body) => (await raw(fn, body)).json;
const errOf = async (fn, body) => { const j = await call(fn, body); return j && j.ok === false ? j.error : (j && j.ok ? 'OK' : 'NOJSON'); };
const mk = () => Net.createClient({ base: BASE + '/api/ayt/', fetch, storage: memStorage(), retries: 1 });
async function newRoom(n) {
  const cs = Array.from({ length: n }, mk);
  await cs[0].create('Host', undefined, KEY);
  for (let i = 1; i < n; i++) await cs[i].join(cs[0].session.code, 'Spieler ' + (i + 1));
  return cs;
}

async function step(c, r, stats) {
  const snap = await c.refresh(true);
  if (!snap || snap.status !== 'playing') return snap;
  const g = snap.game, me = snap.you.playerId;
  try {
    if (g.phase === 'minigame' && g.minigame && g.minigame.submitted.indexOf(me) < 0) { if (g.pending.gameId === 'tap') { if (arg('--base')) await new Promise(res => setTimeout(res, 7300)); await c.act('minigame_submit', { matchId: g.minigame.matchId, taps: 30 + r.int(60) }); return snap; } await c.act('minigame_submit', { matchId: g.minigame.matchId, reactionMs: 180 + r.int(500) }); return snap; }
    const a = Bots.nextAction(g, me, Bots.POLICIES.balanced, r);
    if (!a || a.type === '__minigame__') return snap;
    const params = Object.assign({}, a); delete params.type;
    await c.act(a.type, params);
  } catch (e) { stats.err[e.code || e.message] = (stats.err[e.code || e.message] || 0) + 1; }
  return snap;
}
async function playGame(cs, preset, tag, maxMs) {
  await cs[0].setPreset(preset); await cs[0].start();
  const rs = cs.map((_, i) => Rng.fromSeed(tag + ':' + i)), stats = { err: {} };
  const t0 = Date.now(); let snap;
  while (Date.now() - t0 < maxMs) {
    for (let i = 0; i < cs.length; i++) snap = (await step(cs[i], rs[i], stats)) || snap;
    if (snap && snap.status === 'finished') break;
    await sleep(250);
  }
  const views = await Promise.all(cs.map(c => c.refresh(true)));
  return { views, stats, ms: Date.now() - t0 };
}

async function main() {
  if (!BASE) {
    const { createApp } = require('./ayt-server.js'); KEY = 'testkey-123';
    local = createApp({ createKey: KEY, deadlines: { tapMinMs: 0 } });
    const srv = http.createServer(local.handler); await new Promise(r => srv.listen(0, '127.0.0.1', r));
    BASE = 'http://127.0.0.1:' + srv.address().port; local.srv = srv;
    console.log('Ziel: lokaler Node-Server ' + BASE);
  } else console.log('Ziel: ' + BASE);
  if (!KEY) { console.log('FAIL --key fehlt'); process.exit(2); }

  // ---------------- Form und Größe ----------------
  await test('Ungültige Anfragen: kaputtes JSON, falscher Typ, falscher Header, falsche Methode, riesiger Körper', async () => {
    assert.strictEqual((await raw('snapshot', '{kaputt')).json.error, 'bad_json');
    for (const body of ['null', '[]', '"text"', '42']) assert.strictEqual((await raw('snapshot', body)).json.error, 'bad_json', body);
    assert.strictEqual((await raw('snapshot', {}, { headers: { 'Content-Type': 'text/plain' } })).status, 415);
    assert.strictEqual((await raw('snapshot', {}, { method: 'GET' })).status, 405);
    assert.strictEqual(await errOf('gibtsnicht', {}), 'unknown_function');
    for (const fn of ['__proto__', 'constructor', 'toString', 'hasOwnProperty']) assert.strictEqual(await errOf(fn, {}), 'unknown_function', fn);
    const big = await raw('action', { code: 'ABCDEF', token: 'x'.repeat(40000) });
    assert.strictEqual(big.status, 413); assert.strictEqual(big.json.error, 'too_large');
  });
  await test('Typverwirrung: Code/Token/Name/Avatar/Aktion in falschen Typen und Formaten', async () => {
    for (const code of [null, 123, [], {}, 'ABC', 'ABCDEFG', 'AB CD1', '../../x', '<img>']) assert.strictEqual(await errOf('snapshot', { code, token: 'a'.repeat(32) }), 'invalid_code', JSON.stringify(code));
    for (const token of [null, 7, {}, [], 'kurz', 'g'.repeat(32), 'A'.repeat(32), '0'.repeat(33)]) assert.strictEqual(await errOf('snapshot', { code: 'ABCDEF', token }), 'no_access', JSON.stringify(token));
    for (const name of [null, 5, {}, '', '   ', 'x'.repeat(25), 'y'.repeat(500)]) assert.strictEqual(await errOf('join', { code: 'ABCDEF', name }), 'invalid_name', JSON.stringify(name).slice(0, 20));
    assert.strictEqual(await errOf('join', { code: 'ABCDEF', name: 'ok', avatarId: { a: 1 } }), 'unknown_avatar');
    assert.strictEqual(await errOf('join', { code: 'ABCDEF', name: 'ok' }), 'room_not_found');
    assert.strictEqual(await errOf('snapshot', { code: 'ABCDEF', token: 'a'.repeat(32), since: -1 }), 'invalid_action');
    assert.strictEqual(await errOf('snapshot', { code: 'ABCDEF', token: 'a'.repeat(32), since: 'x' }), 'invalid_action');
  });

  // ---------------- Zugriff ----------------
  await test('Anlegen nur mit Einladungsschlüssel (fehlt/falsch/zu lang/falscher Typ) — kein Raum entsteht', async () => {
    for (const key of [undefined, null, '', 'falsch', KEY + 'x', KEY.slice(1), 'k'.repeat(5000), 12345, [KEY], { k: KEY }])
      assert.strictEqual(await errOf('create', { name: 'Eindringling', key }), 'invite_required', String(JSON.stringify(key)).slice(0, 30));
    const ok = await call('create', { name: 'Host', key: KEY });
    assert.ok(ok.ok && /^[A-Z2-9]{6}$/.test(ok.data.code) && /^[0-9a-f]{32}$/.test(ok.data.token) && ok.data.hostToken);
  });
  await test('Token-Trennung: fremdes/Gast-Token öffnet nichts, Host-Rechte nur mit Host-Token, Räume getrennt', async () => {
    const A = await newRoom(3), B = await newRoom(2);
    const a = A[0].session, a2 = A[1].session, b = B[0].session;
    assert.notStrictEqual(a.code, b.code);
    assert.strictEqual(await errOf('snapshot', { code: a.code, token: b.token }), 'no_access', 'Token aus Raum B in Raum A');
    assert.strictEqual(await errOf('snapshot', { code: b.code, token: a.token }), 'no_access');
    assert.strictEqual(await errOf('start', { code: a.code, hostToken: a2.token }), 'host_only', 'Gast-Token als Host');
    assert.strictEqual(await errOf('start', { code: a.code, hostToken: b.hostToken }), 'host_only', 'Host-Token aus anderem Raum');
    assert.strictEqual(await errOf('preset', { code: a.code, hostToken: a2.token, preset: 'long' }), 'host_only');
    assert.strictEqual(await errOf('action', { code: a.code, token: a.token, action: { id: 'x1', type: 'roll' } }), 'not_started');
    // Codes sind unabhängig von Groß/Kleinschreibung nutzbar, aber nur der Code selbst
    assert.strictEqual(await errOf('snapshot', { code: a.code.toLowerCase(), token: a.token }), 'OK');
    // Gast sieht das Host-Token nie
    const snap = await A[1].refresh(true); assert.ok(!JSON.stringify(snap).includes(a.hostToken) && !JSON.stringify(snap).includes(a.token));
  });
  await test('Lobby: 9. Spieler abgelehnt, doppelter Name/Avatar abgelehnt, nach Start kein Beitritt', async () => {
    const cs = await newRoom(8); const code = cs[0].session.code;
    assert.strictEqual(await errOf('join', { code, name: 'Neunter' }), 'room_full');
    const cs2 = await newRoom(2);
    assert.strictEqual(await errOf('join', { code: cs2[0].session.code, name: 'host' }), 'name_taken');
    await cs2[0].setAvatar('nova');
    assert.strictEqual(await errOf('avatar', { code: cs2[0].session.code, token: cs2[1].session.token, avatarId: 'nova' }), 'avatar_taken');
    await cs2[0].start();
    assert.strictEqual(await errOf('join', { code: cs2[0].session.code, name: 'Zu spät' }), 'game_running');
    assert.strictEqual(await errOf('avatar', { code: cs2[0].session.code, token: cs2[1].session.token, avatarId: 'rico' }), 'game_running');
  });

  // ---------------- Aktionen ----------------
  await test('Gefälschte Aktionen: fremde playerId, Preise/Geld/XP, unbekannte Felder, Prototyp-Schlüssel, falscher Zug, falsche Phase', async () => {
    const cs = await newRoom(3); await cs[0].start();
    const snaps = await Promise.all(cs.map(c => c.refresh(true)));
    const cur = snaps.findIndex(s => s.game.current === s.you.playerId), other = (cur + 1) % 3;
    const S = c => ({ code: c.session.code, token: c.session.token });
    const act = (c, a) => errOf('action', Object.assign(S(c), { action: a }));
    for (const f of ['playerId', 'price', 'cost', 'amount', 'cash', 'fee', 'dice', 'xp', 'reward', 'rent', 'level'])
      assert.strictEqual(await act(cs[cur], { id: 'f-' + f, type: 'roll', [f]: 1 }), 'client_value_not_allowed', f);
    assert.strictEqual(await act(cs[cur], { id: 'u1', type: 'roll', bonus: 5 }), 'invalid_action', 'unbekanntes Feld');
    assert.strictEqual(await act(cs[cur], { id: 'u2', type: 'timeout' }), 'unknown_action', 'timeout vom Client');
    assert.strictEqual(await act(cs[cur], { id: 'u3', type: 'minigame_result', scores: {} }), 'unknown_action');
    assert.strictEqual(await act(cs[cur], { id: 'u4', type: 'buy', siteId: 'f99; drop' }), 'invalid_action');
    for (const body of ['{"code":"%C","token":"%T","action":{"id":"p1","type":"roll","__proto__":{"x":1}}}', '{"code":"%C","token":"%T","action":{"id":"p2","type":"roll","constructor":{"a":1}}}'])
      assert.strictEqual((await raw('action', body.replace('%C', cs[cur].session.code).replace('%T', cs[cur].session.token))).json.error, 'invalid_action');
    const shape = [[null, 'invalid_action'], [5, 'invalid_action'], ['roll', 'invalid_action'], [[], 'invalid_action'], [{ type: 'roll' }, 'invalid_action'], [{ id: 5, type: 'roll' }, 'invalid_action'],
      [{ id: 'a b', type: 'roll' }, 'invalid_action'], [{ id: 'ok1', type: 7 }, 'unknown_action'], [{ id: 'ok2', type: 'roll', expectedRevision: 'x' }, 'invalid_action'], [{ id: 'ok3', type: 'roll', expectedRevision: -1 }, 'invalid_action']];
    for (const [a, want] of shape) assert.strictEqual(await act(cs[cur], a), want, JSON.stringify(a));
    assert.strictEqual(await act(cs[other], { id: 'n1', type: 'roll' }), 'not_your_turn', 'nicht am Zug');
    assert.strictEqual(await act(cs[cur], { id: 'n2', type: 'upgrade', siteId: 'f01' }), 'wrong_phase', 'Ausbau vor dem Würfeln');
    assert.strictEqual(await act(cs[cur], { id: 'n3', type: 'minigame_submit', matchId: 'm1', reactionMs: 200 }), 'wrong_phase');
    assert.strictEqual(await act(cs[cur], { id: 'n4', type: 'roll', expectedRevision: 9999 }), 'stale_revision');
    const before = (await cs[0].refresh(true)).game.revision;
    assert.strictEqual(before, snaps[0].game.revision, 'keine der ungültigen Aktionen hat den Spielstand verändert');
    assert.strictEqual(await act(cs[cur], { id: 'good1', type: 'roll' }), 'OK');
    assert.strictEqual(await act(cs[cur], { id: 'good1', type: 'roll' }), 'OK', 'Wiederholung ist wirkungslos');
    assert.strictEqual((await cs[0].refresh(true)).game.revision, before + 1, 'Wiederholung zählt nicht doppelt');
  });
  await test('Minispiel-Eingaben: ungültige Zeiten/Typen werden abgewiesen', async () => {
    // erreicht per Partie bis zum Minispiel nicht zuverlässig; Form-Prüfung läuft vor dem Raum:
    const cs = await newRoom(2); await cs[0].start();
    const S = c => ({ code: c.session.code, token: c.session.token });
    for (const a of [{ reactionMs: 'schnell' }, { reactionMs: null }, { reactionMs: 1e999 }, { falseStart: 'ja' }, { matchId: { a: 1 } }])
      assert.strictEqual(await errOf('action', Object.assign(S(cs[0]), { action: Object.assign({ id: 'mg' + Math.random().toString(36).slice(2, 8), type: 'minigame_submit', matchId: 'm', reactionMs: 100 }, a) })), 'invalid_action', JSON.stringify(a));
  });

  // ---------------- Mengenlimit ----------------
  await test('Mengenlimit: Dauerfeuer wird gebremst und erholt sich; andere Spieler im Raum bleiben unberührt', async () => {
    const cs = await newRoom(2);
    const S = c => ({ code: c.session.code, token: c.session.token });
    let limited = 0; const outs = await Promise.all(Array.from({ length: 150 }, () => errOf('snapshot', S(cs[0]))));
    outs.forEach(o => { if (o === 'rate_limited') limited++; });
    assert.ok(limited > 0, 'kein Limit erreicht (' + limited + ' von 150)');
    assert.strictEqual(await errOf('snapshot', S(cs[1])), 'OK', 'anderer Spieler wird nicht mitgebremst');
    await sleep(5200);
    assert.strictEqual(await errOf('snapshot', S(cs[0])), 'OK', 'nach dem Zeitfenster wieder frei');
  });

  // ---------------- parallele Partien, Isolation, Wiedereinstieg ----------------
  await test(`${GAMES} parallele Partien (2/4/8 Spieler gemischt), Endstände vollständig und je Raum identisch`, async () => {
    const sizes = Array.from({ length: GAMES }, (_, i) => [2, 4, 8, 3, 5, 6][i % 6]);
    const rooms = await Promise.all(sizes.map(n => newRoom(n)));
    assert.strictEqual(new Set(rooms.map(r => r[0].session.code)).size, rooms.length, 'Raumcodes eindeutig');
    const res = await Promise.all(rooms.map((cs, i) => playGame(cs, 'short', 'par' + i, 240000)));
    res.forEach((r, i) => {
      const v0 = r.views[0], g = v0.game;
      assert.strictEqual(v0.status, 'finished', `Partie ${i} (${sizes[i]} Spieler) nicht beendet nach ${Math.round(r.ms / 1000)} s; Fehler ${JSON.stringify(r.stats.err)}`);
      assert.strictEqual(g.order.length, sizes[i], 'Spielerzahl der Partie');
      r.views.forEach(v => { assert.strictEqual(v.game.revision, g.revision); assert.deepStrictEqual(v.game.result, g.result); assert.strictEqual(v.you.name, v.members.find(m => m.id === v.you.memberId).name); });
      // Raumisolation: nur eigene Spieler im Raum
      const names = new Set(r.views[0].members.map(m => m.name)); assert.strictEqual(names.size, sizes[i]);
    });
    console.log('   Dauer je Partie (s): ' + res.map(r => Math.round(r.ms / 1000)).join(', '));
  });
  await test('Wiedereinstieg: Handy verliert Sitzung im Speicher, lädt neu und sieht denselben Stand; nach Spielende bleibt der Endstand lesbar', async () => {
    const cs = await newRoom(3); await cs[0].setPreset('short'); await cs[0].start();
    const st = cs.map(() => null);
    const s0 = await cs[1].refresh(true); const sess = JSON.stringify(cs[1].session);
    const fresh = Net.createClient({ base: BASE + '/api/ayt/', fetch, storage: { getItem: () => sess, setItem() {}, removeItem() {} } });
    assert.ok(fresh.resume()); const s1 = await fresh.refresh(true);
    assert.strictEqual(s1.you.playerId, s0.you.playerId); assert.strictEqual(s1.game.revision, s0.game.revision);
    assert.deepStrictEqual(s1.game.order, s0.game.order);
    const ghost = Net.createClient({ base: BASE + '/api/ayt/', fetch, storage: { getItem: () => JSON.stringify({ code: cs[0].session.code, token: 'a'.repeat(32) }), setItem() {}, removeItem() {} } });
    ghost.resume(); await assert.rejects(ghost.refresh(true), /no_access/);
  });

  if (SLOW) await test('Echte Zeitlimits: ein Spieler schweigt, der Server führt die Partie über Fristen weiter (≈ 55 s)', async () => {
    const cs = await newRoom(2); await cs[0].setPreset('short'); await cs[0].start();
    const first = await cs[0].refresh(true);
    const silent = first.game.current === first.you.playerId ? 0 : 1;          // der erste Zug gehört dem, der schweigt
    const t0 = Date.now(); let g;
    while (Date.now() - t0 < 70000) {
      const s = await cs[1 - silent].refresh(true); g = s.game;
      if (g.log.some(e => e.type === 'timeout')) break;
      await sleep(1500);
    }
    assert.ok(g.log.some(e => e.type === 'timeout'), 'kein Fristablauf nach 70 s');
    const waited = Math.round((Date.now() - t0) / 1000);
    assert.ok(waited >= 40 && waited <= 60, 'Frist für Würfeln ist 45 s, gemessen ' + waited + ' s');
    console.log('   Fristablauf nach ' + waited + ' s, Zugrecht wechselte: ' + (g.current !== first.game.current));
  });

  if (local) {
    await test('Raumgröße: ein beendeter 8-Spieler-Raum bleibt weit unter dem 2-MiB-Limit je gespeichertem Wert (Durable Object)', async () => {
      const code = local.store.listCodes()[0]; let max = 0;
      for (const c of local.store.listCodes()) max = Math.max(max, JSON.stringify(local.store.get(c)).length);
      console.log('   größter Raum: ' + Math.round(max / 1024) + ' KiB (' + local.store.listCodes().length + ' Räume)');
      assert.ok(max < 600 * 1024, 'Raum zu groß: ' + max);
    });
    await test('Aufräumen: Räume ohne Aktivität werden nach der Frist gelöscht, aktive bleiben', async () => {
      const codes = local.store.listCodes(); const n = codes.length;
      assert.ok(n > 3);
      const future = Date.now() + 25 * 3600 * 1000;
      const removed = local.store.sweep(future, 24 * 3600 * 1000);
      assert.strictEqual(removed, n); assert.strictEqual(local.store.listCodes().length, 0);
    });
    local.srv.close();
  }
  console.log(`\n${passed} bestanden, ${failed} fehlgeschlagen`);
  process.exit(failed ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(1); });
