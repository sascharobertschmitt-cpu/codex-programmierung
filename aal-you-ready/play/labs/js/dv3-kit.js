/* AFTERHOURS District — modular kit loader and baked-geometry builder.
 * Loads the pinned Quaternius Downtown City MegaKit glTF modules (CC0), keeps their geometry as shared source data and
 * bakes every placement into one merged mesh per (material, build) so a whole venue costs a handful of draw calls.
 * Conventions (Babylon, left-handed, after the glTF handedness flip): a wall module's FRONT looks toward -Z, its thickness
 * extends toward +Z, it is 2 m wide (x in [-1,1]) and 3 m tall. yaw 0 = front looks to -Z (south). */
(function (G) {
  'use strict';
  const B = G.BABYLON;
  const D2R = Math.PI / 180;

  function Kit(scene, base) { this.scene = scene; this.base = base; this.src = {}; this.mats = {}; this.stats = { modules: 0, tris: 0, bytes: 0 }; }

  // load a module once; returns baked per-primitive vertex data in module space (handedness flip applied)
  Kit.prototype.load = async function (names) {
    const todo = names.filter(n => !this.src[n]);
    await Promise.all(todo.map(async n => {
      const c = await B.SceneLoader.LoadAssetContainerAsync(this.base, n + '.gltf', this.scene);
      const prims = [];
      for (const m of c.meshes) {
        if (!m.getTotalVertices || m.getTotalVertices() === 0) continue;
        m.computeWorldMatrix(true);
        const vd = B.VertexData.ExtractFromMesh(m, true, true);
        vd.transform(m.getWorldMatrix().multiply(B.Matrix.RotationY(Math.PI))); // loader leaves fronts looking +Z; turn them to -Z (south = yaw 0)
        const mat = m.material;
        prims.push({ vd, mat: mat ? mat.name : 'none', tris: vd.indices.length / 3 });
      }
      for (const mat of c.materials.slice()) if (!this.mats[mat.name]) { // keep the first PBR material per name, free duplicates
        this.mats[mat.name] = mat; c.materials.splice(c.materials.indexOf(mat), 1);
        for (const t of mat.getActiveTextures()) { const i = c.textures.indexOf(t); if (i >= 0) c.textures.splice(i, 1); }
      }
      c.dispose();
      this.src[n] = prims; this.stats.modules++;
    }));
  };

  // A Build collects placements and finally emits merged meshes
  Kit.prototype.build = function (name, styleFor) { return new Build(this, name, styleFor); };
  function Build(kit, name, styleFor) { this.kit = kit; this.name = name; this.styleFor = styleFor || (n => kit.mats[n]); this.groups = new Map(); this.tris = 0; this.count = 0; }
  // place module `n` at x,y,z with yaw in degrees, optional uniform/xyz scale, optional per-placement material override map {MI_x: Material}
  Build.prototype.put = function (n, x, y, z, yaw, o) {
    o = o || {}; const prims = this.kit.src[n]; if (!prims) { console.warn('[kit] missing module', n); return this; }
    const s = o.s == null ? 1 : o.s, sx = o.sx == null ? s : o.sx, sy = o.sy == null ? s : o.sy, sz = o.sz == null ? s : o.sz;
    const M = B.Matrix.Scaling(sx, sy, sz).multiply(B.Matrix.RotationY((yaw || 0) * D2R)).multiply(B.Matrix.Translation(x, y, z));
    for (const p of prims) {
      const mat = (o.mat && o.mat[p.mat]) || this.styleFor(p.mat); if (!mat) continue;
      const vd = cloneVD(p.vd); vd.transform(M);
      let g = this.groups.get(mat); if (!g) { g = []; this.groups.set(mat, g); }
      g.push(vd); this.tris += p.tris;
    }
    this.count++; return this;
  };
  // procedural box/primitive baked into the same build (so props share the batching)
  Build.prototype.box = function (mat, cx, cy, cz, w, h, d, yaw) {
    const vd = B.VertexData.CreateBox({ width: w, height: h, depth: d }); vd.transform(B.Matrix.RotationY((yaw || 0) * D2R).multiply(B.Matrix.Translation(cx, cy, cz)));
    let g = this.groups.get(mat); if (!g) { g = []; this.groups.set(mat, g); } g.push(vd); this.tris += 12; return this;
  };
  Build.prototype.boxR = function (mat, cx, cy, cz, w, h, d, rx, ry, rz) { // box with full XYZ rotation (radians)
    const vd = B.VertexData.CreateBox({ width: w, height: h, depth: d }); vd.transform(B.Matrix.RotationYawPitchRoll(ry || 0, rx || 0, rz || 0).multiply(B.Matrix.Translation(cx, cy, cz)));
    let g = this.groups.get(mat); if (!g) { g = []; this.groups.set(mat, g); } g.push(vd); this.tris += 12; return this;
  };
  Build.prototype.cyl = function (mat, cx, cy, cz, dTop, dBot, h, seg, rotX) {
    const vd = B.VertexData.CreateCylinder({ diameterTop: dTop, diameterBottom: dBot, height: h, tessellation: seg || 12 });
    vd.transform((rotX ? B.Matrix.RotationX(rotX) : B.Matrix.Identity()).multiply(B.Matrix.Translation(cx, cy, cz)));
    let g = this.groups.get(mat); if (!g) { g = []; this.groups.set(mat, g); } g.push(vd); this.tris += (seg || 12) * 4; return this;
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
  function cloneVD(v) {
    const c = new B.VertexData();
    for (const k of ['positions', 'normals', 'uvs', 'uvs2', 'colors', 'tangents']) if (v[k]) c[k] = Array.from(v[k]);
    c.indices = Array.from(v.indices); return c;
  }
  G.DV3 = G.DV3 || {}; G.DV3.Kit = Kit;
})(window);
