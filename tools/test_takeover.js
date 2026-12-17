// Tests fuer AFTERHOURS (aal-you-ready/play/js/*)   Aufruf: node tools/test_takeover.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const J = path.join(__dirname, '../aal-you-ready/play/js/');
const Rng = require(J + 'rng.js'), Board = require(J + 'board-rules.js'), Eco = require(J + 'economy.js');
const Chars = require(J + 'characters.js'), Battle = require(J + 'battle.js'), Mini = require(J + 'minigame-adapter.js');
const G = require(J + 'game-state.js'), Bots = require(J + 'bots.js');

let n = 0, seq = 0;
const t = (name, fn) => { fn(); n++; console.log('ok', name); };
const id = () => 'a' + (++seq);
const mk = (k = 3, extra) => G.createGame(Object.assign({ seed: 'T', players: Array.from({ length: k }, (_, i) => ({ name: 'P' + (i + 1) })), preset: 'short', config: { seatCashBonus: 0 } }, extra));
const cur = s => G.currentId(s);
const act = (s, a) => { const r = G.apply(s, Object.assign({ id: id() }, a)); assert.ok(r.ok, JSON.stringify(a) + ' -> ' + r.error); return r.state; };
const err = (s, a) => { const r = G.apply(s, Object.assign({ id: id() }, a)); assert.strictEqual(r.ok, false, 'sollte scheitern: ' + JSON.stringify(a)); return r.error; };
// Zufallszustand so setzen, dass der naechste Wurf (2 Wuerfel) genau `total` ergibt
function forceRoll(s, total) {
  for (let k = 1; k < 100000; k++) { const r = Rng.from(k); if (r.die(6) + r.die(6) === total) { s.rng = k; return s; } }
  throw new Error('kein Seed');
}
// Spieler direkt vor ein Feld stellen und Wurf erzwingen
function landOn(s, fieldIdx) {
  const p = s.players[cur(s)];
  if (fieldIdx >= 2 && fieldIdx <= 12) { p.pos = 0; return forceRoll(s, fieldIdx); }   // ohne Start-Ueberquerung
  p.pos = (fieldIdx - 7 + Board.COUNT) % Board.COUNT; return forceRoll(s, 7);
}
const siteIdx = name => Board.FIELDS.findIndex(f => f.name === name);

// ---------- Brett / Grundlagen ----------
t('Brett: 40 Felder, stabile IDs, gueltig, getrennt von 64/80', () => {
  assert.deepStrictEqual(Board.validate(), []);
  assert.strictEqual(Board.COUNT, 40);
  assert.strictEqual(Board.FIELDS[0].id, 'f00'); assert.strictEqual(Board.FIELDS[39].id, 'f39');
  assert.strictEqual(Board.SITE_IDS.length, 16);
  assert.strictEqual(Board.BOARD_ID, 'ayt-40');
});
t('Rng: deterministisch, Shuffle ist Permutation', () => {
  const a = Rng.fromSeed('x'), b = Rng.fromSeed('x');
  for (let i = 0; i < 20; i++) assert.strictEqual(a.next(), b.next());
  const l = [1, 2, 3, 4, 5, 6, 7, 8];
  assert.deepStrictEqual(Rng.fromSeed('y').shuffle(l).sort(), l);
  const r1 = Rng.from(5); r1.next(); const st = r1.state; const r2 = Rng.from(st);
  assert.strictEqual(r1.next(), r2.next());
});
t('Charaktere: 300 Punkte, Grenzen, Rohwerte != normalisiert', () => {
  Chars.AVATARS.forEach(a => assert.deepStrictEqual(Chars.validateAvatar(a), []));
  const sums = new Set(Chars.AVATARS.map(a => JSON.stringify(a.stats)));
  assert.strictEqual(sums.size, Chars.AVATARS.length);
  const x = Chars.normalizeProfile({ resist: 1000, clarity: 1, stamina: 1, cognition: 1, shield: 1 });
  assert.strictEqual(Object.values(x).reduce((p, q) => p + q, 0), 300);
  Object.values(x).forEach(v => assert.ok(v >= 25 && v <= 90));
  assert.strictEqual(Object.values(Chars.normalizeProfile({})).reduce((p, q) => p + q, 0), 300);
  assert.notDeepStrictEqual(Chars.avatar('mimi').raw, Chars.avatar('mimi').stats);
});
t('Level: Schwellen, Maximum, Bonusgrenze 24', () => {
  assert.strictEqual(Chars.levelForXp(0), 1); assert.strictEqual(Chars.levelForXp(59), 1);
  assert.strictEqual(Chars.levelForXp(60), 2); assert.strictEqual(Chars.levelForXp(99999), 5);
  assert.strictEqual(Chars.maxBonusTotal(), 24);
});
t('Wirtschaft: Preise, Gebuehren, Vermoegen', () => {
  const c = Eco.resolveConfig(); const f = Board.FIELDS[1];
  assert.strictEqual(Eco.upgradeCost(c, f.id, 0), 60); assert.strictEqual(Eco.upgradeCost(c, f.id, 1), 100);
  assert.strictEqual(Eco.upgradeCost(c, f.id, 2), null);
  assert.strictEqual(Eco.visitFee(c, f.id, 0), 20); assert.strictEqual(Eco.visitFee(c, f.id, 2), 120);
  assert.strictEqual(Eco.investedValue(c, f.id, 2), 260);
  assert.strictEqual(Eco.netWorth(c, 500, { [f.id]: { owner: 'p1', tier: 1 } }, 'p1'), 500 + 160);
});

