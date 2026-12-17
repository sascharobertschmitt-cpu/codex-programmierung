/* AFTERHOURS District — local MOCK state adapter for the visual lab (pure logic, no 3D; runs in browser and Node).
 * NOT the canonical game contract: the canonical Batch A state machine lives on another branch. Field ids f00..f11 are visual ids.
 * The visual layer only ever renders snapshot(); prices/fees here are provisional test values. */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.DV3State = factory(); }(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const ROUTE = ['f00', 'f01', 'f02', 'f03', 'f04', 'f05', 'f06', 'f07', 'f08', 'f09', 'f10', 'f11'];
  const LOTS = { // venue per lot field, plot price; stage upgrade prices; equipment prices (levels 1..3)
    f01: { venue: 'fruh', plot: 260 }, f02: { venue: 'markt', plot: 300 }, f04: { venue: 'fabrik', plot: 360 }, f05: { venue: 'hof', plot: 320 },
    f07: { venue: 'loft', plot: 340 }, f08: { venue: 'kessel', plot: 480 }, f09: { venue: 'nacht', plot: 380 }, f11: { venue: 'lager', plot: 280 }
  };
  const STAGE_COST = [0, 220, 380], EQUIP_COST = [0, 150, 220, 300], STAGE_NAMES = ['Brachfläche', 'Bar', 'Club'];
  const CORNER = { f00: 'gate', f03: 'duel', f06: 'event', f10: 'arcade' };
  const PASS_BONUS = 150, START_CASH = 1500;
  const rentOf = lot => lot.stage === 0 ? 0 : 40 + 60 * (lot.stage - 1) + 45 * lot.equip + (lot.stage === 2 ? 60 : 0);

  function newGame(players, opts) {
    const o = Object.assign({ cash: START_CASH, seed: 1 }, opts || {});
    return {
      seed: o.seed, turn: 0, round: 1, phase: 'roll', last: null, log: [],
      players: players.map((p, i) => ({ id: i, name: p.name, avatar: p.avatar, color: p.color, cash: o.cash, pos: 0, laps: 0 })),
      lots: Object.fromEntries(Object.keys(LOTS).map(id => [id, { owner: null, stage: 0, equip: 0 }]))
    };
  }
  function rng(g) { g.seed = (g.seed * 1664525 + 1013904223) >>> 0; return g.seed / 4294967296; }
  const cur = g => g.players[g.turn];
  function note(g, text, kind) { g.log.unshift({ text, kind: kind || 'info' }); if (g.log.length > 40) g.log.pop(); }

  // Roll: returns {roll, path:[fieldIds], events}. Rules: pass Einlass +bonus; land on foreign lot pays rent; phase -> 'act'
  function roll(g, forced) {
    if (g.phase !== 'roll') throw new Error('not in roll phase');
    const p = cur(g), r = forced || (1 + Math.floor(rng(g) * 6)), path = [], events = [];
    for (let i = 0; i < r; i++) { p.pos = (p.pos + 1) % ROUTE.length; path.push(ROUTE[p.pos]); if (p.pos === 0) { p.laps++; p.cash += PASS_BONUS; events.push({ type: 'pass', amount: PASS_BONUS }); } }
    const id = ROUTE[p.pos], lot = g.lots[id];
    if (lot && lot.owner !== null && lot.owner !== p.id) {
      const fee = Math.min(p.cash, rentOf(lot)); p.cash -= fee; g.players[lot.owner].cash += fee; events.push({ type: 'rent', amount: fee, to: lot.owner });
      note(g, `${p.name} zahlt ${fee} € Eintritt an ${g.players[lot.owner].name}`, 'rent');
    }
    g.phase = 'act'; g.last = { roll: r, path, events }; note(g, `${p.name} würfelt ${r}`, 'roll'); return g.last;
  }
  function options(g) {
    const p = cur(g), id = ROUTE[p.pos], lot = g.lots[id], out = { buy: null, upgrade: null, equip: null, field: id, lot: !!lot };
    if (g.phase !== 'act' || !lot) return out;
    if (lot.owner === null && p.cash >= LOTS[id].plot) out.buy = { cost: LOTS[id].plot };
    if (lot.owner === p.id) {
      if (lot.stage < 2 && p.cash >= STAGE_COST[lot.stage + 1]) out.upgrade = { cost: STAGE_COST[lot.stage + 1], to: lot.stage + 1 };
      if (lot.stage >= 1 && lot.equip < 3 && p.cash >= EQUIP_COST[lot.equip + 1]) out.equip = { cost: EQUIP_COST[lot.equip + 1], to: lot.equip + 1 };
    }
    return out;
  }
  function buy(g) { const o = options(g).buy; if (!o) throw new Error('cannot buy'); const p = cur(g), l = g.lots[ROUTE[p.pos]]; p.cash -= o.cost; l.owner = p.id; note(g, `${p.name} kauft ${LOTS[ROUTE[p.pos]].venue} für ${o.cost} €`, 'buy'); return { type: 'buy', field: ROUTE[p.pos] }; }
  function upgrade(g) { const o = options(g).upgrade; if (!o) throw new Error('cannot upgrade'); const p = cur(g), id = ROUTE[p.pos], l = g.lots[id]; p.cash -= o.cost; l.stage = o.to; note(g, `${p.name} baut aus: ${STAGE_NAMES[l.stage]}`, 'upgrade'); return { type: 'upgrade', field: id, stage: l.stage }; }
  function equip(g) { const o = options(g).equip; if (!o) throw new Error('cannot equip'); const p = cur(g), id = ROUTE[p.pos], l = g.lots[id]; p.cash -= o.cost; l.equip = o.to; note(g, `${p.name} rüstet auf: Stufe ${l.equip}`, 'equip'); return { type: 'equip', field: id, equip: l.equip }; }
  function endTurn(g) { if (g.phase !== 'act') throw new Error('not in act phase'); g.turn = (g.turn + 1) % g.players.length; if (g.turn === 0) g.round++; g.phase = 'roll'; g.last = null; }
  function snapshot(g) { return JSON.parse(JSON.stringify({ turn: g.turn, round: g.round, phase: g.phase, players: g.players, lots: g.lots, last: g.last, log: g.log.slice(0, 6) })); }
  return { ROUTE, LOTS, STAGE_COST, EQUIP_COST, STAGE_NAMES, CORNER, PASS_BONUS, START_CASH, rentOf, newGame, roll, options, buy, upgrade, equip, endTurn, snapshot, cur };
}));
