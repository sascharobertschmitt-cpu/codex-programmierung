// District lab mock-state tests (pure logic). Run: node aal-you-ready/tools/visual/district-v2/test_state.cjs
const assert = require('assert'); const S = require('../../../play/labs/js/dv3-state.js');
const P = [{ name: 'A' }, { name: 'B' }, { name: 'C' }];
let g = S.newGame(P, { seed: 11, cash: 3000 }); assert.equal(g.players[0].cash, 3000);
// buy -> upgrade -> equip, funds and ownership
S.roll(g, 1); assert.equal(g.phase, 'act'); assert.ok(S.options(g).buy); const price = S.LOTS.f01.plot; S.buy(g); assert.equal(g.lots.f01.owner, 0); assert.equal(g.players[0].cash, 3000 - price);
S.upgrade(g); assert.equal(g.lots.f01.stage, 1); S.upgrade(g); assert.equal(g.lots.f01.stage, 2); assert.throws(() => S.upgrade(g)); S.equip(g); S.equip(g); S.equip(g); assert.equal(g.lots.f01.equip, 3); assert.throws(() => S.equip(g));
S.endTurn(g); assert.equal(g.turn, 1);
// rent: B lands on A's lot, pays rentOf, A receives it
const before = [g.players[0].cash, g.players[1].cash]; S.roll(g, 1); const fee = S.rentOf(g.lots.f01); assert.equal(g.players[1].cash, before[1] - fee); assert.equal(g.players[0].cash, before[0] + fee); assert.ok(!S.options(g).buy);
// cannot act out of phase / cannot buy owned lot / cannot buy without funds
assert.throws(() => S.roll(g)); S.endTurn(g); assert.throws(() => S.endTurn(g));
let h = S.newGame(P, { cash: 10 });
// full upgrade path costs more than the start cash (balance note): 260+220+380+150+220+300 > 1500
assert.ok(S.LOTS.f01.plot + S.STAGE_COST[1] + S.STAGE_COST[2] + S.EQUIP_COST[1] + S.EQUIP_COST[2] + S.EQUIP_COST[3] > S.START_CASH); S.roll(h, 8); assert.equal(S.options(h).buy, null); assert.throws(() => S.buy(h));
// route wrap + pass bonus
let w = S.newGame(P, {}); w.players[0].pos = 10; const r = S.roll(w, 4); assert.equal(w.players[0].pos, 2); assert.equal(w.players[0].laps, 1); assert.ok(r.events.some(e => e.type === 'pass' && e.amount === S.PASS_BONUS));
// snapshot is a deep copy
const sn = S.snapshot(g); sn.players[0].cash = -1; assert.notEqual(g.players[0].cash, -1);
// every lot field has a venue; 12 route fields
assert.equal(S.ROUTE.length, 12); assert.equal(Object.keys(S.LOTS).length, 8);
console.log('state tests passed');