// ---------- Spielaufbau ----------
t('createGame: 2..8 Spieler, sonst Fehler; deterministisch; Avatare eindeutig', () => {
  assert.throws(() => mk(1)); assert.throws(() => mk(9));
  for (let k = 2; k <= 8; k++) assert.strictEqual(G.checkInvariants(mk(k)).length, 0);
  assert.deepStrictEqual(mk(4), mk(4));
  assert.ok(new Set(Array.from({ length: 12 }, (_, i) => mk(4, { seed: 'o' + i }).order.join())).size > 1);
  const s = mk(8); assert.strictEqual(new Set(Object.values(s.players).map(p => p.avatarId)).size, 8);
  assert.throws(() => G.createGame({ seed: 1, players: [{ avatarId: 'nova' }, { avatarId: 'nova' }] }));
  Object.values(s.players).forEach(p => assert.strictEqual(p.cash, 1000));
});

// ---------- Zuege, Kauf, Gebuehr, Ausbau ----------
t('Sitzausgleich: spaetere Sitze erhalten mehr Startgeld (deterministisch)', () => {
  const s = G.createGame({ seed: 'sb', players: [{}, {}, {}, {}], preset: 'standard' });
  assert.deepStrictEqual(s.order.map(id => s.players[id].cash), [1000, 1080, 1160, 1240]);
  assert.deepStrictEqual(G.checkInvariants(s), []);
});
t('Wurf, Bewegung, Start-Ueberquerung', () => {
  let s = mk(2); const p = s.players[cur(s)];
  p.pos = 38; forceRoll(s, 7);
  s = act(s, { type: 'roll', playerId: cur(s) });
  const q = s.players[s.order[0]];
  assert.strictEqual(q.pos, 5); assert.strictEqual(q.cash, 1150);
});
t('Kaufen: Preis vom Server, Besitz, Kasse', () => {
  let s = mk(2); landOn(s, siteIdx('Fischhalle'));
  const pid = cur(s);
  s = act(s, { type: 'roll', playerId: pid });
  assert.strictEqual(s.phase, 'buy'); assert.strictEqual(s.pending.price, 100);
  s = act(s, { type: 'buy', playerId: pid });
  assert.strictEqual(s.sites.f02.owner, pid); assert.strictEqual(s.players[pid].cash, 900);
  assert.strictEqual(s.phase, 'manage');
});
t('Ablehnen: kein Besitz, kein Abzug', () => {
  let s = mk(2); landOn(s, 2); const pid = cur(s);
  s = act(s, { type: 'roll', playerId: pid }); s = act(s, { type: 'decline', playerId: pid });
  assert.strictEqual(s.sites.f02.owner, null); assert.strictEqual(s.players[pid].cash, 1000);
});
t('Zu wenig Geld: automatisch uebersprungen, kein Deadlock', () => {
  let s = mk(2); landOn(s, 2); const pid = cur(s); s.players[pid].cash = 50;
  s = act(s, { type: 'roll', playerId: pid });
  assert.strictEqual(s.phase, 'manage'); assert.strictEqual(s.sites.f02.owner, null);
  assert.ok(s.log.some(e => e.type === 'cannot_afford'));
});
t('Besuchsgebuehr je Stufe, Gnadenfrist ohne Schulden', () => {
  let s = mk(2); const a = cur(s), b = s.order[1];
  s.sites.f02 = { owner: b, tier: 2 };           // Club: 120
  s.players[a].pos = 0; forceRoll(s, 2);
  s = act(s, { type: 'roll', playerId: a });
  assert.strictEqual(s.players[a].cash, 880); assert.strictEqual(s.players[b].cash, 1120);
  // Gnadenfrist
  let u = mk(2); const a2 = cur(u), b2 = u.order[1];
  u.sites.f02 = { owner: b2, tier: 2 }; u.players[a2].cash = 30; u.players[a2].pos = 0; forceRoll(u, 2);
  u = act(u, { type: 'roll', playerId: a2 });
  assert.strictEqual(u.players[a2].cash, 0); assert.strictEqual(u.players[b2].cash, 1030);
  assert.strictEqual(u.log.find(e => e.type === 'fee').shortfall, 90);
});
t('Ausbau Grundstueck->Bar->Club, Limit pro Zug, Pruefungen', () => {
  let s = mk(2); const a = cur(s); s.sites.f01 = { owner: a, tier: 0 }; s.sites.f02 = { owner: a, tier: 0 };
  s.phase = 'manage';
  assert.strictEqual(err(s, { type: 'upgrade', playerId: a, siteId: 'f04' }), 'not_owner');
  assert.strictEqual(err(s, { type: 'upgrade', playerId: a, siteId: 'f99' }), 'unknown_site');
  s = act(s, { type: 'upgrade', playerId: a, siteId: 'f01' });
  assert.strictEqual(s.sites.f01.tier, 1); assert.strictEqual(s.players[a].cash, 940);
  assert.strictEqual(err(s, { type: 'upgrade', playerId: a, siteId: 'f02' }), 'upgrade_limit');
  s = act(s, { type: 'end_turn', playerId: a });
  const b = cur(s); s = act(s, { type: 'timeout', playerId: 'system' }); // b rollt per Timeout
  while (cur(s) !== a) s = act(s, { type: 'timeout', playerId: 'system' });
  s.phase = 'manage'; s = act(s, { type: 'upgrade', playerId: a, siteId: 'f01' });
  assert.strictEqual(s.sites.f01.tier, 2); assert.strictEqual(err(s, { type: 'upgrade', playerId: a, siteId: 'f02' }), 'upgrade_limit');
  s.turn.upgrades = 0; assert.strictEqual(err(s, { type: 'upgrade', playerId: a, siteId: 'f01' }), 'max_tier');
  s.sites.f02.tier = 0; s.players[a].cash = 10; assert.strictEqual(err(s, { type: 'upgrade', playerId: a, siteId: 'f02' }), 'insufficient_funds');
});
t('Mehrere Besitzer, mehrere Grundstuecke je Spieler', () => {
  let s = mk(3);
  const [a, b] = s.order; s.sites.f01 = { owner: a, tier: 0 }; s.sites.f02 = { owner: a, tier: 0 }; s.sites.f04 = { owner: b, tier: 0 };
  assert.strictEqual(Eco.netWorth(s.config, 1000, s.sites, a), 1200);
  assert.deepStrictEqual(G.checkInvariants(s), []);
});

