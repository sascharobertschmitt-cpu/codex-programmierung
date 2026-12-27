/* AFTERHOURS Siegerzeremonie — Materialien und Studioumgebung (alles prozedural, plus 3 vorhandene CC0/eigene Texturen des Spiels) */
(function (G) {
  'use strict';
  const B = G.BABYLON, C = (r, g, b) => new B.Color3(r, g, b);
  function rng(seed) { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* IBL ohne HDR-Datei: Leuchtflächen als sphärische Gausskeulen. Faltung mit dem Glanzlappen ist geschlossen lösbar,
   * daher ist jede Mip-Stufe exakt vorgefiltert (kein GPU-Prefilter beim Start, wichtig für Mobilgeräte). */
  const LOBES = [ // Richtung, Schärfe, Farbe
    [[-.55, .55, -.63], 14, [5.2, 4.3, 3.2]], [[.7, .42, -.58], 20, [3.2, 2.9, 2.6]], [[0, .95, .1], 9, [1.5, 1.4, 1.35]],
    [[-.9, .25, .36], 26, [3.4, 1.9, .8]], [[.93, .2, .32], 26, [1.6, 2.0, 2.6]], [[0, .12, 1], 5, [.9, .62, .34]], [[.25, .3, -.92], 60, [6, 5.2, 4.2]], [[-.2, -.9, 0], 3, [.05, .045, .04]],
  ].map(l => ({ d: B.Vector3.FromArray(l[0]).normalize(), s: l[1], c: l[2] }));
  function environment(scene) {
    const N = 64, eng = scene.getEngine(), faces = l => {
      const n = Math.max(1, N >> l), a2 = l === 0 ? 1e-4 : Math.pow(Math.pow(2, l / .8) / N, 2), k = 2 / a2, out = [];
      const F = [(u, v) => [1, -v, -u], (u, v) => [-1, -v, u], (u, v) => [u, 1, v], (u, v) => [u, -1, -v], (u, v) => [u, -v, 1], (u, v) => [-u, -v, -1]];
      for (const f of F) { const o = new Float32Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const q = f((x + .5) / n * 2 - 1, (y + .5) / n * 2 - 1), L = Math.hypot(...q), i = (y * n + x) * 4; let r = .035, g = .036, b = .042;
        for (const b0 of LOBES) { const s = b0.s * k / (b0.s + k), w = s / b0.s * Math.exp(s * ((q[0] * b0.d.x + q[1] * b0.d.y + q[2] * b0.d.z) / L - 1)); r += b0.c[0] * w; g += b0.c[1] * w; b += b0.c[2] * w; }
        o[i] = r; o[i + 1] = g; o[i + 2] = b; o[i + 3] = 1; } out.push(o); } return out;
    };
    const T = B.Constants.TEXTURETYPE_FLOAT, RGBA = B.Constants.TEXTUREFORMAT_RGBA, f0 = faces(0), half = a => { const h = new Uint16Array(a.length); for (let i = 0; i < a.length; i++) h[i] = B.ToHalfFloat(a[i]); return h; };
    const HF = B.Constants.TEXTURETYPE_HALF_FLOAT, tex = new B.RawCubeTexture(scene, f0.map(half), N, RGBA, HF, true, false, B.Texture.TRILINEAR_SAMPLINGMODE);
    // Babylon 7 lädt Mip-Stufen roher Cubemaps immer in voller Kantenlänge hoch, daher hier direkt
    const gl = eng._gl; eng._bindTextureDirectly(gl.TEXTURE_CUBE_MAP, tex.getInternalTexture(), true); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
    for (let l = 1; (N >> l) >= 1; l++) faces(l).forEach((d, i) => gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, l, gl.RGBA16F, N >> l, N >> l, 0, gl.RGBA, gl.HALF_FLOAT, half(d)));
    eng._bindTextureDirectly(gl.TEXTURE_CUBE_MAP, null); eng.wipeCaches && eng.resetTextureCache();
    tex.gammaSpace = false; tex.lodGenerationScale = .8;
    tex.sphericalPolynomial = B.CubeMapToSphericalPolynomialTools.ConvertCubeMapToSphericalPolynomial({ size: N, right: f0[0], left: f0[1], up: f0[2], down: f0[3], front: f0[4], back: f0[5], format: RGBA, type: T, gammaSpace: false });
    return tex;
  }

  function canvasTex(scene, name, w, h, draw, o) {
    const t = new B.DynamicTexture(name, { width: w, height: h }, scene, true); draw(t.getContext(), w, h); t.update(); t.wrapU = t.wrapV = B.Texture.WRAP_ADDRESSMODE; t.anisotropicFilteringLevel = 8;
    if (o && o.scale) t.uScale = t.vScale = o.scale; return t;
  }
  function pixels(c, w, h, f) { const im = c.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = f(x, y), i = (y * w + x) * 4; im.data[i] = v[0]; im.data[i + 1] = v[1]; im.data[i + 2] = v[2]; im.data[i + 3] = 255; } c.putImageData(im, 0, 0); }
  function tileNoise(seed, n) { // periodisches Wertrauschen
    const r = rng(seed), g = new Float32Array(n * n).map(() => r()); return (u, v) => { const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), q = (p, k) => g[((k % n + n) % n) * n + (p % n + n) % n]; return (q(i, j) * (1 - s) + q(i + 1, j) * s) * (1 - t) + (q(i, j + 1) * (1 - s) + q(i + 1, j + 1) * s) * t; };
  }

  function create(scene, paths, tier) {
    const M = {}, S = tier === 'low' ? 256 : 512;
    const pbr = (n, col, metal, rough, o) => { const m = new B.PBRMaterial('vc_' + n, scene); m.albedoColor = col; m.metallic = metal; m.roughness = rough; m.maxSimultaneousLights = 3; Object.assign(m, o || {}); M[n] = m; return m; };
    const orm = (name, f, scale) => canvasTex(scene, name, S, S, (c, w, h) => pixels(c, w, h, (x, y) => { const v = f(x / w, y / h); return [255, B.Scalar.Clamp(v[0], 0, 1) * 255, B.Scalar.Clamp(v[1], 0, 1) * 255]; }), { scale });
    const useOrm = (m, t) => { m.metallicTexture = t; m.metallic = 1; m.roughness = 1; m.useRoughnessFromMetallicTextureGreen = true; m.useRoughnessFromMetallicTextureAlpha = false; m.useMetallnessFromMetallicTextureBlue = true; };
    const n1 = tileNoise(3, 6), n2 = tileNoise(9, 24), n3 = tileNoise(5, 96), r = rng(11), streak = new Float32Array(S).map(() => r());

    // Schwarzer Stahl: leicht fleckige Pulverbeschichtung, Kanten glänzen über die Fasen
    const steelOrm = orm('steelOrm', (u, v) => [.36 + .16 * n1(u, v) + .1 * n2(u, v) + .05 * n3(u, v), .82], .8);
    useOrm(pbr('steel', C(.075, .078, .086), 1, 1), steelOrm);
    // Gebürstetes Metall: Schliff in eine Richtung
    const brush = orm('brushOrm', (u, v) => [.27 + .2 * streak[Math.floor(v * S) % S] + .09 * n1(u, v), 1], 1.4);
    useOrm(pbr('brushed', C(.5, .5, .51), 1, 1), brush);
    useOrm(pbr('truss', C(.3, .305, .32), 1, 1), steelOrm);
    useOrm(pbr('brass', C(.83, .54, .22), 1, 1), orm('brassOrm', (u, v) => [.2 + .1 * n1(u, v) + .1 * streak[Math.floor(u * S) % S], 1], 2));
    pbr('rubber', C(.018, .018, .02), 0, .8);
    pbr('cloth', C(.03, .03, .034), 0, .95, { backFaceCulling: false });
    // Bühnenboden: verschraubte Stahlplatten 1 x 1 m mit Riffelung
    const deckH = (x, y, w) => { const P = w / 2, px = x % P, py = y % P, e = Math.min(px, py, P - px, P - py); let h = e < w * .004 ? 0 : .55; const g = w / 32, i = Math.floor(x / g), j = Math.floor(y / g), a = (x % g) / g - .5, b = (y % g) / g - .5, s = (i + j) % 2 ? 1 : -1, d = Math.abs(a * s + b) / 1.4, l = Math.abs(a * s - b); if (e > w * .03 && l < .42 && d < .11) h = .55 + .45 * Math.sqrt(1 - Math.pow(d / .11, 2)); const bx = Math.min(px, P - px) - w * .018, by = Math.min(py, P - py) - w * .018; if (Math.hypot(bx, by) < w * .008) h = .9; return h; };
    const deckN = canvasTex(scene, 'deckNormal', S * 2, S * 2, (c, w, h) => pixels(c, w, h, (x, y) => { const k = 2.2, a = deckH((x + 1) % w, y, w) - deckH((x + w - 1) % w, y, w), b = deckH(x, (y + 1) % h, w) - deckH(x, (y + h - 1) % h, w), l = Math.hypot(a * k, b * k, 1); return [(-a * k / l * .5 + .5) * 255, (b * k / l * .5 + .5) * 255, (1 / l * .5 + .5) * 255]; }), { scale: .5 });
    const deck = pbr('deck', C(.16, .163, .172), 1, 1); useOrm(deck, orm('deckOrm', (u, v) => [.3 + .28 * n1(u, v) + .12 * n2(u, v), .9], .5)); deck.bumpTexture = deckN; deck.invertNormalMapX = false;
    // Plattenteller: konzentrische Rillen (UV = Meter um die Mitte, je Podest über eigene Geometrie zentriert)
    const vinyl = pbr('vinyl', C(.014, .014, .016), 0, .34); vinyl.clearCoat.isEnabled = true; vinyl.clearCoat.intensity = .5; vinyl.clearCoat.roughness = .22;
    vinyl.bumpTexture = canvasTex(scene, 'vinylN', S * 2, S * 2, (c, w, h) => pixels(c, w, h, (x, y) => { const a = x / w * 2 - 1, b = 1 - y / h * 2, q = Math.hypot(a, b) || 1e-4, gap = [.44, .58, .73, .87].some(g => Math.abs(q - g) < .008), s = gap ? 0 : Math.sin(q * 330) * .4; const l = Math.hypot(s, 1); return [(a / q * s / l * .5 + .5) * 255, (b / q * s / l * .5 + .5) * 255, (1 / l * .5 + .5) * 255]; }));
    // Hallenboden: feuchter Beton mit glatten Zonen (Lichtreflexe der Bühne), kein Echtzeit-Spiegel
    const tex = (f, s) => { const t = new B.Texture(paths.textures + f, scene); t.uScale = t.vScale = s; t.anisotropicFilteringLevel = 8; return t; };
    const floor = pbr('floor', C(.075, .075, .08), 1, 1); floor.albedoTexture = tex('GEN_Concrete_BaseColor.jpg', .22); floor.bumpTexture = tex('GEN_Concrete_Normal.jpg', .22); floor.bumpTexture.level = .2;
    useOrm(floor, orm('floorOrm', (u, v) => { const w = B.Scalar.Clamp((n1(u, v) - .42) * 4, 0, 1); return [.66 - .3 * w + .08 * n2(u, v), 0]; }, .07));
    const brick = pbr('brick', C(.3, .27, .26), 0, .9); brick.albedoTexture = tex('GEN_Brick_BaseColor.jpg', .3); brick.bumpTexture = tex('GEN_Brick_Normal.jpg', .3);
    const corr = pbr('corrugated', C(.13, .135, .15), 0, .65); corr.albedoTexture = tex('GEN_Corrugated_BaseColor.jpg', .4); corr.bumpTexture = tex('GEN_Corrugated_Normal.jpg', .4);
    // Leuchtflächen: unlit, Helligkeit je Frame gesteuert
    const glow = (n, col) => { const m = new B.PBRMaterial('vc_' + n, scene); m.unlit = true; m.albedoColor = col; m.userBase = col.clone(); M[n] = m; return m; };
    glow('ledWarm', C(1, .56, .2)); glow('ledWhite', C(1, .86, .68)); glow('window', C(.42, .22, .085)); glow('strobe', C(.9, .95, 1));
    scene.blockMaterialDirtyMechanism = false;
    return M;
  }
  G.VCMaterials = { create, environment, canvasTex, rng, tileNoise };
})(typeof self !== 'undefined' ? self : this);
