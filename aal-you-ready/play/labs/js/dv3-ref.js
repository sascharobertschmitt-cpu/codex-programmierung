/* AFTERHOURS District — REFERENCE LOCATION V4 (Kesselhaus, f08), built from the generated architecture kit (tools/visual/district-v2/gen).
 * Concept: three stages of one brick boiler-house plot (see GAP_ANALYSIS_KESSELHAUS_V4.md; the owner's concept images are not in the public repo):
 *   stage 0 plot  — corrugated-steel hoarding with open gate, foundations with rebar, cable drum, pipes, cones, puddles, weeds
 *   stage 1 bar   — one-storey clinker bar, central pediment with name plaque, pent canopy, arched windows, standing-seam roof with roof light, bistro terrace
 *   stage 2 club  — gabled hall with three arched windows, oculus, canopy, roof lights, tall chimney, queue
 * All parts are generated modules (Gen_*), no primitive boxes as visible detail. Game mechanics are untouched: the stage/equipment API of the lot
 * controller is unchanged. Only venue `kessel` uses this path; other lots keep their builders. ?legacy=1 restores the old generic builders. */
(function (G) {
  'use strict';
  const B = G.BABYLON, DV = G.DV3, h = DV._h, V = DV.VENUES, legacy = /[?&]legacy=1/.test(G.location.search);
  const orig = { bar: DV.build.bar, club: DV.build.club, equip: DV.build.equip, plot: h.buildPlot };
  const REF = {};
  const LW = 90, LE = -90;          // yaw that turns a module front toward west (-x) / east (+x)
  const FZ = -3.0;                   // club front plane (lot-local z; lot front edge is z = -6)
  const BZ = -1.8;                   // bar front plane (bigger terrace)
  const GY = .13;                    // lot ground top
  const rad = d => d * Math.PI / 180;

  // ground: 2x2 m tiles of one generated material over the lot, plus the public sidewalk strip in front of it (3 m deep) in the same stone
  function ground(b, mat, withWalk) {
    const m = mat === 'concrete' ? 'Gen_Ground_Concrete_2x2' : 'Gen_Ground_Slabs_2x2';
    for (let x = -6; x <= 6; x += 2) for (let z = -5; z <= 5; z += 2) b.put(m, x, GY, z, 0);
    if (withWalk) for (let x = -6; x <= 6; x += 2) for (const z of [-8, -6]) b.put('Gen_Ground_Slabs_2x2', x, GY + .07, z, 0);
  }
  function bollards(b, xs, z) { for (const x of xs) b.put('Prop_Bollard', x, GY + .07, z, 0); }
  function lamp(b, x, z, y) { b.put('Gen_Lamp_Street', x, y == null ? GY : y, z, 0); b.put('Gen_Pool_Floor', x, GY + .03, z + .5, 0); }
  function sit(b, tx, tz, spec) { // table with chairs around it; spec = [[angleDeg, person]...] (angle 0 = +x of table)
    b.put('Gen_Table', tx, GY, tz, 0);
    for (const [a, p] of spec) {
      const cx = tx + Math.cos(rad(a)) * .66, cz = tz + Math.sin(rad(a)) * .66, yaw = yawToward(-Math.cos(rad(a)), -Math.sin(rad(a))); // seat faces the table
      b.put('Gen_Chair', cx, GY, cz, yaw);
      if (p) b.put('Gen_Person_' + p, cx, GY, cz, yaw);
    }
  }
  // module front is -z: yaw that makes it face direction (dx, dz)
  function yawToward(dx, dz) { return Math.atan2(-dx, -dz) * 180 / Math.PI; }
  function wallLights(b, xs, z, y) { for (const x of xs) { b.put('Gen_Lamp_Wall', x, y, z - .36, 0); b.put('Gen_Cone_Wall', x, y, z - .375, 0); b.put('Gen_Pool_Floor', x, GY + .03, z - 1.8, 0, { s: .55 }); } }

  REF.kessel = {
    fx: { beam: .06, laser: .10 },   // owner feedback: far less glow; beams/lasers of the equipment levels stay but are subtle
    sign: { club: [0, 8.75, FZ + 6 - .06, 4.4, .72], bar: [0, 4.72, BZ + 6 - .08, 3.1, .55] },

    // ---------------------------------------------------------------- stage 0: plot
    plot(kit, key, S, seed) {
      const b = kit.build(key + '_s0', n => S[n] || kit.mats[n]);
      ground(b, 'concrete', true);
      const fz = -5.5, fx = 6.7, bz = 5.7;
      // hoarding on four sides, two gate leaves swung open at the street
      for (const x of [-5.8, -3.4, 3.4, 5.8]) b.put('Gen_Fence_2p4', x, GY, fz, 0);
      b.put('Gen_Gate_2p2', -2.2, GY, fz, -62); b.put('Gen_Gate_2p2', 2.2, GY, fz, -118);
      for (const z of [-3.6, -1.2, 1.2, 3.6, 5.2]) { b.put('Gen_Fence_2p4', -fx, GY, z, LW); b.put('Gen_Fence_2p4', fx, GY, z, LE); }
      for (let i = 0; i < 6; i++) b.put('Gen_Fence_2p4', -5.83 + i * 2.333, GY, bz, 180, { sx: .972 });
      // foundations with rebar, cable drum, pipes, cones
      for (const [x, z] of [[-4.6, -.6], [-1.4, -.6], [-4.6, 2.6], [-1.4, 2.6], [1.6, 1.0]]) b.put('Gen_Footing', x, GY, z, (x * 13) % 20 - 10);
      b.put('Gen_Drum', 4.6, GY, -1.4, 0); b.put('Gen_Pipes', 4.6, GY, 3.0, 90);
      b.put('Gen_Cone', -3.2, GY, -4.2, 0); b.put('Gen_Cone', 3.2, GY, -4.8, 0);
      b.put('Gen_Puddle_A', -3.0, GY, 3.8, 0); b.put('Gen_Puddle_B', 2.6, GY, -2.4, 0); b.put('Gen_Puddle_B', 3.8, GY, 4.4, 70);
      for (const [x, z, a] of [[-6.3, -4.5, 0], [-6.3, 1.0, 40], [-6.3, 4.8, 80], [6.3, -4.0, 20], [6.3, 2.0, 60], [5.0, 5.2, 10], [-4.0, 5.2, 30], [-1.0, -5.0, 0], [1.2, -5.0, 90], [0, 5.2, 50]]) b.put('Gen_Weeds', x, GY, z, a);
      lamp(b, -7.3, -5.4); lamp(b, 7.3, -5.4);
      bollards(b, [-6.3, -4.5, -2.7, 2.7, 4.5, 6.3], -8.7);
      return b.emit(null);
    },

    // ---------------------------------------------------------------- stage 1: bar
    bar(kit, key, S) {
      const b = kit.build(key + '_s1', n => S[n] || kit.mats[n]);
      ground(b, 'slabs', true);
      b.put('Gen_Front_Bar', 0, 0, BZ, 0);
      b.put('Gen_Side_Bar', -5.3, 0, BZ + 3.5, LW); b.put('Gen_Side_Bar', 5.3, 0, BZ + 3.5, LE);
      b.put('Gen_Roof_Bar', -5.3, 0, BZ + 3.5, 90);
      b.put('Gen_Canopy_Bar', 0, 0, BZ, 0);
      b.put('Gen_Chimney', 2.3, 4.85, BZ + 5.3, 0, { s: .42 }); b.put('Gen_Vent', -2.0, 5.0, BZ + 5.0, 0, { s: .8 }); b.put('Gen_Vent', 3.9, 5.15, BZ + 4.6, 0, { s: .7 });
      wallLights(b, [-5.0, 5.0], BZ, 2.9);
      b.put('Gen_Lamp_Wall', 0, 5.4, BZ - .06, 0);       // gooseneck over the name plaque (R1)
      // terrace: two bistro tables with guests, planters with shrubs, lamps, bollards
      sit(b, -3.6, -4.1, [[200, 'Sit_B'], [320, 'Sit_C'], [80, 'Sit_D']]);
      sit(b, 3.7, -4.3, [[340, 'Sit_D'], [215, 'Sit_B']]);
      b.put('Gen_Pool_Floor', -3.6, GY + .03, -4.1, 0, { s: .8 }); b.put('Gen_Pool_Floor', 3.7, GY + .03, -4.3, 0, { s: .8 });
      b.put('Gen_Planter', -5.9, GY, -3.6, 0); b.put('Gen_Shrub_A', -5.9, GY + .72, -3.6, 0); b.put('Gen_Planter', 5.9, GY, -3.4, 0); b.put('Gen_Shrub_B', 5.9, GY + .72, -3.4, 30);
      b.put('Gen_Ivy_Low', -5.0, .2, BZ - .38, 0);
      lamp(b, -7.3, -5.4); lamp(b, 7.3, -5.4);
      bollards(b, [-6.3, -4.5, -2.7, 2.7, 4.5, 6.3], -8.7);
      return b.emit(null);
    },

    // ---------------------------------------------------------------- stage 2: club
    club(kit, key, S) {
      const b = kit.build(key + '_s2', n => S[n] || kit.mats[n]);
      ground(b, 'slabs', true);
      b.put('Gen_Front_Hall3', 0, 0, FZ, 0);
      b.put('Gen_Side_Hall9', -6.3, 0, FZ + 4.5, LW); b.put('Gen_Side_Hall9', 6.3, 0, FZ + 4.5, LE);
      b.put('Gen_Roof_Gable_12p6x9_P32', 0, 0, FZ, 0);
      b.put('Gen_Canopy_Club', 0, 0, FZ, 0);
      b.put('Gen_Chimney', 3.5, 8.95, FZ + 6.6, 0);
      if (DV.FLAGS.on('chim')) { // warm roof floodlight on the stack: two crossed up-light washes (?off=chim removes it)
        b.put('Gen_Wash_Chimney', 3.5 - .72, 9.0, FZ + 6.6 - .72, 45); // in front of the stack as seen from the game camera
      }
      b.put('Gen_Vent', 1.1, 10.25, FZ + 5.4, 0); b.put('Gen_Vent', 2.5, 9.85, FZ + 6.2, 0, { s: .85 });
      wallLights(b, [-5.9, 5.9, -2.75, 2.75], FZ, 3.6);
      b.put('Gen_Pool_Violet', 0, GY + .03, FZ - 3.3, 0);
      // ivy at the corners (reusable strips), planters with shrubs
      b.put('Gen_Ivy_Tall', -6.0, .2, FZ - .38, 0); b.put('Gen_Ivy_Tall', 6.0, .2, FZ - .38, 0, { sx: -1 }); b.put('Gen_Ivy_Low', -6.34, .2, FZ + 1.0, LW);
      b.put('Gen_Planter', -5.3, GY, -4.6, 0); b.put('Gen_Shrub_A', -5.3, GY + .72, -4.6, 0); b.put('Gen_Planter', 5.3, GY, -4.6, 0); b.put('Gen_Shrub_B', 5.3, GY + .72, -4.6, 60);
      if (DV.FLAGS.on('veg')) { // low planting along the west wall and in front of the plinth
        for (const [x, z, k, yw] of [[-7.2, FZ + 2.3, 'C', 10], [-7.1, FZ + 5.0, 'D', 60], [-7.25, FZ + 7.6, 'C', 120], [7.2, FZ + 3.0, 'D', 0], [7.2, FZ + 6.2, 'C', 80]]) b.put('Gen_Shrub_' + k, x, GY, z, yw);
        for (const [x, z, yw] of [[-6.9, FZ + .4, 20], [-6.95, FZ + 3.9, 200], [-6.8, FZ + 6.3, 70], [6.9, FZ + 1.4, 120], [-4.3, FZ - .55, 10], [4.4, FZ - .5, 90]]) b.put('Gen_Tuft_B', x, GY, z, yw);
      }
      // the queue
      const q = [[-1.85, -4.0, 'Stand_A', 180], [-1.9, -4.95, 'Talk_D', 178], [-1.8, -5.9, 'Stand_B', 182], [-3.2, -4.6, 'Cheer_A', 165], [2.5, -4.7, 'Talk_A', 205], [3.3, -4.1, 'Talk_E', 160], [3.9, -5.1, 'Stand_C', 190]];
      if (DV.FLAGS.on('door')) { // entrance: red runner between brass stanchions with velvet ropes, door staff, warm spill from the foyer (?off=door removes it)
        b.put('Gen_Carpet_1p7x3p4', 0, GY + .005, FZ - .12, 0);
        for (const x of [-1.05, 1.05]) { for (const z of [-3.9, -5.1, -6.3]) b.put('Gen_Stanchion', x, GY + .01, z, 0); for (const z of [-6.3, -5.1]) b.put('Gen_Rope_1p2', x, GY + .01, z, LE); }
        b.put('Gen_Person_Door_A', 1.75, GY, -3.7, 15);
        b.put('Gen_Pool_Floor', 0, GY + .03, FZ - 1.9, 0, { s: .75 });
      }
      for (const [x, z, p, yaw] of q) b.put('Gen_Person_' + p, x, GY, z, yaw);
      lamp(b, -7.3, -5.4); lamp(b, 7.3, -5.4);
      bollards(b, [-6.3, -4.5, -2.7, 2.7, 4.5, 6.3], -8.7);
      return b.emit(null);
    },

    // ---------------------------------------------------------------- equipment (game mechanic: speakers -> subs -> full PA)
    equip(kit, key, S, level) {
      const b = kit.build(key + '_eq' + level, n => S[n] || kit.mats[n]);
      if (level === 1) for (const x of [-3.9, 3.9]) b.put('Own_SpeakerPA', x, GY, -4.2, 0, { s: 1.5 });
      if (level === 2) for (const x of [-5.0, 5.0]) b.put('Own_Sub', x, GY, -4.0, 0, { s: 1.35 });
      if (level === 3) for (const x of [-6.2, 6.2]) b.put('Own_SpeakerPA', x, GY, -3.0, 180, { s: 1.6 });
      return b.emit(null);
    }
  };

  // ====================================================================================================================================
  // REAKTOR 23 (f04, venue key `fabrik`) — second reference location, industrial typology: precast-concrete panel facade with steel-grid windows,
  // flat roofs with roof lights, wooden water tank on a steel frame, steel fire escape, rooftop AC units. Lot is 14 x 10 m, front edge z = -5.
  // Same lot footprint and anchor in all three stages. ?off=reaktor falls back to the previous generic builders for this lot only.
  // ====================================================================================================================================
  const RZ = -2.0;                   // club front plane (depth 7 m behind it)
  const RB = -1.5;                   // bar front plane (smaller building, bigger terrace)
  const RY = 10.8;                   // club roof level
  // ground in coherent areas, never rotated (the generated textures use world-projected UVs, so unrotated neighbours tile without seams)
  function groundR(b, withWalk, stage) {
    for (let x = -6; x <= 6; x += 2) for (let z = -4; z <= 4; z += 2) {
      const m = stage === 0 ? (x <= -2 && z >= 0 ? 'Gen_Ground_Concrete_2x2' : 'Gen_Ground_Asphalt_2x2')   // worn yard, one remaining floor slab of the old plant
              : (z <= -2 ? 'Gen_Ground_Slabs_2x2' : 'Gen_Ground_Concrete_2x2');                              // terrace / forecourt in slabs, yard in concrete
      b.put(m, x, GY, z, 0);
    }
    if (withWalk) for (let x = -6; x <= 6; x += 2) for (const z of [-8, -6]) b.put('Gen_Ground_Slabs_2x2', x, GY + .07, z, 0);
  }
  // warm up-light washes on concrete piers (additive cards of the existing kit: no light source, no new material or texture)
  function upLights(b, spots, yaw, h) { for (const [x, z] of spots) b.put('Gen_Wash_Chimney', x, GY, z, yaw, { sx: .3, sy: h / 6.5 }); }
  function streetR(b) { lamp(b, -7.3, -4.4); lamp(b, 7.3, -4.4); bollards(b, [-6.3, -4.5, -2.7, 2.7, 4.5, 6.3], -7.7); }
  REF.fabrik = {
    fx: { beam: .04, laser: .05 },
    sign: { club: [0, 11.5, RZ + 5 - .12, 4.4, .7], bar: [0, 4.88, RB + 5 - .12, 3.2, .52] },   // mounted on the roof edge: the game camera sees them above the canopies

    plot(kit, key, S, seed) {
      const b = kit.build(key + '_s0', n => S[n] || kit.mats[n]);
      groundR(b, true, 0);
      const fz = -4.5, fx = 6.7, bz = 4.7;
      for (const x of [-5.8, -3.4, 3.4, 5.8]) b.put('Gen_PanelFence_2p4', x, GY, fz, 0);
      b.put('Gen_Gate_2p2', -2.2, GY, fz, -62); b.put('Gen_Gate_2p2', 2.2, GY, fz, -118);
      for (const z of [-3.3, -.9, 1.5, 3.9]) { b.put('Gen_PanelFence_2p4', -fx, GY, z, LW); b.put('Gen_PanelFence_2p4', fx, GY, z, LE); }
      for (let i = 0; i < 6; i++) b.put('Gen_PanelFence_2p4', -5.83 + i * 2.333, GY, bz, 180, { sx: .972 });
      // remains of the plant: footings with rebar, rusty pipe stack, cable drum, broken concrete, cones, puddles, weeds
      for (const [x, z] of [[-4.4, -.4], [-1.2, -.4], [-4.4, 2.6], [1.8, 1.2]]) b.put('Gen_Footing', x, GY, z, (x * 13) % 20 - 10);
      b.put('Gen_Pipes', 4.4, GY, 2.4, 90); b.put('Gen_Pipes', -3.0, GY, 3.9, 8, { s: .8 }); b.put('Gen_Drum', 4.4, GY, -1.6, 0);
      b.put('Gen_Rubble', 0.6, GY, 3.4, 20, { s: 1.4 }); b.put('Gen_Rubble', -5.4, GY, -2.6, 70); b.put('Gen_Rubble', 3.2, GY, -3.4, 140, { s: .8 });
      b.put('Gen_Cone', -3.4, GY, -3.6, 0); b.put('Gen_Cone', 3.4, GY, -3.9, 0); b.put('Gen_Cone', -.4, GY, -2.2, 0);
      b.put('Gen_Puddle_A', -2.6, GY, 3.0, 0); b.put('Gen_Puddle_B', 1.4, GY, -1.0, 0); b.put('Gen_Puddle_B', 5.2, GY, 4.0, 70);
      for (const [x, z, a] of [[-6.3, -3.8, 0], [-6.3, 1.0, 40], [-6.3, 4.2, 80], [6.3, -3.4, 20], [6.3, 2.0, 60], [5.2, 4.2, 10], [-4.0, 4.2, 30], [-1.0, -4.0, 0], [1.2, -4.0, 90]]) b.put('Gen_Weeds', x, GY, z, a);
      for (const [x, z, a, k] of [[-2.2, -3.2, 20, 'A'], [2.6, -4.2, 70, 'B'], [-5.8, 3.4, 110, 'A'], [5.9, .4, 160, 'B'], [-.4, 1.2, 40, 'A'], [3.2, 3.6, 10, 'B'], [-3.6, -1.6, 90, 'B'], [1.0, 4.2, 150, 'A']]) b.put('Gen_Tuft_' + k, x, GY, z, a, { s: 1.7 });   // grass pushing through the joints
      for (const [x, z, a] of [[-5.0, .8, 30], [4.9, -2.2, 100], [-1.8, 3.8, 60], [2.2, 2.3, 140], [5.6, 4.1, 0], [-6.0, -4.0, 70]]) b.put('Gen_Weeds', x, GY, z, a, { s: 1.5 });
      // volunteer growth along the hoarding (the flat tufts alone do not read from the game camera)
      for (const [x, z, k, sc] of [[-6.0, 4.1, 'C', .8], [-5.9, 1.9, 'D', .5], [-2.6, 4.3, 'D', .6], [6.0, 3.9, 'C', .65], [6.1, -3.6, 'D', .55], [-6.1, -3.5, 'C', .55], [2.4, 4.3, 'C', .5]]) b.put('Gen_Shrub_' + k, x, GY, z, x * 40, { s: sc });
      b.put('Gen_Rubble', -2.0, GY, 1.6, 110, { s: .7 }); b.put('Gen_Rubble', 5.4, GY, -.2, 15, { s: .6 });
      streetR(b);
      return b.emit(null);
    },

    bar(kit, key, S) {
      const b = kit.build(key + '_s1', n => S[n] || kit.mats[n]);
      groundR(b, true, 1);
      b.put('Gen_Front_FabBar', 0, 0, RB, 0);
      b.put('Gen_Side_FabBar6', -4.8, 0, RB + 3.2, LW); b.put('Gen_Side_FabBar6', 4.8, 0, RB + 3.2, LE);
      b.put('Gen_Roof_Flat_Bar', 0, 0, RB, 0);
      b.put('Gen_Canopy_FabBar', 0, 0, RB, 0);
      upLights(b, [-4.5, -1.7, 1.7, 4.5].map(x => [x, RB - .42]), 0, 3.6);
      upLights(b, [RB + 3.2 - 2.95, RB + 3.2 + 2.95].map(z => [4.8 + .42, z]), LE, 3.6);
      b.put('Gen_SignFrame_Bar', 0, 4.88, RB - .08, 0, { s: .89 });
      b.put('Gen_AC', -4.0, 4.44, RB + 3.4, 0, { s: .9 }); b.put('Gen_Vent', 3.6, 4.44, RB + 5.9, 0, { s: .7 });
      wallLights(b, [-3.4, 3.4], RB, 2.7);
            sit(b, -3.3, -3.5, [[200, 'Sit_B'], [320, 'Sit_C'], [80, 'Sit_D']]);
      sit(b, 3.4, -3.6, [[340, 'Sit_D'], [215, 'Sit_B']]);
      b.put('Gen_Pool_Floor', -3.3, GY + .03, -3.5, 0, { s: .8 }); b.put('Gen_Pool_Floor', 3.4, GY + .03, -3.6, 0, { s: .8 });
      b.put('Gen_Planter', -5.9, GY, -3.2, 0); b.put('Gen_Shrub_A', -5.9, GY + .72, -3.2, 0); b.put('Gen_Planter', 5.9, GY, -3.0, 0); b.put('Gen_Shrub_B', 5.9, GY + .72, -3.0, 30);
      b.put('Gen_Ivy_Low', -4.1, .2, RB - .38, 0);
      for (const [x, z, a, k] of [[-5.9, RB + 1.4, 20, 'A'], [5.9, RB + 2.6, 90, 'B'], [-5.5, 4.2, 60, 'B'], [4.0, 4.4, 130, 'A'], [-2.0, -4.6, 0, 'A'], [6.2, -4.6, 50, 'B']]) b.put('Gen_Tuft_' + k, x, GY, z, a);
      streetR(b);
      return b.emit(null);
    },

    club(kit, key, S) {
      const b = kit.build(key + '_s2', n => S[n] || kit.mats[n]);
      groundR(b, true, 2);
      b.put('Gen_Front_Fab3', 0, 0, RZ, 0);
      b.put('Gen_Side_Fab7', -6.3, 0, RZ + 3.5, LW); b.put('Gen_Side_Fab7', 6.3, 0, RZ + 3.5, LE);
      b.put('Gen_Roof_Flat_Club', 0, 0, RZ, 0);
      b.put('Gen_Canopy_FabClub', 0, 0, RZ, 0);
      upLights(b, [-6, -2, 2, 6].map(x => [x, RZ - .42]), 0, 6.2);
      upLights(b, [RZ + 3.5 - 3.2, RZ + 3.5 + 3.2].map(z => [6.3 + .42, z]), LE, 6.2);
      b.put('Gen_SignFrame_Club', 0, 11.5, RZ - .08, 0);
      b.put('Gen_FireEscape_3', 6.3, 0, RZ + 2.0, LE);   // on the side wall that faces the game camera
      // roof: water tank on its frame, AC units, pipe run, rear exhaust stack and vents
      b.put('Gen_WaterTank', 3.7, RY + .04, RZ + 5.3, 0, { s: .8 });
      b.put('Gen_AC', -1.0, RY + .04, RZ + 5.6, 0); b.put('Gen_AC', -5.2, RY + .04, RZ + 1.9, 90, { s: .9 });
      b.put('Gen_PipeRun', .6, RY + .06, RZ + 1.9, 0);
      b.put('Gen_Chimney_Concrete', 5.6, RY + .04, RZ + 6.2, 0, { s: .27 }); b.put('Gen_Vent', 1.2, RY + .04, RZ + 3.4, 0, { s: .8 });
      wallLights(b, [-4.05, 4.05], RZ, 3.0);
      b.put('Gen_Ivy_Tall', 5.95, .2, RZ - .38, 0, { sx: -1 }); b.put('Gen_Ivy_Low', 6.34, .2, RZ + 1.0, LE);
      b.put('Gen_Planter', -5.3, GY, -3.8, 0); b.put('Gen_Shrub_A', -5.3, GY + .72, -3.8, 0); b.put('Gen_Planter', 5.3, GY, -3.8, 0); b.put('Gen_Shrub_B', 5.3, GY + .72, -3.8, 60);
      if (DV.FLAGS.on('veg')) {
        for (const [x, z, k, yw] of [[-7.2, RZ + 2.0, 'C', 10], [7.2, RZ + 1.8, 'D', 0], [7.2, RZ + 5.6, 'C', 80]]) b.put('Gen_Shrub_' + k, x, GY, z, yw);
        for (const [x, z, yw] of [[-6.9, RZ + .3, 20], [6.9, RZ + 3.4, 120], [-4.3, RZ - .55, 10], [4.4, RZ - .5, 90]]) b.put('Gen_Tuft_B', x, GY, z, yw);
      }
      for (const [x, z, a, k] of [[-6.6, RZ + 1.0, 20, 'A'], [6.7, RZ + 6.2, 90, 'B'], [-6.6, 4.4, 60, 'B'], [-3.3, -4.6, 0, 'A'], [3.4, -4.7, 120, 'B'], [6.1, -4.5, 50, 'A']]) b.put('Gen_Tuft_' + k, x, GY, z, a);
      const q = [[-1.5, -3.4, 'Stand_A', 180], [-1.55, -4.2, 'Talk_D', 178], [-1.45, -4.9, 'Stand_B', 182], [-2.9, -3.8, 'Cheer_A', 165], [2.3, -3.9, 'Talk_A', 205], [3.0, -3.4, 'Talk_E', 160], [3.5, -4.4, 'Stand_C', 190]];
      if (DV.FLAGS.on('door')) {
        b.put('Gen_Carpet_1p7x3p4', 0, GY + .005, RZ - .12, 0);
        for (const x of [-1.05, 1.05]) { for (const z of [-3.1, -4.3]) b.put('Gen_Stanchion', x, GY + .01, z, 0); b.put('Gen_Rope_1p2', x, GY + .01, -4.3, LE); }
        b.put('Gen_Person_Door_A', 1.75, GY, -3.0, 15);
        b.put('Gen_Pool_Floor', 0, GY + .03, RZ - 1.9, 0, { s: .75 });
      }
      for (const [x, z, p, yaw] of q) b.put('Gen_Person_' + p, x, GY, z, yaw);
      streetR(b);
      return b.emit(null);
    },

    equip(kit, key, S, level) {
      const b = kit.build(key + '_eq' + level, n => S[n] || kit.mats[n]);
      if (level === 1) for (const x of [-3.9, 3.9]) b.put('Own_SpeakerPA', x, GY, -3.6, 0, { s: 1.5 });
      if (level === 2) for (const x of [-5.0, 5.0]) b.put('Own_Sub', x, GY, -3.3, 0, { s: 1.35 });
      if (level === 3) for (const x of [-6.2, 6.2]) b.put('Own_SpeakerPA', x, GY, -2.4, 180, { s: 1.6 });
      return b.emit(null);
    }
  };
  if (!DV.FLAGS.on('reaktor')) delete REF.fabrik;
  DV.refKit = { sit, wallLights };   // shared helpers for the rollout lots (dv3-ref2.js)

  DV.REF = legacy ? {} : REF;
  if (!legacy) {
    DV.build.bar = (kit, key, S) => REF[key] ? REF[key].bar(kit, key, S) : orig.bar(kit, key, S);
    DV.build.club = (kit, key, S) => REF[key] ? REF[key].club(kit, key, S) : orig.club(kit, key, S);
    DV.build.equip = (kit, key, S, l) => REF[key] ? REF[key].equip(kit, key, S, l) : orig.equip(kit, key, S, l);
    h.buildPlot = (kit, key, S, seed) => REF[key] ? REF[key].plot(kit, key, S, seed) : orig.plot(kit, key, S, seed);
  }
})(window);
