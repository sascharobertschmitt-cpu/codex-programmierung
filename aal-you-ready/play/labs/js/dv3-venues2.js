/* AFTERHOURS District — stage 1 (bar), stage 2 (club) and equipment builders for the eight lots. See dv3-venues.js. */
(function (G) {
  'use strict';
  const B = G.BABYLON, DV = G.DV3, h = DV._h, V = DV.VENUES, H = h.H;
  const TAN = { S: [1, 0], N: [-1, 0], W: [0, -1], E: [0, 1] }, YAW = { S: 0, N: 180, W: 90, E: -90 };
  const SINGLE = { p: 'Brick_Plain_3', q: 'Brick_Plain_3_noWear', w: 'Brick_Window_Square_Single', v: 'Brick_Window_Trim_Single', Q: 'Brick_Window_Trim', W: 'Metal_Window_Half', t: 'Trim_Window', f: 'Metal_FullWindow', m: 'Metal_Plain_3', M: 'Metal_FirstFloor_Window', n: 'Metal_FirstFloor_Wall', T: 'Trim_Plain_3', s: 'Trim_FirstFloor_Window_001', u: 'Trim_FirstFloor_Wall', c: 'Brick_Column_RedBricks', ' ': null };
  const DOUBLE = { C: 'Brick_Window_CurvedDouble', R: 'Brick_RedWhite_DoubleWindow', X: 'Metal_Window', I: 'Brick_Inset_Window', K: 'Brick_Inset_Window_Curved' };

  // row of facade modules from a pattern string; 'D' = double door (frame + two leaves), digits-free
  function row(b, e, edge, y, str, o) {
    o = o || {}; const tg = TAN[edge], yaw = YAW[edge];
    let t = (edge === 'S' || edge === 'N') ? e.x0 : e.z0;
    const pos = c => edge === 'S' ? [c, e.z0] : edge === 'N' ? [c, e.z1] : edge === 'W' ? [e.x0, c] : [e.x1, c];
    t = (edge === 'S' || edge === 'N') ? e.x0 : e.z0;
    for (const ch of str) {
      let bays = 1, name = SINGLE[ch]; if (DOUBLE[ch]) { bays = 2; name = DOUBLE[ch]; }
      const c = t + bays, p = pos(c); t += bays * 2;
      if (ch === 'D') {
        b.put('DoorFrame_Trim', p[0], y, p[1], yaw, o);
        b.put('Door_1', p[0], y, p[1], yaw, o);
        b.put('Door_2', p[0] + tg[0], y, p[1] + tg[1], yaw, o);
      } else if (name) b.put(name, p[0], y, p[1], yaw, o);
    }
  }
  const nb = str => [...str].reduce((a, c) => a + (DOUBLE[c] ? 2 : 1), 0);
  function sub(e, x0, x1, z0, z1) { return { x0, x1, z0, z1 }; }
  function slab(b, S, e, y) { for (let x = e.x0; x < e.x1 - .01; x += 4) for (let z = e.z0; z < e.z1 - .01; z += 4) b.put('Floor_4x4', x + 2, y, z + 2, 0, { mat: { MI_InteriorFloor: S.MI_Concrete, MI_InteriorRoof: S.MI_Concrete } }); }
  // generic shell: front/side/back rows per floor
  function shell(b, e, floors, rows, y0) {
    y0 = y0 || 0;
    for (let f = 0; f < floors; f++) {
      const r = rows(f), y = y0 + f * 3;
      row(b, e, 'S', y, r.S); row(b, e, 'W', y, r.W || r.side); row(b, e, 'E', y, r.E || r.side); row(b, e, 'N', y, r.N || 'p'.repeat((e.x1 - e.x0) / 2));
    }
  }
  const pm = (kit, n, hex, o) => (kit._pm = kit._pm || {})[n + hex + JSON.stringify(o || {})] || (kit._pm[n + hex + JSON.stringify(o || {})] = h.plainMat(kit.scene, n, hex, o));
  const emis = (kit, n, hex, k) => (kit._em = kit._em || {})[n + hex] || (kit._em[n + hex] = (() => { const m = new B.StandardMaterial(n, kit.scene); m.emissiveColor = H(hex).scale(k || 1); m.disableLighting = true; m.diffuseColor = B.Color3.Black(); m.specularColor = B.Color3.Black(); return m; })());
  function posts(b, kit, xs, y, z, hgt, mat) { for (const x of xs) b.cyl(mat, x, y + hgt / 2, z, .22, .26, hgt, 8); }
  function awning(b, kit, x, z, w, depth, y, hex, yaw) { // slanted striped-feel awning, two tones
    const m1 = pm(kit, 'awn', hex, { rough: .85 }), m2 = pm(kit, 'awn2', '#1b1d22', { rough: .9 }); const n = Math.round(w / .5);
    for (let i = 0; i < n; i++) { const dx = -w / 2 + .25 + i * .5; const mat = i % 2 ? m2 : m1; const c = Math.cos((yaw || 0) * Math.PI / 180), s = Math.sin((yaw || 0) * Math.PI / 180); b.boxR(mat, x + dx * c, y, z - dx * s, .5, .08, depth, .32, (yaw || 0) * Math.PI / 180, 0); }
  }
  function neonBar(b, kit, hex, x, y, z, w, hgt, yaw) { b.box(emis(kit, 'neon', hex, 1.2), x, y, z, w, hgt, .08, yaw || 0); }
  function stairsTo(b, kit, x, z, yaw) { b.put('Entrance_Concrete_2x2', x, 0, z, yaw); }
  function queue(b, kit, S, x, z, n, gap) { const dm = pm(kit, 'rope', '#c0392b', { rough: .6 }), st = pm(kit, 'stanch', '#b9b9c0', { metal: .9, rough: .3 });
    for (let i = 0; i <= n; i++) { const px = x + i * gap; b.cyl(st, px, .5, z, .08, .12, 1.0, 8); b.cyl(st, px, 1.02, z, .16, .16, .06, 8); if (i < n) b.box(dm, px + gap / 2, .85, z, gap - .15, .05, .05); } }

  /* ---------- Stage 1: bar — a single-storey building on the front strip with a patio ---------- */
  function buildBar(kit, key, S) {
    const v = V[key], E = h.edges(v), b = kit.build(key + '_s1', n => S[n] || kit.mats[n]), acc = v.accent;
    slab(b, S, E, .12);
    const bw = Math.min(v.W - 4, 10), bx0 = -v.W / 2 + (key === 'kessel' || key === 'fabrik' ? 4 : 0), e = sub(0, bx0, bx0 + bw, E.z0, E.z0 + 6), n = bw / 2;
    const front = { 4: 'sDss'.padEnd(4), 5: 'sDsss', 3: 'sDs' }[n] || ('s' + 'D' + 's'.repeat(n - 2));
    shell(b, e, 1, () => ({ S: front.slice(0, n).replace(/ /g, 's'), side: 'ppp', N: 'p'.repeat(n) }));
    // flat roof + parapet
    h.roofTiles(b, e, 3, 0); h.parapet(b, e, 3, v.arch === 'factory' || v.arch === 'after' || v.arch === 'depot' ? 'metal' : 'brick');
    for (const [x, z] of [[e.x0, e.z0], [e.x1, e.z0], [e.x0, e.z1], [e.x1, e.z1]]) b.put('Trim_Column_Center', x, 0, z, 0);
    // awning over entrance + neon blade
    awning(b, kit, (e.x0 + e.x1) / 2, e.z0 - .55, bw - 1, 1.5, 3.05, acc, 0);
    neonBar(b, kit, acc, (e.x0 + e.x1) / 2, 3.5, e.z0 - .05, bw - .5, .1);
    // patio: tables, stools, string lights on posts
    const tab = pm(kit, 'tab', '#2d3340', { metal: .6, rough: .4 }), stool = pm(kit, 'stool', acc, { rough: .5 });
    const px = e.x1 + 1.8;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const x = px + i * 2.4, z = E.z0 + 2.2 + j * 2.6; b.cyl(tab, x, .75, z, .9, .9, .06, 14); b.cyl(tab, x, .38, z, .1, .1, .75, 6); for (const a of [0, 1.6, 3.2, 4.7]) b.cyl(stool, x + Math.cos(a) * .85, .3, z + Math.sin(a) * .85, .35, .35, .06, 8); }
    for (const x of [e.x1 + .6, e.x1 + 5.4]) b.cyl(tab, x, 1.6, E.z0 + 1, .07, .09, 3.2, 6);
    const bulb = emis(kit, 'bulb', '#ffd9a0', 1.1); for (let i = 0; i < 9; i++) b.box(bulb, e.x1 + .6 + i * .6, 3.0 - Math.sin(i / 8 * Math.PI) * .4 * -1 - .4, E.z0 + 1, .12, .12, .12);
    b.box(pm(kit, 'kerb', '#555a63', { rough: .9 }), 0, .17, E.z0 - .1, v.W + .4, .3, .35);
    for (let i = 0; i < 6; i++) b.box(pm(kit, 'crate', '#5d4a34', { rough: .9 }), E.x0 + 1 + (i % 3) * 1.2, .5 + Math.floor(i / 3) * .6, E.z1 - 1.3, 1.0, 1.0, 1.0, i * 17);
    return b.emit(null);
  }

  /* ---------- Stage 2: club — individual architecture ---------- */
  const ARCH = {};
  ARCH.club = (b, kit, S, v, E) => { // KESSELHAUS: brick club, grand canopy entrance, curved windows, roof sign tower
    const W = v.W;
    shell(b, E, 3, f => f === 0 ? { S: 'cvDvcvv'.slice(0, 7), side: 'pwpqpwp'.replace(/q/g, 'p'), N: 'ppppppp' } : { S: 'wCpCw', side: 'wpwpwpw', N: 'ppppppp' });
    // pilasters
    for (let f = 0; f < 3; f++) for (const x of [-4.4, 4.4]) b.put('Brick_Column_RedBricks', x, f * 3, E.z0 - .12, 0);
    h.roofTiles(b, E, 9, 0); h.parapet(b, E, 9, 'brick');
    for (const [x, z] of [[E.x0, E.z0], [E.x1, E.z0], [E.x0, E.z1], [E.x1, E.z1]]) for (let f = 0; f < 3; f++) b.put('Trim_Column_Center', x, f * 3, z, 0);
    // entrance steps + canopy
    stairsTo(b, kit, 0, E.z0 - 1, 0); const met = pm(kit, 'metalDark', '#20242b', { metal: .8, rough: .35 });
    b.box(met, 0, 3.55, E.z0 - 2.2, 6.4, .28, 3.0); for (const x of [-3, 3]) b.cyl(met, x, 1.8, E.z0 - 3.4, .2, .2, 3.6, 8);
    neonBar(b, kit, v.accent, 0, 3.4, E.z0 - 3.7, 6.4, .12); neonBar(b, kit, v.accent, -3.2, 3.4, E.z0 - 2.2, .12, .12);
    b.box(emis(kit, 'glowS', v.accent, .55), 0, 3.4, E.z0 - 2.2, 6.0, .02, 2.7);
    queue(b, kit, S, -6, E.z0 - 3.4, 4, 1.4);
    // roof sign tower (frame; the lettered face is a separate emissive plane)
    for (const x of [-3.2, 3.2]) b.cyl(met, x, 10.5, E.z0 + 2, .12, .12, 3, 6);
    b.box(met, 0, 12.1, E.z0 + 2, 7.6, .14, .2);
    b.put('Prop_ACUnit', 4, 9.05, E.z1 - 2, 180); b.put('Prop_ACUnit', 5.4, 9.05, E.z1 - 2, 180); b.cyl(met, -5, 11, E.z1 - 2, 1.1, 1.3, 4, 12);
  };
  ARCH.hall = (b, kit, S, v, E) => { // LAGERHALLE 9: wide brick hall, roller door + dock, sawtooth roof
    shell(b, E, 2, f => f === 0 ? { S: 'pp   pp', side: 'ppppp', N: 'ppppppp' } : { S: 'fffffff', side: 'fffff', N: 'ppppppp' });
    b.put('Brick_BottomTrim', 0, 0, E.z0, 0, { s: 1 });
    // roller shutter: 6 m wide, ribs
    const sh = pm(kit, 'shutter', '#7a7f87', { metal: .8, rough: .45 }); b.box(sh, 0, 1.55, E.z0 + .15, 6, 3.1, .12);
    for (let i = 0; i < 12; i++) b.box(pm(kit, 'rib', '#5d6168', { metal: .7, rough: .5 }), 0, .15 + i * .26, E.z0 - .0, 6, .05, .1);
    b.box(emis(kit, 'door', '#ff7a2f', .5), 0, 3.2, E.z0 - .1, 6.2, .06, .1);
    // loading dock ramp on the right
    b.box(S.MI_Concrete, 8.3, .55, E.z0 + 2.5, 2.2, 1.1, 5); b.box(pm(kit, 'bumper', '#14161a', { rough: .9 }), 7.1, .5, E.z0 + 2.5, .2, .5, 4.6);
    // sawtooth roof: 4 teeth (glass face + sloped sheet)
    const roofM = pm(kit, 'tin', '#52585f', { metal: .7, rough: .5 }), glass = emis(kit, 'skylight', '#ffcf8a', .5);
    const topY = 6.2; h.roofTiles(b, E, 6, 0);
    for (let i = 0; i < 4; i++) { const z = E.z0 + 1.2 + i * 2.4; b.box(S.MI_Trim_Dark, 0, topY + .9, z, 13.4, 1.8, .15); b.boxR(roofM, 0, topY + .75, z + 1.2, 13.4, .12, 2.7, .32, 0, 0); b.box(glass, 0, topY + 1.05, z + .1, 13.0, .9, .04); }
    b.cyl(S.MI_Trim_Dark, E.x0 + 1.5, 9.5, E.z1 - 1.6, 1.2, 1.5, 8.2, 14); b.cyl(S.MI_Trim_Dark, E.x0 + 1.5, 14.0, E.z1 - 1.6, 1.6, 1.2, .5, 14);
    parapet(b, E);
    function parapet(b, E) { h.parapet(b, E, 6, 'metal'); }
  };
  ARCH.tower = (b, kit, S, v, E) => { // NACHTSCHICHT: tall narrow tower with slate mansard
    shell(b, E, 4, f => f === 0 ? { S: 'sDss', side: 'uuuuu', N: 'pppp' } : { S: 'tvtv', side: 'ttttt', N: 'pppp' });
    for (let f = 0; f < 4; f++) for (const [x, z] of [[E.x0, E.z0], [E.x1, E.z0], [E.x0, E.z1], [E.x1, E.z1]]) b.put('Trim_Column_Center', x, f * 3, z, 0);
    mansard(b, E, 12);
    // blade sign
    const met = pm(kit, 'bladeM', '#1c1f26', { metal: .8, rough: .4 }); b.box(met, E.x0 - .6, 6.3, E.z0 - .55, .15, .15, 1.2); b.box(met, E.x0 - .55, 5.5, E.z0 - 1.1, .18, 3.4, .1);
    b.box(emis(kit, 'bladeGlow', v.accent, .5), E.x0 - .55, 5.5, E.z0 - 1.17, .3, 3.2, .04);
    b.put('Prop_ACUnit', E.x1 + .05, 5, 0, -90);
  };
  function mansard(b, E, y) { // slate ring: 4 convex corner pieces + straight pieces (dormer in the middle of front/sides) + flat core
    const x0 = E.x0, x1 = E.x1, z0 = E.z0, z1 = E.z1, nx = (x1 - x0) / 2 - 2, nz = (z1 - z0) / 2 - 2;
    b.put('Roof_Slate_Corner', x0 + 1, y, z0, 0); b.put('Roof_Slate_Corner', x1, y, z0 + 1, -90); b.put('Roof_Slate_Corner', x1 - 1, y, z1, 180); b.put('Roof_Slate_Corner', x0, y, z1 - 1, 90);
    for (let i = 0; i < nx; i++) { const x = x0 + 3 + i * 2, d = i === (nx >> 1); b.put(d ? 'Roof_Slate_Window_1' : 'Roof_Slate_Center', x, y, z0, 0); b.put('Roof_Slate_Center', x, y, z1, 180); }
    for (let i = 0; i < nz; i++) { const z = z0 + 3 + i * 2, d = i === (nz >> 1); b.put(d ? 'Roof_Slate_Window_1' : 'Roof_Slate_Center', x0, y, z, 90); b.put('Roof_Slate_Center', x1, y, z, -90); }
    h.roofTiles(b, E, y + 3, 2);
  }
  ARCH.factory = (b, kit, S, v, E) => { // FABRIK 23: concrete & metal, ribbon windows, chimney, water tank, fire stairs
    shell(b, E, 3, f => f === 0 ? { S: 'mmDmXm'.slice(0, 7), side: 'mmmmm', N: 'mmmmmmm' } : { S: 'XXXm', side: 'XXm', N: 'mmmmmmm' });
    for (let f = 0; f < 3; f++) for (const [x, z] of [[E.x0, E.z0], [E.x1, E.z0], [E.x0, E.z1], [E.x1, E.z1]]) b.put('Metal_Column_Center', x, f * 3, z, 0);
    h.roofTiles(b, E, 9, 0); h.parapet(b, E, 9, 'metal');
    const br = S.MI_RedBrick, dk = S.MI_Trim_Dark;
    b.cyl(br, E.x1 - 1.6, 16, E.z1 - 1.8, 1.3, 2.0, 14, 16); b.cyl(dk, E.x1 - 1.6, 23.3, E.z1 - 1.8, 1.7, 1.4, .6, 16);
    // water tank on legs
    const tin = pm(kit, 'tank', '#6a4a37', { metal: .3, rough: .8 }); for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.cyl(dk, E.x0 + 3 + dx, 10.4, E.z1 - 3 + dz, .12, .12, 2.6, 6);
    b.cyl(tin, E.x0 + 3, 12.4, E.z1 - 3, 3.2, 3.2, 2.6, 16); b.cyl(dk, E.x0 + 3, 14.0, E.z1 - 3, .1, 3.4, 1.0, 16);
    // fire stairs on the left flank
    b.put('Stairs_Rails_Metal', E.x0 - 1.2, 0, E.z0 + 2.2, 90, { sy: 1.5 }); b.put('Stairs_Rails_Metal', E.x0 - 1.2, 3, E.z0 + 5.4, 90, { sy: 1.5 });
    b.put('Prop_ACUnit', 3, 9.05, E.z0 + 1.2, 0);
  };
  ARCH.loft = (b, kit, S, v, E) => { // DACHBODEN: cream/green trim loft, slate roof, dormers, rooftop terrace
    const gr = { MI_Trim: S.MI_Trim_Green };
    shell(b, E, 3, f => f === 0 ? { S: 'sDsss', side: 'uuuuu', N: 'TTTTT' } : { S: 'ttttt', side: 'ttttt', N: 'TTTTT' });
    for (let f = 0; f < 3; f++) for (const [x, z] of [[E.x0, E.z0], [E.x1, E.z0], [E.x0, E.z1], [E.x1, E.z1]]) b.put('Trim_Column_Center', x, f * 3, z, 0, { mat: gr });
    mansard(b, E, 9);
    // roof terrace on the flat core with railing and string lights
    const rail = pm(kit, 'rail', '#242830', { metal: .8, rough: .4 }); for (let x = E.x0 + 2.2; x < E.x1 - 2; x += .8) b.cyl(rail, x, 12.5, E.z0 + 1.9, .06, .06, 1, 5);
    b.box(rail, 0, 13, E.z0 + 1.9, E.x1 - E.x0 - 4, .06, .06); const bulb = emis(kit, 'bulb', '#ffd9a0', 1.1); for (let i = 0; i < 9; i++) b.box(bulb, E.x0 + 2.6 + i * .6, 13.2 - Math.sin(i / 8 * 3.14) * .3, 0, .12, .12, .12);
    b.cyl(rail, E.x0 + 2.3, 13.1, 0, .08, .08, 1.7, 6); b.cyl(rail, E.x1 - 2.3, 13.1, 0, .08, .08, 1.7, 6);
  };
  ARCH.after = (b, kit, S, v, E) => { // FRÜHSCHICHT: low concrete block + stacked container lounge on the roof deck
    shell(b, E, 2, f => f === 0 ? { S: 'nnMDMnn', side: 'nnnn', N: 'nnnnnnn' } : { S: 'WWWWWWW', side: 'WWWW', N: 'nnnnnnn' });
    for (let f = 0; f < 2; f++) for (const [x, z] of [[E.x0, E.z0], [E.x1, E.z0], [E.x0, E.z1], [E.x1, E.z1]]) b.put('Metal_Column_Center', x, f * 3, z, 0);
    h.roofTiles(b, E, 6, 0); for (let x = E.x0; x < E.x1 - .01; x += 2) b.put('Trim_Wall_Guard', x + 1, 6.2, E.z0 - .05, 0);
    const cn = ['#cf4f2e', '#2f6f9f', '#d1a32a'], ribs = pm(kit, 'cnr', '#101114', { rough: .8 });
    [[-3.5, 3], [1.0, 3], [-1.2, 5.8]].forEach(([x, z], i) => { const y = i === 2 ? 9.0 : 7.4; b.box(pm(kit, 'cont' + i, cn[i], { metal: .5, rough: .55 }), x, y, E.z0 + z, 5.4, 2.6, 2.4); for (let k = -2; k <= 2; k++) b.box(ribs, x + k * 1.0, y, E.z0 + z - 1.22, .08, 2.5, .05); b.box(emis(kit, 'cwin', '#ffd9a0', .9), x, y, E.z0 + z - 1.22, 3.4, .7, .03); });
    b.box(S.MI_Trim_Dark, 6.0, 6.2, E.z1 - 2, 1.4, 1, 1.4); h.parapet(b, E, 6, 'metal');
    b.cyl(pm(kit, 'mast', '#2a2d33', { metal: .9, rough: .4 }), E.x1 - 1, 9.6, E.z1 - 1, .1, .14, 7, 6);
  };
  ARCH.market = (b, kit, S, v, E) => { // GROSSMARKT: arcaded market hall with raised clerestory
    shell(b, E, 2, f => f === 0 ? { S: 'KIDKI'.replace('D', 'D').padEnd(5), side: 'pppppppp', N: 'ppppppp' } : { S: 'wwwwwww', side: 'wwwww', N: 'ppppppp' });
    const mon = sub(0, -4, 4, E.z0 + 2, E.z1 - 2); for (const edge of ['S', 'N']) row(b, mon, edge, 6, 'fff' + 'f'); row(b, mon, 'W', 6, 'fff'); row(b, mon, 'E', 6, 'fff');
    h.roofTiles(b, E, 6, 0); h.roofTiles(b, mon, 9, 0); h.parapet(b, E, 6, 'brick'); h.parapet(b, mon, 9, 'trim');
    for (const [x, z] of [[E.x0, E.z0], [E.x1, E.z0], [E.x0, E.z1], [E.x1, E.z1]]) for (let f = 0; f < 2; f++) b.put('Brick_Column_RedBricks', x, f * 3, z, 0);
    const hex = ['#e04a3a', '#2c7f6e', '#e0a52a', '#3a62c9'];
    for (let i = 0; i < 4; i++) awning(b, kit, -5.2 + i * 3.5, E.z0 - .7, 3.2, 1.8, 3.05, hex[i], 0);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) b.box(pm(kit, 'mkt', hex[i], { rough: .8 }), -5.2 + i * 3.5 + (k - 1) * .75, .38, E.z0 - 1.3, .6, .5, .6, k * 20);
  };
  ARCH.depot = (b, kit, S, v, E) => { // BETRIEBSHOF: garage bays, tall radio annex
    shell(b, E, 2, f => f === 0 ? { S: 'mDmmmm'.slice(0, 6), side: 'mmmmm', N: 'mmmmmm' } : { S: 'MMMMMM', side: 'WWWWW', N: 'mmmmmm' });
    h.roofTiles(b, E, 6, 0); h.parapet(b, E, 6, 'metal');
    for (let i = 0; i < 3; i++) { const x = -1.5 + i * 3.4, sh = pm(kit, 'gd', '#8c8f96', { metal: .7, rough: .5 }); b.box(sh, x, 1.4, E.z0 - .02, 3, 2.8, .1); for (let k = 0; k < 8; k++) b.box(pm(kit, 'gr', '#5a5d64', { metal: .7, rough: .5 }), x, .2 + k * .35, E.z0 - .1, 3, .05, .06); b.box(emis(kit, 'gdl', v.accent, .6), x, 3.0, E.z0 - .12, 3.0, .08, .05); }
    const dk = S.MI_Trim_Dark, tw = sub(0, E.x1 - 4, E.x1, E.z1 - 4, E.z1);
    shell(b, tw, 2, () => ({ S: 'WW', side: 'WW', N: 'mm' }), 6); h.roofTiles(b, tw, 12, 0); h.parapet(b, tw, 12, 'metal');
    const mast = pm(kit, 'mast', '#2a2d33', { metal: .9, rough: .4 }); b.cyl(mast, E.x1 - 2, 17, E.z1 - 2, .1, .2, 9, 6); for (let i = 0; i < 4; i++) b.box(mast, E.x1 - 2, 14 + i * 1.6, E.z1 - 2, 1.6 - i * .3, .06, .06);
    b.put('Prop_ACUnit', -4, 6.05, E.z0 + 2, 0); b.put('Prop_ACUnit', -2.6, 6.05, E.z0 + 2, 0);
    for (let i = 0; i < 3; i++) b.cyl(dk, E.x0 + 1.3 + i * 1.5, .6, E.z0 - 1.5, 1, 1, 1.2, 10);
  };

  function buildClub(kit, key, S) {
    const v = V[key], E = h.edges(v), b = kit.build(key + '_s2', n => S[n] || kit.mats[n]);
    slab(b, S, E, .12); ARCH[v.arch](b, kit, S, v, E);
    b.box(pm(kit, 'kerb', '#555a63', { rough: .9 }), 0, .17, E.z0 - .1, v.W + .4, .3, .35);
    return b.emit(null);
  }

  /* ---------- Equipment 1..3 (cumulative): speakers, light rig, beams/laser; separate meshes per level ---------- */
  function buildEquip(kit, key, S, level) {
    const v = V[key], E = h.edges(v), b = kit.build(key + '_eq' + level, n => S[n] || kit.mats[n]);
    const spk = pm(kit, 'spk', '#15171b', { rough: .7 }), rim = pm(kit, 'spkr', '#2c3038', { metal: .6, rough: .4 }), top = (v.arch === 'hall' || v.arch === 'club') ? v.floors * 3 : v.floors * 3;
    if (level === 1) { // speaker stacks flank the entrance, string lights
      for (const sx of [-1, 1]) { const x = sx * (key === 'kessel' ? 5.4 : 3.2), z = E.z0 - 1.4; b.box(spk, x, 1.0, z, 1.0, 2.0, .9); b.box(spk, x, 2.35, z, 1.0, .7, .8); for (const [yy, r] of [[1.5, .36], [.6, .36], [2.35, .22]]) b.cyl(rim, x, yy, z - .47, r * 2, r * 1.6, .06, 14, Math.PI / 2); b.box(emis(kit, 'spkled', v.accent, 1), x, 2.75, z - .42, .6, .04, .02); }
    }
    if (level === 2) { // rooftop light truss with par cans
      const tr = pm(kit, 'truss', '#7b808a', { metal: .9, rough: .35 }), y = top + .9;
      b.box(tr, 0, y + 1.7, E.z0 + 1.2, v.W - 3, .14, .14); b.box(tr, 0, y + 1.3, E.z0 + 1.2, v.W - 3, .14, .14);
      for (const sx of [-1, 1]) b.cyl(tr, sx * (v.W / 2 - 1.5), y + .8, E.z0 + 1.2, .14, .14, 1.9, 6);
      for (let i = -3; i <= 3; i++) { b.cyl(spk, i * 1.5, y + 1.0, E.z0 + 1.2, .3, .34, .5, 10); b.box(emis(kit, 'par', v.accent, 1.4), i * 1.5, y + .74, E.z0 + 1.2, .26, .04, .26); }
    }
    if (level === 3) { // laser rig + ground uplights + rooftop sign glow strip
      for (let i = -2; i <= 2; i++) { b.box(emis(kit, 'uplight', v.accent, 1.2), i * (v.W / 5), .22, E.z0 - 1.05, .5, .12, .3); }
      b.box(emis(kit, 'lbox', '#9bffb0', 1.0), 0, top + 2.4, E.z0 + 1.2, .5, .5, .5);
    }
    return b.emit(null);
  }
  DV.build = { bar: buildBar, club: buildClub, equip: buildEquip };
  DV._h.row = row; DV._h.pm = pm; DV._h.emis = emis; DV._h.queue = queue; DV._h.slab = slab;
})(window);
