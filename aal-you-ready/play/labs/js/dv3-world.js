/* AFTERHOURS District — world composition: ground, ring road, sidewalks, street furniture, 8 lots, 4 corner fields, 12 field tiles.
 * Field order (counter-clockwise from the south-west corner). Field ids are stable visual ids f00..f11; they are NOT approved canonical board ids. */
(function (G) {
  'use strict';
  const B = G.BABYLON, DV = G.DV3, h = DV._h, V = DV.VENUES, H = h.H;
  const HX = 26, HZ = 16; // ring-road centre line (x east, z north)
  const PATH = { sx: -21.5, ex: 30.5, sz: -11.5, nz: 20.5 }; // sidewalk loop the avatars walk on

  // 12 fields. lots: yaw 0 = front looks south (-Z), 90 = front looks west (-X)
  const FIELDS = [
    { id: 'f00', kind: 'gate', label: 'Einlass', pos: [PATH.sx, PATH.sz] },
    { id: 'f01', kind: 'lot', venue: 'fruh', pos: [-9, PATH.sz], lot: { c: -9, front: -10, yaw: 0 } },
    { id: 'f02', kind: 'lot', venue: 'markt', pos: [9, PATH.sz], lot: { c: 9, front: -10, yaw: 0 } },
    { id: 'f03', kind: 'duel', label: 'Duell', pos: [PATH.ex, PATH.sz] },
    { id: 'f04', kind: 'lot', venue: 'fabrik', pos: [PATH.ex, -6], lot: { c: -6, front: 32, yaw: 90 } },
    { id: 'f05', kind: 'lot', venue: 'hof', pos: [PATH.ex, 9], lot: { c: 9, front: 32, yaw: 90 } },
    { id: 'f06', kind: 'event', label: 'Open Air', pos: [PATH.ex, PATH.nz] },
    { id: 'f07', kind: 'lot', venue: 'loft', pos: [17, PATH.nz], lot: { c: 17, front: 22, yaw: 0 } },
    { id: 'f08', kind: 'lot', venue: 'kessel', pos: [0, PATH.nz], lot: { c: 0, front: 22, yaw: 0 } },
    { id: 'f09', kind: 'lot', venue: 'nacht', pos: [-17, PATH.nz], lot: { c: -17, front: 22, yaw: 0 } },
    { id: 'f10', kind: 'arcade', label: 'Spielhalle', pos: [PATH.sx, PATH.nz] },
    { id: 'f11', kind: 'lot', venue: 'lager', pos: [PATH.sx, 8], lot: { c: 8, front: -20, yaw: 90 } }
  ];
  const KIND_COLOR = { gate: '#c3ef79', duel: '#ff4d5e', event: '#ffb347', arcade: '#6fb7ff', lot: '#cfd6e2' };

  function standardMat(sc, name, hex, o) { const m = new B.StandardMaterial(name, sc); m.diffuseColor = H(hex); m.specularColor = new B.Color3(.05, .05, .05); if (o && o.emissive) m.emissiveColor = H(o.emissive); if (o && o.alpha != null) m.alpha = o.alpha; return m; }

  async function createWorld(scene, kit, shadow, opts) {
    opts = opts || {};
    const world = { fields: FIELDS, lots: {}, PATH, bounds: { x0: -34, x1: 46, z0: -24, z1: 38 }, nodes: {} };
    const pm = h.pm.bind(null, kit), emis = h.emis.bind(null, kit);
    const root = new B.TransformNode('world', scene); world.root = root;
    // ---- diorama base ----
    const bd = world.bounds, bw = bd.x1 - bd.x0, bdz = bd.z1 - bd.z0, cx = (bd.x0 + bd.x1) / 2, cz = (bd.z0 + bd.z1) / 2;
    const base = B.MeshBuilder.CreateBox('base', { width: bw, depth: bdz, height: 3 }, scene); base.position.set(cx, -1.65, cz); base.parent = root;
    const baseMat = new B.PBRMaterial('baseM', scene); baseMat.albedoColor = H('#1b1f27'); baseMat.metallic = 0; baseMat.roughness = .95; base.material = baseMat; base.receiveShadows = true;
    const rim = B.MeshBuilder.CreateBox('rim', { width: bw + .6, depth: bdz + .6, height: .35 }, scene); rim.position.set(cx, -.34, cz); rim.parent = root; rim.material = standardMat(scene, 'rimM', '#2e3542'); rim.isPickable = false;

    const mats = kit.mats, g = kit.build('ground', n => mats[n]);
    // ---- land (one tinted, tiled concrete slab) ----
    const landTex = mats.MI_Concrete.albedoTexture.clone(); landTex.uScale = landTex.vScale = 22; const landN = mats.MI_Concrete.bumpTexture && mats.MI_Concrete.bumpTexture.clone();
    const land = new B.PBRMaterial('landM', scene); land.albedoTexture = landTex; const WALK = DV.FLAGS.on('walk'); /* ground family: warm weathered stone like the lot forecourts (?off=walk restores the old cool blue-grey) */ land.albedoColor = WALK ? new B.Color3(.7, .66, .62) : new B.Color3(.62, .62, .7); land.metallic = 0; land.roughness = .9; if (landN) { landN.uScale = landN.vScale = 22; land.bumpTexture = landN; }
    const lp = B.MeshBuilder.CreateGround('land', { width: bw, height: bdz }, scene); lp.position.set(cx, 0, cz); lp.parent = root; lp.material = land; lp.receiveShadows = true; lp.isPickable = false; world.land = lp;
    const walk = (WALK ? mats.MI_Trim_MetalConcrete : mats.MI_Concrete).clone('walkM'); walk.albedoColor = WALK ? new B.Color3(1.12, 1.03, .92) : new B.Color3(.95, .95, 1.0); const lane = 0.16;
    // ---- ring road: 6 m asphalt tiles, closed rectangle; lane paint ----
    // wet look (global, ?off=wet restores the dry road): slightly darker, glossier asphalt that reflects the generated night sky, a few shallow puddles and soft lamp reflections
    const WET = DV.FLAGS.on('wet'); let roadO = null;
    if (WET) { const rm = mats.MI_Asphalt.clone('roadWet'); rm.metallic = 0; rm.roughness = .55; rm.albedoColor = new B.Color3(.8, .82, .9); const e = kit.env(); if (e) { rm.reflectionTexture = e; rm.environmentIntensity = .5; } roadO = { mat: { MI_Asphalt: rm } }; }
    for (let x = -26; x <= 26; x += 6) for (const z of [-HZ, HZ]) g.put('Street_Asphalt_6x6', x, lane, z, 0, roadO);
    for (let k = 0; k < 6; k++) { const z = -10 + k * 4.0; for (const x of [-HX, HX]) g.put('Street_Asphalt_6x6', x, lane + k * .0006, z, 0, roadO); }
    if (WET) for (const [x, z, yaw, k] of [[-14, -17.6, 0, 'A'], [3, -14.6, 40, 'B'], [17, -17.4, 90, 'A'], [-5, 14.5, 20, 'B'], [11, 17.6, 0, 'A'], [-20, 17.3, 60, 'B'], [-27.6, -6, 90, 'A'], [-24.5, 6, 20, 'B'], [27.6, -2, 0, 'B'], [24.6, 9, 80, 'A']]) g.put('Gen_Puddle_' + k, x, lane + .035, z, yaw);
    for (let x = -22; x <= 22; x += 6) for (const z of [-HZ, HZ]) g.put('Decal_BrokenLine_Straight', x, lane + .02, z, 0);
    for (let z = -10; z <= 10; z += 6) for (const x of [-HX, HX]) g.put('Decal_BrokenLine_Straight', x, lane + .02, z, 90);
    // ---- sidewalks: outer ring (|x|=30.5,|z|=20.5) and inner ring (|x|=21.5,|z|=11.5); corners = flat squares ----
    const swm = { MI_Trim_MetalConcrete: walk }, put = (n, x, z, yaw) => g.put(n, x, .15, z, yaw, { mat: swm });
    const ring = (hx, hz, outer) => {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) put('Sidewalk_NoCurb_3m', sx * hx, sz * hz, 0);
      for (let x = -hx + 3; x < hx - .1; x += 3) { put('Sidewalk_Straight_3m', x, -hz, outer ? 180 : 0); put('Sidewalk_Straight_3m', x, hz, outer ? 0 : 180); }
      for (let z = -hz + 3; z < hz - .1; z += 3) { put('Sidewalk_Straight_3m', -hx, z, outer ? -90 : 90); put('Sidewalk_Straight_3m', hx, z, outer ? 90 : -90); }
    };
    ring(30.5, 20.5, true); ring(21.5, 11.5, false);
    // crosswalks, manholes
    g.put('Decal_Crosswalk', -HX + 3.2, lane + .03, -HZ + 2, 0); g.put('Decal_Crosswalk', HX - 3.2, lane + .03, HZ - 2, 0);
    for (const [x, z] of [[-13, -16], [13, 16], [0, 16], [-26, 0], [26, 6]]) g.put('Prop_ManholeCover', x, lane + .02, z, 0);
    world.groundMeshes = g.emit(root, { receive: true });

    // ---- street furniture: lamp posts ----
    const lampM = pm('lamp', '#23272f', { metal: .8, rough: .4 }), bulb = emis('lampBulb', '#ffcf8a', 1.4), furn = kit.build('furniture', n => mats[n]);
    const lamps = []; const lamp = (x, z, yaw) => { furn.cyl(lampM, x, 2.6, z, .12, .16, 5.2, 8); const dx = Math.sin(yaw * Math.PI / 180) * .9, dz = Math.cos(yaw * Math.PI / 180) * .9; furn.box(lampM, x + dx / 2, 5.15, z + dz / 2, .1, .1, .9, yaw); furn.box(bulb, x + dx, 5.05, z + dz, .35, .12, .35); lamps.push([x + dx, z + dz]); };
    for (let x = -26; x <= 28; x += 9) { lamp(x, -19.6, 180); if (x !== 1) lamp(x, 19.6, 0); } // no lamp post in front of the Kesselhaus entrance
    for (let z = -14; z <= 16; z += 9) { lamp(-29.6, z, 90); lamp(29.6, z, 270); }
    for (let x = -18; x <= 18; x += 9) lamp(x, -12.4, 0); for (let z = -8; z <= 8; z += 8) { lamp(-22.4, z, 90); lamp(22.4, z, 270); }
    furn.box(pm('fwall', '#2a2f39', {}), 0, 0, 0, .01, .01, .01);
    world.lampPositions = lamps; world.furniture = furn.emit(root);
    { // warm light pools under the lamps (additive, instanced)
      const t = new B.DynamicTexture('lampPool', { width: 128, height: 128 }, scene, true), c = t.getContext(), gr = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,255,255,.85)'); gr.addColorStop(.45, 'rgba(255,255,255,.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 128, 128); t.update(); t.hasAlpha = true;
      const m = new B.StandardMaterial('lampPoolM', scene); m.diffuseTexture = t; m.opacityTexture = t; m.emissiveColor = new B.Color3(1, .68, .34); m.disableLighting = true; m.alphaMode = B.Engine.ALPHA_ADD; m.alpha = .2; m.specularColor = new B.Color3(0, 0, 0); m.zOffset = -2;
      const src = B.MeshBuilder.CreateGround('lpoolSrc', { width: 7, height: 7 }, scene); src.material = m; src.isPickable = false; src.parent = root; src.position.y = -50;
      lamps.forEach((p, i) => { const ins = src.createInstance('lpool' + i); ins.parent = root; ins.position.set(p[0], .2, p[1]); ins.isPickable = false; });
    }
    if (WET) { // soft warm lamp reflections on the wet road: long additive streaks that run from the lamp towards the road centre line (instanced, one draw)
      const t = new B.DynamicTexture('lampRefl', { width: 64, height: 256 }, scene, true), c = t.getContext(), gr = c.createLinearGradient(0, 0, 0, 256), gx = c.createLinearGradient(0, 0, 64, 0);
      gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(.35, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 256);
      gx.addColorStop(0, 'rgba(0,0,0,1)'); gx.addColorStop(.5, 'rgba(0,0,0,0)'); gx.addColorStop(1, 'rgba(0,0,0,1)'); c.globalCompositeOperation = 'destination-out'; c.fillStyle = gx; c.fillRect(0, 0, 64, 256); t.update(); t.hasAlpha = true;
      const m = new B.StandardMaterial('lampReflM', scene); m.diffuseTexture = t; m.opacityTexture = t; m.emissiveColor = new B.Color3(1, .7, .38); m.disableLighting = true; m.alphaMode = B.Engine.ALPHA_ADD; m.alpha = .16; m.specularColor = new B.Color3(0, 0, 0); m.zOffset = -3;
      const src = B.MeshBuilder.CreateGround('lreflSrc', { width: 1.1, height: 5.2 }, scene); src.material = m; src.isPickable = false; src.parent = root; src.position.y = -50;
      const roads = [[0, -HZ, 'z'], [0, HZ, 'z'], [-HX, 0, 'x'], [HX, 0, 'x']]; let n = 0;
      for (const [px, pz] of lamps) { let best = null; for (const [rx, rz, ax] of roads) { const d = ax === 'z' ? Math.abs(pz - rz) : Math.abs(px - rx), inside = ax === 'z' ? Math.abs(px) < 29 : Math.abs(pz) < 19; if (inside && d < 5.5 && d > 1.5 && (!best || d < best.d)) best = { d, ax, s: ax === 'z' ? Math.sign(rz - pz) : Math.sign(rx - px) }; }
        if (!best) continue; const ins = src.createInstance('lrefl' + (n++)); ins.parent = root; ins.isPickable = false; const along = best.s * (Math.min(best.d, 4) / 2 + .8);
        if (best.ax === 'z') { ins.position.set(px, lane + .05, pz + along); } else { ins.position.set(px + along, lane + .05, pz); ins.rotation.y = Math.PI / 2; } if (best.s < 0) ins.rotation.y += Math.PI; }
    }
    // ---- central plaza dressing: chimney landmark + benches + planters ----
    const dk = mats.MI_Trim_Dark, plz = kit.build('plaza', n => mats[n]);
    plz.cyl(mats.MI_Trim_MetalConcrete, 19, 9, 5, 1.8, 2.8, 18, 18); plz.cyl(dk, 19, 18.4, 5, 2.1, 1.9, .5, 18); plz.cyl(emis('chimLight', DV.FLAGS.on('chim') ? '#ffa24a' : '#ff2d2d', 2), 19, 19, 5, .3, .3, .3, 6);
    plz.cyl(dk, 19, .4, 5, 5.2, 5.6, .8, 18);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; plz.put('Prop_Planter_Single', 19 + Math.cos(a) * 5.2, 0, 5 + Math.sin(a) * 5.2, 0); }
    const bench = pm('bench', '#3d4452', { rough: .8 }); for (const [x, z, yaw] of [[6, 11, 0], [22, 11, 0], [6, 3.5, 0]]) { plz.box(bench, x, .45, z, 2.2, .1, .6, yaw); plz.box(bench, x, .75, z + .28, 2.2, .5, .08, yaw); }
    world.plaza = plz.emit(root);
    if (DV.FLAGS.on('veg')) { // natural vegetation (global, ?off=veg removes it): street trees in the gaps between lots, planter shrubs on the plaza, grass tufts along the curbs
      const vb = kit.build('vegetation', n => mats[n]), GYV = .16;
      const trees = [[9.5, 20.4, 'A', 0], [-10.2, 20.4, 'C', 40], [0, -11.4, 'B', 10], [-17.4, -11.4, 'C', 70], [17.2, -11.4, 'A', 120], [30.4, 2.0, 'B', 0], [-21.4, -1.0, 'A', 200], [30.4, 17.5, 'C', 30]];
      for (const [x, z, k, yaw] of trees) { vb.put('Gen_TreePit', x, GYV, z, 0); vb.put('Gen_Tree_' + k, x, GYV, z, yaw); }
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; vb.put(i % 2 ? 'Gen_Shrub_B' : 'Gen_Shrub_A', 19 + Math.cos(a) * 5.2, .72, 5 + Math.sin(a) * 5.2, i * 60); }
      let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (let x = -28; x <= 28; x += 4.3) for (const z of [-18.4, 18.3]) vb.put('Gen_Tuft_' + (rnd() < .5 ? 'A' : 'B'), x + rnd() * 2, GYV, z + (rnd() - .5) * .6, rnd() * 360);
      for (let z = -14; z <= 16; z += 4.7) for (const x of [-28.4, 28.3]) vb.put('Gen_Tuft_' + (rnd() < .5 ? 'A' : 'B'), x + (rnd() - .5) * .6, GYV, z + rnd() * 2, rnd() * 360);
      world.vegetation = vb.emit(root);
    }
    return world;
  }
  DV.FIELDS = FIELDS; DV.KIND_COLOR = KIND_COLOR; DV.createWorld = createWorld; DV.PATH = PATH;
})(window);