// ---------- Schutz: Wiederholung, Reihenfolge, Fremdwerte ----------
t('Wiederholte Aktion (gleiche ID) wirkt nicht doppelt', () => {
  let s = mk(2); landOn(s, 2); const pid = cur(s);
  s = act(s, { type: 'roll', playerId: pid });
  const a = { id: 'buy-1', type: 'buy', playerId: pid };
  const r1 = G.apply(s, a), r2 = G.apply(r1.state, a);
  assert.ok(r2.ok && r2.duplicate); assert.strictEqual(r2.state.players[pid].cash, 900);
  assert.strictEqual(r2.state.revision, r1.state.revision);
});
t('Veraltete Revision, falsche Phase/Spieler, Fremdwerte werden abgelehnt', () => {
  const s = mk(2); const pid = cur(s), other = s.order[1];
  assert.strictEqual(err(s, { type: 'roll', playerId: pid, expectedRevision: 5 }), 'stale_revision');
  assert.strictEqual(err(s, { type: 'roll', playerId: other }), 'not_your_turn');
  assert.strictEqual(err(s, { type: 'buy', playerId: pid }), 'wrong_phase');
  assert.strictEqual(err(s, { type: 'roll', playerId: pid, roll: 12 }), 'client_value_not_allowed');
  assert.strictEqual(err(s, { type: 'buy', playerId: pid, price: 1 }), 'client_value_not_allowed');
  assert.strictEqual(err(s, { type: 'roll', playerId: 'niemand' }), 'unknown_player');
  assert.strictEqual(err(s, { type: 'roll', playerId: 'constructor' }), 'unknown_player');
  assert.strictEqual(err(s, { type: 'nichts', playerId: pid }), 'unknown_action');
  assert.strictEqual(G.apply(s, { type: 'roll', playerId: pid }).error, 'invalid_action');
  assert.strictEqual(G.apply(s, { id: '__proto__', type: 'roll', playerId: pid }).ok, true);
  assert.strictEqual(err(s, { type: 'timeout', playerId: pid }), 'system_only');
  assert.strictEqual(s.revision, 0);   // Eingabe nie veraendert
  const r = G.apply(s, { id: 'ok1', type: 'roll', playerId: pid, expectedRevision: 0 }); assert.ok(r.ok);
});
t('Zustand wird von apply nicht veraendert (Immutabilitaet)', () => {
  const s = mk(2), copy = JSON.stringify(s);
  G.apply(s, { id: 'z', type: 'roll', playerId: cur(s) });
  assert.strictEqual(JSON.stringify(s), copy);
});

