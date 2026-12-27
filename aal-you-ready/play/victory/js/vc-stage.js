/* AFTERHOURS Siegerzeremonie — Industriehalle, Bühne, Traversen, LED-Wand, Podeste ("Plattenteller auf Lamellensockel") */
(function (G) {
  'use strict';
  const B = G.BABYLON, V = (x, y, z) => new B.Vector3(x, y, z), T = B.Matrix.Translation, DECK = 1.1, PI = Math.PI;
  const DECKPOLY = [[-7.9, -.9], [-6.4, -2.7], [6.4, -2.7], [7.9, -.9], [7.9, 4.6], [-7.9, 4.6]];
  const HALO = { y: 8.1, z: .7, r: 4.3 };
  /* Scheinwerferpositionen: Ring, vordere Traverse, Rückreihe am Boden, Türme */
  const HEADS = [];
  for (let i = 0; i < 8; i++) { const a = PI / 8 + i / 8 * PI * 2; HEADS.push({ p: V(Math.cos(a) * HALO.r, HALO.y - .42, HALO.z + Math.sin(a) * HALO.r), up: 1, g: 'halo', i }); }
  for (let i = 0; i < 6; i++) HEADS.push({ p: V(-6.25 + i * 2.5, 7.22, -4.1), up: 1, g: 'front', i });
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) HEADS.push({ p: V(s * (5.35 + i * 1.35), DECK + .32, 4.0 - i * .5), up: -1, g: 'floor', i: s > 0 ? i + 2 : i });

  function hall(g) {
    g.face('floor', [V(-19, 0, -26), V(19, 0, -26), V(19, 0, 12), V(-19, 0, 12)], V(0, 1, 0));
    // Rückwand Klinker mit Stahlstützen, Rundbogenfenster mit warmem Licht (Anker zur Spielwelt)
    g.face('brick', [V(-19, 0, 11), V(19, 0, 11), V(19, 13, 11), V(-19, 13, 11)], V(0, 0, -1));
    for (const s of [-1, 1]) g.face(s < 0 ? 'brick' : 'brick', [V(s * 16, 0, -26), V(s * 16, 0, 11), V(s * 16, 13, 11), V(s * 16, 13, -26)], V(-s, 0, 0));
    g.face('corrugated', [V(-19, 12.2, -26), V(19, 12.2, -26), V(19, 12.2, 12), V(-19, 12.2, 12)], V(0, -1, 0));
    const arch = (cx, w, h, y0) => { const pts = [[-w / 2, y0], [w / 2, y0], [w / 2, h]]; for (let i = 1; i < 12; i++) { const a = i / 12 * PI; pts.push([Math.cos(a) * w / 2, h + Math.sin(a) * w / 2]); } pts.push([-w / 2, h]); return pts.map(p => [p[0] + cx, p[1]]); };
    const win = (place, w) => { // Fenster in lokaler Ebene z=0, Normale -z
      g.at(place, () => { const o = arch(0, w, 6.6, 3.2); g.face('window', o.map(p => V(p[0], p[1], -.02)), V(0, 0, -1)); for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length]; g.tube('steel', V(a[0], a[1], -.08), V(b[0], b[1], -.08), .09, 6); }
        for (let i = 1; i < 4; i++) g.box('steel', -w / 2 + i * w / 4, 5.4, -.07, .06, i === 2 ? 5 : 4.6, .08, 0); for (let y = 4.2; y < 7.6; y += 1) g.box('steel', 0, y, -.07, w, .05, .08, 0); });
    };
    // Rückseite der Halle (Gegenschuss): Klinker, Rolltor, Galerie mit Lichtkante
    g.face('brick', [V(-19, 0, -20), V(19, 0, -20), V(19, 13, -20), V(-19, 13, -20)], V(0, 0, 1));
    g.box('corrugated', 0, 2.3, -19.9, 5.4, 4.6, .12, .02); for (const s of [-1, 1]) g.box('steel', s * 2.8, 2.4, -19.8, .24, 4.8, .3, .02); g.box('steel', 0, 4.8, -19.8, 5.9, .26, .36, .02); g.box('ledWarm', 0, 4.63, -19.62, 5.2, .03, .03, 0);
    g.box('steel', 0, 5.6, -18.6, 32, .22, 2.6, .02); g.box('ledWarm', 0, 5.5, -17.28, 32, .035, .02, 0); for (let x = -15.5; x <= 15.5; x += 1.55) g.tube('truss', V(x, 5.7, -17.35), V(x, 6.75, -17.35), .02, 6); for (const y of [6.2, 6.75]) g.tube('truss', V(-16, y, -17.35), V(16, y, -17.35), .028, 6);
    for (const x of [-10.5, -5.2, 5.2, 10.5]) { g.box('steel', x, 2.75, -17.6, .22, 5.5, .22, .01); g.lathe('steel', x, 3.6, -17.2, [[.03, .5], [.05, .3], [.26, .06], [.27, 0], [.24, .02]], 18); g.lathe('ledWhite', x, 3.6, -17.2, [[.2, .03], [0, .03]], 16); }
    for (const x of [-9, 9]) win(B.Matrix.RotationY(PI).multiply(T(x, 1.6, -20)), 3.2);
    for (const x of [-12.6, 12.6]) win(T(x, 0, 11), 3.4);
    for (const s of [-1, 1]) for (const z of [-15, -8, -1, 6]) win(B.Matrix.RotationY(s * PI / 2).multiply(T(s * 16, 0, z)), 3);
    // I-Träger-Stützen und Dachbinder
    const I = (x, z, ry) => g.at(B.Matrix.RotationY(ry).multiply(T(x, 0, z)), () => { for (const s of [-1, 1]) g.box('steel', 0, 6, s * .2, .4, 12, .035, 0); g.box('steel', 0, 6, 0, .03, 12, .4, 0); g.box('steel', 0, .06, 0, .6, .12, .6, .01); });
    for (const x of [-15.2, -9.6, 9.6, 15.2]) I(x, 10.6, 0); for (const s of [-1, 1]) for (const z of [-18.5, -11.5, -4.5, 2.5]) I(s * 15.6, z, PI / 2);
    for (const z of [-11.5, -4.5, 2.5, 9]) { g.box('steel', 0, 11.6, z, 32, .2, .16, 0); g.box('steel', 0, 10.4, z, 32, .14, .14, 0); for (let i = 0; i < 16; i++) g.tube('steel', V(-16 + i * 2, i % 2 ? 11.5 : 10.4, z), V(-14 + i * 2, i % 2 ? 10.4 : 11.5, z), .05, 5); }
    for (const [x, y, r] of [[-10.6, 9.6, .34], [11, 9.9, .28]]) { g.tube('truss', V(x, y, -26), V(x, y, 11), r, 14); for (let z = -24; z < 11; z += 3.5) g.at(B.Matrix.RotationX(PI / 2).multiply(T(x, y, z)), () => g.lathe('steel', 0, 0, 0, [[r, -.05], [r + .05, -.05], [r + .05, .05], [r, .05]], 14)); }
  }

  function deck(g) {
    const P = DECKPOLY, grow = d => P.map(([x, z]) => [x + Math.sign(x) * d, z + (z < 0 ? -d : d)]);
    g.prism('deck', 'steel', P, DECK - .16, DECK, .02);
    g.prism(null, 'brass', grow(.018), DECK - .075, DECK - .035); g.prism('brass', null, grow(.018), 0, DECK - .035);
    g.prism(null, 'steel', grow(-.12), 0, DECK - .16);
    g.prism(null, 'ledWarm', grow(-.05), DECK - .2, DECK - .165);
    // Front: Lamellen vor warm hinterleuchteter Fläche, unten Sockelprofil
    const edges = [[P[0], P[1]], [P[1], P[2]], [P[2], P[3]], [P[4], P[3]], [P[0], P[5]]];
    for (const [a, b] of edges) {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = -Math.atan2(b[1] - a[1], b[0] - a[0]), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], front = a === P[1];
      g.at(B.Matrix.RotationY(ry).multiply(T(mid[0], 0, mid[1])), () => {
        const n = Math.round(L / .16), out = Math.abs(a[0]) === 7.9 && b[0] === a[0] ? 0 : 0;
        for (let i = 0; i <= n; i++) { const x = -L / 2 + L * i / n; if (front && Math.abs(x) < 3.62) continue; g.box('steel', x, .5, out, .05, .84, .13, .008); }
        g.box('steel', 0, .07, 0, L + .1, .14, .26, .02); g.box('brushed', 0, .155, -.04, L + .06, .02, .2, .004);
      });
    }
    // LED-Laufband in der Front
    g.box('steel', 0, .55, -2.72, 7.3, .62, .16, .02); g.face('fasciaLed', [V(-3.55, .3, -2.806), V(3.55, .3, -2.806), V(3.55, .8, -2.806), V(-3.55, .8, -2.806)], V(0, 0, -1), [[0, 0], [1, 0], [1, 1], [0, 1]]);
    // Treppen mit Gitterrost-Stufen, Messingkanten, Geländer
    for (const s of [-1, 1]) g.at(T(s * 5.15, 0, -2.75), () => {
      for (let i = 0; i < 5; i++) { const y = DECK - .22 * (i + 1) + .0, z = -.16 - .3 * i; if (y < .05) break; for (let k = 0; k < 7; k++) g.box('steel', 0, y - .02, z - .12 + k * .04, 1.7, .04, .012, 0); g.box('brass', 0, y, z - .145, 1.72, .045, .02, .004); g.box('ledWarm', 0, y - .045, z - .138, 1.6, .012, .012, 0); }
      for (const q of [-1, 1]) { g.tube('steel', V(q * .88, .1, -1.35), V(q * .88, DECK - .1, .05), .045, 8); g.path('truss', [V(q * .9, 0, -1.4), V(q * .9, .95, -1.4), V(q * .9, DECK + .95, .1), V(q * .9, DECK + .95, .55), V(q * .9, DECK, .55)], .024, 8); g.tube('truss', V(q * .9, .5, -1.4), V(q * .9, DECK + .5, .1), .014, 6); }
    });
    // Monitore/Kaltfunken-Geräte an der Vorderkante, Kabelrinnen
    for (const x of [-3.6, -1.9, 1.9, 3.6]) { g.box('steel', x, DECK + .09, -2.38, .26, .18, .22, .03); g.lathe('brushed', x, DECK + .18, -2.38, [[.055, 0], [.055, .04], [.03, .04], [.03, .01], [0, .01]], 14); }
  }

  function rig(g) {
    const R = (x, z, h) => { g.truss('truss', V(x, .12, z), V(x, h, z), .42, .5); g.box('steel', x, .06, z, .9, .12, .9, .02); g.box('steel', x, h + .05, z, .56, .1, .56, .015); };
    for (const s of [-1, 1]) { R(s * 8.75, -4.1, 7.75); R(s * 8.75, 5.1, 7.75); g.truss('truss', V(s * 8.75, 7.55, -3.85), V(s * 8.75, 7.55, 4.85), .42, .5); }
    g.truss('truss', V(-8.5, 7.55, -4.1), V(8.5, 7.55, -4.1), .42, .5); g.truss('truss', V(-8.5, 7.55, 5.1), V(8.5, 7.55, 5.1), .42, .5);
    // Halo: runde Dreigurt-Traverse mit Messingband, abgehängt an Ketten
    const n = 48, P = (i, r, y) => V(Math.cos(i / n * PI * 2) * r, HALO.y + y, HALO.z + Math.sin(i / n * PI * 2) * r), r = HALO.r;
    for (let i = 0; i < n; i++) { for (const [a, y] of [[r - .19, -.17], [r + .19, -.17], [r, .19]]) g.tube('truss', P(i, a, y), P(i + 1, a, y), .03, 6); if (i % 2 === 0) { g.tube('truss', P(i, r - .19, -.17), P(i + 1, r, .19), .015, 5); g.tube('truss', P(i + 1, r, .19), P(i + 2, r + .19, -.17), .015, 5); g.tube('truss', P(i, r + .19, -.17), P(i + 2, r - .19, -.17), .013, 5); } }
    g.lathe('brass', 0, HALO.y, HALO.z, [[r - .25, -.24], [r - .25, -.1], [r - .235, -.1], [r - .235, -.24], [r - .25, -.24]], 72); g.lathe('ledWhite', 0, HALO.y, HALO.z, [[r - .262, -.12], [r - .262, -.2]], 72);
    g.lathe('ledWhite', 0, HALO.y, HALO.z, [[r + .262, -.2], [r + .262, -.12]], 72);
    for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; g.tube('steel', V(Math.cos(a) * r, HALO.y + .2, HALO.z + Math.sin(a) * r), V(Math.cos(a) * r, 11.6, HALO.z + Math.sin(a) * r), .018, 6); g.box('steel', Math.cos(a) * r, HALO.y + .75, HALO.z + Math.sin(a) * r, .2, .4, .2, .03); }
    // Banner
    for (const s of [-1, 1]) { g.face('banner', [V(s * 11.6 - .85, 2.2, 9.9), V(s * 11.6 + .85, 2.2, 9.9), V(s * 11.6 + .85, 9.4, 9.9), V(s * 11.6 - .85, 9.4, 9.9)], V(0, 0, -1), [[0, 0], [1, 0], [1, 1], [0, 1]]); g.tube('brass', V(s * 11.6 - .95, 9.42, 9.9), V(s * 11.6 + .95, 9.42, 9.9), .035, 8); g.tube('brass', V(s * 11.6 - .95, 2.18, 9.9), V(s * 11.6 + .95, 2.18, 9.9), .035, 8); }
  }

  /* PA: geflogene Line-Arrays und Subwoofer (generisch, ohne Marke) */
  function pa(g) {
    const box = (w, h, d, cones) => { g.box('rubber', 0, 0, 0, w, h, d, .03); g.box('steel', 0, 0, -d / 2 - .012, w - .06, h - .05, .02, .006); g.box('brass', 0, -h / 2 + .045, -d / 2 - .026, w * .22, .012, .006, 0); for (const x of cones) { g.at(B.Matrix.RotationX(-PI / 2).multiply(T(x, 0, -d / 2 - .02)), () => { const r = h * .4; g.lathe('truss', 0, 0, 0, [[r, 0], [r, .012], [r - .025, .012]], 28); g.lathe('rubber', 0, 0, 0, [[r - .025, .01], [r * .4, .004], [0, .012]], 28); }); } };
    for (const s of [-1, 1]) {
      for (let i = 0; i < 7; i++) { const a = -.02 - i * .045, y = 6.95 - i * .335; g.at(B.Matrix.RotationX(-a).multiply(B.Matrix.RotationY(s * .16)).multiply(T(s * 7.55, y, -4.55 + i * i * .012)), () => { box(1.06, .315, .5, [-.36, .36]); g.box('steel', 0, 0, -.27, .1, .26, .03, .01); }); }
      g.box('steel', s * 7.55, 7.2, -4.5, 1.1, .08, .5, .01); g.tube('steel', V(s * 7.55, 7.2, -4.5), V(s * 7.55, 7.6, -4.2), .02, 6);
      for (let i = 0; i < 2; i++) g.at(B.Matrix.RotationY(s * .1).multiply(T(s * 7.35, .36 + i * .69, -3.95)), () => box(1.3, .67, .85, [-.31, .31]));
    }
  }

  /* LED-Wand: Mitte 9,6 x 4,2 m, Flügel 2,4 m angewinkelt. Ein Bild über alle Flächen (u 0..1) */
  const WALL = { w: 9.6, h: 4.2, wing: 2.4, y: DECK + .75, z: 4.0, a: .42, px: [960, 280] };
  function ledWall(g) {
    g.face('cloth', [V(-7.6, DECK, 3.93), V(7.6, DECK, 3.93), V(7.6, WALL.y, 3.93), V(-7.6, WALL.y, 3.93)], V(0, 0, -1)); for (let i = 0; i < 60; i++) g.lathe('cloth', -7.4 + i * .25, DECK, 3.95, [[.075, 0], [.075, WALL.y - DECK - .14]], 8);
    const tot = WALL.w + 2 * WALL.wing, y0 = WALL.y, y1 = y0 + WALL.h, q = WALL.wing / tot, part = (w, u0, u1) => {
      g.face('led', [V(-w / 2, y0, 0), V(w / 2, y0, 0), V(w / 2, y1, 0), V(-w / 2, y1, 0)], V(0, 0, -1), [[u0, 0], [u1, 0], [u1, 1], [u0, 1]]);
      g.box('steel', 0, (y0 + y1) / 2, .1, w + .02, WALL.h + .04, .16, .02); for (const y of [y0 - .06, y1 + .06]) { g.box('brushed', 0, y, .03, w + .1, .09, .2, .015); } g.box('brass', 0, y1 + .115, .0, w + .1, .018, .12, .003);
      for (let x = -w / 2 + .6; x < w / 2; x += 1.2) { g.box('steel', x, y0 - .4, .25, .07, .75, .07, .008); g.tube('truss', V(x, y0 - .05, .25), V(x, DECK, .95), .022, 6); }
    };
    g.at(T(0, 0, WALL.z), () => part(WALL.w, q, 1 - q));
    for (const s of [-1, 1]) g.at(B.Matrix.RotationY(s * WALL.a).multiply(T(s * (WALL.w / 2 + .04 + Math.cos(WALL.a) * WALL.wing / 2), 0, WALL.z - Math.sin(WALL.a) * WALL.wing / 2)), () => part(WALL.wing - .06, s < 0 ? 0 : 1 - q, s < 0 ? q : 1));
  }

  function barrier(g) {
    for (let i = 0; i < 9; i++) { const x = -6.8 + i * 1.7; if (Math.abs(Math.abs(x) - 5.15) < .05) continue;
      g.at(T(x, 0, -5.0), () => { g.path('truss', [V(-.8, .04, 0), V(-.8, 1.08, 0), V(.8, 1.08, 0), V(.8, .04, 0)], .028, 8); g.tube('truss', V(-.8, .2, 0), V(.8, .2, 0), .02, 6); for (let k = 1; k < 12; k++) g.tube('truss', V(-.8 + k * .1333, .2, 0), V(-.8 + k * .1333, 1.08, 0), .008, 5); for (const s of [-1, 1]) g.box('steel', s * .8, .02, .05, .08, .03, .6, .005); }); }
  }

  /* Podest: Flansch mit Schrauben, Lamellensockel um Lichtkern, Messingkragen, Plattenteller. y=0 ist die Standfläche. */
  function plinth(p) {
    const g = new G.VCGeo(), r = p.r, h = p.h, n = Math.round(r * 48), base = -h;
    const deep = -h - .02;
    g.lathe('steel', 0, 0, 0, [[r - .1, deep], [r - .1, -.13], [r - .02, -.13], [r - .02, -.09]], 48);
    for (let i = 0; i < n; i++) { const a = i / n * PI * 2; g.at(B.Matrix.RotationY(-a).multiply(T(Math.cos(a) * (r - .045), 0, Math.sin(a) * (r - .045))), () => g.box('steel', 0, (deep - .13) / 2, 0, .1, -.13 - deep, .078, .012)); }
    g.lathe('core', 0, 0, 0, [[r - .094, deep], [r - .094, -.13]], 48);
    g.lathe('brass', 0, 0, 0, [[r - .02, -.135], [r + .015, -.13], [r + .03, -.115], [r + .03, -.095], [r + .015, -.08], [r - .01, -.078]], 64);
    g.lathe('brushed', 0, 0, 0, [[r - .01, -.08], [r + .005, -.065], [r + .005, -.02], [r - .015, 0], [r - .07, 0], [r - .075, -.004]], 72);
    // Stroboskop-Punkte am Tellerrand wie bei einem Plattenspieler
    for (let k = 0; k < 2; k++) for (let i = 0; i < n * 2; i++) { const a = (i + k * .5) / (n * 2) * PI * 2; g.at(B.Matrix.RotationY(-a).multiply(T(Math.cos(a) * (r + .006), -.055 + k * .02, Math.sin(a) * (r + .006))), () => g.box('dots', 0, 0, 0, .006, .009, .016, 0)); }
    return g;
  }
  function platter(p) { // drehender Teller, UV zentriert
    const g = new G.VCGeo(), r = p.r - .075, k = g.bucket('vinyl'), N = 72, c = g.vert(k, V(0, 0, 0), V(0, 1, 0), [.5, .5]); let prev = null;
    for (let i = 0; i <= N; i++) { const a = i / N * PI * 2, v = g.vert(k, V(Math.cos(a) * r, 0, Math.sin(a) * r), V(0, 1, 0), [.5 + Math.cos(a) * .5, .5 + Math.sin(a) * .5]); if (prev !== null) g.tri(k, c, prev, v); prev = v; }
    g.lathe('brass', 0, 0, 0, [[r * .3, 0], [r * .3, .003], [0, .003]].slice(0, 2), 48);
    const l = g.bucket('label'), d = g.vert(l, V(0, .003, 0), V(0, 1, 0), [.5, .5]); prev = null; for (let i = 0; i <= 48; i++) { const a = i / 48 * PI * 2, v = g.vert(l, V(Math.cos(a) * r * .3, .003, Math.sin(a) * r * .3), V(0, 1, 0), [.5 + Math.cos(a) * .5, .5 + Math.sin(a) * .5]); if (prev !== null) g.tri(l, d, prev, v); prev = v; }
    return g;
  }
  function collar(g, p) { // Durchführung im Bühnenboden, aus der das Podest fährt
    const r = p.r; g.lathe('steel', p.x, DECK, p.z, [[r + .17, 0], [r + .15, .035], [r + .05, .035], [r + .05, -.02]], 56); g.lathe('ledWarm', p.x, DECK, p.z, [[r + .1, .0365], [r + .075, .0365]], 56);
    for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; g.lathe('brass', p.x + Math.cos(a) * (r + .125), DECK + .035, p.z + Math.sin(a) * (r + .125), [[.016, 0], [.013, .012], [0, .012]], 6); }
  }

  /** Statische Welt. mats braucht zusätzlich: fasciaLed, led, banner */
  function build(scene, mats, layout) {
    const g = new G.VCGeo(); hall(g); const h = g.build(scene, mats, 'hall');
    const s = new G.VCGeo(); deck(s); rig(s); ledWall(s); pa(s); barrier(s); Object.values(layout).forEach(p => collar(s, p)); const st = s.build(scene, mats, 'stage');
    const meshes = [...Object.values(h), ...Object.values(st)];
    meshes.forEach(m => { m.freezeWorldMatrix(); m.doNotSyncBoundingInfo = true; });
    return { hall: h, stage: st, meshes };
  }
  G.VCStage = { build, plinth, platter, DECK, HALO, HEADS, WALL };
})(typeof self !== 'undefined' ? self : this);
