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
  // ====================================================================================================================================
  // f02 ARKADE — brick market hall with round arches, green awnings, seamed roof and a glazed lantern. Lot 14 x 10.
  // ====================================================================================================================================
  {
    const v = V.markt, CZ = -2.1, BZ = -1.6, D = 6.8;
    REF.markt = {
      fx: { beam: .04, laser: .05 }, lightShadows: true, tint: { GEN_Brick: [1.38, 1.05, .84] },
      sign: { club: [0, 7.55, CZ + 5 - .2, 4.4, .85], bar: [0, 4.2, BZ + 5 - .46, 3.4, .66] },
      plot(kit, key, S) {
        const b = start(kit, key, S, '_s0');
        ground(b, v, (x, z) => z < -2 ? 'Slabs' : 'Concrete');
        fence(b, v, 'Gen_Fence_2p4', 'Gen_Gate_2p2', { gw: 2.2 });
        b.put('Gen_Stall_Bare', -4.0, GY, -.6, 6); b.put('Gen_Stall_Tarp', 2.6, GY, 1.7, -4);
        b.put('Gen_Bench_Wood', -4.3, GY, -.2, 6); b.put('Gen_Bench_Wood', -3.0, GY, -2.2, -8, { s: .8 }); b.put('Gen_Bench_Wood', 2.4, GY, 2.6, -4);
        b.put('Gen_TarpPile', 4.8, GY, -.9, 14);
        for (const [x, z, r, n] of [[-1.2, 3.6, 12, 2], [3.9, -2.2, -18, 1], [5.6, -2.0, 8, 2], [-.2, 3.8, -6, 1]]) for (let i = 0; i < n; i++) b.put('Gen_Crate_Wood', x, GY + i * .65, z, r + i * 14);
        b.put('Gen_Crate_Green', -2.0, GY, -2.9, 22); b.put('Gen_Pallets', 5.3, GY, .6, -10, { sy: .6 });
        b.put('Gen_Puddle_A', .4, GY, -.8, 0); b.put('Gen_Puddle_B', -1.6, GY, 1.4, 50);
        weeds(b, [[-6.4, -3.6], [-6.4, -.8], [-6.4, 2.2], [6.4, -3.0], [6.4, 1.0], [6.4, 3.8], [-3.8, 4.3], [1.4, 4.4]]);
        tufts(b, [[-1.0, .6], [1.6, -3.4], [-5.2, 3.0], [3.2, -.4], [-2.8, 1.8], [.8, 2.6]]);
        street(b, v);
        return b.emit(null);
      },
      bar(kit, key, S) {
        const b = start(kit, key, S, '_s1'), W = 9.6, BD = 5.8, H = 4.7;
        ground(b, v, () => 'Slabs');
        b.put('AR_Front_Bar', 0, 0, BZ, 0);
        for (const s of [-1, 1]) b.put('AR_Side_Bar', s * W / 2, 0, BZ + BD / 2, s < 0 ? LW : LE);
        b.put('AR_Roof_Bar', 0, 0, BZ, 0);
        for (const x of [-2.25, 2.25]) b.put('AR_Awning_Bar', x, 0, BZ - .04, 0);
        for (const s of [-1, 1]) for (const z of [BZ + .05, BZ + BD - .1]) b.put('Gen_Cap_Stone', s * (W / 2 - .2), H + .2, z, 0);
        for (const dx of [-1.0, 0, 1.0]) b.put('Gen_Lamp_Wall', dx, 4.72, BZ - .12, 0, { s: .7 });
        wallLights(b, [-4.55, 0, 4.55], BZ - .28, 2.2); upLights(b, [-4.5, 0, 4.5].map(x => [x, BZ - .5]), 0, 3.4);
        b.put('Gen_AC', -3.2, H + .06, BZ + 4.7, 0, { s: .8 });
        b.put('Gen_Ivy_Tall', -W / 2 - .36, .2, BZ + .9, LW, { sy: .8 });
        sit(b, -3.3, -3.4, [[200, 'Sit_B'], [320, 'Sit_C'], [80, 'Sit_D']]);
        sit(b, 3.5, -3.2, [[340, 'Sit_D'], [215, 'Sit_B'], [95, 'Sit_C']]);
        planter(b, -5.8, -3.0); planter(b, 5.8, -2.4, 'B'); planter(b, -5.9, .2, 'B');
        street(b, v);
        return b.emit(null);
      },
      club(kit, key, S) {
        const b = start(kit, key, S, '_s2'), W = 12.6;
        ground(b, v, () => 'Slabs');
        b.put('AR_Front_Club', 0, 0, CZ, 0);
        for (const s of [-1, 1]) b.put('AR_Side_Club', s * W / 2, 0, CZ + D / 2, s < 0 ? LW : LE);
        b.put('AR_Roof_Hall', 0, 0, CZ, 0);
        b.put('AR_Lantern', 0, 8.45, CZ + 4.0, LW);
        for (const x of [-4.0, 0, 4.0]) b.put('AR_Awning_Club', x, 0, CZ - .04, 0);
        for (const x of [-6.05, -3.1, 3.1, 6.05]) b.put('Gen_Cap_Stone', x, Math.abs(x) < 4 ? 8.75 : 7.65, CZ + .1, 0);
        for (const dx of [-1.3, 0, 1.3]) b.put('Gen_Lamp_Wall', dx, 8.2, CZ - .12, 0, { s: .75 });
        upLights(b, [-5.95, -2.05, 2.05, 5.95].map(x => [x, CZ - .5]), 0, 5.6);
        sideLights(b, -W / 2, [CZ + 2.35, CZ + 4.45], 2.9);
        b.put('Gen_Ivy_Tall', -W / 2 - .36, .2, CZ + .7, LW);
        carpet(b, CZ);
        people(b, [[-1.1, -3.4, 'Stand_A', 180], [-.4, -3.9, 'Talk_D', 160], [1.0, -3.6, 'Door_A', 10], [3.6, -3.8, 'Talk_A', 205], [4.3, -3.3, 'Talk_E', 140], [-4.6, -3.7, 'Stand_C', 185]]);
        for (const [x, z] of [[-5.3, -3.0], [-4.5, -2.9], [5.2, -2.9]]) b.put('Gen_Crate_Green', x, GY, z, x * 20);
        planter(b, -6.1, -3.2); planter(b, -2.2, -2.8, 'B'); planter(b, 2.2, -2.8); planter(b, 6.3, -3.0, 'B'); planter(b, -6.6, .8, 'B');
        street(b, v);
        return b.emit(null);
      },
      equip: equipAt([3.9, 5.0, 6.2], -3.8)
    };
  }
  // ====================================================================================================================================
  // f05 DEPOT — precast logistics hall with blue bands, roller gates 01/03 and a control tower. Lot 12 x 10, yaw 90 (+X flank visible).
  // ====================================================================================================================================
  {
    const v = V.hof, CZ = -1.9, BZ = -1.4, D = 6.0, RY = 6.8;
    REF.hof = {
      fx: { beam: .04, laser: .05 }, lightShadows: true, tint: { GEN_Panel: [.98, .9, .76] },
      sign: { club: [0, 3.8, CZ + 5 - .24, 3.8, .78], bar: [1.6, 3.62, BZ + 5 - .24, 3.3, .68] },
      plot(kit, key, S) {
        const b = start(kit, key, S, '_s0');
        ground(b, v, (x, z) => z < -3 ? 'Slabs' : 'Asphalt');
        fence(b, v, 'Gen_ChainFence_2p4', 'Gen_ChainGate_Band');
        b.put('Gen_Parking_F05', 0, GY + .012, 0, 0);
        for (const x of [-2.4, 0, 2.4]) b.put('Gen_WheelStop', x, GY, 2.9, 0);
        b.put('Gen_Barrier', -4.0, GY, 3.6, 4); b.put('Gen_Cabinet_Blue', 4.7, GY, 3.6, 0); b.put('Gen_Tyres', 4.3, GY, 2.1, 20);
        for (const [x, z] of [[-4.6, -3.0], [-3.9, -3.2]]) b.put('Gen_Cone', x, GY, z, 0);
        b.put('Gen_Puddle_A', 2.0, GY, -2.0, 30); b.put('Gen_Puddle_B', -2.6, GY, -.4, 0);
        weeds(b, [[-5.4, -3.4], [-5.4, -.4], [-5.4, 2.6], [5.4, -3.2], [5.4, .2], [-2.0, 4.3], [1.8, 4.4]]);
        tufts(b, [[-4.4, 1.4], [3.2, -3.4], [1.2, 3.8], [-1.0, -3.0]]);
        street(b, v);
        return b.emit(null);
      },
      bar(kit, key, S) {
        const b = start(kit, key, S, '_s1'), W = 8.6, BD = 5.6, H = 4.2;
        ground(b, v, () => 'Slabs');
        b.put('DE_Front_Bar', 0, 0, BZ, 0);
        for (const s of [-1, 1]) b.put('DE_Side_Bar', s * W / 2, 0, BZ + BD / 2, s < 0 ? LW : LE);
        b.put('DE_Roof_Bar', 0, 0, BZ, 0);
        b.put('DE_Gate_Bar', -2.0, 0, BZ - .02, 0);
        b.put('DE_Band_Bar', 0, H + .02, BZ - .04, 0); b.put('DE_Band_BarSide', W / 2 + .04, H + .02, BZ + BD / 2, LE);
        for (const dx of [-.9, 0, .9]) b.put('Gen_Lamp_Wall', 1.6 + dx, 4.1, BZ - .1, 0, { s: .65 });
        wallLights(b, [-3.9, -.35, 3.9], BZ, 2.4); sideLights(b, W / 2, [BZ + .5, BZ + BD - .5], 2.3);
        b.put('Gen_AC', -1.8, H + .06, BZ + 3.6, 0); b.put('Gen_PipeRun', .4, H + .06, BZ + 3.8, 0, { s: .8 }); b.put('Gen_Vent', 2.4, H + .06, BZ + 4.4, 0, { s: .8 });
        sit(b, -3.0, -3.2, [[200, 'Sit_B'], [320, 'Sit_C'], [80, 'Sit_D']]);
        sit(b, 3.4, -3.1, [[340, 'Sit_D'], [215, 'Sit_B'], [95, 'Sit_C']]);
        planter(b, -5.0, -2.4); planter(b, 5.0, -2.0, 'B');
        street(b, v);
        return b.emit(null);
      },
      club(kit, key, S) {
        const b = start(kit, key, S, '_s2'), W = 10.6, TX = 4.0, TZ = CZ + D - 2.4;
        ground(b, v, () => 'Slabs');
        b.put('DE_Front_Club', 0, 0, CZ, 0);
        for (const s of [-1, 1]) b.put('DE_Side_Club', s * W / 2, 0, CZ + D / 2, s < 0 ? LW : LE);
        b.put('DE_Roof_Club', 0, 0, CZ, 0);
        b.put('DE_Gate_01', -3.4, 0, CZ - .02, 0); b.put('DE_Gate_03', 3.4, 0, CZ - .02, 0);
        for (const y of [3.45 + .9, 6.55]) { b.put('DE_Band_Club', 0, y, CZ - .04, 0); b.put('DE_Band_ClubSide', W / 2 + .04, y, CZ + D / 2, LE); }
        for (const x of [-3.4, 0, 3.4]) for (const dx of [-.6, .6]) b.put('Gen_Lamp_Wall', x + dx, 4.22, CZ - .14, 0, { s: .6 });
        sideLights(b, W / 2, [CZ + .4, CZ + D - .4], 2.9);
        // control tower, rear right
        b.put('DE_Tower_Front', TX, RY, TZ, 0);
        for (const s of [-1, 1]) b.put('DE_Tower_Side', TX + s * 1.3, RY, TZ + 1.2, s < 0 ? LW : LE);
        b.put('DE_Tower_Roof', TX, RY, TZ, 0);
        for (const [x, z, yaw] of [[TX, TZ + .1, 0], [TX + 1.2, TZ + 1.2, LE], [TX - 1.2, TZ + 1.2, LW]]) b.put('Gen_Railing_2', x, RY + 4.1, z, yaw, { sx: 1.15, sy: .6 });
        b.put('Gen_Antenna', TX + .3, RY + 3.98, TZ + 1.4, 0);
        b.put('Gen_AC', -.6, RY + .06, CZ + 4.0, 0); b.put('Gen_AC', .9, RY + .06, CZ + 4.6, 0, { s: .8 }); b.put('Gen_PipeRun', -3.0, RY + .06, CZ + 2.4, 0); b.put('Gen_Vent', -3.8, RY + .06, CZ + 4.4, 0);
        b.put('Gen_Ivy_Tall', W / 2 + .36, .2, CZ + 1.0, LE); b.put('Gen_Ivy_Low', W / 2 + .36, .2, CZ + 4.6, LE);
        carpet(b, CZ);
        people(b, [[-.9, -3.3, 'Stand_A', 180], [-.3, -3.8, 'Talk_D', 160], [.9, -3.4, 'Door_A', 10], [3.4, -3.6, 'Talk_A', 205], [4.0, -3.1, 'Talk_E', 140]]);
        planter(b, -5.4, -2.8); planter(b, -1.9, -2.5, 'B'); planter(b, 1.9, -2.5); planter(b, 5.5, -2.8, 'B');
        street(b, v);
        return b.emit(null);
      },
      equip: equipAt([3.4, 4.4, 5.3], -3.8)
    };
  }

  // ====================================================================================================================================
  // f07 ECHO — cream ashlar, dark green joinery, three storeys, roof terrace with pergola and stair tower. Lot 10 x 10.
  // ====================================================================================================================================
  {
    const v = V.loft, CZ = -1.9, BZ = -1.4, D = 6.0, RY = 9.6;
    REF.loft = {
      fx: { beam: .04, laser: .05 }, lightShadows: true, tint: { GEN_Stone: [1.12, .98, .76] },
      sign: { club: [0, 3.88, CZ + 5 - .3, 3.8, .82], bar: [0, 3.64, BZ + 5 - .3, 3.2, .7] },
      plot(kit, key, S) {
        const b = start(kit, key, S, '_s0');
        ground(b, v, (x, z) => z < -2 ? 'Slabs' : 'Concrete');
        fence(b, v, 'Gen_Fence_2p4', 'Gen_Gate_2p2', { gw: 1.9 });
        // stone foundations of the former building with column stubs
        for (const x of [-2.0, 0, 2.0]) { b.put('Gen_Foundation_2', x - .4, GY, -.2, 0); b.put('Gen_Foundation_2', x - .4, GY, 3.0, 0); }
        for (const x of [-3.4, 2.6]) for (const z of [.8, 2.4]) b.put('Gen_Foundation_2', x, GY, z - .2, LW, { sx: .75 });
        for (const x of [-3.4, -.6, 2.4]) for (const z of [-.4, 2.8]) b.put('Gen_Cap_Stone', x, GY + .36, z, (x * 9) % 20, { s: .8 });
        b.put('Gen_TarpPile', 3.5, GY, .6, -18, { s: .85 }); b.put('Gen_Pipes', 3.7, GY, -1.4, 82, { s: .8 }); b.put('Gen_Crate_Wood', 3.9, GY, 2.0, 24);
        for (const [x, z] of [[-3.7, -3.2], [-3.1, -3.0]]) b.put('Gen_Cone', x, GY, z, 0);
        b.put('Gen_Rubble', -1.2, GY, 1.4, 20, { s: .7 }); b.put('Gen_Puddle_A', .9, GY, 1.3, 40); b.put('Gen_Puddle_B', 1.8, GY, -2.2, 0);
        weeds(b, [[-4.4, -3.4], [-4.4, .2], [-4.4, 3.6], [4.4, -3.0], [4.4, 3.4], [-1.4, 4.3], [1.6, 4.3]]);
        tufts(b, [[-2.6, -1.8], [1.0, -1.2], [-.4, 3.8], [2.0, 1.8], [-2.2, 1.6]]);
        street(b, v);
        return b.emit(null);
      },
      bar(kit, key, S) {
        const b = start(kit, key, S, '_s1'), W = 7.6, BD = 5.6, H = 4.2;
        ground(b, v, () => 'Slabs');
        b.put('EC_Front_Bar', 0, 0, BZ, 0);
        for (const s of [-1, 1]) b.put('EC_Side_Bar', s * W / 2, 0, BZ + BD / 2, s < 0 ? LW : LE);
        b.put('EC_Roof_Bar', 0, 0, BZ, 0);
        b.put('EC_Awning_Bar', 0, 0, BZ - .04, 0);
        b.put('EC_Cornice_Bar', 0, H + .06, BZ + .02, 0);
        for (const s of [-1, 1]) b.put('EC_Cornice_BarSide', s * (W / 2 - .02), H + .06, BZ + BD / 2, s < 0 ? LW : LE);
        for (const x of [-2.5, 2.5]) b.put('Gen_Lamp_Wall', x, 3.5, BZ - .06, 0, { s: .75 });
        wallLights(b, [-3.6, 3.6], BZ - .2, 2.3); sideLights(b, -W / 2, [BZ + 2.8], 2.4);
        b.put('Gen_AC', 2.4, H + .06, BZ + 4.0, 0, { s: .85 });
        b.put('Gen_Ivy_Low', -W / 2 - .34, .2, BZ + 1.0, LW);
        sit(b, -2.7, -3.2, [[200, 'Sit_B'], [320, 'Sit_C'], [80, 'Sit_D']]);
        sit(b, 2.8, -3.1, [[340, 'Sit_D'], [215, 'Sit_B'], [95, 'Sit_C']]);
        planter(b, -4.4, -2.6); planter(b, 4.4, -2.1, 'B');
        street(b, v);
        return b.emit(null);
      },
      club(kit, key, S) {
        const b = start(kit, key, S, '_s2'), W = 8.4, Y = RY + .08;
        ground(b, v, () => 'Slabs');
        b.put('EC_Front_Club', 0, 0, CZ, 0);
        for (const s of [-1, 1]) b.put('EC_Side_Club', s * W / 2, 0, CZ + D / 2, s < 0 ? LW : LE);
        b.put('EC_Roof_Club', 0, 0, CZ, 0);
        b.put('EC_Awning_Club', 0, 0, CZ - .04, 0);
        b.put('EC_Cornice_Club', 0, RY + .06, CZ + .02, 0);
        for (const s of [-1, 1]) b.put('EC_Cornice_ClubSide', s * (W / 2 - .02), RY + .06, CZ + D / 2, s < 0 ? LW : LE);
        upLights(b, [-4.0, -2.0, 2.0, 4.0].map(x => [x, CZ - .42]), 0, 5.4);
        sideLights(b, -W / 2, [CZ + 2.9], 2.6);
        b.put('Gen_Ivy_Tall', -W / 2 - .34, .2, CZ + .8, LW); b.put('Gen_Ivy_Tall', -W / 2 - .34, .2, CZ + 5.0, LW); b.put('Gen_Ivy_Low', W / 2 - .2, .2, CZ - .32, 0);
        // roof terrace: railing, pergola with sofa corner, stair tower back right
        for (const x of [-3.1, -1.05, 1.05, 3.1]) b.put('Gen_Railing_Green', x, RY + .3, CZ + .15, 0, { sx: 1.03 });
        for (const s of [-1, 1]) for (const z of [1.15, 3.2]) b.put('Gen_Railing_Green', s * 4.05, RY + .3, CZ + z, LW);
        b.put('EC_Pergola', -1.2, Y, CZ + 3.6, 0);
        for (const [tx, tz] of [[-1.9, 3.5], [.0, 3.8]]) { b.put('Gen_Table', tx, Y, CZ + tz, 0); for (const [dx, p, yaw] of [[-.68, 'Sit_B', -90], [.68, 'Sit_D', 90]]) { b.put('Gen_Chair', tx + dx, Y, CZ + tz, yaw); b.put('Gen_Person_' + p, tx + dx, Y, CZ + tz, yaw); } }
        people(b, [[1.5, CZ + 2.2, 'Talk_A', 210], [2.0, CZ + 2.6, 'Talk_D', 40]], Y);
        const TX = 2.9, TZ = CZ + 3.7;
        b.put('EC_Stair_Front', TX, RY, TZ, 0);
        for (const s of [-1, 1]) b.put('EC_Stair_Side', TX + s * 1.1, RY, TZ + 1.0, s < 0 ? LW : LE);
        b.put('EC_Stair_Roof', TX, RY, TZ, 0);
        for (const [x, z, k] of [[-3.6, .9, 'C'], [-3.7, 2.3, 'A'], [3.6, .9, 'B'], [1.2, 4.9, 'C']]) { b.put('Gen_Planter', x, Y, CZ + z, 0, { s: .8 }); b.put('Gen_Shrub_' + k, x, Y + .6, CZ + z, x * 40, { s: .9 }); }
        carpet(b, CZ);
        people(b, [[-.8, -3.2, 'Stand_A', 180], [-.2, -3.7, 'Talk_D', 160], [1.0, -3.3, 'Door_A', 10], [3.3, -3.5, 'Talk_A', 205], [3.9, -3.0, 'Talk_E', 140]]);
        planter(b, -4.5, -2.7); planter(b, -2.0, -2.5, 'B'); planter(b, 2.0, -2.5); planter(b, 4.6, -2.6, 'B');
        street(b, v);
        return b.emit(null);
      },
      equip: equipAt([2.6, 3.5, 4.3], -3.8)
    };
  }

  // ====================================================================================================================================
  // f09 KATHODE — narrow art-deco tower between old brick party walls, mansard with arched dormer, vertical name sign. Lot 8 x 10.
  // ====================================================================================================================================
  {
    const v = V.nacht, CZ = -1.8, D = 6.0, W = 6.0, H = 11.9;
    REF.nacht = {
      fx: { beam: .04, laser: .05 }, lightShadows: true, tint: { GEN_Stone: [1.05, .93, .76], GEN_Brick: [1.12, .98, .88] },
      sign: { club: [0, 3.82, CZ + 5 - .34, 3.0, .66], bar: [0, 2.96, CZ + 5 - .28, 2.8, .56], side: [W / 2 + .2, 6.6, CZ + 5 - .42, 3.4, .72] },
      plot(kit, key, S) {
        const b = start(kit, key, S, '_s0');
        ground(b, v, (x, z) => z < -2 ? 'Slabs' : 'Concrete');
        b.put('KA_Wall_Side', -3.7, 0, .4, LW); b.put('KA_Wall_Side', 3.7, 0, .4, LW); b.put('KA_Wall_Back', 0, 0, 4.7, 0);
        for (const x of [-3.7, 3.7]) for (const z of [-3.8, 4.6]) b.put('Gen_Cap_Stone', x, 3.4, z, 0, { s: .8 });
        b.put('Gen_Rubble', -1.6, GY, 3.2, 10, { s: .9 }); b.put('Gen_Rubble', -.4, GY, 3.9, 80, { s: .6 });
        for (const [x, z, y] of [[1.0, 3.8, 0], [1.6, 3.8, 0], [1.3, 3.8, .36]]) b.put('Gen_Cap_Stone', x, GY + y, z, x * 30, { s: .8 });
        b.put('Gen_Pallets', 2.9, GY, 1.4, 76, { sy: .7 });
        for (const x of [-2.6, 2.4]) b.put('Gen_Railing_2', x, GY, -3.9, x * 3, { sx: 1.05 });
        for (const [x, z] of [[-2.9, -3.3], [-2.3, -3.2]]) b.put('Gen_Cone', x, GY, z, 0);
        b.put('Gen_Puddle_A', -.6, GY, .2, 20); b.put('Gen_Puddle_B', .9, GY, -1.4, 0);
        b.put('Gen_Ivy_Low', 3.34, .2, 2.6, LW); b.put('Gen_Ivy_Tall', -4.05, .2, .6, LW, { sy: .5 });
        weeds(b, [[-3.2, -2.4], [-3.2, 1.8], [3.2, -1.6], [3.1, 3.9], [-3.1, 4.2], [-4.0, -4.2]]);
        tufts(b, [[-1.6, -1.8], [1.8, .4], [.2, 1.8], [-2.4, .8]]);
        street(b, v);
        return b.emit(null);
      },
      bar(kit, key, S) {
        const b = start(kit, key, S, '_s1'), HB = 4.5;
        ground(b, v, () => 'Slabs');
        b.put('KA_Front_Bar', 0, 0, CZ, 0);
        for (const s of [-1, 1]) b.put('KA_Side_Bar', s * W / 2, 0, CZ + D / 2, s < 0 ? LW : LE);
        b.put('KA_Roof_Bar', 0, 0, CZ, 0);
        b.put('KA_Crest_Bar', 0, HB + .28, CZ - .02, 0);
        for (const s of [-1, 1]) b.put('Gen_Cap_Stone', s * 2.7, HB + .24, CZ + .1, 0);
        wallLights(b, [-2.7, 2.7], CZ - .2, 2.3); upLights(b, [-2.7, 2.7].map(x => [x, CZ - .5]), 0, 3.2);
        sideLights(b, -W / 2, [CZ + 1.4, CZ + 4.2], 2.4);
        sit(b, -2.3, -3.3, [[200, 'Sit_B'], [320, 'Sit_C']]);
        sit(b, 2.3, -3.2, [[40, 'Sit_D'], [160, 'Sit_B']]);
        planter(b, -3.5, -2.4); planter(b, 3.5, -2.3, 'B');
        weeds(b, [[-3.6, .4], [-3.6, 2.8]]);
        street(b, v);
        return b.emit(null);
      },
      club(kit, key, S) {
        const b = start(kit, key, S, '_s2');
        ground(b, v, () => 'Slabs');
        b.put('KA_Front_Club', 0, 0, CZ, 0);
        for (const s of [-1, 1]) b.put('KA_Side_Club', s * W / 2, 0, CZ + D / 2, s < 0 ? LW : LE);
        b.put('KA_Roof_Club', 0, H + .12, CZ, 0);
        b.put('KA_Crest_Club', 0, H - .25, CZ - .28, 0);
        for (const s of [-1, 1]) b.put('Gen_Cap_Stone', s * 2.75, H, CZ + .05, 0);
        b.put('KA_Awning_Club', 0, 0, CZ - .04, 0);
        upLights(b, [-2.75, -.85, .85, 2.75].map(x => [x, CZ - .42]), 0, 6.4);
        sideLights(b, -W / 2, [CZ + .9, CZ + 4.8], 2.6);
        b.put('Gen_Ivy_Tall', -W / 2 - .34, .2, CZ + 2.2, LW, { sy: 1.3 }); b.put('Gen_Ivy_Low', -W / 2 - .34, .2, CZ + 3.6, LW);
        carpet(b, CZ);
        people(b, [[-.9, -3.2, 'Stand_A', 180], [-.3, -3.7, 'Talk_D', 160], [1.0, -3.3, 'Door_A', 10], [2.4, -3.7, 'Talk_A', 205], [2.9, -3.2, 'Talk_E', 140]]);
        planter(b, -3.4, -2.5); planter(b, 3.4, -2.5, 'B');
        street(b, v);
        return b.emit(null);
      },
      equip: equipAt([2.2, 2.9, 3.4], -3.9)
    };
  }

  // ====================================================================================================================================
  // f11 HALLE 09 — red brick works hall: sawtooth roof, big roller gate, side loading dock. Lot 14 x 10, yaw 90 (+X flank visible).
  // ====================================================================================================================================
  {
    const v = V.lager, CZ = -1.7, BZ = -1.6, D = 6.4, X = -.9, XB = -.8;
    REF.lager = {
      fx: { beam: .04, laser: .05 }, lightShadows: true, tint: { GEN_Brick: [1.3, 1.04, .86] },
      sign: { club: [X, 4.35, CZ + 5 - .3, 3.8, .74], bar: [XB + 1.2, 3.55, BZ + 5 - .3, 3.2, .66] },
      plot(kit, key, S) {
        const b = start(kit, key, S, '_s0');
        ground(b, v, (x, z) => z < -2 ? 'Slabs' : 'Concrete');
        fence(b, v, 'Gen_Fence_2p4', 'Gen_Gate_2p2', { gw: 2.2, noBack: true, noSides: true });
        b.put('HL_Wall_Back', 0, 0, 4.45, 0);
        for (const s of [-1, 1]) b.put('HL_Wall_Side', s * 6.75, 0, 1.45, s < 0 ? LW : LE);
        for (const s of [-1, 1]) for (const z of [-3.6, -2.4]) b.put('Gen_Fence_2p4', s * 6.75, GY, z, s < 0 ? LW : LE, { sx: .5 });
        b.put('HL_Dock_Plot', -2.0, 0, 3.1, 0);
        b.put('HL_Door_Plot', -2.0, .6, 4.36, 0);
        b.put('HL_Canopy_Plot', -2.0, 0, 4.4, 0);
        for (const x of [-3.7, -.3]) { b.put('Gen_Lamp_Wall', x, 2.45, 4.3, 0); b.put('Gen_Cone_Wall', x, 2.45, 4.29, 0); }
        b.put('Gen_Pallets', 4.4, GY, 3.6, 8); b.put('Gen_Pallets', 5.4, GY, -1.2, -12, { sy: .6 }); b.put('Gen_Pallets', -5.6, GY, 2.6, 80, { sy: .7 });
        b.put('Gen_Barrel_Rust', 5.9, GY, 2.6, 0); b.put('Gen_Rubble', -5.6, GY, -1.0, 40, { s: .6 });
        b.put('Gen_Puddle_A', 1.6, GY, .2, 0); b.put('Gen_Puddle_B', -1.8, GY, -1.8, 40);
        weeds(b, [[-6.3, -3.8], [-6.3, -.2], [-6.3, 3.6], [6.3, -2.8], [6.3, .8], [6.3, 3.9], [2.6, 4.0], [-3.8, -4.2], [3.8, -4.2]]);
        tufts(b, [[-4.0, 1.4], [3.0, 1.8], [.4, -2.6], [4.6, .4], [-2.6, .6], [1.2, 2.4]]);
        street(b, v);
        return b.emit(null);
      },
      bar(kit, key, S) {
        const b = start(kit, key, S, '_s1'), W = 9.0, BD = 6.0, H = 4.0;
        ground(b, v, () => 'Slabs');
        b.put('HL_Front_Bar', XB, 0, BZ, 0);
        for (const s of [-1, 1]) b.put('HL_Side_Bar', XB + s * W / 2, 0, BZ + BD / 2, s < 0 ? LW : LE);
        b.put('HL_Roof_Bar', XB, 0, BZ, 0);
        b.put('HL_Gate_Bar', XB + 1.2, 0, BZ + .02, 0);
        b.put('HL_Dock_Bar', XB + W / 2 + 1.4, 0, BZ + 3.4, LE);
        b.put('Gen_Bench_Wood', XB + 1.2, GY, BZ - .5, 0, { sx: 1.35, sy: 1.45, sz: .6 });
        people(b, [[XB + .4, BZ - 1.0, 'Talk_D', 10], [XB + 2.1, BZ - 1.0, 'Talk_A', 345]]);
        for (const x of [XB - 1.3, XB + 3.7]) { b.put('Gen_Lamp_Wall', x, 2.7, BZ - .2, 0); b.put('Gen_Cone_Wall', x, 2.7, BZ - .21, 0); }
        b.put('Gen_Lamp_Wall', XB + 1.2, 4.2, BZ - .14, 0, { s: .7 });
        b.put('Gen_AC', XB - 2.4, H + .5, BZ + 3.4, 0, { s: .85 }); b.put('Gen_Vent', XB - 1.0, H + .6, BZ + 4.6, 0, { s: .8 });
        b.put('Gen_Pallets', 6.0, GY, .9, 6, { s: .8 });
        sit(b, -4.0, -3.4, [[200, 'Sit_B'], [320, 'Sit_C'], [80, 'Sit_D']]);
        sit(b, 3.6, -3.4, [[340, 'Sit_D'], [215, 'Sit_B'], [95, 'Sit_C']]);
        planter(b, -6.0, -3.0); planter(b, 6.1, -3.0, 'B');
        street(b, v);
        return b.emit(null);
      },
      club(kit, key, S) {
        const b = start(kit, key, S, '_s2'), W = 10.4, H = 5.4;
        ground(b, v, () => 'Slabs');
        b.put('HL_Front_Club', X, 0, CZ, 0);
        for (const s of [-1, 1]) b.put('HL_Side_Club', X + s * W / 2, 0, CZ + D / 2, s < 0 ? LW : LE);
        b.put('HL_Roof_Club', X, 0, CZ + D, 180);
        b.put('HL_Gate_Club', X, 0, CZ + .02, 0);
        b.put('HL_Dock_Club', X + W / 2 + 1.6, 0, CZ + 3.4, LE);
        for (const x of [X - 3.9, X + 3.9]) { b.put('Gen_Lamp_Wall', x, 2.9, CZ - .3, 0); b.put('Gen_Cone_Wall', x, 2.9, CZ - .31, 0); }
        b.put('Gen_Lamp_Wall', X, 5.05, CZ - .16, 0, { s: .8 });
        upLights(b, [-3.9, 3.9].map(x => [X + x, CZ - .5]), 0, 3.4);
        b.put('Gen_Ivy_Tall', X + W / 2 + .36, .2, CZ + .7, LE); b.put('Gen_Ivy_Low', X + W / 2 + .36, .7, CZ + 5.6, LE);
        b.put('Gen_Pallets', 5.0, .7 + .0, CZ + 2.2, 8, { s: .75 });
        carpet(b, CZ);
        people(b, [[X - .7, -3.3, 'Stand_A', 180], [X, -3.8, 'Talk_D', 160], [X + .9, -3.4, 'Door_A', 10], [X - 2.6, -3.6, 'Talk_A', 150], [X - 3.3, -3.2, 'Talk_E', 220], [X + 2.4, -3.7, 'Talk_A', 205], [X + 3.0, -3.2, 'Talk_E', 140], [X + 1.9, -3.1, 'Stand_A', 190], [X - 1.5, -2.9, 'Talk_D', 170]]);
        planter(b, -6.2, -3.2); planter(b, 6.1, -3.4, 'B');
        street(b, v);
        return b.emit(null);
      },
      equip: equipAt([4.0, 5.0, 5.8], -3.8)
    };
  }

  DV.ROLLOUT_READY = true;
})(window);