// ---------- Minispiel ----------
function toMinigame(s) { landOn(s, siteIdx('Reaktionsrunde')); return act(s, { type: 'roll', playerId: cur(s) }); }
t('Minispiel: Rang, Belohnung, XP genau einmal', () => {
  let s = toMinigame(mk(3)); const ids = s.pending.participants; const host = cur(s);
  const scores = { [ids[0]]: 500, [ids[1]]: 800, [ids[2]]: 650 };
  const act1 = { id: 'mg1', type: 'minigame_result', playerId: host, matchId: s.pending.matchId, gameId: 'reaction', scores };
  const before = ids.map(i => s.players[i].cash);
  const r = G.apply(s, act1); assert.ok(r.ok);
  assert.strictEqual(r.state.players[ids[1]].cash, before[1] + 120);
  assert.strictEqual(r.state.players[ids[2]].cash, before[2] + 70);
  assert.strictEqual(r.state.players[ids[0]].cash, before[0] + 40);
  assert.strictEqual(r.state.players[ids[1]].xp, Chars.XP.minigameParticipation + Chars.XP.minigameWinnerBonus);
  const again = G.apply(r.state, act1); assert.ok(again.duplicate);
  assert.strictEqual(again.state.players[ids[1]].xp, 10);
  assert.strictEqual(r.state.phase, 'manage');
});
t('Minispiel: falsche Match-ID/Spiel/Teilnehmer/Punkte abgelehnt, Abbruch ohne Belohnung', () => {
  const s = toMinigame(mk(3)); const host = cur(s), m = s.pending.matchId;
  const base = { type: 'minigame_result', playerId: host, matchId: m, gameId: 'reaction' };
  assert.strictEqual(err(s, Object.assign({}, base, { matchId: 'mg-99', scores: {} })), 'wrong_match');
  assert.strictEqual(err(s, Object.assign({}, base, { gameId: 'x', scores: {} })), 'wrong_game');
  assert.strictEqual(err(s, Object.assign({}, base, { scores: { zz: 5 } })), 'not_participant');
  assert.strictEqual(err(s, Object.assign({}, base, { scores: { [host]: 5000 } })), 'invalid_score');
  assert.strictEqual(err(s, Object.assign({}, base, { scores: { [host]: -1 } })), 'invalid_score');
  assert.strictEqual(err(s, Object.assign({}, base, { scores: { [host]: NaN } })), 'invalid_score');
  assert.strictEqual(err(s, Object.assign({}, base, { scores: { [host]: '9' } })), 'invalid_score');
  const c = act(s, { type: 'minigame_cancel', playerId: host, matchId: m });
  Object.values(c.players).forEach(p => { assert.strictEqual(p.cash, 1000); assert.strictEqual(p.xp, 0); });
});
t('Minispiel: Zeitueberschreitung loest auf; ohne Wertung kein Gewinnerbonus', () => {
  let s = toMinigame(mk(2)); s = act(s, { type: 'timeout', playerId: 'system' }); assert.strictEqual(s.phase, 'manage');
  let u = toMinigame(mk(2)); const ids = u.pending.participants;
  u = act(u, { type: 'minigame_result', playerId: cur(u), matchId: u.pending.matchId, gameId: 'reaction', scores: { [ids[0]]: 400, [ids[1]]: null } });
  assert.strictEqual(u.players[ids[0]].xp, Chars.XP.minigameParticipation); assert.strictEqual(u.players[ids[1]].xp, 0);
});
t('Adapter: Lebenszyklus, Einmaligkeit, Zeitlimit, Abbruch, Dispose', () => {
  const mk2 = () => Mini.createSession({ matchId: 'm', gameId: 'reaction', participants: ['p1', 'p2'] });
  let s = mk2(); assert.strictEqual(s.submit('p1', { reactionMs: 300 }, 0).error, 'not_running');
  s.start(0);
  assert.strictEqual(s.submit('zz', { reactionMs: 300 }, 1).error, 'not_participant');
  assert.strictEqual(s.submit('p1', { reactionMs: 300 }, 1).score, 700);
  assert.strictEqual(s.submit('p1', { reactionMs: 200 }, 2).error, 'already_submitted');
  assert.strictEqual(s.submit('p2', { falseStart: true }, 3).score, 0);
  assert.strictEqual(s.status, 'done'); assert.strictEqual(s.result.ranks.p1, 0);
  assert.strictEqual(Mini.scoreReaction(50, false), 0);          // unmoeglich schnell
  assert.strictEqual(Mini.scoreReaction(5000, false), 0);
  let calls = 0; s = mk2().start(0); s.onResult(() => calls++);
  assert.strictEqual(s.tick(31000), true); assert.strictEqual(s.status, 'timeout');
  assert.strictEqual(s.cancel(), false); assert.strictEqual(calls, 1);
  assert.strictEqual(s.submit('p1', { reactionMs: 300 }, 32000).error, 'not_running');
  s = mk2().start(0); assert.strictEqual(s.cancel(), true);
  assert.strictEqual(s.toAction('x', 'p1').type, 'minigame_cancel');
  assert.throws(() => mk2().toAction('x', 'p1'));
  s = mk2().start(0); s.dispose(); assert.strictEqual(s.status, 'disposed');
  assert.strictEqual(s.submit('p1', { reactionMs: 300 }, 1).error, 'not_running');
  assert.throws(() => Mini.createSession({ matchId: 'm', gameId: 'nix', participants: [] }));
});
t('Adapter -> Reducer: Ergebnis-Aktion einmalig wirksam', () => {
  let s = toMinigame(mk(2)); const ids = s.pending.participants;
  const sess = Mini.createSession({ matchId: s.pending.matchId, gameId: s.pending.gameId, participants: ids, seed: s.seed }).start(0);
  sess.submit(ids[0], { reactionMs: 250 }, 1); sess.submit(ids[1], { reactionMs: 350 }, 2);
  const a = sess.toAction('res-1', cur(s));
  const r1 = G.apply(s, a), r2 = G.apply(r1.state, a);
  assert.strictEqual(JSON.stringify(r1.state.players), JSON.stringify(r2.state.players));
  assert.strictEqual(r1.state.players[ids[0]].cash, 1120);
});

