/* AFTERHOURS District — modular kit loader and baked-geometry builder.
 * Loads the pinned Quaternius Downtown City MegaKit glTF modules (CC0), keeps their geometry as shared source data and
 * bakes every placement into one merged mesh per (material, build) so a whole venue costs a handful of draw calls.
 * Conventions (Babylon, left-handed, after the glTF handedness flip): a wall module's FRONT looks toward -Z, its thickness
 * extends toward +Z, it is 2 m wide (x in [-1,1]) and 3 m tall. yaw 0 = front looks to -Z (south). */
(function (G) {
  'use strict';
  const B = G.BABYLON;
  const D2R = Math.PI / 180;
  // Global look changes are individually switchable and revertable: ?off=mats,wet,walk,light,veg (comma list) restores the previous behaviour of each.
  const OFF = new Set(((typeof location !== 'undefined' && new URLSearchParams(location.search).get('off')) || '').split(',').filter(Boolean));
  (G.DV3 = G.DV3 || {}).FLAGS = { off: OFF, on: k => !OFF.has(k) };

  function Kit(scene, base) { this.scene = scene; this.base = base; this.src = {}; this.mats = {}; this.stats = { modules: 0, tris: 0, bytes: 0, textures: 0 }; this.aniso = 4; initProc(this); }
  function initProc(kit) { // shared materials for procedural fittings: vertex-coloured PBR (matte/metal) and an unlit glow material
    const sc = kit.scene, mk = (n, metal, rough) => { const m = new B.PBRMaterial(n, sc); m.albedoColor = new B.Color3(1, 1, 1); m.metallic = metal; m.roughness = rough; return m; };
    kit.procMatte = mk('procMatte', .05, .78); kit.procMetal = mk('procMetal', .85, .38);
    const g = new B.StandardMaterial('procGlow', sc); g.disableLighting = true; g.emissiveColor = new B.Color3(1, 1, 1); g.diffuseColor = new B.Color3(0, 0, 0); g.specularColor = new B.Color3(0, 0, 0); kit.procGlow = g;
  }
  // descriptors resolved at Build time: {__d:1, glow, metal, c:[r,g,b]}
  Kit.prototype.matte = function (hex) { const c = B.Color3.FromHexString(hex); return { __d: 1, metal: false, c: [c.r, c.g, c.b] }; };
  Kit.prototype.metal = function (hex) { const c = B.Color3.FromHexString(hex); return { __d: 1, metal: true, c: [c.r, c.g, c.b] }; };
  Kit.prototype.glow = function (hex, k) { const c = B.Color3.FromHexString(hex); return { __d: 1, glow: true, c: [c.r * (k || 1), c.g * (k || 1), c.b * (k || 1)] }; };

  // tiny generated night-sky cube (navy sky, warm horizon band): used ONLY as per-material reflection of generated materials (glass, steel, metal roof,
  // wet ground), never as scene environment, so the other lots keep their look
  function genEnv(kit) {
    if (kit._env || typeof document === 'undefined') return kit._env || null; // no canvas (headless NullEngine): no reflection
    const mk = (stops) => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 64); for (const [o, col] of stops) gr.addColorStop(o, col); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c.toDataURL(); };
    const side = mk([[0, '#1b2358'], [.55, '#2b3470'], [.82, '#a0603c'], [1, '#3a2428']]), up = mk([[0, '#10163d'], [1, '#10163d']]), dn = mk([[0, '#2a1d22'], [1, '#2a1d22']]);
    kit._env = B.CubeTexture.CreateFromImages([side, side, up, dn, side, side], kit.scene); return kit._env;
  }
  function makeMat(kit, name, d) {
    const sc = kit.scene, tex0 = (u, alpha) => { const t = new B.Texture(kit.base + 'textures/' + u, sc, false, false); t.anisotropicFilteringLevel = kit.aniso; if (alpha) t.hasAlpha = true; kit.stats.textures++; return t; };
    if (d.emissive) { // unlit card (lit windows, crowd cut-outs, bulbs, additive light decals): PBR unlit ignores scene lights AND the environment
      const e = new B.PBRMaterial(name, sc); e.unlit = true; e.backFaceCulling = false; const k = d.k == null ? 1 : d.k, bc = d.base || [1, 1, 1];
      e.albedoColor = new B.Color3(bc[0] * k, bc[1] * k, bc[2] * k);
      if (d.albedo) e.albedoTexture = tex0(d.albedo, d.alphatest || d.additive);
      if (d.alphatest) { e.useAlphaFromAlbedoTexture = true; e.transparencyMode = B.PBRMaterial.PBRMATERIAL_ALPHATEST; e.alphaCutOff = .5; }
      if (d.additive) { e.useAlphaFromAlbedoTexture = true; e.transparencyMode = B.PBRMaterial.PBRMATERIAL_ALPHABLEND; e.alphaMode = B.Engine.ALPHA_ADD; e.disableDepthWrite = true; e.zOffset = -2; e.needDepthPrePass = false; }
      return e;
    }
    const m = new B.PBRMaterial(name, sc), tex = (u, alpha) => tex0(u, alpha);
    m.albedoColor = d.base ? new B.Color3(d.base[0], d.base[1], d.base[2]) : new B.Color3(1, 1, 1); m.backFaceCulling = false;
    if (d.albedo) { m.albedoTexture = tex(d.albedo, d.blend || d.alphatest); }
    if (d.alphatest) { m.useAlphaFromAlbedoTexture = true; m.transparencyMode = B.PBRMaterial.PBRMATERIAL_ALPHATEST; m.alphaCutOff = .5; }
    if (d.blend) { m.useRadianceOverAlpha = !!d.env; m.useSpecularOverAlpha = !!d.env; m.alpha = d.base ? d.base[3] : 1; m.transparencyMode = B.PBRMaterial.PBRMATERIAL_ALPHABLEND; if (d.albedo) m.useAlphaFromAlbedoTexture = true; }
    if (d.orm) { m.metallicTexture = tex(d.orm); m.useRoughnessFromMetallicTextureGreen = true; m.useMetallnessFromMetallicTextureBlue = true; m.useAmbientOcclusionFromMetallicTextureRed = true; m.metallic = d.metal == null ? 1 : d.metal; m.roughness = d.rough == null ? 1 : d.rough; }
    else { m.metallic = d.metal == null ? 1 : d.metal; m.roughness = d.rough == null ? 1 : d.rough; }
    if (d.normal) { m.bumpTexture = tex(d.normal); m.invertNormalMapX = true; m.invertNormalMapY = false; }
    if (d.env) { const e = genEnv(kit); if (e) { m.reflectionTexture = e; m.environmentIntensity = d.env; } }
    return m;
  }
  // load the packed kit (one JSON + one BIN + shared textures): geometry is already in Babylon's frame, module front looks -Z (yaw 0 = south)
  Kit.prototype.load = async function () {
    const [meta, buf] = await Promise.all([fetch(this.base + 'kit.json').then(r => r.json()), fetch(this.base + 'kit.bin').then(r => r.arrayBuffer())]);
    this.meta = meta; this.stats.bytes = buf.byteLength;
    // materials are created on first use (a kit entry nobody references costs no material and no texture): measured 302 -> far fewer
    for (const n in meta.materials) { const d = meta.materials[n]; let m = null; Object.defineProperty(this.mats, n, { enumerable: true, configurable: true, get: () => m || (m = makeMat(this, n, d)), set: v => { m = v; } }); }
    for (const n in meta.meshes) {
      this.src[n] = meta.meshes[n].map(p => {
        const vd = new B.VertexData(); vd.positions = new Float32Array(buf.slice(p.p, p.p + p.v * 12)); vd.normals = new Float32Array(buf.slice(p.n, p.n + p.v * 12)); vd.uvs = new Float32Array(buf.slice(p.u, p.u + p.v * 8));
        vd.indices = p.it === 'H' ? new Uint16Array(buf.slice(p.i, p.i + p.ic * 2)) : new Uint32Array(buf.slice(p.i, p.i + p.ic * 4)); this.stats.tris += p.ic / 3;
        return { vd, mat: p.m, tris: p.ic / 3 };
      }); this.stats.modules++;
    }
  };

  // A Build collects placements and finally emits merged meshes
  Kit.prototype.build = function (name, styleFor) { return new Build(this, name, styleFor); };
  function Build(kit, name, styleFor) { this.kit = kit; this.name = name; this.styleFor = styleFor || (n => kit.mats[n]); this.groups = new Map(); this.tris = 0; this.count = 0; }
  // place module `n` at x,y,z with yaw in degrees, optional uniform/xyz scale, optional per-placement material override map {MI_x: Material}
  // tint descriptor: {__t:1, base: Material, c:[r,g,b]} -> ONE shared vertex-coloured clone of `base` per base material; the venue tint is baked as (linear) vertex colour
  Kit.prototype.env = function () { return genEnv(this); }; // shared generated night-sky reflection cube (null without canvas)
  Kit.prototype.tint = function (base, c) { return { __t: 1, base, c }; };
  Kit.prototype.vcMat = function (base) { const k = (this._vc = this._vc || new Map()); let m = k.get(base); if (!m) { m = base.clone(base.name + '_vc'); k.set(base, m); } return m; };
  Build.prototype._add = function (mat, vd) { // resolve procedural descriptors to shared vertex-coloured materials
    if (mat && mat.__t) { const n = vd.positions.length / 3, col = new Array(n * 4), l = { r: mat.c[0], g: mat.c[1], b: mat.c[2] }; /* PBR converts vertex colours to linear itself, so the raw (gamma) tint equals albedoColor */ for (let i = 0; i < n; i++) { col[i * 4] = l.r; col[i * 4 + 1] = l.g; col[i * 4 + 2] = l.b; col[i * 4 + 3] = 1; } vd.colors = col; mat = this.kit.vcMat(mat.base); }
    if (mat && mat.__d) { const n = vd.positions.length / 3, col = new Array(n * 4); for (let i = 0; i < n; i++) { col[i * 4] = mat.c[0]; col[i * 4 + 1] = mat.c[1]; col[i * 4 + 2] = mat.c[2]; col[i * 4 + 3] = 1; } vd.colors = col; mat = mat.glow ? this.kit.procGlow : mat.metal ? this.kit.procMetal : this.kit.procMatte; }
    let g = this.groups.get(mat); if (!g) { g = []; this.groups.set(mat, g); } g.push(vd);
  };
  Build.prototype.put = function (n, x, y, z, yaw, o) {
    o = o || {}; const prims = this.kit.src[n]; if (!prims) { console.warn('[kit] missing module', n); return this; }
    const s = o.s == null ? 1 : o.s, sx = o.sx == null ? s : o.sx, sy = o.sy == null ? s : o.sy, sz = o.sz == null ? s : o.sz;
    const M = B.Matrix.Scaling(sx, sy, sz).multiply(B.Matrix.RotationY((yaw || 0) * D2R)).multiply(B.Matrix.Translation(x, y, z));
    for (const p of prims) {
      if (o.skip && o.skip.indexOf(p.mat) >= 0) continue;
      const mat = (o.mat && o.mat[p.mat]) || this.styleFor(p.mat); if (!mat) continue;
      let vd = cloneVD(p.vd); if (o.clipY != null) { vd = clipY(vd, o.clipY); if (!vd) continue; } vd.transform(M);
      this._add(mat, vd); this.tris += p.tris;
    }
    this.count++; return this;
  };
  // procedural box/primitive baked into the same build (so props share the batching)
  Build.prototype.box = function (mat, cx, cy, cz, w, h, d, yaw) {
    const vd = B.VertexData.CreateBox({ width: w, height: h, depth: d }); vd.transform(B.Matrix.RotationY((yaw || 0) * D2R).multiply(B.Matrix.Translation(cx, cy, cz)));
    this._add(mat, vd); this.tris += 12; return this;
  };
  Build.prototype.boxR = function (mat, cx, cy, cz, w, h, d, rx, ry, rz) { // box with full XYZ rotation (radians)
    const vd = B.VertexData.CreateBox({ width: w, height: h, depth: d }); vd.transform(B.Matrix.RotationYawPitchRoll(ry || 0, rx || 0, rz || 0).multiply(B.Matrix.Translation(cx, cy, cz)));
    this._add(mat, vd); this.tris += 12; return this;
  };
  Build.prototype.cyl = function (mat, cx, cy, cz, dTop, dBot, h, seg, rotX) {
    const vd = B.VertexData.CreateCylinder({ diameterTop: dTop, diameterBottom: dBot, height: h, tessellation: seg || 12 });
    vd.transform((rotX ? B.Matrix.RotationX(rotX) : B.Matrix.Identity()).multiply(B.Matrix.Translation(cx, cy, cz)));
    this._add(mat, vd); this.tris += (seg || 12) * 4; return this;
  };
  Build.prototype.emit = function (parent, opts) {
    opts = opts || {}; const out = [];
    for (const [mat, list] of this.groups) {
      const vd = list[0]; if (list.length > 1) vd.merge(list.slice(1), true, false, false, true);
      const m = new B.Mesh(this.name + '/' + mat.name, this.kit.scene); vd.applyToMesh(m, false);
      m.material = mat; m.parent = parent || null; m.isPickable = false; m.freezeWorldMatrix && 0;
      m.receiveShadows = opts.receive !== false; m.metadata = { build: this.name };
      m.alwaysSelectAsActiveMesh = false; out.push(m);
      if (opts.shadow) opts.shadow.addShadowCaster(m);
      if (opts.cast === false) { /* nothing */ }
    }
    this.groups.clear(); return out;
  };
  // keep only triangles lying completely below height y (module space) - used to trim a prefab building to a lot's floor count
  function clipY(v, y) {
    const P = v.positions, I = v.indices, keep = []; for (let t = 0; t < I.length; t += 3) if (P[I[t] * 3 + 1] <= y && P[I[t + 1] * 3 + 1] <= y && P[I[t + 2] * 3 + 1] <= y) keep.push(I[t], I[t + 1], I[t + 2]);
    if (!keep.length) return null; const c = cloneVD(v); c.indices = keep; return c;
  }
  function cloneVD(v) { const c = new B.VertexData(); c.positions = v.positions.slice(); c.normals = v.normals.slice(); if (v.uvs) c.uvs = v.uvs.slice(); c.indices = v.indices.slice(); return c; }
  G.DV3 = G.DV3 || {}; G.DV3.Kit = Kit;
})(window);
