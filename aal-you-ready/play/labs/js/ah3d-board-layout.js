/* AFTERHOURS board layout: 64 stable field IDs on a closed rectangular route (renderer-independent; 2D and 3D both consume it).
 * Field kinds follow WP02 suggestions. NOTE: kinds/counts are a provisional visual layout; Batch A owns the rule-side field table.
 * IDs are F00..F63, clockwise from the START corner. Positions in metres (x east, z north). UMD. */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else { root.AH3D = root.AH3D || {}; root.AH3D.Board = factory(); } })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const COLS = 19, ROWS = 15, STEP = 5; // perimeter fields = 2*(COLS-1) + 2*(ROWS-1) = 64
  const DISTRICTS = [
    { id: 'warehouse-row', name: 'Warehouse Row', landmark: 'Crane gantry & loading docks', hue: '#a64bff' },
    { id: 'neon-mile', name: 'Neon Mile', landmark: 'Cross-street neon arch', hue: '#ff2bd6' },
    { id: 'harbour-docks', name: 'Harbour Docks', landmark: 'Container stack tower', hue: '#00e5ff' },
    { id: 'rooftop-quarter', name: 'Rooftop Quarter', landmark: 'Water-tower skyline', hue: '#b6ff3c' }
  ];
  // special fields by index (corners 0/18/32/50 are start + events); everything else is a property parcel
  const SPECIAL = { S: [0], M: [3, 11, 20, 27, 36, 43, 52, 59], B: [6, 15, 24, 34, 41, 48, 56, 62], L: [9, 16, 25, 45, 57], A: [13, 29, 38, 53, 61], E: [18, 22, 31, 32, 44, 50] };
  const TEMPLATE = Array.from({ length: 64 }, (_, n) => (Object.entries(SPECIAL).find(([k, v]) => v.includes(n)) || ['P'])[0]).join('');
  const KINDS = { S: 'start', P: 'property', A: 'activity', L: 'slf', E: 'event', M: 'minigame', B: 'battle' };
  function build() {
    const pts = []; // clockwise from (0,0): east along the south edge, north up the east edge, west along the north edge, south down the west edge
    for (let i = 0; i < COLS - 1; i++) pts.push([i, 0]); for (let j = 0; j < ROWS - 1; j++) pts.push([COLS - 1, j]); for (let i = COLS - 1; i > 0; i--) pts.push([i, ROWS - 1]); for (let j = ROWS - 1; j > 0; j--) pts.push([0, j]);
    const cx = (COLS - 1) / 2, cz = (ROWS - 1) / 2, side = n => n < COLS - 1 ? 0 : n < COLS - 1 + ROWS - 1 ? 1 : n < 2 * (COLS - 1) + ROWS - 1 ? 2 : 3;
    return pts.map((p, n) => { const id = 'F' + String(n).padStart(2, '0'), s = side(n), kind = KINDS[TEMPLATE[n]];
      const outward = [[0, -1], [1, 0], [0, 1], [-1, 0]][s]; // direction away from the route centre = parcel side
      return { n, id, kind, district: DISTRICTS[s].id, x: (p[0] - cx) * STEP, z: (p[1] - cz) * STEP, outward, parcel: kind === 'property' }; });
  }
  const FIELDS = build(), BY_ID = Object.fromEntries(FIELDS.map(f => [f.id, f]));
  // forward route from a to b (exclusive of a, inclusive of b); steps ≥ 0
  function path(fromId, toId) { const a = BY_ID[fromId], b = BY_ID[toId]; if (!a || !b) throw new Error('unknown field'); const out = []; let n = a.n; while (n !== b.n) { n = (n + 1) % FIELDS.length; out.push(FIELDS[n].id); } return out; }
  function advance(fromId, steps) { if (!BY_ID[fromId] || !Number.isInteger(steps) || steps < 0) throw new Error('bad advance'); return FIELDS[(BY_ID[fromId].n + steps) % FIELDS.length].id; }
  // Platform-neutral description of a game-state snapshot. Both the 2D board and the 3D view MUST render exactly this.
  // snapshot = { tokens: {playerId: fieldId}, props: {fieldId: {owner, stage:0..2, equip:0..3}}, players:[{id,name}] }
  function describe(snap) {
    const tokens = {}; for (const [pid, fid] of Object.entries(snap.tokens || {})) { if (!BY_ID[fid]) throw new Error('token on unknown field ' + fid); (tokens[fid] = tokens[fid] || []).push(pid); }
    return FIELDS.map(f => { const p = (snap.props || {})[f.id]; if (p && !f.parcel) throw new Error('ownership on non-property field ' + f.id); return { id: f.id, kind: f.kind, district: f.district, owner: p ? p.owner : null, stage: p ? p.stage : f.parcel ? 0 : null, equip: p ? p.equip || 0 : 0, tokens: (tokens[f.id] || []).sort() }; });
  }
  return { COLS, ROWS, STEP, DISTRICTS, FIELDS, BY_ID, path, advance, describe, KIND_COUNTS: FIELDS.reduce((m, f) => (m[f.kind] = (m[f.kind] || 0) + 1, m), {}) };
});
