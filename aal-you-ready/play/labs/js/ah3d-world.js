/* AFTERHOURS 3D lab — world slice: street, buildings, parcel with 3 visible stages + equipment levels. */
(function (G) {
  'use strict';
  const B = G.BABYLON, A = G.AH3D;
  const C3 = h => B.Color3.FromHexString(h);
  const WARM = '#ffb45a', CYAN = '#00e5ff', PURPLE = '#a64bff', MAGENTA = '#ff2bd6', ACID = '#b6ff3c';

  function WorldKit(scene, tier, mats) {
    this.scene = scene; this.tier = tier; this.M = mats; this.anim = []; this.dynamic = []; this.glowMeshes = [];
    this.pool = A.radialTex(scene, 'rgba(255,200,120,A)'); this.poolPurple = A.radialTex(scene, 'rgba(170,80,255,A)'); this.poolCyan = A.radialTex(scene, 'rgba(0,229,255,A)');
    this.poolWarm = this.pool; this.beamTex = A.canvasTex(scene, 128, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,0.0)'); g.addColorStop(.12, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }, { alpha: true, wrap: false, mip: false });
  }
  const K = WorldKit.prototype;
  K.bevel = function (list, name, w, h, d, mat, x, y, z, ry, r) { // beveled box: catches highlights on edges (reads premium, not blocky)
    r = r || 0.06; const m = B.MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, this.scene); m.position.set(x, y, z); if (ry) m.rotation.y = ry; m.material = mat; list.push(m);
    const lip = B.MeshBuilder.CreateBox(name + 'e', { width: w + r * 2, height: r * 1.4, depth: d + r * 2 }, this.scene); lip.position.set(x, y + h / 2, z); lip.material = mat; if (ry) lip.rotation.y = ry; list.push(lip); return m; };
  K.box = function (list, name, w, h, d, mat, x, y, z, ry) { const m = B.MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, this.scene); m.position.set(x, y, z); if (ry) m.rotation.y = ry; m.material = mat; list.push(m); return m; };
  K.cyl = function (list, name, dTop, dBot, h, mat, x, y, z, tess, rx, rz) { const m = B.MeshBuilder.CreateCylinder(name, { diameterTop: dTop, diameterBottom: dBot, height: h, tessellation: tess || 10 }, this.scene); m.position.set(x, y, z); if (rx) m.rotation.x = rx; if (rz) m.rotation.z = rz; m.material = mat; list.push(m); return m; };
  K.plane = function (list, name, w, h, mat, x, y, z, ry, rx) { const m = B.MeshBuilder.CreatePlane(name, { width: w, height: h }, this.scene); m.position.set(x, y, z); if (ry) m.rotation.y = ry; if (rx) m.rotation.x = rx; m.material = mat; list.push(m); return m; };
  K.ground = function (list, name, w, d, mat, x, y, z) { const m = B.MeshBuilder.CreateGround(name, { width: w, height: d }, this.scene); m.position.set(x, y, z); m.material = mat; list.push(m); return m; };
  K.decal = function (list, tex, w, d, x, z, tint, y) { // additive light pool on ground
    const m = this.ground(list, 'pool', w, d, A.additiveMat(this.scene, 'pm', tex, tint), x, y == null ? 0.215 : y, z); m.isPickable = false; m.alwaysSelectAsActiveMesh = false; return m; };
  K.emissive = function (list, name, w, h, d, color, x, y, z, ry) { const m = this.box(list, name, w, h, d, this.emat(color), x, y, z, ry); return m; };
  const emCache = new Map();
  K.emat = function (color) { const k = color; if (!emCache.has(this.scene.uid + k)) emCache.set(this.scene.uid + k, A.emissiveMat(this.scene, 'em' + k, color)); return emCache.get(this.scene.uid + k); };
  // merge static meshes by material into few draw calls; keeps tagged dynamic meshes untouched
  K.mergeStatic = function (list, label) {
    const by = new Map(), keep = [], out = [];
    for (const m of list) { if (m.metadata && m.metadata.dynamic) { keep.push(m); continue; } const k = m.material ? m.material.uniqueId : 0; if (!by.has(k)) by.set(k, []); by.get(k).push(m); }
    for (const [k, arr] of by) { const merged = arr.length > 1 ? B.Mesh.MergeMeshes(arr, true, true, undefined, false, false) : arr[0]; if (merged) { merged.name = label + '_m' + k; merged.freezeWorldMatrix(); merged.doNotSyncBoundingInfo = true; if (this.shadowGen && merged.getTotalVertices() > 0 && label.indexOf('street') < 0) { this.shadowGen.addShadowCaster(merged); } if (label.indexOf('street') >= 0 || label.indexOf('plot') >= 0 || label.indexOf('bar') >= 0 || label.indexOf('club') >= 0) merged.receiveShadows = !!this.shadowGen; out.push(merged); } }
    return out.concat(keep);
  };

  // ---------------------------------------------------------------- street + sky
  K.buildStreet = function (len) {
    const M = this.M, S = this.scene, L = [], xr = len / 2;
    const road = this.ground(L, 'road', len, 9, M.asphalt, 0, 0, 0); road.receiveShadows = true;
    this.ground(L, 'walkN', len, 5, M.paving, 0, 0.18, 6.5); this.ground(L, 'walkS', len, 5, M.paving, 0, 0.18, -6.5);
    this.box(L, 'curbN', len, 0.18, 0.28, M.concrete, 0, 0.09, 4.14); this.box(L, 'curbS', len, 0.18, 0.28, M.concrete, 0, 0.09, -4.14);
    // lane markings (worn, original layout)
    for (let x = -xr + 3; x < xr; x += 6) this.ground(L, 'dash', 2.6, 0.18, this.emat('#6b6a55'), x, 0.012, 0);
    // manholes, drain grates
    for (const x of [-14, 9, 27]) this.cyl(L, 'manhole', 1.0, 1.0, 0.03, M.blackMetal, x, 0.02, 1.6, 18);
    this.metaStreet = this.mergeStatic(L, 'street');
    // wet sheen: patchy puddle reflections (mirror on high tier; fake sheen otherwise)
    const puddle = A.canvasTex(S, 256, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); const r = A.rng(77); for (let i = 0; i < 14; i++) { const x = r() * w, y = r() * h, rx = 20 + r() * 60, ry = 10 + r() * 28; const g = c.createRadialGradient(x, y, 0, x, y, rx); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.6, 'rgba(255,255,255,.65)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.save(); c.translate(x, y); c.scale(1, ry / rx); c.translate(-x, -y); c.fillStyle = g; c.beginPath(); c.arc(x, y, rx, 0, 7); c.fill(); c.restore(); } }, { alpha: false });
    puddle.uScale = len / 18; puddle.vScale = 0.5; puddle.getAlphaFromRGB = true;
    const sheen = B.MeshBuilder.CreateGround('sheen', { width: len, height: 9 }, S); sheen.position.y = 0.02;
    const sm = new B.StandardMaterial('sheenM', S); sm.diffuseColor = B.Color3.Black(); sm.specularColor = B.Color3.Black(); sm.opacityTexture = puddle; sm.alphaMode = B.Engine.ALPHA_COMBINE; sm.disableLighting = true; sm.emissiveColor = C3('#0b0e16');
    if (this.tier.mirror) {
      const mir = new B.MirrorTexture('mir', 512, S, true); mir.mirrorPlane = new B.Plane(0, -1, 0, 0.02); mir.level = 0.62; mir.adaptiveBlurKernel = 12; this.mirror = mir; sm.reflectionTexture = mir;
    } else { sm.emissiveColor = C3('#10131c'); sm.alpha = 0.55; }
    sheen.material = sm; sheen.isPickable = false; this.sheen = sheen;
    return this.metaStreet;
  };
  K.addToMirror = function (meshes) { if (this.mirror) for (const m of meshes) this.mirror.renderList.push(m); };

  K.streetLight = function (x, z, face) { // face: +1 arm toward +z side, -1 toward -z
    const M = this.M, L = [];
    this.cyl(L, 'pole', 0.16, 0.22, 6.2, M.steel, x, 3.1 + 0.18, z, 8);
    this.box(L, 'arm', 0.09, 0.09, 1.7, M.steel, x, 6.3, z + face * 0.8);
    this.box(L, 'head', 0.5, 0.14, 0.9, M.blackMetal, x, 6.28, z + face * 1.6);
    const lamp = this.emissive(L, 'lamp', 0.42, 0.04, 0.8, WARM, x, 6.2, z + face * 1.6);
    const out = this.mergeStatic(L, 'sl'); (this.decal(out, this.pool, 7, 7, x, z + face * 1.6, '#8a7a60', 0.22)).visibility = 0.55;
    return out;
  };
  K.cableSpan = function (L, a, b, sag, mat) { const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new B.Vector3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * sag, a.z + (b.z - a.z) * t)); } const m = B.MeshBuilder.CreateTube('cable', { path: pts, radius: 0.025, tessellation: 4 }, this.scene); m.material = mat; L.push(m); };

  // ---------------------------------------------------------------- generic building for street frontage
  K.building = function (o) { // {x,z,w,d,h,style:'brick'|'concrete'|'warehouse', seed, front: +1 faces -z (toward street) | -1 faces +z}
    const M = this.M, L = [], r = A.rng(o.seed || 1), f = o.front || 1;
    const mat = o.style === 'brick' ? M.brick : o.style === 'warehouse' ? M.cladding : M.concrete;
    const cz = o.z, zf = cz - f * o.d / 2; // front face z
    this.box(L, 'body', o.w, o.h, o.d, mat, o.x, o.h / 2 + 0.18, cz);
    // plinth + cornice + parapet
    this.box(L, 'plinth', o.w + .06, 1.0, o.d + .06, M.concrete, o.x, 0.68, cz); this.box(L, 'cornice', o.w + .5, 0.35, o.d + .5, M.concrete, o.x, o.h + 0.05, cz); this.box(L, 'parapet', o.w + .1, 0.7, o.d + .1, mat, o.x, o.h + 0.6, cz);
    // window bands via emissive atlas planes per floor
    const floors = Math.max(2, Math.round((o.h - 3) / 3)), cols = Math.max(2, Math.round(o.w / 2.4));
    const wm = M.windowsFor((o.seed || 1) * 7 + 3, cols, floors, 0.38, WARM);
    const wp = B.MeshBuilder.CreatePlane('wins', { width: o.w - 0.8, height: floors * 3 - 0.6 }, this.scene); wp.position.set(o.x, 3.5 + (floors * 3) / 2 - 0.3, zf - f * 0.02); wp.rotation.y = f > 0 ? 0 : Math.PI; wp.material = wm; L.push(wp);
    // pilasters + sills
    for (let i = 0; i <= cols; i++) this.box(L, 'pil', 0.28, o.h - 1, 0.28, mat, o.x - o.w / 2 + 0.4 + i * (o.w - 0.8) / cols, o.h / 2 + 0.7, zf - f * 0.12);
    // ground floor shutters / doors
    const gx = o.x - o.w / 2 + 1.3; this.box(L, 'shutter', 2.2, 2.6, 0.12, M.cladding, gx, 1.5 + .18, zf - f * 0.06); this.box(L, 'door', 1.1, 2.3, 0.14, M.blackMetal, o.x + o.w / 2 - 1.2, 1.35 + .18, zf - f * 0.08);
    // pipes, vents, AC boxes, fire escape
    this.cyl(L, 'pipe', 0.16, 0.16, o.h - 0.6, M.steel, o.x + o.w / 2 - 0.35, o.h / 2 + .4, zf - f * 0.3, 8);
    if (r() < 0.8) for (let i = 0; i < 2; i++) this.box(L, 'ac', 0.9, 0.55, 0.6, M.steel, o.x - o.w / 4 + i * 1.6, 5 + r() * (o.h - 7), zf - f * 0.45);
    if (o.style !== 'warehouse') for (let k = 0; k < 2; k++) { const y = 4.2 + k * 3.2; if (y < o.h - 1) { this.box(L, 'bal', Math.min(3, o.w / 2), 0.12, 0.9, M.blackMetal, o.x + (k ? -1.6 : 1.4), y, zf - f * 0.5); this.box(L, 'rail', Math.min(3, o.w / 2), 0.7, 0.04, M.blackMetal, o.x + (k ? -1.6 : 1.4), y + .4, zf - f * 0.95); } }
    // roof clutter
    for (let i = 0; i < 3; i++) this.box(L, 'roofbox', 1 + r() * 1.4, 0.8 + r(), 1 + r(), M.steel, o.x - o.w / 3 + i * (o.w / 3), o.h + 1.4, cz + (r() - 0.5) * o.d * 0.4);
    this.cyl(L, 'vent', 0.5, 0.5, 1.6, M.steel, o.x + o.w / 4, o.h + 1.7, cz, 10);
    const small = this.emissive(L, 'sidelamp', 0.3, 0.12, 0.2, o.style === 'brick' ? WARM : '#cfe9ff', o.x + o.w / 2 - 1.2, 3.0, zf - f * 0.2);
    // small hanging sign
    if (o.sign) { const t = A.neonTexture(this.scene, o.sign.text, o.sign.color, { w: 256, h: 96, frame: false }); const sm = A.signMat(this.scene, 'ns', t); this.plane(L, 'sign', 2.2, 0.82, sm, o.x - o.w / 4, 3.6, zf - f * 0.14, f > 0 ? 0 : Math.PI).metadata = { dynamic: false }; }
    return this.mergeStatic(L, 'bld' + (o.seed || 0));
  };

  // ---------------------------------------------------------------- the parcel (one anchor, three visual stages)
  function Parcel(kit, id, ox, oz, W, D) { this.kit = kit; this.id = id; this.ox = ox; this.oz = oz; this.W = W; this.D = D; this.stages = [{ meshes: [] }, { meshes: [] }, { meshes: [] }]; this.equip = [[], [], [], []]; this.stage = 0; this.eq = 0; this.upd = []; this.collider = null; }
  Parcel.prototype.setState = function (stage, equip) {
    this.stage = stage; this.eq = equip || 0;
    this.stages.forEach((s, i) => s.meshes.forEach(m => m.setEnabled(i === stage)));
    this.equip.forEach((lst, i) => lst.forEach(m => m.setEnabled(stage === 2 && i <= this.eq && i > 0)));
    this.upd.forEach(u => u.enabled = u.stage === stage && (u.eq == null || (stage === 2 && this.eq >= u.eq)));
  };
  // GLB slot replacement: swap the visuals of one stage / equipment level; anchor, collider, state and update hooks stay untouched.
  Parcel.prototype.replaceStage = function (i, meshes, root) { const old = this.stages[i]; old.meshes.forEach(m => { if (this.kit.mirror) { const k = this.kit.mirror.renderList.indexOf(m); if (k >= 0) this.kit.mirror.renderList.splice(k, 1); } m.dispose(false, false); }); this.stages[i] = { meshes, root, source: 'glb' }; this.kit.addToMirror(meshes); this.setState(this.stage, this.eq); };
  Parcel.prototype.replaceEquip = function (lvl, meshes, root) { this.equip[lvl].forEach(m => m.dispose(false, false)); this.equip[lvl] = meshes; this.kit.addToMirror(meshes); this.setState(this.stage, this.eq); };
  Parcel.prototype.update = function (t) { for (const u of this.upd) if (u.enabled) u.fn(t); };

  K.createParcel = function (id, ox, oz) {
    const W = 11, D = 14, p = new Parcel(this, id, ox, oz, W, D), M = this.M, S = this.scene, tier = this.tier;
    // invisible collider / anchor — identical for all stages
    const col = B.MeshBuilder.CreateBox('parcelCollider' + id, { width: W, height: 1, depth: D }, S); col.position.set(ox, 0.5, oz + D / 2); col.isVisible = false; col.isPickable = false; p.collider = col; p.anchor = new B.Vector3(ox, 0.2, oz - 1.5);
    this.buildPlot(p); this.buildBar(p); this.buildClub(p);
    p.setState(0, 0); return p;
  };
  // --- stage 0: vacant parcel
  K.buildPlot = function (p) {
    const M = this.M, L = [], x0 = p.ox, z0 = p.oz, r = A.rng(40 + p.id.length), W = p.W, D = p.D;
    this.ground(L, 'plotGround', W, D, M.gravel, x0, 0.2, z0 + D / 2);
    // fence: posts + chain-link panels
    const link = A.canvasTex(this.scene, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(190,200,215,.7)'; c.lineWidth = 1.4; for (let i = -h; i < w + h; i += 12) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + h, h); c.stroke(); c.beginPath(); c.moveTo(i + h, 0); c.lineTo(i, h); c.stroke(); } }, { alpha: true });
    const fm = new B.StandardMaterial('link', this.scene); fm.diffuseTexture = link; fm.opacityTexture = link; fm.backFaceCulling = false; fm.specularColor = B.Color3.Black(); fm.emissiveColor = C3('#1d2030'); link.uScale = 5; link.vScale = 1;
    for (let i = 0; i <= 5; i++) this.cyl(L, 'post', 0.1, 0.1, 2.8, M.steel, x0 - W / 2 + 0.3 + i * (W - 0.6) / 5, 1.6, z0 + 0.6, 6);
    this.plane(L, 'fence', W - 0.6, 2.4, fm, x0, 1.6, z0 + 0.6).metadata = { dynamic: true };
    this.box(L, 'fenceRail', W - 0.6, 0.08, 0.08, M.steel, x0, 2.95, z0 + 0.6);
    // jersey barriers, pallets, dumpster, rubble, drums
    for (let i = 0; i < 2; i++) this.box(L, 'barrier', 2.4, 0.9, 0.5, M.concrete, x0 - 3.4 + i * 3.2, 0.65, z0 + 1.6 + i * 0.2, (r() - .5) * .3);
    for (let i = 0; i < 4; i++) this.box(L, 'pallet', 1.2, 0.14, 0.9, M.wood, x0 + 2.6 + (i % 2) * 0.3, 0.3 + Math.floor(i / 2) * 0.14 + (i % 2) * 0, z0 + 3 + (i % 2) * 0.1, i * .2);
    this.box(L, 'dumpsterBody', 2.6, 1.3, 1.3, this.coloured('#1f5a4a', .6, .6), x0 - 3.5, 0.9, z0 + 8.4, .15); this.box(L, 'dumpLid', 2.7, 0.1, 1.4, M.blackMetal, x0 - 3.5, 1.6, z0 + 8.4, .15);
    for (let i = 0; i < 5; i++) { const m = B.MeshBuilder.CreateIcoSphere('rubble', { radius: 0.4 + r() * 0.7, subdivisions: 1 }, this.scene); m.position.set(x0 + (r() - .5) * 8, 0.3, z0 + 4 + r() * 8); m.scaling.set(1.4, 0.6, 1.1); m.rotation.y = r() * 6; m.material = M.concrete; L.push(m); }
    for (let i = 0; i < 3; i++) this.cyl(L, 'drum', 0.6, 0.6, 0.9, this.coloured(['#8a2a2a', '#2a4a8a', '#3a3a3a'][i], .4, .5), x0 + 3.6 + i * 0.35, 0.65, z0 + 7 + i * 0.4, 12);
    // for-sale board (lit by a flood lamp) — "PLOT" with the field number
    const sign = A.canvasTex(this.scene, 256, (c, w, h) => { c.fillStyle = '#e9e6dd'; c.fillRect(0, 0, w, h); c.fillStyle = '#12141a'; c.font = '900 56px Arial Black, Impact'; c.textAlign = 'center'; c.fillText('PLOT', w / 2, 82); c.font = '700 30px Arial'; c.fillText('ZU VERKAUFEN', w / 2, 128); c.fillStyle = '#d9342b'; c.fillRect(24, 148, w - 48, 6); c.fillStyle = '#12141a'; c.font = '900 40px Arial Black'; c.fillText(p.id, w / 2, 214); }, { w: 256, h: 256, wrap: false });
    const sm = new B.StandardMaterial('forsale', this.scene); sm.diffuseTexture = sign; sm.emissiveTexture = sign; sm.emissiveColor = new B.Color3(0.55, 0.55, 0.55); sm.specularColor = B.Color3.Black();
    this.plane(L, 'board', 1.9, 1.9, sm, x0 + 0.5, 2.1, z0 + 0.45, 0).metadata = { dynamic: true };
    this.box(L, 'boardPostA', 0.1, 2.3, 0.1, M.steel, x0 - 0.4, 1.3, z0 + 0.5); this.box(L, 'boardPostB', 0.1, 2.3, 0.1, M.steel, x0 + 1.4, 1.3, z0 + 0.5);
    // back wall mural (graffiti-like original abstract shapes)
    const mural = A.canvasTex(this.scene, 512, (c, w, h) => { c.fillStyle = '#2b2d34'; c.fillRect(0, 0, w, h); const q = A.rng(9); const cols = [CYAN, MAGENTA, ACID, PURPLE, '#ffffff']; for (let i = 0; i < 9; i++) { c.fillStyle = cols[i % 5]; c.globalAlpha = .55; c.save(); c.translate(q() * w, q() * h); c.rotate(q() * 3); c.fillRect(0, 0, 40 + q() * 150, 10 + q() * 30); c.restore(); } c.globalAlpha = 1; c.strokeStyle = MAGENTA; c.lineWidth = 8; c.beginPath(); c.arc(300, 220, 80, 0, 6.2); c.stroke(); }, { w: 512, h: 512, wrap: false });
    const mm = new B.StandardMaterial('mural', this.scene); mm.diffuseTexture = mural; mm.emissiveColor = new B.Color3(.12, .12, .15); mm.specularColor = B.Color3.Black();
    this.plane(L, 'mural', W, 7, mm, x0, 4, z0 + D - 0.1, 0).metadata = { dynamic: true };
    this.box(L, 'backWall', W, 8, 0.4, M.concrete, x0, 4.2, z0 + D + 0.1);
    // flood lamp on pole with a flicker
    this.cyl(L, 'floodPole', 0.12, 0.14, 5, M.steel, x0 - W / 2 + 0.4, 2.7, z0 + 1.4, 8); const fl = this.emissive(L, 'flood', 0.8, 0.3, 0.3, '#fff2d0', x0 - W / 2 + 0.7, 5.2, z0 + 1.5); fl.metadata = { dynamic: true };
    const pool = this.decal(L, this.pool, 11, 11, x0, z0 + 5, null, 0.215); pool.metadata = { dynamic: true };
    p.stages[0].meshes = this.mergeStatic(L, 'plot' + p.id);
    p.upd.push({ stage: 0, enabled: true, fn: t => { const f = 0.85 + 0.15 * Math.sin(t * 31) * Math.sin(t * 7.3); fl.material = fl.material; pool.visibility = f; } });
    this.addToMirror(p.stages[0].meshes);
  };
  K.wash = function (list, x, y, z, ww, hh, color, vis) { const tex = A.canvasTex(this.scene, 128, (c, W, H) => { const g = c.createRadialGradient(W / 2, H * 0.55, 0, W / 2, H * 0.55, W * 0.62); g.addColorStop(0, color.replace('A', '0.75')); g.addColorStop(0.5, color.replace('A', '0.28')); g.addColorStop(1, color.replace('A', '0')); c.fillStyle = g; c.fillRect(0, 0, W, H); }, { alpha: true, wrap: false, mip: false }); const m = this.plane(list, 'wash', ww, hh, A.additiveMat(this.scene, 'wash', tex, null), x, y, z, 0); m.metadata = { dynamic: true }; m.visibility = vis || 1; m.isPickable = false; return m; };
  K.coloured = function (hex, metallic, rough) { const m = new B.PBRMaterial('c' + hex, this.scene); m.albedoColor = C3(hex); m.metallic = metallic == null ? 0.2 : metallic; m.roughness = rough == null ? 0.6 : rough; return m; };

  // --- stage 1: bar
  K.buildBar = function (p) {
    const M = this.M, S = this.scene, L = [], x0 = p.ox, z0 = p.oz, W = p.W, D = p.D, r = A.rng(70);
    this.ground(L, 'barGround', W, D, M.paving, x0, 0.19, z0 + D / 2);
    const bw = W - 0.4, bh = 8, bd = 9, zf = z0 + 1.6, cz = zf + bd / 2;
    this.box(L, 'barBody', bw, bh, bd, M.brick, x0, bh / 2 + 0.2, cz); this.box(L, 'plinth', bw + .06, 0.9, bd + .06, M.concrete, x0, 0.65, cz);
    this.box(L, 'cornice', bw + .5, 0.3, bd + .5, M.concrete, x0, bh + 0.35, cz); this.box(L, 'parapet', bw, 0.6, bd, M.brick, x0, bh + 0.8, cz);
    // storefront: big window with warm interior glow, door, steel frame
    const inter = A.canvasTex(S, 512, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5a2f14'); g.addColorStop(1, '#2a1208'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      const q = A.rng(5); c.fillStyle = 'rgba(255,190,100,.9)'; c.fillRect(0, h * .72, w, 8); for (let s = 0; s < 3; s++) { c.fillStyle = 'rgba(30,14,6,.9)'; c.fillRect(0, 30 + s * 56, w, 6); for (let i = 0; i < 26; i++) { const bh2 = 22 + q() * 24; c.fillStyle = `hsla(${q() < .5 ? 30 + q() * 20 : 170 + q() * 40},80%,${45 + q() * 25}%,.85)`; c.fillRect(8 + i * 19, 30 + s * 56 - bh2, 10 + q() * 4, bh2); } }
      for (let i = 0; i < 5; i++) { const x = 60 + i * 95; const g2 = c.createRadialGradient(x, h * .55, 0, x, h * .55, 70); g2.addColorStop(0, 'rgba(255,170,70,.55)'); g2.addColorStop(1, 'rgba(255,170,70,0)'); c.fillStyle = g2; c.fillRect(x - 70, h * .55 - 70, 140, 140); }
      c.fillStyle = 'rgba(10,5,2,.88)'; for (let i = 0; i < 4; i++) { const x = 90 + i * 110; c.beginPath(); c.arc(x, h * .78, 22, 0, 7); c.fill(); c.fillRect(x - 17, h * .78 + 18, 34, 60); } }, { w: 512, h: 256, wrap: false });
    const im = new B.StandardMaterial('inter', S); im.diffuseColor = B.Color3.Black(); im.specularColor = B.Color3.Black(); im.emissiveTexture = inter; im.disableLighting = true;
    const winY = 2.1 + .2; this.plane(L, 'storeGlass', 5.4, 2.6, im, x0 - 1.4, winY + .1, zf - 0.04, 0);
    this.box(L, 'frT', 5.7, 0.14, 0.18, M.blackMetal, x0 - 1.4, winY + 1.45, zf - 0.08); this.box(L, 'frB', 5.7, 0.4, 0.18, M.blackMetal, x0 - 1.4, winY - 1.25, zf - 0.08);
    for (let i = 0; i <= 3; i++) this.box(L, 'mul', 0.1, 2.7, 0.14, M.blackMetal, x0 - 4.1 + i * 1.8, winY + .1, zf - 0.08);
    this.box(L, 'doorF', 1.5, 2.7, 0.2, M.blackMetal, x0 + 3.0, 1.55, zf - .06); this.box(L, 'doorG', 1.1, 2.3, 0.1, this.emat('#6a3a1a'), x0 + 3.0, 1.5, zf - .17);
    // striped awning with emissive trim
    const awn = A.canvasTex(S, 256, (c, w, h) => { for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#1a1d26' : '#b21d4a'; c.fillRect(i * w / 12, 0, w / 12, h); } }, { w: 256, h: 64, wrap: false });
    const am = new B.StandardMaterial('awn', S); am.diffuseTexture = awn; am.emissiveColor = new B.Color3(.18, .08, .1); am.specularColor = B.Color3.Black();
    const aw = this.box(L, 'awning', 7.6, 0.12, 1.5, am, x0, 4.0, zf - 0.8); aw.rotation.x = -0.28; this.emissive(L, 'awnTrim', 7.7, 0.07, 0.07, MAGENTA, x0, 3.78, zf - 1.5);
    // neon signs: wall sign + perpendicular hanging sign
    const nt = A.neonTexture(S, 'LOW TIDE', CYAN, { w: 512, h: 128, size: 78 }); const ns = A.signMat(S, 'nsBar', nt);
    this.plane(L, 'barSign', 4.6, 1.15, ns, x0 - 1.0, 5.2, zf - 0.08, 0).metadata = { dynamic: true };
    const nt2 = A.neonTexture(S, 'BAR', MAGENTA, { w: 256, h: 128, size: 80, frame: true }); const ns2 = A.signMat(S, 'nsBar2', nt2);
    const hs = this.plane(L, 'hang', 1.5, .75, ns2, x0 + 3.7, 4.7, zf - 1.1, Math.PI / 2); hs.metadata = { dynamic: true }; const hs2 = this.plane(L, 'hang2', 1.5, .75, ns2, x0 + 3.7, 4.7, zf - 1.1, -Math.PI / 2); hs2.metadata = { dynamic: true };
    this.box(L, 'bracket', 0.07, 0.07, 1.2, M.blackMetal, x0 + 3.7, 5.2, zf - 0.55);
    // second floor: warm windows
    const wm = M.windowsFor(91, 4, 2, .8, WARM); const wp = B.MeshBuilder.CreatePlane('barWins', { width: bw - 1, height: 3.7 }, S); wp.position.set(x0, 6.4, zf - 0.04); wp.rotation.y = 0; wp.material = wm; L.push(wp);
    for (let i = 0; i < 4; i++) this.box(L, 'sill', 1.2, 0.1, 0.3, M.concrete, x0 - 3.6 + i * 2.4, 5.0, zf - 0.17);
    // roof: AC, vents, water tank, antenna
    this.box(L, 'ac1', 1.8, 0.9, 1.2, M.steel, x0 - 2.2, bh + 1.4, cz); this.cyl(L, 'vent', 0.7, 0.7, 1.8, M.steel, x0 + 1.6, bh + 1.7, cz - 1, 10); this.cyl(L, 'tank', 2.1, 2.1, 2.2, M.wood, x0 + 2.4, bh + 2.0, cz + 2, 14); this.cyl(L, 'antenna', 0.05, 0.05, 3.2, M.steel, x0 - 3.6, bh + 2.2, cz + 2.4, 6);
    // pipe + side wall detail
    this.cyl(L, 'pipe', 0.18, 0.18, bh, M.steel, x0 + bw / 2 - 0.3, bh / 2 + .2, zf - 0.25, 8);
    // terrace: bistro tables, stools, string lights, planter
    for (let i = 0; i < 2; i++) { const tx = x0 - 3.2 + i * 2.8; this.cyl(L, 'tbl', 0.9, 0.9, 0.05, M.blackMetal, tx, 1.0, zf - 1.7, 14); this.cyl(L, 'tblL', 0.06, 0.06, 0.8, M.blackMetal, tx, 0.62, zf - 1.7, 6); for (const dx of [-0.7, 0.7]) this.cyl(L, 'stool', 0.4, 0.35, 0.55, this.coloured('#7a1d3a', .1, .7), tx + dx, 0.5, zf - 1.7, 10); }
    for (let i = 0; i < 9; i++) { const sx = x0 - 4.6 + i * 1.15; const m = this.emissive(L, 'bulb', 0.13, 0.13, 0.13, '#ffd9a0', sx, 3.5 - Math.sin(i / 8 * Math.PI) * 0.3 + 0.1, zf - 2.1); }
    this.cyl(L, 'strPoleA', 0.08, 0.08, 3.6, M.steel, x0 - 4.8, 1.9, zf - 2.1, 6); this.cyl(L, 'strPoleB', 0.08, 0.08, 3.6, M.steel, x0 + 4.8, 1.9, zf - 2.1, 6);
    this.box(L, 'planter', 1.6, 0.7, 0.6, M.concrete, x0 + 4.6, 0.55, zf - 0.8);
    const poolW = this.decal(L, this.poolWarm, 12, 7, x0 - 0.5, zf - 2.2, null, 0.216); const poolM = this.decal(L, this.poolCyan, 7, 4, x0 - 1, zf - 1, null, 0.217); poolM.visibility = .7;
    this.box(L, 'sideA', 0.4, 8.6, D - 1, M.concrete, x0 - W / 2 + 0.2, 4.4, z0 + D / 2 + .5); this.box(L, 'sideB', 0.4, 8.6, D - 1, M.concrete, x0 + W / 2 - 0.2, 4.4, z0 + D / 2 + .5);
    // tiny DJ/bar light show in the window: coloured moving blobs
    const blobs = [0, 1, 2].map(i => { const b = this.plane(L, 'blob', 0.9, 0.9, A.additiveMat(S, 'bl' + i, A.radialTex(S, ['rgba(255,60,200,A)', 'rgba(0,229,255,A)', 'rgba(182,255,60,A)'][i]), null), x0 - 3 + i * 1.5, winY, zf - 0.06, 0); b.metadata = { dynamic: true }; return b; });
    this.wash(L, x0 - 0.5, 4.4, zf - 0.2, 10, 8, 'rgba(255,150,70,A)', 0.8); this.wash(L, x0 - 0.8, 6.9, zf - 0.2, 7, 4, 'rgba(0,229,255,A)', 0.45);
    p.stages[1].meshes = this.mergeStatic(L, 'bar' + p.id); this.addToMirror(p.stages[1].meshes);
    // real light: warm spill (single cheap point light, only active with this stage)
    const pl = new B.PointLight('barLight' + p.id, new B.Vector3(x0 - 1, 3.2, zf - 2.2), S); pl.diffuse = C3(WARM); pl.intensity = 6; pl.range = 14; pl.setEnabled(false); p.barLight = pl;
    p.upd.push({ stage: 1, enabled: false, fn: t => { blobs.forEach((b, i) => { b.position.x = x0 - 3.2 + i * 1.6 + Math.sin(t * (1.4 + i * .5) + i) * 0.7; b.visibility = 0.55 + 0.4 * Math.sin(t * 3.1 + i * 2); }); pl.setEnabled(true); } });
    const old = p.setState.bind(p); p.setState = function (s, e) { old(s, e); pl.setEnabled(s === 1); };
  };

  // --- stage 2: club (+ equipment levels 0..3)
  K.buildClub = function (p) {
    const M = this.M, S = this.scene, L = [], x0 = p.ox, z0 = p.oz, W = p.W, D = p.D, tier = this.tier;
    this.ground(L, 'clubGround', W, D, M.paving, x0, 0.19, z0 + D / 2);
    const bw = W - 0.2, bh = 11.5, bd = 12, zf = z0 + 1.2, cz = zf + bd / 2;
    this.box(L, 'clubBody', bw, bh, bd, M.cladding, x0, bh / 2 + 0.2, cz); this.box(L, 'plinth', bw + .08, 1.5, bd + .08, M.concrete, x0, 0.95, cz);
    // vertical steel ribs + corner posts
    for (let i = 0; i <= 8; i++) this.box(L, 'rib', 0.16, bh - 1.2, 0.16, M.steel, x0 - bw / 2 + 0.3 + i * (bw - 0.6) / 8, bh / 2 + 0.8, zf - 0.1);
    for (const y of [4.6, 8.2]) this.box(L, 'band', bw + .1, 0.22, 0.26, M.steel, x0, y, zf - 0.08);
    // portal: dark recess with purple/cyan interior glow, half-open shutter, canopy
    const glow = A.canvasTex(S, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#2a0b4a'); g.addColorStop(.5, '#a64bff'); g.addColorStop(1, '#00b8d9'); c.fillStyle = g; c.fillRect(0, 0, w, h); const q = A.rng(3); for (let i = 0; i < 24; i++) { c.fillStyle = `rgba(0,0,0,${.15 + q() * .4})`; c.fillRect(q() * w, 0, 6 + q() * 20, h); } const rg = c.createRadialGradient(w * .5, h * .9, 0, w * .5, h * .9, h * .8); rg.addColorStop(0, 'rgba(255,255,255,.55)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = rg; c.fillRect(0, 0, w, h); }, { w: 256, h: 256, wrap: false });
    const gm = new B.StandardMaterial('portalGlow', S); gm.diffuseColor = B.Color3.Black(); gm.specularColor = B.Color3.Black(); gm.emissiveTexture = glow; gm.disableLighting = true;
    this.box(L, 'portalFrame', 5.0, 4.4, 0.5, M.blackMetal, x0, 2.4, zf - 0.2); this.plane(L, 'portal', 4.2, 3.6, gm, x0, 2.15, zf - 0.47, 0);
    const sh = this.box(L, 'shutter', 4.4, 1.2, 0.3, M.cladding, x0, 4.4, zf - 0.5); for (let i = 0; i < 5; i++) this.box(L, 'slat', 4.4, 0.05, 0.34, M.blackMetal, x0, 3.9 + i * 0.22, zf - 0.5);
    this.box(L, 'canopy', 7.4, 0.35, 3.0, M.blackMetal, x0, 5.2, zf - 1.8); this.emissive(L, 'canopyLed', 7.1, 0.06, 0.06, MAGENTA, x0, 5.0, zf - 3.25); this.emissive(L, 'canopyLedB', 7.1, 0.06, 0.06, CYAN, x0, 5.0, zf - 0.25);
    this.cyl(L, 'canopyPostA', 0.2, 0.2, 5, M.steel, x0 - 3.5, 2.7, zf - 3.2, 8); this.cyl(L, 'canopyPostB', 0.2, 0.2, 5, M.steel, x0 + 3.5, 2.7, zf - 3.2, 8);
    // tall name sign + big header sign
    const ntBig = A.neonTexture(S, 'NOX', ACID, { w: 512, h: 220, size: 170 }); const nsBig = A.signMat(S, 'nsClub', ntBig); this.plane(L, 'nox', 5.6, 2.4, nsBig, x0, 7.6, zf - 0.34, 0).metadata = { dynamic: true };
    const vert = A.canvasTex(S, 160, (c, w, h) => { c.fillStyle = '#06070b'; c.fillRect(0, 0, w, h); c.font = '900 92px Arial Black, Impact'; c.textAlign = 'center'; c.textBaseline = 'middle'; 'HALL'.split('').forEach((ch, i) => { c.shadowColor = MAGENTA; for (const b of [26, 14, 6]) { c.shadowBlur = b; c.fillStyle = MAGENTA; c.fillText(ch, w / 2, 54 + i * 104); } c.shadowBlur = 3; c.fillStyle = '#fff'; c.fillText(ch, w / 2, 54 + i * 104); }); }, { w: 160, h: 460, wrap: false });
    const vm = A.signMat(S, 'vert', vert);
    const vs = this.plane(L, 'vertSign', 1.1, 3.2, vm, x0 + W / 2 - 0.3, 8.2, zf - 1.0, 0); this.box(L, 'vertArm', 0.08, 0.08, 1.0, M.blackMetal, x0 + W / 2 - .3, 9.6, zf - 0.5);
    const vs2 = this.plane(L, 'vertSign2', 1.1, 3.2, vm, x0 + W / 2 - 0.3, 8.2, zf - 1.0, 0); vs.metadata = vs2.metadata = { dynamic: true };
    // upper facade: window slits (lit purple/cyan) + roof clutter
    const sl = A.canvasTex(S, 256, (c, w, h) => { c.fillStyle = '#05060a'; c.fillRect(0, 0, w, h); const q = A.rng(12); for (let i = 0; i < 6; i++) { c.fillStyle = q() < .5 ? '#7a3cff' : '#00c8e8'; c.fillRect(i * 41 + 8, 10, 26, 34); } }, { w: 256, h: 64, wrap: false });
    const slm = new B.StandardMaterial('slits', S); slm.diffuseColor = B.Color3.Black(); slm.specularColor = B.Color3.Black(); slm.emissiveTexture = sl; slm.disableLighting = true; this.plane(L, 'slits', bw - 1.2, 1.5, slm, x0, 10.2, zf - 0.07, 0);
    this.box(L, 'roofRim', bw + .1, 0.7, bd + .1, M.cladding, x0, bh + 0.55, cz); this.emissive(L, 'rimLed', bw + .15, 0.06, 0.06, PURPLE, x0, bh + 0.95, zf - 0.07);
    for (let i = 0; i < 3; i++) this.box(L, 'hvac', 2.4, 1.2, 1.6, M.steel, x0 - 3 + i * 3, bh + 1.4, cz + 1 + i * 0.4); this.cyl(L, 'stack', 0.7, 0.7, 2.4, M.steel, x0 + 2, bh + 2, cz - 2, 10); this.cyl(L, 'mast', 0.06, 0.06, 4, M.steel, x0 - 4.4, bh + 3, cz + 3, 6); const ac = this.emissive(L, 'aircraftLamp', 0.2, 0.2, 0.2, '#ff2a2a', x0 - 4.4, bh + 5.1, cz + 3); ac.metadata = { dynamic: true };
    // velvet rope queue lane (always part of the club)
    for (let i = 0; i < 6; i++) { const qx = x0 - 4.8 + i * 1.9, qz = zf - 4.3; this.cyl(L, 'stan', 0.07, 0.1, 1.0, this.coloured('#c8a24a', .9, .3), qx, 0.72, qz, 8); this.cyl(L, 'stanTop', 0.14, 0.14, 0.08, this.coloured('#c8a24a', .9, .3), qx, 1.24, qz, 8); if (i < 5) { const rope = this.cyl(L, 'rope', 0.05, 0.05, 1.9, this.coloured('#7a0f3a', .0, .6), qx + .95, 1.02, qz, 6, 0, Math.PI / 2); } }
    this.box(L, 'sideA', 0.4, 12, D - 1, M.concrete, x0 - W / 2 + 0.1, 6.1, z0 + D / 2 + .5); this.box(L, 'sideB', 0.4, 12, D - 1, M.concrete, x0 + W / 2 - 0.1, 6.1, z0 + D / 2 + .5);
    const pPurple = this.decal(L, this.poolPurple, 11, 8, x0, zf - 3.2, null, 0.216); pPurple.metadata = { dynamic: true }; const pCyan = this.decal(L, this.poolCyan, 7, 5, x0 - 3.5, zf - 2.2, null, 0.217); pCyan.metadata = { dynamic: true };
    this.wash(L, x0, 6.0, zf - 0.55, 11, 11, 'rgba(150,70,255,A)', 0.95); this.wash(L, x0 - 3.5, 3.4, zf - 0.55, 5, 6, 'rgba(0,229,255,A)', 0.7); this.wash(L, x0 + 3.5, 8.8, zf - 0.55, 5, 5, 'rgba(255,43,214,A)', 0.6);
    p.stages[2].meshes = this.mergeStatic(L, 'club' + p.id); this.addToMirror(p.stages[2].meshes);
    const pl = new B.PointLight('clubLight' + p.id, new B.Vector3(x0, 3.4, zf - 3.4), S); pl.diffuse = C3('#b46bff'); pl.intensity = 9; pl.range = 16; pl.setEnabled(false);
    const aircraft = ac;
    p.upd.push({ stage: 2, enabled: false, fn: t => { pPurple.visibility = 0.75 + 0.25 * Math.sin(t * 2.2); pCyan.visibility = 0.6 + 0.4 * Math.sin(t * 3.7 + 1); aircraft.visibility = Math.sin(t * 3) > 0.2 ? 1 : 0.1; pl.diffuse = B.Color3.FromHSV((t * 30) % 360, 0.65, 1); } });

    // ---- equipment levels (the same anchor, visible upgrades) ----
    const mkEq = (lvl, fn) => { const E = []; fn(E); const merged = this.mergeStatic(E, 'eq' + lvl + p.id); merged.forEach(m => m.setEnabled(false)); p.equip[lvl] = merged; this.addToMirror(merged); };
    // L1: LED wall screen above canopy + side speaker stacks
    let ledCtx = null, ledTex = null;
    mkEq(1, E => {
      ledTex = new B.DynamicTexture('led', { width: 256, height: 96 }, S, false); ledCtx = ledTex.getContext(); const lm = new B.StandardMaterial('ledM', S); lm.diffuseColor = B.Color3.Black(); lm.specularColor = B.Color3.Black(); lm.emissiveTexture = ledTex; lm.disableLighting = true;
      const scr = this.plane(E, 'led', 5.4, 2.0, lm, x0 - 0, 9.9, zf - 0.4, 0); scr.metadata = { dynamic: true }; this.box(E, 'ledFrame', 5.7, 2.3, 0.18, M.blackMetal, x0, 9.9, zf - 0.28);
      for (const sx of [-1, 1]) { this.box(E, 'spkBox', 0.8, 1.4, 0.7, M.rubber, x0 + sx * 4.3, 0.9 + 0.7, zf - 1.4); this.box(E, 'spkBox2', 0.8, 1.0, 0.7, M.rubber, x0 + sx * 4.3, 2.9, zf - 1.4); for (const yy of [1.7, 2.9]) this.cyl(E, 'cone', 0.5, 0.5, 0.06, M.blackMetal, x0 + sx * 4.3, yy, zf - 1.77, 14, Math.PI / 2); }
    });
    // L2: sub-bass boxes, VIP booth sofa corner behind rope, extra neon tubes along facade
    mkEq(2, E => {
      for (const sx of [-1, 1]) this.box(E, 'sub', 1.0, 0.9, 0.9, M.rubber, x0 + sx * 3.0, 0.65 + 0.2, zf - 1.0);
      this.box(E, 'vipRug', 2.6, 0.04, 2.2, this.emat('#3a0f55'), x0 - 3.7, 0.22, zf - 5.6); this.box(E, 'vipSofa', 2.2, 0.5, 0.8, this.coloured('#55124e', .0, .5), x0 - 3.7, 0.5, zf - 6.2); this.box(E, 'vipBack', 2.2, 0.6, 0.2, this.coloured('#55124e', .0, .5), x0 - 3.7, 0.9, zf - 6.55);
      for (let i = 0; i < 4; i++) this.emissive(E, 'tube', 0.07, 4.2, 0.07, i % 2 ? CYAN : MAGENTA, x0 - bw / 2 + 0.55 + i * 0.4, 5.0 - .2, zf - 0.3);
    });
    // L3: roof truss + moving-head beams + laser fans
    const beams = [];
    mkEq(3, E => {
      this.box(E, 'truss', 7.4, 0.3, 0.3, M.steel, x0, bh + 3.2, zf - 0.3); this.box(E, 'truss2', 7.4, 0.3, 0.3, M.steel, x0, bh + 2.5, zf - 0.3); for (const sx of [-1, 1]) this.box(E, 'trussV', 0.3, 1.0, 0.3, M.steel, x0 + sx * 3.5, bh + 2.9, zf - 0.3);
      for (let i = 0; i < 6; i++) this.box(E, 'head', 0.4, 0.5, 0.4, M.blackMetal, x0 - 3.1 + i * 1.24, bh + 2.2, zf - 0.3);
    });
    const nb = tier.beams; for (let i = 0; i < nb; i++) { const col = ['rgba(166,75,255,A)', 'rgba(0,229,255,A)', 'rgba(255,43,214,A)', 'rgba(182,255,60,A)'][i % 4]; const bt = A.canvasTex(S, 64, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, col.replace('A', '0.0')); g.addColorStop(.08, col.replace('A', '0.65')); g.addColorStop(1, col.replace('A', '0')); c.fillStyle = g; c.fillRect(0, 0, w, h); }, { alpha: true, wrap: false, mip: false });
      const cone = B.MeshBuilder.CreateCylinder('beam', { diameterTop: 0.06, diameterBottom: 1.6, height: 15, tessellation: 10, cap: B.Mesh.NO_CAP }, S); cone.setPivotPoint(new B.Vector3(0, -7.5, 0)); cone.position.set(x0 - 3.1 + i * (6.2 / Math.max(1, nb - 1)), bh + 2.2, zf - 0.3); cone.material = A.additiveMat(S, 'bm' + i, bt, '#707070'); cone.isPickable = false; cone.setEnabled(false); cone.metadata = { dynamic: true }; beams.push(cone); p.equip[3].push(cone); }
    p.upd.push({ stage: 2, eq: 3, enabled: false, fn: t => beams.forEach((b, i) => { b.rotation.z = Math.sin(t * 0.9 + i * 1.3) * 0.55; b.rotation.x = -0.75 + Math.cos(t * 0.7 + i) * 0.3; }) });
    // LED animation (equalizer bars), ~8 fps
    let lastLed = -1; p.upd.push({ stage: 2, eq: 1, enabled: false, fn: t => { const k = Math.floor(t * 8); if (k === lastLed || !ledCtx) return; lastLed = k; const c = ledCtx; c.fillStyle = '#05060a'; c.fillRect(0, 0, 256, 96); const q = A.rng(k + 5); for (let i = 0; i < 32; i++) { const h = 8 + q() * 78 * (0.5 + 0.5 * Math.sin(k * .6 + i * .4)); const g = c.createLinearGradient(0, 96 - h, 0, 96); g.addColorStop(0, '#ff2bd6'); g.addColorStop(1, '#00e5ff'); c.fillStyle = g; c.fillRect(i * 8 + 1, 96 - h, 6, h); } c.fillStyle = '#fff'; c.font = '900 22px Arial Black'; c.textAlign = 'center'; c.fillText('OWN THE NIGHT.', 128, 34); ledTex.update(true); } });
    p.clubLight = pl; const old = p.setState.bind(p); p.setState = function (s, e) { old(s, e); pl.setEnabled(s === 2); };
    // reuse our own GLB speakers (PA212 + 118 sub) at equipment L1/L2 when available
    p.attachOwnSpeakers = async function (url, hostScene) { try { const res = await B.SceneLoader.ImportMeshAsync('', '', url, hostScene); const root = res.meshes[0]; root.setEnabled(false); return res; } catch (e) { return null; } };
  };

  G.AH3D.WorldKit = WorldKit;
})(window);
