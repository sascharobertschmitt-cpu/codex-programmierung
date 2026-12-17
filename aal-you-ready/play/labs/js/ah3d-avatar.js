/* AFTERHOURS 3D lab — avatar loader (Ara-exported, post-processed GLB), animation blending, safe fallback. */
(function (G) {
  'use strict';
  const B = G.BABYLON, A = G.AH3D;
  const CATALOG = [
    { id: 'raver_m',  file: 'raver_m.avatar.glb',  label: 'Raver',   body: 'athletic male',  desc: 'Techwear jacket, neon trim, sunglasses' },
    { id: 'diva_f',   file: 'diva_f.avatar.glb',   label: 'Diva',    body: 'slim female',    desc: 'Violet bob, hoops, tank + techwear pants' },
    { id: 'brute_m',  file: 'brute_m.avatar.glb',  label: 'Doorman', body: 'heavy male',     desc: 'Cap, beard, chains, sleeve tattoo' },
    { id: 'lean_f',   file: 'lean_f.avatar.glb',   label: 'Cyan',    body: 'petite female',  desc: 'Cyan ponytail, lace top, sleek shades' }
  ];
  const BASE = 'assets/avatars/';
  function Avatar(scene, entry, lod) { this.scene = scene; this.entry = entry; this.lod = lod || 'full'; this.root = new B.TransformNode('av_' + entry.id, scene); this.groups = {}; this.current = null; this.fallback = false; this.meshes = []; this.stats = { tris: 0, bytes: 0 }; }
  Avatar.prototype.load = async function (baseUrl, opts) {
    opts = opts || {};
    try {
      const res = await B.SceneLoader.ImportMeshAsync('', baseUrl + BASE, this.lod === 'mobile' ? this.entry.file.replace('.avatar.', '.mobile.') : this.entry.file, this.scene);
      const top = res.meshes[0]; top.parent = this.root; this.meshes = res.meshes;
      for (const g of res.animationGroups) { g.stop(); this.groups[g.name] = g; g.targetedAnimations.forEach(t => { t.animation.enableBlending = true; t.animation.blendingSpeed = 0.07; }); }
      // 'Skin details' is a blended duplicate of the skin surface: bias it toward the camera to avoid z-fighting (mottled faces)
      for (const m of res.meshes) if (m.material && /details/i.test(m.material.name)) { m.material.zOffset = -2; m.material.zOffsetUnits = -2; }
      let tris = 0; for (const m of res.meshes) if (m.getTotalIndices) tris += m.getTotalIndices() / 3; this.stats.tris = tris;
      this.stats.skeletons = res.skeletons.length; this.stats.clips = Object.keys(this.groups);
      this.skinned = res.meshes.filter(m => m.skeleton);
      this.skinned.forEach(m => { m.alwaysSelectAsActiveMesh = true; m.receiveShadows = false; });
      // normalise facing: Ara faces +Z in glTF; Babylon's loader flips handedness -> keep model facing +Z of the root node
      const bb = this.root.getHierarchyBoundingVectors(true); this.height = bb.max.y - bb.min.y;
      this.play('Idle', { loop: true });
      // blob shadow (cheap, mobile-friendly) under the avatar
      const sh = B.MeshBuilder.CreateGround('blob_' + this.entry.id, { width: 1.4, height: 1.4 }, this.scene); sh.parent = this.root; sh.position.y = 0.012;
      const sm = new B.StandardMaterial('blobM', this.scene); const t = A.radialTex(this.scene, 'rgba(0,0,0,A)'); sm.diffuseTexture = t; sm.opacityTexture = t; sm.disableLighting = true; sm.emissiveColor = B.Color3.Black(); sm.specularColor = B.Color3.Black(); sh.material = sm; sh.isPickable = false; this.blob = sh;
    } catch (e) { console.warn('[avatar] GLB failed, using fallback', this.entry.id, e && e.message); this.buildFallback(); }
    return this;
  };
  // minimal stylised stand-in so a failed GLB never blocks the game
  Avatar.prototype.buildFallback = function () {
    this.fallback = true; const S = this.scene, mk = (n, f) => { const m = f(); m.parent = this.root; m.name = n; return m; };
    const mat = new B.StandardMaterial('fb', S); mat.diffuseColor = B.Color3.FromHexString(['#ff2bd6', '#00e5ff', '#b6ff3c', '#a64bff'][CATALOG.findIndex(c => c.id === this.entry.id) % 4]); mat.specularColor = B.Color3.Black();
    mk('body', () => { const m = B.MeshBuilder.CreateCapsule('c', { height: 1.7, radius: 0.28 }, S); m.position.y = 0.88; m.material = mat; return m; });
    mk('head', () => { const m = B.MeshBuilder.CreateSphere('h', { diameter: 0.34 }, S); m.position.y = 1.72; m.material = mat; return m; });
    this.height = 1.9;
  };
  Avatar.prototype.play = function (name, o) {
    o = o || {}; const g = this.groups[name]; if (!g || this.current === g) return !!g;
    if (this.current) { this.current.stop(); }
    g.start(o.loop !== false, o.speed || 1, g.from, g.to, false); this.current = g; this.currentName = name; return true;
  };
  Avatar.prototype.setPosition = function (x, y, z) { this.root.position.set(x, y, z); };
  Avatar.prototype.face = function (yaw) { this.root.rotation.y = yaw; };
  Avatar.prototype.dispose = function () { for (const k in this.groups) this.groups[k].dispose(); this.root.getChildMeshes().forEach(m => m.dispose(false, true)); this.root.dispose(); };

  // Walks along waypoints at constant speed; picks Idle/Walk/Run by speed; smooth yaw turning.
  function Walker(av, pts, speed) { this.av = av; this.pts = pts; this.speed = speed || 1.5; this.i = 0; this.pos = pts[0].clone(); this.yaw = 0; this.wait = 0; this.loop = true; this.paused = false; this.travelled = 0; }
  Walker.prototype.update = function (dt) {
    if (this.paused) { this.av.play('Idle'); return; }
    if (this.wait > 0) { this.wait -= dt; this.av.play('Idle'); return; }
    const t = this.pts[(this.i + 1) % this.pts.length], d = t.subtract(this.pos), len = d.length();
    const step = this.speed * dt;
    if (len <= step) { this.pos.copyFrom(t); this.i = (this.i + 1) % this.pts.length; if (this.pts[this.i].wait) this.wait = this.pts[this.i].wait; }
    else { d.scaleInPlace(1 / len); this.pos.addInPlace(d.scale(step)); this.travelled += step; let want = Math.atan2(d.x, d.z); let diff = ((want - this.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; this.yaw += diff * Math.min(1, dt * 8); }
    this.av.play(this.speed > 3 ? 'Run' : 'Walk');
    const g = this.av.current; if (g) g.speedRatio = Math.max(0.6, Math.min(1.5, this.speed / 1.45));
    this.av.setPosition(this.pos.x, this.pos.y, this.pos.z); this.av.face(this.yaw);
  };
  G.AH3D.Avatars = { CATALOG, Avatar, Walker };
})(window);
