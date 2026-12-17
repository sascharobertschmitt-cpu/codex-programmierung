/* AFTERHOURS 3D lab — core: quality tiers, procedural textures, helpers. Babylon 7.54.3 (global BABYLON). */
(function (G) {
  'use strict';
  const B = G.BABYLON;
  const TIERS = {
    // No automatic FPS guessing: tier is chosen explicitly (URL ?q=low|mid|high or UI), default by coarse device hint only.
    low:  { name: 'low',  scale: 1.0, bloom: false, glow: false, shadows: false, mirror: false, queueFigs: 0, beams: 2, maxLights: 3, texSize: 256, aa: false, particles: false },
    mid:  { name: 'mid',  scale: 1.0, bloom: true,  glow: false, shadows: false, mirror: false, queueFigs: 2, beams: 4, maxLights: 4, texSize: 512, aa: true,  particles: true },
    high: { name: 'high', scale: 1.0, bloom: true,  glow: true,  shadows: true,  mirror: true,  queueFigs: 4, beams: 6, maxLights: 6, texSize: 1024, aa: true, particles: true }
  };
  function defaultTier() {
    const q = new URLSearchParams(location.search).get('q');
    if (TIERS[q]) return q;
    const coarse = matchMedia('(pointer:coarse)').matches;
    return coarse ? 'mid' : 'high';
  }
  // deterministic RNG so the world looks identical on every device and in every screenshot
  function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

  function canvasTex(scene, size, draw, opts) {
    opts = opts || {};
    const w = opts.w || size, h = opts.h || size;
    const t = new B.DynamicTexture('dt' + Math.random().toString(36).slice(2, 7), { width: w, height: h }, scene, opts.mip !== false);
    const c = t.getContext(); draw(c, w, h); t.update(true);
    if (opts.wrap !== false) { t.wrapU = t.wrapV = B.Texture.WRAP_ADDRESSMODE; }
    if (opts.alpha) t.hasAlpha = true;
    t.anisotropicFilteringLevel = opts.aniso || 4;
    return t;
  }
  function noise(c, w, h, r, amt, tint) { // speckle grain
    const img = c.getImageData(0, 0, w, h), d = img.data;
    for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * amt; d[i] += n * tint[0]; d[i+1] += n * tint[1]; d[i+2] += n * tint[2]; }
    c.putImageData(img, 0, 0);
  }
  // height canvas -> tangent-space normal map (Sobel). Gives bricks, concrete, asphalt real relief under neon light.
  function normalTex(scene, size, drawHeight, strength) {
    return canvasTex(scene, size, (c, w, h) => {
      const hc = document.createElement('canvas'); hc.width = w; hc.height = h; const hx = hc.getContext('2d'); drawHeight(hx, w, h);
      const src = hx.getImageData(0, 0, w, h).data, out = c.createImageData(w, h), o = out.data, H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4; o[i] = (-dx / l * 0.5 + 0.5) * 255; o[i + 1] = (dy / l * 0.5 + 0.5) * 255; o[i + 2] = (1 / l * 0.5 + 0.5) * 255; o[i + 3] = 255; }
      c.putImageData(out, 0, 0);
    });
  }
  // ---- procedural material library (originals; no third-party art) ----
  function makeMaterials(scene, tier) {
    const S = tier.texSize, M = {};
    const pbr = (n, o) => { const m = new B.PBRMaterial(n, scene); Object.assign(m, o); m.environmentIntensity = o.environmentIntensity ?? 0.6; return m; };
    const asphalt = canvasTex(scene, S, (c, w, h) => {
      const r = rng(11); c.fillStyle = '#16181d'; c.fillRect(0, 0, w, h); noise(c, w, h, r, 34, [1, 1, 1.1]);
      for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(${r()<.5?5:60},${r()<.5?5:60},${r()<.5?8:70},${.25+r()*.3})`; c.fillRect(r()*w, r()*h, 1+r()*3, 1+r()*3); }
      c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 2; for (let i = 0; i < 6; i++) { c.beginPath(); let x = r()*w, y = r()*h; c.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (r()-.5)*60; y += (r()-.5)*60; c.lineTo(x, y); } c.stroke(); }
    });
    asphalt.uScale = asphalt.vScale = 6;
    M.asphalt = pbr('asphalt', { albedoTexture: asphalt, metallic: 0.0, roughness: 0.55 });
    const paving = canvasTex(scene, S, (c, w, h) => {
      const r = rng(5); c.fillStyle = '#2a2c33'; c.fillRect(0, 0, w, h); const n = 8, cs = w / n;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const g = 40 + r() * 22; c.fillStyle = `rgb(${g},${g+2},${g+8})`; c.fillRect(x*cs+1.5, y*cs+1.5, cs-3, cs-3); }
      noise(c, w, h, r, 20, [1, 1, 1]);
    });
    paving.uScale = paving.vScale = 5;
    M.paving = pbr('paving', { albedoTexture: paving, metallic: 0, roughness: 0.62 });
    const brick = canvasTex(scene, S, (c, w, h) => {
      const r = rng(3); c.fillStyle = '#1e1613'; c.fillRect(0, 0, w, h); const rows = 16, bw = w / 6, bh = h / rows;
      for (let y = 0; y < rows; y++) for (let x = -1; x < 7; x++) { const o = (y % 2) * bw / 2; const k = 70 + r() * 50; c.fillStyle = `rgb(${k*1.15|0},${k*.55|0},${k*.42|0})`; c.fillRect(x*bw+o+1.5, y*bh+1.5, bw-3, bh-3); }
      noise(c, w, h, r, 26, [1, .8, .7]);
    });
    M.brick = pbr('brick', { albedoTexture: brick, metallic: 0, roughness: 0.82 });
    const concrete = canvasTex(scene, S, (c, w, h) => {
      const r = rng(8); c.fillStyle = '#4a4d55'; c.fillRect(0, 0, w, h); noise(c, w, h, r, 44, [1, 1, 1.05]);
      c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 3; c.strokeRect(2, 2, w - 4, h - 4); c.beginPath(); c.moveTo(w/2, 0); c.lineTo(w/2, h); c.stroke();
      for (let i = 0; i < 12; i++) { const g = c.createLinearGradient(0, 0, 0, h); const x = r() * w; c.fillStyle = `rgba(0,0,0,${.05+r()*.08})`; c.fillRect(x, 0, 6 + r() * 14, h * (.3 + r() * .7)); }
    });
    M.concrete = pbr('concrete', { albedoTexture: concrete, metallic: 0, roughness: 0.9 });
    const metal = canvasTex(scene, S, (c, w, h) => {
      const r = rng(21); c.fillStyle = '#3a3f48'; c.fillRect(0, 0, w, h); const ribs = 14;
      for (let i = 0; i < ribs; i++) { const x = i * w / ribs; const g = c.createLinearGradient(x, 0, x + w / ribs, 0); g.addColorStop(0, 'rgba(255,255,255,.14)'); g.addColorStop(.5, 'rgba(0,0,0,.18)'); g.addColorStop(1, 'rgba(255,255,255,.04)'); c.fillStyle = g; c.fillRect(x, 0, w / ribs, h); }
      noise(c, w, h, r, 18, [1, 1, 1]); for (let i = 0; i < 20; i++) { c.fillStyle = `rgba(90,50,25,${.08+r()*.12})`; c.fillRect(r()*w, r()*h, 6+r()*20, 30+r()*120); }
    });
    M.cladding = pbr('cladding', { albedoTexture: metal, metallic: 0.65, roughness: 0.42 });
    M.steel = pbr('steel', { albedoColor: new B.Color3(0.16, 0.17, 0.2), metallic: 0.9, roughness: 0.35 });
    M.blackMetal = pbr('blackMetal', { albedoColor: new B.Color3(0.03, 0.03, 0.04), metallic: 0.8, roughness: 0.5 });
    M.rubber = pbr('rubber', { albedoColor: new B.Color3(0.02, 0.02, 0.025), metallic: 0, roughness: 0.9 });
    M.gravel = pbr('gravel', { albedoTexture: (() => { const t = canvasTex(scene, S, (c, w, h) => { const r = rng(17); c.fillStyle = '#34322f'; c.fillRect(0, 0, w, h); for (let i = 0; i < 1600; i++) { const g = 40 + r() * 70; c.fillStyle = `rgb(${g},${g-4},${g-9})`; c.beginPath(); c.arc(r()*w, r()*h, 1 + r() * 2.8, 0, 7); c.fill(); } }); t.uScale = t.vScale = 3; return t; })(), metallic: 0, roughness: 0.95 });
    const nb = normalTex(scene, S, (c, w, h) => { const r = rng(3); c.fillStyle = '#000'; c.fillRect(0, 0, w, h); const rows = 16, bw = w / 6, bh = h / rows; for (let y = 0; y < rows; y++) for (let x = -1; x < 7; x++) { const o = (y % 2) * bw / 2, g = 150 + r() * 80 | 0; c.fillStyle = `rgb(${g},${g},${g})`; c.fillRect(x * bw + o + 3, y * bh + 3, bw - 6, bh - 6); } noise(c, w, h, r, 40, [1, 1, 1]); }, 3.2);
    M.brick.bumpTexture = nb; M.brick.bumpTexture.level = 1.2; M.brick.metallicF0Factor = 0.3;
    const nc = normalTex(scene, S, (c, w, h) => { const r = rng(8); c.fillStyle = '#808080'; c.fillRect(0, 0, w, h); noise(c, w, h, r, 120, [1, 1, 1]); c.strokeStyle = '#000'; c.lineWidth = 6; c.strokeRect(0, 0, w, h); c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.stroke(); }, 1.6); M.concrete.bumpTexture = nc;
    const na = normalTex(scene, S, (c, w, h) => { const r = rng(11); c.fillStyle = '#808080'; c.fillRect(0, 0, w, h); noise(c, w, h, r, 200, [1, 1, 1]); }, 2.2); na.uScale = na.vScale = 6; M.asphalt.bumpTexture = na;
    const np = normalTex(scene, S, (c, w, h) => { const r = rng(5), n = 8, cs = w / n; c.fillStyle = '#000'; c.fillRect(0, 0, w, h); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const g = 160 + r() * 70 | 0; c.fillStyle = `rgb(${g},${g},${g})`; c.fillRect(x * cs + 3, y * cs + 3, cs - 6, cs - 6); } noise(c, w, h, r, 40, [1, 1, 1]); }, 3); np.uScale = np.vScale = 5; M.paving.bumpTexture = np;
    const nm = normalTex(scene, S, (c, w, h) => { c.fillStyle = '#808080'; c.fillRect(0, 0, w, h); const ribs = 14; for (let i = 0; i < ribs; i++) { const x = i * w / ribs, g = c.createLinearGradient(x, 0, x + w / ribs, 0); g.addColorStop(0, '#fff'); g.addColorStop(0.5, '#000'); g.addColorStop(1, '#808080'); c.fillStyle = g; c.fillRect(x, 0, w / ribs, h); } }, 2.4); M.cladding.bumpTexture = nm;
    for (const m of [M.brick, M.concrete, M.asphalt, M.paving, M.cladding]) { m.invertNormalMapX = false; m.invertNormalMapY = false; m.useParallax = false; }
    M.brick.albedoColor = new B.Color3(1.7, 1.55, 1.5); M.cladding.albedoColor = new B.Color3(1.9, 1.9, 2.0); M.concrete.albedoColor = new B.Color3(1.5, 1.5, 1.6); M.paving.albedoColor = new B.Color3(1.5, 1.5, 1.6);
    M.wood = pbr('wood', { albedoColor: new B.Color3(0.2, 0.12, 0.07), metallic: 0, roughness: 0.7 });
    M.glassDark = pbr('glassDark', { albedoColor: new B.Color3(0.02, 0.03, 0.04), metallic: 0.1, roughness: 0.08, alpha: 0.85 });
    // window grid atlas: lit/unlit cells
    M.windowsFor = (seed, cols, rows, litChance, warm) => {
      const t = canvasTex(scene, 256, (c, w, h) => {
        const r = rng(seed); c.fillStyle = '#05060a'; c.fillRect(0, 0, w, h); const cw = w / cols, ch = h / rows;
        for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const lit = r() < litChance; const cl = lit ? (r() < .72 ? (warm || '#ffb45a') : (r() < .5 ? '#7ad7ff' : '#ff6adf')) : '#0a0d14'; c.fillStyle = cl; c.fillRect(x*cw+cw*.14, y*ch+ch*.18, cw*.72, ch*.64); if (lit) { c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x*cw+cw*.14, y*ch+ch*.18, cw*.72, ch*.12); c.fillRect(x*cw+cw*.48, y*ch+ch*.18, cw*.05, ch*.64); } }
      }, { mip: true });
      const m = new B.StandardMaterial('win' + seed, scene); m.diffuseColor = B.Color3.Black(); m.specularColor = B.Color3.Black(); m.emissiveTexture = t; m.disableLighting = true; m.freeze?.(); return m;
    };
    return M;
  }
  // soft radial gradient used for light pools / glow sprites
  function radialTex(scene, color, size) {
    return canvasTex(scene, size || 128, (c, w, h) => { const g = c.createRadialGradient(w/2, h/2, 0, w/2, h/2, w/2); g.addColorStop(0, color.replace('A', '0.9')); g.addColorStop(.35, color.replace('A', '0.35')); g.addColorStop(1, color.replace('A', '0')); c.fillStyle = g; c.fillRect(0, 0, w, h); }, { alpha: true, wrap: false, mip: false });
  }
  function emissiveMat(scene, name, color, alpha) {
    const m = new B.StandardMaterial(name, scene); m.diffuseColor = B.Color3.Black(); m.specularColor = B.Color3.Black();
    m.emissiveColor = B.Color3.FromHexString(color); m.disableLighting = true; if (alpha != null) m.alpha = alpha; return m;
  }
  function additiveMat(scene, name, tex, tint) {
    const m = new B.StandardMaterial(name, scene); m.diffuseColor = B.Color3.Black(); m.specularColor = B.Color3.Black(); m.disableLighting = true;
    if (tex) { m.emissiveTexture = tex; m.opacityTexture = tex; } if (tint) m.emissiveColor = B.Color3.FromHexString(tint);
    m.alphaMode = B.Engine.ALPHA_ADD; m.backFaceCulling = false; m.needDepthPrePass = false; return m;
  }
  // neon sign texture (glowing tube text on dark plate)
  function signMat(scene, name, tex) { const m = new B.StandardMaterial(name, scene); m.diffuseColor = B.Color3.Black(); m.specularColor = B.Color3.Black(); m.emissiveColor = B.Color3.Black(); m.emissiveTexture = tex; m.disableLighting = true; return m; }
  function neonTexture(scene, text, color, opts) {
    opts = opts || {}; const w = opts.w || 512, h = opts.h || 160;
    return canvasTex(scene, w, (c, W, H) => {
      c.fillStyle = opts.plate || '#06070b'; c.fillRect(0, 0, W, H);
      c.textAlign = 'center'; c.textBaseline = 'middle'; const fs = opts.size || H * 0.58; c.font = `900 ${fs}px "Arial Black", Impact, sans-serif`;
      c.shadowColor = color; for (const b of [38, 22, 10]) { c.shadowBlur = b; c.strokeStyle = color; c.lineWidth = 7; c.strokeText(text, W / 2, H / 2 + 4); }
      c.shadowBlur = 4; c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.strokeText(text, W / 2, H / 2 + 4);
      if (opts.frame) { c.shadowBlur = 16; c.shadowColor = color; c.strokeStyle = color; c.lineWidth = 6; c.strokeRect(10, 10, W - 20, H - 20); }
    }, { w, h, wrap: false });
  }
  G.AH3D = Object.assign(G.AH3D || {}, { TIERS, defaultTier, rng, canvasTex, makeMaterials, radialTex, emissiveMat, signMat, normalTex, additiveMat, neonTexture });
})(window);