// ---------- Duell ----------
function toDuel(s) { landOn(s, siteIdx('Duell-Bühne')); return act(s, { type: 'roll', playerId: cur(s) }); }
t('Duell: Herausforderung, beide waehlen, einmaliges Ergebnis, XP, Magie-Ladung', () => {
  let s = toDuel(mk(3)); const a = cur(s); const b = s.pending.candidates[0];
  assert.strictEqual(s.phase, 'battle_pick');
  assert.strictEqual(err(s, { type: 'battle_challenge', playerId: a, opponentId: a }), 'self_duel');
  assert.strictEqual(err(s, { type: 'battle_challenge', playerId: a, opponentId: 'x' }), 'unknown_opponent');
  s = act(s, { type: 'battle_challenge', playerId: a, opponentId: b });
  assert.strictEqual(s.phase, 'battle');
  assert.strictEqual(err(s, { type: 'allocate', playerId: a, stat: 'resist' }), 'locked_in_battle');
  const third = s.order.find(x => x !== a && x !== b);
  assert.strictEqual(err(s, { type: 'battle_choose', playerId: third, useMagic: true }), 'not_participant');
  assert.strictEqual(err(s, { type: 'battle_choose', playerId: a, useMagic: 'ja' }), 'invalid_choice');
  s = act(s, { type: 'battle_choose', playerId: a, useMagic: true });
  assert.strictEqual(err(s, { type: 'battle_choose', playerId: a, useMagic: false }), 'already_chosen');
  s = act(s, { type: 'battle_choose', playerId: b, useMagic: false });
  assert.strictEqual(s.phase, 'manage');
  const d = s.log.filter(e => e.type === 'duel_done'); assert.strictEqual(d.length, 1);
  assert.ok(s.players[a].xp >= 25 && s.players[b].xp >= 25);
  const w = d[0].winner;
  if (w) assert.strictEqual(s.players[w].cash, 1100); else assert.strictEqual(s.players[a].cash, 1000);
  assert.ok(s.players[a].charges <= 3 && s.players[b].charges === 3);
});
t('Duell: kein Gegner mehrfach in derselben Runde, naechste Runde wieder erlaubt', () => {
  let s = toDuel(mk(2)); const a = cur(s), b = s.pending.candidates[0];
  s = act(s, { type: 'battle_challenge', playerId: a, opponentId: b });
  s = act(s, { type: 'timeout', playerId: 'system' });
  assert.strictEqual(s.phase, 'manage');
  assert.deepStrictEqual(G.duelCandidates(s, b), []);
  assert.deepStrictEqual(G.duelCandidates(s, a), []);
  s.phase = 'manage'; s = act(s, { type: 'end_turn', playerId: a });
  const b2 = cur(s); assert.strictEqual(b2, b);
  landOn(s, siteIdx('Duell-Bühne')); s = act(s, { type: 'roll', playerId: b });
  assert.strictEqual(s.phase, 'manage'); assert.ok(s.log.some(e => e.type === 'no_opponent'));
  s.round++; assert.deepStrictEqual(G.duelCandidates(s, b), [a]);
});
t('Duell: Timeout ohne Wahl = ohne Magie; Unentschieden-Pfad ohne Belohnung', () => {
  let s = toDuel(mk(2)); const a = cur(s), b = s.pending.candidates[0];
  s = act(s, { type: 'battle_challenge', playerId: a, opponentId: b });
  s = act(s, { type: 'timeout', playerId: 'system' });
  assert.strictEqual(s.players[a].charges, 3); assert.strictEqual(s.players[b].charges, 3);
  const fx = id => ({ id, stats: { resist: 60, clarity: 60, stamina: 60, cognition: 60, shield: 60 }, magic: null, deficit: null, useMagic: false });
  let draws = 0, winners = 0;
  for (let i = 0; i < 3000; i++) { const r = Battle.runDuel(Rng.from(i), fx('a'), fx('b')); if (r.winner) winners++; else { draws++; assert.strictEqual(r.decidedBy, 'draw'); } }
  assert.ok(draws < 100 && winners > 2900);
  const sd = toDuel(mk(2)); const sk = G.apply(sd, { id: 'sk', type: 'battle_skip', playerId: cur(sd) });
  assert.ok(sk.ok && sk.state.phase === 'manage');
});
t('Duell-Engine: verschiedene Kategorien, hoechstens 3 Runden, deterministisch', () => {
  const A = Battle.fighter('a', Chars.avatar('nova'), {}, true), B = Battle.fighter('b', Chars.avatar('bruno'), {}, true);
  for (let i = 0; i < 500; i++) {
    const r = Battle.runDuel(Rng.from(i), A, B);
    assert.strictEqual(new Set(r.cats).size, 3); assert.ok(r.rounds.length >= 2 && r.rounds.length <= 3);
    assert.deepStrictEqual(r, Battle.runDuel(Rng.from(i), A, B));
  }
});

