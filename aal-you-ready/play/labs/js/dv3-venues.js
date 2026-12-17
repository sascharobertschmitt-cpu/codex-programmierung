/* AFTERHOURS District — venue architecture. Eight individual lots, each with the same footprint/anchor across
 *   stage 0 (vacant plot) -> stage 1 (bar) -> stage 2 (club), plus equipment 1..3 (speakers, light rig, beams/laser).
 * Everything is composed from real Quaternius modules (CC0) plus a few procedural fittings (signs, awnings, tanks, trusses).
 * Lot-local frame: origin = lot centre, front faces -Z, footprint x:[-W/2,W/2] z:[-D/2,D/2]. */
(function (G) {
  'use strict';
  const B = G.BABYLON, DV = (G.DV3 = G.DV3 || {});
  const C3 = (r, g, b) => new B.Color3(r, g, b), H = h => B.Color3.FromHexString(h);

  /* ---------- individual blueprints (data) ---------- */
  const VENUES = {
    lager: { name: 'LAGERHALLE 9', short: 'Lagerhalle', W: 14, D: 10, floors: 2, accent: '#ff7a2f', brick: [1.0, 0.78, 0.66], arch: 'hall' },
    nacht: { name: 'NACHTSCHICHT', short: 'Nachtschicht', W: 8, D: 10, floors: 4, accent: '#d65bff', brick: [0.62, 0.52, 0.56], arch: 'tower' },
    fabrik: { name: 'FABRIK 23', short: 'Fabrik 23', W: 14, D: 10, floors: 3, accent: '#46e6ff', brick: [0.58, 0.5, 0.48], arch: 'factory' },
    loft: { name: 'DACHBODEN', short: 'Dachboden', W: 10, D: 10, floors: 3, accent: '#b6ff3c', brick: [0.9, 0.82, 0.78], arch: 'loft' },
    kessel: { name: 'KESSELHAUS', short: 'Kesselhaus', W: 14, D: 12, floors: 3, accent: '#ff3d8a', brick: [0.78, 0.55, 0.5], arch: 'club' },
    fruh: { name: 'FRÜHSCHICHT', short: 'Frühschicht', W: 14, D: 8, floors: 2, accent: '#ffd21f', brick: [0.6, 0.6, 0.62], arch: 'after' },
    markt: { name: 'GROSSMARKT', short: 'Großmarkt', W: 14, D: 10, floors: 2, accent: '#4dffb0', brick: [0.95, 0.62, 0.5], arch: 'market' },
    hof: { name: 'BETRIEBSHOF', short: 'Betriebshof', W: 12, D: 10, floors: 2, accent: '#6f8cff', brick: [0.5, 0.52, 0.6], arch: 'depot' }
  };

  const MODULES = ['Brick_Plain_3', 'Brick_Plain_3_noWear', 'Brick_Plain_4', 'Brick_Plain_1', 'Brick_Window_Square_Single', 'Brick_Window_Trim_Single', 'Brick_Window_Trim',
    'Brick_Window_CurvedDouble', 'Brick_Inset_Window', 'Brick_Inset_Window_Curved', 'Brick_RedWhite_DoubleWindow', 'Brick_Column_RedBricks', 'Brick_Column_Small',
    'Brick_BottomTrim', 'Brick_TopTrim', 'Brick_Ornament_Horizontal', 'Brick_Corner_Plain',
    'Metal_Plain_3', 'Metal_Plain_1', 'Metal_Window', 'Metal_Window_Half', 'Metal_FullWindow', 'Metal_FirstFloor_Wall', 'Metal_FirstFloor_Window', 'Metal_Column_Bottom', 'Metal_Column_Center', 'Metal_Column_Top',
    'Trim_Plain_3', 'Trim_Window', 'Trim_FirstFloor_Wall', 'Trim_FirstFloor_Window_001', 'Trim_FirstFloor_Window_Columns', 'Trim_Column_Bottom', 'Trim_Column_Center', 'Trim_Column_Top', 'Trim_Wall_Guard', 'Trim_Corner',
    'Cornice_Brick_Center', 'Cornice_Brick_90Angle_L', 'Cornice_Brick_90Angle_R', 'Cornice_Metal_Center', 'Cornice_Metal_90Angle_L', 'Cornice_Metal_90Angle_R', 'Cornice_Trim_Center', 'Cornice_Trim_90Angle_L', 'Cornice_Trim_90Angle_R',
    'Door_1', 'Door_2', 'Door_3', 'DoorFrame_Trim', 'DoorFrame_Metal_Single', 'DoorFrame_Wooden',
    'Entrance_Concrete_2x1', 'Entrance_Concrete_2x2', 'Stairs_Entrance_Concrete', 'Stairs_Rails_Metal', 'Stairs_Rails_Metal_Straight_1', 'Stairs_Rails_Metal_Straight_2',
    'Roof_2x2', 'Roof_4x4', 'Roof_Slate_Center', 'Roof_Slate_Corner', 'Roof_Slate_InnerCorner', 'Roof_Slate_Window_1', 'Roof_SlateCornice_Center', 'Roof_SlateCornice_Corner', 'Roof_SlateCornice_Window_1',
    'Floor_2x2', 'Floor_4x4', 'Prop_ACUnit', 'Prop_Bollard', 'Prop_Drain', 'Prop_ManholeCover', 'Prop_Planter_Single', 'Sidewalk_Planter',
    'Sidewalk_Straight_3m', 'Sidewalk_Corner_Round_3m', 'Sidewalk_Corner_Flat_3m', 'Sidewalk_NoCurb_3m', 'Street_Asphalt_6x6', 'Decal_BrokenLine_Straight', 'Decal_DoubleYellow_Straight', 'Decal_Crosswalk'];
  const STAGE_NAMES = ['Brachfläche', 'Bar', 'Club'];

  /* ---------- per-venue materials (clones sharing the kit textures) ---------- */
  function styleFor(kit, key) {
    const v = VENUES[key], sc = kit.scene, M = kit.mats, tint = v.brick, out = {};
    const CONS = DV.FLAGS.on('mats'); // consolidated: the tint is a vertex colour on ONE shared clone per base material (instead of one clone per venue); ?off=mats restores per-venue clones
    const tintMat = (n, mul) => { if (CONS) { out[n] = kit.tint(M[n], mul); return out[n]; } const m = M[n].clone(n + '_' + key); if (m.albedoColor) m.albedoColor = new B.Color3(mul[0], mul[1], mul[2]); out[n] = m; return m; };
    tintMat('MI_RedBrick', tint); tintMat('MI_RedBrick_Pale', tint); tintMat('MI_Trim', [tint[0] * 1.05, tint[1] * 1.05, tint[2] * 1.05]);
    tintMat('MI_Trim_MetalConcrete', [tint[0] * .9 + .1, tint[1] * .9 + .1, tint[2] * .9 + .1]);
    // night: windows are lit by stage (set via setLit); interiors glow warm, glass is dark with a tinted reflection
    const fi = M.MI_FakeInterior.clone('MI_FakeInterior_' + key); fi.emissiveTexture = fi.albedoTexture; fi.emissiveColor = C3(0, 0, 0); out.MI_FakeInterior = fi;
    const fis = [fi]; for (let n = 1; n <= 4; n++) { const c = M['MI_FakeInterior_' + n]; if (!c) continue; const cc = c.clone('MI_FakeInterior_' + n + '_' + key); if (n === 4 && M.MI_FakeInterior_2) cc.albedoTexture = M.MI_FakeInterior_2.albedoTexture; /* the 'dark' variant would leave shopfronts black */ cc.emissiveTexture = cc.albedoTexture; cc.emissiveColor = C3(0, 0, 0); out['MI_FakeInterior_' + n] = cc; fis.push(cc); } // prefab buildings use the numbered variants
    out.__lit = lvl => { const k = (DV.FLAGS.on('light') ? [0.0, 0.62, 1.0] : [0.0, 0.5, 0.8])[lvl] || 0; for (const f of fis) { f.emissiveColor = C3(1.0 * k, 0.74 * k, 0.44 * k); f.albedoColor = C3(.2 + .4 * k, .2 + .36 * k, .22 + .3 * k); } };
    out.__lit(0);
    for (const n of ['MI_Trim_Dark', 'MI_Trim_Green', 'MI_Concrete', 'MI_Glass', 'MI_InteriorWall', 'MI_Ornaments']) out[n] = M[n];
    if (CONS) out.MI_Asphalt = kit.tint(M.MI_Concrete, [.4, .39, .42]); else { const roof = M.MI_Concrete.clone('MI_Asphalt_roof_' + key); roof.albedoColor = new B.Color3(.4, .39, .42); out.MI_Asphalt = roof; } // gravel roofs read lighter than the road
    out.accent = H(v.accent); return out;
  }
  function plainMat(kit, name, hex, o) { return (o && o.metal > .4) ? kit.metal(hex) : kit.matte(hex); } // procedural fittings -> shared vertex-coloured materials

  /* ---------- wall helpers ---------- */
  function edges(v) { const x0 = -v.W / 2, x1 = v.W / 2, z0 = -v.D / 2, z1 = v.D / 2; return { x0, x1, z0, z1 }; }
  // run a list of module tokens along an edge ('S','N','W','E') at height y. Token = module name | null (gap) | [name, bays]
  function run(b, e, edge, y, tokens, o) {
    let t = (edge === 'S' || edge === 'N') ? e.x0 : e.z0; o = o || {};
    for (const tk of tokens) {
      const bays = Array.isArray(tk) ? tk[1] : 1, name = Array.isArray(tk) ? tk[0] : tk, w = bays * 2, c = t + w / 2; t += w;
      if (!name) continue;
      if (edge === 'S') b.put(name, c, y, e.z0, 0, o); else if (edge === 'N') b.put(name, c, y, e.z1, 180, o);
      else if (edge === 'W') b.put(name, e.x0, y, c, 90, o); else b.put(name, e.x1, y, c, -90, o);
    }
  }
  function pat(n, tok) { return Array.from({ length: n }, (_, i) => typeof tok === 'function' ? tok(i) : tok); }
  function cornersCols(b, e, name, y, floors, mat) { // corner pilasters
    for (let f = 0; f < floors; f++) for (const [x, z] of [[e.x0, e.z0], [e.x1, e.z0], [e.x0, e.z1], [e.x1, e.z1]]) b.put(name, x, y + f * 3, z, 0, mat ? { mat } : null);
  }
  function roofTiles(b, e, y, inset) {
    inset = inset || 0; for (let x = e.x0 + inset; x < e.x1 - inset - .01; x += 2) for (let z = e.z0 + inset; z < e.z1 - inset - .01; z += 2) b.put('Roof_2x2', x + 1, y + .2, z + 1, 0);
  }
  function parapet(b, e, y, kind) { // cornice ring around the roof edge
    const c = kind === 'metal' ? 'Cornice_Metal_Center' : kind === 'trim' ? 'Cornice_Trim_Center' : 'Cornice_Brick_Center';
    for (let x = e.x0; x < e.x1 - .01; x += 2) { b.put(c, x + 1, y, e.z0, 0); b.put(c, x + 1, y, e.z1, 180); }
    for (let z = e.z0; z < e.z1 - .01; z += 2) { b.put(c, e.x0, y, z + 1, 90); b.put(c, e.x1, y, z + 1, -90); }
  }

  /* ---------- text sign textures ---------- */
  function signTexture(scene, text, hex, o) {
    o = o || {}; const w = o.w || 512, h = o.h || 128, t = new B.DynamicTexture('sign_' + text, { width: w, height: h }, scene, true), c = t.getContext();
    c.clearRect(0, 0, w, h); c.fillStyle = o.bg || 'rgba(16,15,17,0.96)'; c.fillRect(0, 0, w, h);
    let fs = o.fs || 62; c.font = '700 ' + fs + 'px "Arial Narrow",Arial,sans-serif'; while (c.measureText(text).width > w * .86 && fs > 14) { fs -= 2; c.font = '700 ' + fs + 'px "Arial Narrow",Arial,sans-serif'; } c.textAlign = 'center'; c.textBaseline = 'middle';
    c.shadowColor = hex; c.shadowBlur = 5; c.fillStyle = '#f4efe6'; c.fillText(text, w / 2, h / 2 + 3);
    c.shadowBlur = 0; c.lineWidth = 3; c.strokeStyle = hex; c.globalAlpha = .8; c.strokeRect(9, 9, w - 18, h - 18); c.globalAlpha = 1; t.update(); t.hasAlpha = false; return t;
  }
  function signPlane(scene, name, text, hex, wM, hM, o) {
    const m = B.MeshBuilder.CreatePlane(name, { width: wM, height: hM, sideOrientation: B.Mesh.DOUBLESIDE }, scene), mat = new B.StandardMaterial(name + 'M', scene);
    const t = signTexture(scene, text, hex, o); mat.diffuseTexture = t; mat.emissiveTexture = t; mat.emissiveColor = C3(.78, .78, .78); mat.disableLighting = true; mat.specularColor = C3(0, 0, 0); m.material = mat; m.isPickable = false; return m;
  }

  /* ---------- Stage 0: vacant plot (identical for all, varied by seed) ---------- */
  function buildPlot(kit, key, S, seed) {
    const v = VENUES[key], e = edges(v), b = kit.build(key + '_s0', n => S[n] || kit.mats[n]), sc = kit.scene;
    const conc = S.MI_Concrete, dark = S.MI_Trim_Dark, pm = (n, hex, o) => plainMat(kit, n, hex, o);
    for (let x = e.x0; x < e.x1 - .01; x += 4) for (let z = e.z0; z < e.z1 - .01; z += 4) b.put('Floor_4x4', x + 2, 0.12, z + 2, 0, { mat: { MI_InteriorFloor: conc, MI_InteriorRoof: conc } });
    const fence = pm('fence', '#3b4350', { metal: .6, rough: .5 }), wood = pm('pallet', '#6d5236', { rough: .9 }), rub = pm('rubble', '#59595c', { rough: 1 });
    // fence posts + rails along front and sides, gap at entrance
    const post = (x, z) => b.cyl(fence, x, 1.1, z, .1, .1, 2.2, 6);
    for (let x = e.x0 + .3; x <= e.x1 - .3; x += 2) { if (Math.abs(x) < 2) continue; post(x, e.z0 + .3); b.box(fence, x + 1, 1.7, e.z0 + .3, 2, .06, .05); b.box(fence, x + 1, .6, e.z0 + .3, 2, .06, .05); }
    for (let z = e.z0 + .3; z <= e.z1 - .3; z += 2) { post(e.x0 + .3, z); post(e.x1 - .3, z); b.box(fence, e.x0 + .3, 1.7, z + 1, .05, .06, 2); b.box(fence, e.x1 - .3, 1.7, z + 1, .05, .06, 2); }
    // pallets, rubble, barrels, crates — deterministic by seed
    let r = seed * 9301 + 49297; const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < 9; i++) { const x = e.x0 + 1.5 + rnd() * (v.W - 3), z = e.z0 + 2 + rnd() * (v.D - 3.5), yaw = rnd() * 180; b.box(wood, x, .27, z, 1.2, .14, 1.0, yaw); if (rnd() > .5) b.box(wood, x + .1, .47, z, 1.0, .14, .8, yaw + 20); }
    for (let i = 0; i < 14; i++) { const x = e.x0 + 1 + rnd() * (v.W - 2), z = e.z0 + 1.6 + rnd() * (v.D - 2.5), s = .3 + rnd() * .5; b.box(rub, x, .12 + s * .35, z, s * 1.4, s * .7, s, rnd() * 180); }
    for (let i = 0; i < 3; i++) { const x = e.x0 + 2 + rnd() * (v.W - 4), z = e.z1 - 1.5 - rnd() * 2; b.cyl(pm('barrel', '#2d6a8a', { metal: .5, rough: .5 }), x, .62, z, .6, .6, 1.0, 10); }
    // concrete boundary kerb at the sidewalk edge
    b.box(conc, 0, .17, e.z0 - .1, v.W + .4, .3, .35);
    return b.emit(null);
  }
  // plot extras that change with data: "FREI" board with price, drawn separately so it can be updated
  function plotBoard(scene, key, price) {
    const v = VENUES[key], m = signPlane(scene, 'board_' + key, 'ZU VERGEBEN · ' + price + ' €', '#ffb347', 4.2, 1.05, { w: 512, h: 128, fs: 46 });
    m.position.set(0, 2.9, -v.D / 2 + .15); m.rotation.y = 0; return m;
  }

  DV.VENUES = VENUES; DV.MODULES = MODULES; DV.STAGE_NAMES = STAGE_NAMES; DV._h = { styleFor, plainMat, run, pat, cornersCols, roofTiles, parapet, edges, signPlane, signTexture, buildPlot, plotBoard, H, C3 };
})(window);
