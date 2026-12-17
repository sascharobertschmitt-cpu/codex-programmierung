/* AFTERHOURS District — rollout of the remaining six lots (f01 AFTERWERK, f02 ARKADE, f05 DEPOT, f07 ECHO, f09 KATHODE, f11 HALLE 09).
 * Same stage/equipment API as dv3-ref.js; game mechanics untouched. Owner reference images are not part of the public repo.
 * Camera side: lots with yaw 0 show the local -X flank (AFTERWERK, ARKADE, ECHO, KATHODE), lots with yaw 90 the +X flank (DEPOT, HALLE 09).
 * ?off=rollout falls back to the previous generic builders for all six lots. */
(function (G) {
  'use strict';
  const DV = G.DV3, V = DV.VENUES;
  if (!DV.REF || !DV.FLAGS.on('rollout')) return;
  const { sit, wallLights } = DV.refKit, REF = DV.REF;
  const LW = 90, LE = -90, GY = .13;

  // ------------------------------------------------------------------------------------------------ shared helpers
  // per-lot warm/cool tint through the kit's shared vertex-colour clones (no extra material per lot)
  const start = (kit, key, S, tag) => { const T = (REF[key] && REF[key].tint) || {}; return kit.build(key + tag, n => S[n] || (T[n] ? (S[n] = kit.tint(kit.mats[n], T[n])) : kit.mats[n])); };
  // ground in 2 x 2 m tiles (never rotated: world-projected UVs). pick(x, z) -> 'Slabs' | 'Concrete' | 'Asphalt'
  function ground(b, v, pick) {
    for (let x = -v.W / 2 + 1; x < v.W / 2; x += 2) {
      for (let z = -v.D / 2 + 1; z < v.D / 2; z += 2) b.put('Gen_Ground_' + pick(x, z) + '_2x2', x, GY, z, 0);
      for (const z of [-v.D / 2 - 3, -v.D / 2 - 1]) b.put('Gen_Ground_Slabs_2x2', x, GY + .07, z, 0);
    }
  }
  function street(b, v) {
    const z = -v.D / 2 + .6, xl = v.W / 2 + .3;
    for (const x of [-xl, xl]) { b.put('Gen_Lamp_Street', x, GY, z, 0); b.put('Gen_Pool_Floor', x, GY + .03, z + .5, 0); }
    const n = Math.max(3, Math.round(v.W / 2));
    for (let i = 0; i < n; i++) { const x = -v.W / 2 + .7 + i * (v.W - 1.4) / (n - 1); if (Math.abs(x) > 1.6) b.put('Prop_Bollard', x, GY + .07, -v.D / 2 - 2.7, 0); }
  }
  // fence around the lot with two swung-open gate leaves in the front
  function fence(b, v, panel, gate, o) {
    o = o || {}; const fx = v.W / 2 - .25, fz = -v.D / 2 + .5, bz = v.D / 2 - .3, gw = o.gw || 2.0;
    const run = (x0, x1, z, yaw) => { const n = Math.max(1, Math.round((x1 - x0) / 2.4)), w = (x1 - x0) / n; for (let i = 0; i < n; i++) b.put(panel, x0 + w * (i + .5), GY, z, yaw, { sx: w / 2.4 }); };
    run(-fx, -gw, fz, 0); run(gw, fx, fz, 0);
    b.put(gate, -gw + .5, GY, fz + .85, -62); b.put(gate, gw - .5, GY, fz + .85, 62);   // leaves swing inward, stay on the lot
    if (!o.noBack) run(-fx, fx, bz, 180);
    const n = Math.max(1, Math.round((bz - fz) / 2.4)), w = (bz - fz) / n;
    if (!o.noSides) for (let i = 0; i < n; i++) for (const s of [-1, 1]) b.put(panel, s * fx, GY, fz + w * (i + .5), s < 0 ? LW : LE, { sx: w / 2.4 });
  }
  function weeds(b, list, s) { for (const [x, z, k] of list) b.put(k ? 'Gen_Shrub_' + k : 'Gen_Weeds', x, GY, z, (x * 37 + z * 11) % 180, { s: k ? .6 : (s || 1.3) }); }
  function tufts(b, list) { list.forEach(([x, z], i) => b.put('Gen_Tuft_' + (i % 2 ? 'B' : 'A'), x, GY, z, i * 47, { s: 1.5 })); }
  function planter(b, x, z, k) { b.put('Gen_Planter', x, GY, z, 0); b.put('Gen_Shrub_' + (k || 'A'), x, GY + .72, z, x * 30, { s: .85 }); }
  function people(b, list, y) { for (const [x, z, p, yaw] of list) b.put('Gen_Person_' + p, x, y == null ? GY : y, z, yaw); }
  function sideLights(b, x, zs, y) { const s = Math.sign(x); for (const z of zs) { b.put('Gen_Lamp_Wall', x + s * .36, y, z, s < 0 ? LW : LE); b.put('Gen_Cone_Wall', x + s * .375, y, z, s < 0 ? LW : LE); } }
  function upLights(b, spots, yaw, h) { for (const [x, z] of spots) b.put('Gen_Wash_Chimney', x, GY, z, yaw, { sx: .28, sy: h / 6.5 }); }
  function carpet(b, z) { b.put('Gen_Carpet_1p7x3p4', 0, GY + .005, z - .12, 0); b.put('Gen_Pool_Violet', 0, GY + .03, z - 1.4, 0, { s: .55 }); }
  function equipAt(xs, z) { // equipment (game mechanic) keeps the same three steps: speakers -> subs -> full PA
    return (kit, key, S, level) => {
      const b = start(kit, key, S, '_eq' + level);
      if (level === 1) for (const x of [-xs[0], xs[0]]) b.put('Own_SpeakerPA', x, GY, z, 0, { s: 1.5 });
      if (level === 2) for (const x of [-xs[1], xs[1]]) b.put('Own_Sub', x, GY, z + .3, 0, { s: 1.35 });
      if (level === 3) for (const x of [-xs[2], xs[2]]) b.put('Own_SpeakerPA', x, GY, z + 1.2, 180, { s: 1.6 });
      return b.emit(null);
    };
  }

  // ====================================================================================================================================
  // f01 AFTERWERK — flat concrete/steel works building, steel-grid window bands, container lounges on the roof. Lot 14 x 8.
  // ====================================================================================================================================
  {
    const v = V.fruh, CZ = -1.4, BZ = -1.4, D = 5.4, RY = 7.2;
    REF.fruh = {
      fx: { beam: .04, laser: .05 },
      sign: { club: [0, 3.98, CZ + 4 - .2, 4.6, .9], bar: [-.1, 3.65, BZ + 4 - .2, 3.8, .68] },
      tint: { GEN_Panel: [1.0, .84, .64] }, lightShadows: true,
      plot(kit, key, S) {
        const b = start(kit, key, S, '_s0');
        ground(b, v, (x, z) => z < -1 ? 'Slabs' : 'Concrete');
        fence(b, v, 'Gen_ChainFence_2p4', 'Gen_ChainGate_2p0');
        b.put('AW_Container_Plot', -3.6, GY, .9, 0);
        b.put('Gen_Tote', 2.6, GY, 2.6, 12); b.put('Gen_Pallets', -.2, GY, 1.9, 8); b.put('Gen_Pallets', 3.9, GY, 2.7, -14, { sy: .5 });
        b.put('Gen_Barrel_Rust', -5.0, GY, -1.2, 0); b.put('Gen_Barrel_Rust', -4.2, GY, -1.0, 40);
        b.put('Gen_Pipes', 4.9, GY, .1, 72); b.put('Gen_Footing', 1.0, GY, 1.0, 10, { s: .45 }); b.put('Gen_Rubble', 4.0, GY, -1.6, 40, { s: .7 });
        for (const [x, z] of [[-4.4, -2.7], [-3.6, -2.5], [-2.9, -2.8]]) b.put('Gen_Cone', x, GY, z, 0);
        b.put('Gen_Puddle_A', .8, GY, -.6, 0); b.put('Gen_Puddle_B', 2.2, GY, -2.3, 60);
        weeds(b, [[-6.4, -2.6], [-6.4, .2], [-6.4, 3.3], [6.4, -2.2], [6.4, 1.8], [-1.6, 3.4], [1.2, 3.5], [5.6, 3.4]]);
        tufts(b, [[-5.2, 2.6], [-1.4, -.6], [.6, 2.8], [3.0, .4], [-2.2, -1.8], [5.4, -.9], [1.6, -3.0], [-6.0, 1.6]]);
        street(b, v);
        return b.emit(null);
      },
      bar(kit, key, S) {
        const b = start(kit, key, S, '_s1'), X = -1.3, W = 8.4;
        ground(b, v, () => 'Slabs');
        b.put('AW_Front_Bar', X, 0, BZ, 0);
        for (const s of [-1, 1]) b.put('AW_Side_Bar', X + s * W / 2, 0, BZ + D / 2, s < 0 ? LW : LE);
        b.put('AW_Roof_Bar', X, 0, BZ, 0);
        b.put('AW_Canopy_Bar', X + .9, 0, BZ, 0);
        b.put('AW_Container_Annex', 4.65, GY, BZ + .25, 0);
        b.put('Gen_AC', X + 2.9, 4.06, BZ + 3.9, 0, { s: .85 }); b.put('Gen_Vent', X + 1.4, 4.06, BZ + 4.6, 0, { s: .7 });
        for (const dx of [-.9, 0, .9]) b.put('Gen_Lamp_Wall', -.1 + dx, 4.02, BZ - .1, 0, { s: .7 });
        wallLights(b, [X - 3.7, X + 3.7], BZ, 2.6);
        sit(b, -3.6, -3.0, [[200, 'Sit_B'], [320, 'Sit_C'], [80, 'Sit_D']]);
        sit(b, 3.3, -2.8, [[340, 'Sit_D'], [215, 'Sit_B'], [95, 'Sit_C']]);
        planter(b, -6.2, -2.6); planter(b, 6.4, -1.9, 'B'); planter(b, 5.6, -2.4, 'A');
        b.put('Gen_Ivy_Low', X - W / 2 - .36, .2, BZ + 1.2, LW);
        tufts(b, [[-6.3, 2.0], [-6.4, .4], [6.4, 2.6]]);
        street(b, v);
        return b.emit(null);
      },
      club(kit, key, S) {
        const b = start(kit, key, S, '_s2');
        ground(b, v, () => 'Slabs');
        b.put('AW_Front_Club', 0, 0, CZ, 0);
        for (const s of [-1, 1]) b.put('AW_Side_Club', s * 6, 0, CZ + D / 2, s < 0 ? LW : LE);
        b.put('AW_Roof_Club', 0, 0, CZ, 0);
        b.put('AW_Canopy_Club', 0, 0, CZ, 0);
        upLights(b, [-5.75, -1.95, 1.95, 5.75].map(x => [x, CZ - .42]), 0, 4.6);
        for (const dx of [-1.1, 0, 1.1]) b.put('Gen_Lamp_Wall', dx, 4.4, CZ - .12, 0, { s: .75 });
        sideLights(b, -6, [CZ + .25, CZ + D - .3], 2.9);
        // visible flank: service ladder and ivy
        b.put('Gen_Ladder_7', -6.02, 0, CZ + 2.7, LW);
        b.put('Gen_Ivy_Tall', -6.34, .2, CZ + 4.4, LW);
        // roof terrace: two container lounges, tables, railing, string lights
        const Y = RY + .08;
        b.put('AW_Container_Lounge', -3.5, Y, CZ + 1.6, 0);
        b.put('AW_Container_Roof', 4.0, Y, CZ + 3.2, 0);
        for (const x of [-5, -3, -1, 1, 3, 5]) b.put('Gen_Railing_2', x, RY + .3, CZ + .1, 0);
        for (const s of [-1, 1]) for (const z of [1.1, 3.1]) b.put('Gen_Railing_2', s * 5.85, RY + .3, CZ + z, LW);
        for (const [tx, tz] of [[.4, 1.3], [1.9, 3.6]]) { b.put('Gen_Table', tx, Y, CZ + tz, 0); for (const [dx, p, yaw] of [[-.68, 'Sit_B', -90], [.68, 'Sit_D', 90]]) { b.put('Gen_Chair', tx + dx, Y, CZ + tz, yaw); b.put('Gen_Person_' + p, tx + dx, Y, CZ + tz, yaw); } }
        people(b, [[3.4, CZ + 1.0, 'Stand_B', 200], [-.6, CZ + 4.0, 'Talk_A', 150]], Y);
        b.put('Gen_StringLights_5', -.2, Y, CZ + 2.4, 0, { sx: 1.9 }); b.put('Gen_StringLights_5', 0, Y, CZ + D - .3, 0, { sx: 2.2 });
        b.put('Gen_AC', -5.2, Y, CZ + D - .7, 0, { s: .7 });
        planter(b, -5.9, -2.3); planter(b, -2.5, -2.2, 'B'); planter(b, 2.5, -2.2); planter(b, 6.2, -2.3, 'B'); planter(b, -6.4, -.2, 'B');
        carpet(b, CZ);
        people(b, [[-1.1, -2.7, 'Stand_A', 180], [-.4, -3.2, 'Talk_D', 160], [1.0, -2.9, 'Door_A', 10], [3.6, -3.1, 'Talk_A', 205], [4.3, -2.6, 'Talk_E', 140], [-3.6, -3.0, 'Stand_C', 185]]);
        street(b, v);
        return b.emit(null);
      },
      equip: equipAt([3.9, 5.0, 6.2], -3.0)
    };
  }
  DV.ROLLOUT_READY = true;
})(window);