// ---------- Charakterentwicklung ----------
t('XP einmalig je Ereignis; Level gewaehrt Punkte; Verteilung begrenzt (+8/Wert, +24 gesamt)', () => {
  let s = mk(2); const a = cur(s), p = s.players[a];
  p.xp = 360; p.level = 5; p.points = 24; // Zustand wie nach Level 5
  assert.deepStrictEqual(G.checkInvariants(s), []);
  for (let i = 0; i < 8; i++) s = act(s, { type: 'allocate', playerId: a, stat: 'resist' });
  assert.strictEqual(err(s, { type: 'allocate', playerId: a, stat: 'resist' }), 'stat_cap');
  assert.strictEqual(err(s, { type: 'allocate', playerId: a, stat: 'xyz' }), 'unknown_stat');
  for (const c of ['clarity', 'clarity', 'clarity', 'clarity', 'clarity', 'clarity', 'clarity', 'clarity', 'stamina', 'stamina', 'stamina', 'stamina', 'stamina', 'stamina', 'stamina', 'stamina']) s = act(s, { type: 'allocate', playerId: a, stat: c });
  assert.strictEqual(s.players[a].points, 0); assert.strictEqual(err(s, { type: 'allocate', playerId: a, stat: 'shield' }), 'no_points');
  assert.deepStrictEqual(G.checkInvariants(s), []);
  // Levelaufstieg ueber Minispiel gewaehrt 6 Punkte
  let u = toMinigame(mk(2)); const ids = u.pending.participants; const w = ids[0];
  u.players[w].xp = 50;   // + 10 XP => 60 = Level 2
  u = act(u, { type: 'minigame_result', playerId: cur(u), matchId: u.pending.matchId, gameId: 'reaction', scores: { [ids[0]]: 900, [ids[1]]: 100 } });
  assert.strictEqual(u.players[w].level, 2); assert.strictEqual(u.players[w].points, 6);
  assert.deepStrictEqual(G.checkInvariants(u), []);
});
t('Level-Vorteil ist real, aber begrenzt (Duell-Statistik, 10.000 je Fall)', () => {
  const N = 10000, base = Chars.avatar('zed');
  function wr(spec) {
    const rng = Rng.fromSeed('lv' + JSON.stringify(spec)); let w = 0, d = 0;
    for (let i = 0; i < N; i++) {
      const A = Battle.fighter('a', base, spec, false), B = Battle.fighter('b', base, {}, false);
      const r = Battle.runDuel(rng, A, B); if (r.winner === 'a') w++; else if (!r.winner) d++;
    }
    return (w + d / 2) / N;
  }
  const l2 = wr({ resist: 6 }), l5 = wr({ resist: 8, clarity: 8, stamina: 8 });
  assert.ok(l2 > 0.5 && l5 > l2, `l2=${l2} l5=${l5}`);
  assert.ok(l5 < 0.8, 'Level-Vorteil zu gross: ' + l5);
});
t('Gleiche Stufe: je Avatar-Paar 10.000 Duelle liegen in 44..56 %', () => {
  const N = 10000;
  [false, true].forEach(magic => {
    for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) {
      const A = Chars.AVATARS[i], B = Chars.AVATARS[j], rng = Rng.fromSeed('p|' + A.id + B.id + magic);
      let w = 0, d = 0;
      for (let k = 0; k < N; k++) { const r = Battle.runDuel(rng, Battle.fighter('a', A, {}, magic), Battle.fighter('b', B, {}, magic)); if (r.winner === 'a') w++; else if (!r.winner) d++; }
      const rate = (w + d / 2) / N;
      assert.ok(rate > 0.44 && rate < 0.56, `${A.id}-${B.id} magic=${magic}: ${rate}`);
    }
  });
});

