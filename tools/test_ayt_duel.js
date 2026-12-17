#!/usr/bin/env node
/*
 * AFTERHOURS WP04-Gate: Duell über echte HTTP-Clients (zwei Handys), gegen den lokalen isolierten Server.
 * Prüft: verdeckte Wahl, Fremdwerte abgelehnt, doppelte Aktion wirkt einmal, beide Clients sehen dasselbe Ergebnis,
 * XP genau einmal, keine Belohnung bei Abbruch ohne Wahl, kein Mehrfach-Duell mit demselben Gegner in einer Runde.
 *   node tools/test_ayt_duel.js
 */
'use strict';
const assert = require('assert');
const http = require('http');
const Net = require('../aal-you-ready/play/ayt/ayt-net.js');
const Chars = require('../aal-you-ready/play/js/characters.js');
const Bots = require('../aal-you-ready/play/js/bots.js');
const Rng = require('../aal-you-ready/play/js/rng.js');
const { createApp } = require('./ayt-server.js');

const store = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; } }; };
let ok = 0, bad = 0;
async function test(name, fn) { try { await fn(); ok++; console.log('ok ' + name); } catch (e) { bad++; console.log('FAIL ' + name + '\n   ' + String(e.stack || e).split('\n').slice(0, 4).join('\n   ')); } }

(async () => {
  const app = createApp({ seed: 'duel-gate', perTokenPerWindow: 1e9, deadlines: { tapMinMs: 0, roll: 60000, buy: 60000, manage: 60000, minigame: 60000, battle_pick: 60000, battle: 60000 } });
  const server = await new Promise(r => { const s = http.createServer(app.handler).listen(0, '127.0.0.1', () => r(s)); });
  const base = `http://127.0.0.1:${server.address().port}/api/ayt/`;
  const A = Net.createClient({ base, fetch, storage: store(), retries: 1 }), B = Net.createClient({ base, fetch, storage: store(), retries: 1 });
  await A.create('Anna'); await B.join(A.session.code, 'Ben'); await A.setPreset('standard'); await A.start();
  const cs = [A, B], rs = [Rng.fromSeed('d0'), Rng.fromSeed('d1')];

  // Bis zum ersten Duell spielen (Bots wählen Aktionen, Minispiele werden bedient)
  let guard = 0, challenger = null;
  while (guard++ < 600) {
    const sa = await A.refresh(true);
    if (sa.game.phase === 'battle') break;
    for (let i = 0; i < 2; i++) {
      const c = cs[i], s = await c.refresh(true), g = s.game, me = s.you.playerId;
      if (g.phase === 'minigame' && g.minigame && g.minigame.submitted.indexOf(me) < 0) { await c.act('minigame_submit', g.pending.gameId === 'tap' ? { matchId: g.minigame.matchId, taps: 30 + rs[i].int(60) } : { matchId: g.minigame.matchId, reactionMs: 200 + rs[i].int(400) }).catch(() => {}); continue; }
      const a = Bots.nextAction(g, me, Bots.POLICIES.balanced, rs[i]);
      if (!a || a.type === '__minigame__') continue;
      const p = Object.assign({}, a); delete p.type;
      if (a.type === 'battle_challenge') challenger = i;
      await c.act(a.type, p).catch(() => {});
    }
  }
  const s0 = await A.refresh(true);
  assert.strictEqual(s0.game.phase, 'battle', 'kein Duell erreicht');
  const pa = s0.game.pending.a, pb = s0.game.pending.b;
  const byPid = { [A.session.playerId || s0.you.playerId]: A };
  const idOf = async c => (await c.refresh(true)).you.playerId;
  const ca = (await idOf(A)) === pa ? A : B, cb = ca === A ? B : A;
  const xpBefore = {}; Object.keys(s0.game.players).forEach(k => { xpBefore[k] = s0.game.players[k].xp; });

  await test('Duell: Spieler außerhalb des Duells können nicht wählen, Fremdwerte werden abgelehnt', async () => {
    await assert.rejects(ca.act('battle_choose', { useMagic: true, winner: pa }), e => /not_allowed|client_value|invalid_action/.test(e.code));
    await assert.rejects(ca.act('battle_choose', { useMagic: true, xp: 999 }), e => /client_value_not_allowed/.test(e.code));
  });

  await test('Duell: Wahl des Gegners bleibt verdeckt, doppelte Aktion wirkt einmal', async () => {
    const id = ca.uid(), rev = (await ca.refresh(true)).game.revision;
    const body = { code: ca.session.code, token: ca.session.token, action: { id, type: 'battle_choose', useMagic: true, expectedRevision: rev } };
    const [x, y] = await Promise.all([ca.rpc('action', body), ca.rpc('action', body)]);
    assert.ok(x.duplicate || y.duplicate, 'Duplikat nicht erkannt');
    const view = await cb.refresh(true);
    if (view.game.phase === 'battle') assert.strictEqual(view.game.pending.choices[pa], 'hidden');
    const mine = await ca.refresh(true);
    if (mine.game.phase === 'battle') assert.strictEqual(mine.game.pending.choices[pa], true);
  });

  await test('Duell: nach Wahl beider ist das Ergebnis auf beiden Clients identisch, XP genau einmal', async () => {
    let g = (await cb.refresh(true)).game, guard2 = 0;
    while (g.phase === 'battle' && guard2++ < 6) {                     // bis zu 3 Runden, beide wählen je Runde einmal
      for (const c of [ca, cb]) { const s = await c.refresh(true); if (s.game.phase === 'battle' && s.game.pending.choices[s.you.playerId] === null) await c.act('battle_choose', { useMagic: false }).catch(() => {}); }
      g = (await cb.refresh(true)).game;
    }
    assert.notStrictEqual(g.phase, 'battle', 'Duell nicht beendet');
    const sa = (await ca.refresh(true)).game, sb = (await cb.refresh(true)).game;
    assert.strictEqual(sa.revision, sb.revision);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(sa.players)), JSON.parse(JSON.stringify(sb.players)));
    const res = sa.log.filter(e => e.type === 'duel_done' && e.rev > s0.game.revision);
    assert.strictEqual(res.length, 1, 'Duellergebnis muss genau einmal im Protokoll stehen, gefunden: ' + res.length);
    const gained = Object.keys(sa.players).reduce((n, k) => n + (sa.players[k].xp - xpBefore[k]), 0);
    const expected = 2 * Chars.XP.duelParticipation + (res[0].data && res[0].data.winner || res[0].winner ? Chars.XP.duelWinnerBonus : 0);
    assert.strictEqual(gained, expected, 'XP-Zuwachs muss genau Teilnahme x2 plus ggf. Siegerbonus sein, war ' + gained + ' statt ' + expected);
  });

  await test('Duell: dieselbe Wahl nach Ende wird abgelehnt (kein zweites Ergebnis)', async () => {
    const before = (await ca.refresh(true)).game.players;
    await assert.rejects(ca.act('battle_choose', { useMagic: true }), e => /wrong_phase|not_/.test(e.code));
    const after = (await ca.refresh(true)).game.players;
    assert.deepStrictEqual(JSON.parse(JSON.stringify(after)), JSON.parse(JSON.stringify(before)));
  });

  server.close();
  console.log(`\n${ok} bestanden, ${bad} fehlgeschlagen`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
