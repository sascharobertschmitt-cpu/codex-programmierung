// Node tests: board layout / route / snapshot description. Run: node tools/test_ah3d_board.js
const assert = require('assert'); const Bd = require('../aal-you-ready/play/labs/js/ah3d-board-layout.js'); let n = 0;
const t = (name, fn) => { try { fn(); n++; console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
t('exactly 64 unique stable IDs F00..F63', () => { assert.strictEqual(Bd.FIELDS.length, 64); assert.strictEqual(new Set(Bd.FIELDS.map(f => f.id)).size, 64); Bd.FIELDS.forEach((f, i) => assert.strictEqual(f.id, 'F' + String(i).padStart(2, '0'))); });
t('closed loop: consecutive fields exactly one step (5 m) apart, last → first', () => { for (let i = 0; i < 64; i++) { const a = Bd.FIELDS[i], b = Bd.FIELDS[(i + 1) % 64]; assert.strictEqual(Math.round(Math.hypot(a.x - b.x, a.z - b.z) * 100) / 100, Bd.STEP, a.id + '->' + b.id); } });
t('no two fields share a position', () => assert.strictEqual(new Set(Bd.FIELDS.map(f => f.x + ',' + f.z)).size, 64));
t('F00 is the only start; kinds counts are as designed and sum to 64', () => { const c = Bd.KIND_COUNTS; assert.strictEqual(c.start, 1); assert.strictEqual(Bd.FIELDS[0].kind, 'start'); assert.strictEqual(Object.values(c).reduce((a, b) => a + b, 0), 64); console.log('     kinds', JSON.stringify(c)); assert(c.property >= 28 && c.minigame >= 6 && c.battle >= 6 && c.slf >= 3 && c.activity >= 3 && c.event >= 3); });
t('no corner field is a property parcel without an outward direction; parcels have outward vector', () => Bd.FIELDS.filter(f => f.parcel).forEach(f => assert(f.outward && Math.abs(f.outward[0]) + Math.abs(f.outward[1]) === 1)));
t('every district has fields and a landmark', () => Bd.DISTRICTS.forEach(d => { assert(d.landmark); assert(Bd.FIELDS.some(f => f.district === d.id)); }));
t('path/advance: wraps around, rejects bad input', () => { assert.deepStrictEqual(Bd.path('F62', 'F01'), ['F63', 'F00', 'F01']); assert.deepStrictEqual(Bd.path('F05', 'F05'), []); assert.strictEqual(Bd.advance('F60', 7), 'F03'); assert.throws(() => Bd.advance('F60', -1)); assert.throws(() => Bd.advance('X', 1)); assert.throws(() => Bd.path('F00', 'F99')); });
t('describe(): deterministic, groups tokens, rejects bad snapshots (shared 2D/3D truth)', () => {
  const snap = { tokens: { p2: 'F07', p1: 'F07', p3: 'F00' }, props: { F01: { owner: 'p1', stage: 2, equip: 3 } } }; const d = Bd.describe(snap); assert.deepStrictEqual(d, Bd.describe(JSON.parse(JSON.stringify(snap)))); assert.deepStrictEqual(d[7].tokens, ['p1', 'p2']); assert.strictEqual(d[1].stage, 2); assert.strictEqual(d[2].stage, 0); assert.strictEqual(d[0].stage, null);
  assert.throws(() => Bd.describe({ tokens: { p1: 'F99' } })); assert.throws(() => Bd.describe({ props: { F00: { owner: 'p1', stage: 1 } } }));
});
console.log(n + ' tests passed');