// ---------- Ende, Determinismus, Snapshot ----------
t('Rundenende, gleiche Zugzahl fuer alle, Siegerermittlung, Tie-Break', () => {
  const r = Bots.playGame({ seed: 'end', players: 4, preset: 'short' });
  const s = r.state; assert.strictEqual(s.phase, 'finished');
  Object.values(s.players).forEach(p => assert.strictEqual(p.turns, s.rounds));
  assert.strictEqual(s.result.winnerId, s.result.table[0].playerId);
  for (let i = 1; i < s.result.table.length; i++) assert.ok(s.result.table[i - 1].netWorth >= s.result.table[i].netWorth);
  assert.strictEqual(err(s, { type: 'roll', playerId: cur(s) }), 'game_finished');
  // Gleichstand: Vermoegen -> Bargeld -> XP -> spaeterer Sitz
  const e = mk(3); Object.values(e.players).forEach(p => { p.cash = 1000; p.xp = 0; });
  const st = G.standings(e); assert.strictEqual(st[0].playerId, e.order[2]);
  e.players[e.order[0]].xp = 10; e.players[e.order[0]].level = 1; assert.strictEqual(G.standings(e)[0].playerId, e.order[0]);
  e.players[e.order[1]].cash = 1001; e.players[e.order[1]].xp = 0; assert.strictEqual(G.standings(e)[0].playerId, e.order[1]);
  assert.deepStrictEqual(G.standings(e), G.standings(e));
});
t('Determinismus: gleicher Seed => identischer Spielverlauf', () => {
  const a = Bots.playGame({ seed: 'det', players: 5, preset: 'short' }).state;
  const b = Bots.playGame({ seed: 'det', players: 5, preset: 'short' }).state;
  assert.strictEqual(G.serialize(a), G.serialize(b));
  assert.notStrictEqual(G.serialize(a), G.serialize(Bots.playGame({ seed: 'det2', players: 5, preset: 'short' }).state));
});
t('applyInPlace liefert dasselbe Ergebnis wie apply', () => {
  for (const seed of ['i1', 'i2', 'i3']) {
    const a = Bots.playGame({ seed, players: 3, preset: 'short' }).state;
    const b = Bots.playGame({ seed, players: 3, preset: 'short', inPlace: true }).state;
    assert.strictEqual(G.serialize(a), G.serialize(b));
  }
});
t('Snapshot: Serialisierung mitten im Spiel, Fortsetzung identisch (Neustart/Rejoin)', () => {
  const full = Bots.playGame({ seed: 'snap', players: 3, preset: 'short' });
  // Teilspiel: nach N Aktionen speichern, laden, weiterspielen
  const partial = Bots.playGame({ seed: 'snap', players: 3, preset: 'short', maxActions: 60 }).state;
  assert.notStrictEqual(partial.phase, 'finished');
  const restored = G.deserialize(G.serialize(partial));
  assert.deepStrictEqual(restored, partial);
  // weiterspielen auf Kopie: Bots deterministisch ab gleichem Zustand? -> Reducer-Ebene: gleiche Aktion, gleiches Ergebnis
  const a = { id: 'cont', type: 'timeout', playerId: 'system' };
  assert.strictEqual(G.serialize(G.apply(partial, a).state), G.serialize(G.apply(restored, a).state));
  assert.ok(full.state.phase === 'finished');
  assert.throws(() => G.deserialize('{"version":99}'));
  const bad = JSON.parse(G.serialize(partial)); bad.players[bad.order[0]].cash = -5;
  assert.throws(() => G.deserialize(bad));
});
t('Voller Durchlauf mit 2/4/8 virtuellen Clients, alle Regeln, keine Ablehnung', () => {
  [2, 4, 8].forEach(k => ['short', 'standard'].forEach(preset => ['balanced', 'aggressive', 'cautious', 'random'].forEach((pol, i) => {
    const r = Bots.playGame({ seed: `full|${k}|${preset}|${pol}`, players: k, preset, policies: [pol, 'balanced'] });
    assert.strictEqual(r.state.phase, 'finished'); assert.strictEqual(r.rejected.length, 0, JSON.stringify(r.rejected[0]));
    assert.deepStrictEqual(G.checkInvariants(r.state), []);
    Object.values(r.state.players).forEach(p => { assert.ok(Number.isInteger(p.cash) && p.cash >= 0); assert.strictEqual(p.turns, r.state.rounds); });
  })));
});
t('Jede Phase hat einen Ausweg: nur Timeouts beenden ein Spiel', () => {
  let s = mk(3), guard = 0;
  while (s.phase !== 'finished' && guard++ < 5000) s = act(s, { type: 'timeout', playerId: 'system' });
  assert.strictEqual(s.phase, 'finished');
});
t('legalActions passt zum Reducer (jede angebotene Aktion wird akzeptiert)', () => {
  let s = mk(3);
  for (let i = 0; i < 400 && s.phase !== 'finished'; i++) {
    s.order.forEach(pid => G.legalActions(s, pid).forEach(a => {
      const r = G.apply(s, Object.assign({ id: 'l' + i + a.type + pid, playerId: pid }, a)); assert.ok(r.ok, a.type + ' ' + r.error);
    }));
    s = act(s, { type: 'timeout', playerId: 'system' });
  }
});
t('Wirtschaft: Spiel erzeugt nie negatives Geld; Vermoegen je Bot-Spiel plausibel', () => {
  for (let i = 0; i < 20; i++) {
    const s = Bots.playGame({ seed: 'eco' + i, players: 2 + (i % 7), preset: 'standard', inPlace: true }).state;
    s.result.table.forEach(r => assert.ok(r.cash >= 0 && r.netWorth >= r.cash));
  }
});

// ---------- Branding ----------
t('Branding: neue Dateien enthalten keinen alten Namen/Untertitel', () => {
  const files = [];
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).forEach(e => { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.(js|html|md|css)$/.test(e.name)) files.push(p); });
  walk(J); const labs = path.join(J, '../labs'); if (fs.existsSync(labs)) walk(labs);
  const bad = /aal you ready|after hour takeover|dominik/i;
  files.forEach(f => assert.ok(!bad.test(fs.readFileSync(f, 'utf8')), 'Altname in ' + f));
  const lab = path.join(labs, 'takeover-lab.html');
  if (fs.existsSync(lab)) { const h = fs.readFileSync(lab, 'utf8'); assert.ok(h.includes('AFTERHOURS') && h.includes('OWN THE NIGHT.')); }
});

console.log(`\n${n} Tests bestanden`);
