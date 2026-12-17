/* AFTERHOURS District — HYBRID REFERENCE LOCATION (Kesselhaus, f08).
 * Prefab Quaternius building (Building_Medium_2_001, trimmed to the stage's height) is the shell; modular facade/roof/entrance pieces and
 * imported props (Quaternius, Kenney CC0, repo-own GLBs) complete it. No procedural boxes are used as visible detail.
 * Only Kesselhaus uses this path until the owner approves the look; other lots keep the previous builders. ?legacy=1 restores the old one. */
(function (G) {
  'use strict';
  const B = G.BABYLON, DV = G.DV3, h = DV._h, V = DV.VENUES, legacy = /[?&]legacy=1/.test(G.location.search);
  const orig = { bar: DV.build.bar, club: DV.build.club, equip: DV.build.equip, plot: h.buildPlot };
  const REF = {};
  const PRE = 'Building_Medium_2_001', SKIP = ['MI_InteriorFloor', 'MI_Asphalt'], FZ = -6.0 /* prefab front line = lot front */, DOORX = -0.3;
  const kn = s => ({ s }); // Kenney models are authored at 1 unit = one road tile; scale up to metres

  function shellOf(b, topY) { b.put(PRE, 0, 0, FZ, 0, { clipY: topY, skip: SKIP }); }
  // the prefab's side walls are blank panels: clad them with real window bays (same trim family as the facade) so the corner reads from the iso camera
  function sideBays(b, floors) {
    for (let f = 0; f < floors; f++) for (const x of [-7.6, 7.6]) b.put('Trim_Column_Center', x, f * 3, -6.4, 0); // corner pilasters hide the seam between prefab and cladding
    const e = { x0: -7.58, x1: 7.58, z0: -6.3, z1: 6 };
    for (let f = 0; f < floors; f++) {
      const row = f === 0 ? ['Trim_Window', 'Trim_Plain_3', 'Trim_Window', 'Trim_Window', 'Trim_Plain_3', 'Trim_Window'] : ['Brick_Window_Trim_Single', 'Brick_Plain_3', 'Brick_Window_Trim_Single', 'Brick_Window_Trim_Single', 'Brick_Plain_3', 'Brick_Window_Trim_Single']; // stone base, red-brick upper floors like the facade
      h.run(b, e, 'W', f * 3, row); h.run(b, e, 'E', f * 3, row);
    }
  }
  function roofOf(b, S, topY, R) { h.roofTiles(b, R, topY - .15, 0); h.parapet(b, R, topY, 'brick'); }
  function ground(b, S, E) { h.slab(b, S, E, .12); }
  function plants(b, list) { for (const [x, z, y, k] of list) { b.put('Prop_Planter_Single', x, y, z, 0, { s: .9 }); b.put('Pl_Fern', x, y + .35, z, (x * 37) % 90, { s: .2 }); } }
  // flat canopy built from kit modules: roof slabs + metal cornice fascia + metal columns (cx centre, z0 = wall side, depth d, width w, y underside)
  function canopy(b, cx, w, d, y, zFront) {
    const x0 = cx - w / 2, z0 = zFront; // zFront: wall-side edge, canopy extends toward -z
    for (let x = x0; x < x0 + w - .01; x += 2) b.put('Roof_2x2', x + 1, y + .15, z0 - d / 2, 0, { sz: d / 2 }); // one row of slabs, depth scaled to d (d <= 2)
    for (let x = x0; x < x0 + w - .01; x += 2) b.put('Cornice_Metal_Center', x + 1, y - .55, z0 - d, 0, { s: 1 });
    for (const x of [x0 + .3, x0 + w - .3]) b.put('Prop_Bollard', x, .12, z0 - d + .3, 0, { sx: 1.1, sy: y / .89 - .12, sz: 1.1 });
  }

  REF.kessel = {
    sign: { club: [DOORX, 4.55, -.7, 4.4, .72], bar: [DOORX, 4.3, -.7, 3.6, .6] },
    plot(kit, key, S, seed) {
      const E = h.edges(V.kessel), b = kit.build(key + '_s0', n => S[n] || kit.mats[n]);
      ground(b, S, E);
      for (let x = -7; x <= 7; x += 2) if (Math.abs(x + 1 - DOORX) > 2.2) b.put('Kn_Barrier', x + 1, .1, E.z0 + .5, 0, kn(9));
      for (const [x, z] of [[-6.5, E.z0 + .5], [6.5, E.z0 + .5], [-2.4, E.z0 + .5], [1.8, E.z0 + .5]]) b.put('Kn_Cone', x, .1, z, 0, kn(9));
      for (const x of [-7.2, 7.2]) b.put('Prop_Bollard', x, .1, E.z0 + 1.6, 0);
      for (const [x, z, a, k] of [[-4, 1, 20, .3], [5, 3, 70, .24], [-1, 4.5, 140, .2], [3.2, -1, 10, .18]]) b.put('Pl_Fern', x, .1, z, a, { s: k });
      b.put('Prop_ManholeCover', 1, .13, 2, 0); b.put('Prop_Drain', -5, .13, -3, 0);
      return b.emit(null);
    },
    bar(kit, key, S) {
      const E = h.edges(V.kessel), b = kit.build(key + '_s1', n => S[n] || kit.mats[n]), TOP = 4.95, R = { x0: -8, x1: 8, z0: -6.6, z1: 7.4 };
      ground(b, S, E); shellOf(b, TOP); sideBays(b, 1); h.roofTiles(b, R, TOP - .15, 0); h.parapet(b, R, TOP, 'trim');
      // rooftop terrace: marble deck (kit floor, default material), low railing from Trim_Wall_Guard modules inside the cornice
      const deck = kit.mats.MI_InteriorFloor.clone('terraceDeck'); deck.albedoColor = new B.Color3(.55, .5, .46);
      for (let x = -6; x < 6; x += 4) for (let z = -5.4; z < 6; z += 4) b.put('Floor_4x4', x + 2, TOP + .04, z + 2, 0, { mat: { MI_InteriorFloor: deck } });
      for (let x = -6.8; x < 6.8; x += 2) { b.put('Trim_Wall_Guard', x + 1, TOP, -6.0, 0); b.put('Trim_Wall_Guard', x + 1, TOP, 6.6, 180); }
      for (let z = -6.0; z < 6.6; z += 2) { b.put('Trim_Wall_Guard', -7.0, TOP, z + 1, 90); b.put('Trim_Wall_Guard', 7.0, TOP, z + 1, -90); }
      plants(b, [[-6.1, E.z0 - 1.2, .12], [5.5, E.z0 - 1.2, .12]]);
      const sofa = kit.mats.Own_Sofa_sofa_02.clone('sofaLight'); sofa.albedoColor = new B.Color3(3.2, 2.4, 1.8); b.put('Own_Sofa', -2.4, TOP + .1, 1.2, 0, { s: 1.5, mat: { Own_Sofa_sofa_02: sofa } }); b.put('Own_Sofa', 2.4, TOP + .1, 1.2, 180, { s: 1.5, mat: { Own_Sofa_sofa_02: sofa } }); b.put('Prop_ACUnit', 6.2, TOP + .15, 6, 180); plants(b, [[-6.2, 1.5, TOP + .15], [6.2, 1.5, TOP + .15], [-6.2, 5.5, TOP + .15]]);
      return b.emit(null);
    },
    club(kit, key, S) {
      const E = h.edges(V.kessel), b = kit.build(key + '_s2', n => S[n] || kit.mats[n]), TOP = 9.2, R = { x0: -8, x1: 8, z0: -6.6, z1: 7.4 };
      ground(b, S, E); shellOf(b, TOP); sideBays(b, 3); h.parapet(b, R, TOP, 'brick'); h.mansard(b, R, TOP + .2);
      plants(b, [[-5.2, E.z0 - 1.2, .12], [4.6, E.z0 - 1.2, .12]]);
      for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) b.put('Prop_Bollard', DOORX + sx * 3.4, .12, E.z0 - 3.4 - i * 1.5, 0);
      b.put('Prop_ACUnit', 3.0, TOP + 3.4, 2.5, 180); b.put('Prop_ACUnit', -3.0, TOP + 3.4, 3.0, 160);
      return b.emit(null);
    },
    equip(kit, key, S, level) {
      const E = h.edges(V.kessel), b = kit.build(key + '_eq' + level, n => S[n] || kit.mats[n]);
      if (level === 1) for (const x of [-3.1, 2.5]) b.put('Own_SpeakerPA', x, .12, E.z0 - 1.5, 0, { s: 1.7 });
      if (level === 2) for (const x of [-4.4, 3.8]) b.put('Own_Sub', x, .12, E.z0 - 1.5, 0, { s: 1.5 });
      if (level === 3) for (const x of [-6.6, 6.0]) b.put('Own_SpeakerPA', x, .12, E.z0 - 1.5, 180, { s: 1.7 });
      return b.emit(null);
    }
  };

  DV.REF = legacy ? {} : REF;
  if (!legacy) {
    DV.build.bar = (kit, key, S) => REF[key] ? REF[key].bar(kit, key, S) : orig.bar(kit, key, S);
    DV.build.club = (kit, key, S) => REF[key] ? REF[key].club(kit, key, S) : orig.club(kit, key, S);
    DV.build.equip = (kit, key, S, l) => REF[key] ? REF[key].equip(kit, key, S, l) : orig.equip(kit, key, S, l);
    h.buildPlot = (kit, key, S, seed) => REF[key] ? REF[key].plot(kit, key, S, seed) : orig.plot(kit, key, S, seed);
  }
})(window);
