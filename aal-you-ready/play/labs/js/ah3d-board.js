/* AFTERHOURS 3D board view. Renders a game-state snapshot on the 64-field route; owns NO rules.
 * Visual replacement point: ParcelVisualProvider (placeholder boxes by default; swap in GLB/WorldKit providers without touching logic). */
(function (G) {
  'use strict';
  const B = G.BABYLON, A = G.AH3D, L = A.Board, C3 = h => B.Color3.FromHexString(h);
  const KIND_COLOR = { start: '#b6ff3c', property: '#3a4160', activity: '#ffb45a', slf: '#7ad7ff', event: '#ff2bd6', minigame: '#a64bff', battle: '#ff3b3b' };
  const PLAYER_COLORS = ['#00e5ff', '#ff2bd6', '#b6ff3c', '#ffb45a', '#a64bff', '#7ad7ff', '#ff6a6a', '#ffffff'];
  // Provider contract: create(field, scene, ctx) -> { setStage(stage, equip), setOwner(hex|null), dispose() }
  const PlaceholderProvider = {
    name: 'placeholder-boxes',
    create(field, scene, ctx) {
      const root = new B.TransformNode('parcel_' + field.id, scene); root.position.set(field.x + field.outward[0] * 8, 0, field.z + field.outward[1] * 8);
      const body = B.MeshBuilder.CreateBox('pb_' + field.id, { width: 7, height: 1, depth: 7 }, scene); body.parent = root; body.material = ctx.mats.body;
      const roof = B.MeshBuilder.CreateBox('pr_' + field.id, { width: 7.1, height: 0.25, depth: 7.1 }, scene); roof.parent = root; const rm = new B.StandardMaterial('rm' + field.id, scene); rm.diffuseColor = B.Color3.Black(); rm.specularColor = B.Color3.Black(); rm.disableLighting = true; roof.material = rm;
      const pillar = B.MeshBuilder.CreateCylinder('po_' + field.id, { diameter: 0.5, height: 5 }, scene); pillar.parent = root; pillar.position.y = 2.5; const pm = new B.StandardMaterial('pm' + field.id, scene); pm.disableLighting = true; pillar.material = pm; pillar.setEnabled(false);
      const H = [0.4, 4, 8];
      return { root, body, setStage(s, e) { body.scaling.y = H[s]; body.position.y = H[s] / 2; roof.position.y = H[s] + 0.12; rm.emissiveColor = C3(['#2a2f45', '#ffb45a', '#a64bff'][s]); this.stage = s; this.equip = e || 0; }, setOwner(hex) { pillar.setEnabled(!!hex); if (hex) { pm.emissiveColor = C3(hex); pm.diffuseColor = B.Color3.Black(); } this.owner = hex; }, dispose() { root.getChildMeshes().forEach(m => m.dispose()); root.dispose(); } };
    }
  };
  function BoardView(scene, opts) {
    opts = opts || {}; this.scene = scene; this.provider = opts.provider || PlaceholderProvider; this.players = {}; this.pads = {}; this.parcels = {}; this.tokens = {}; this.snap = { tokens: {}, props: {} }; this.queue = []; this.speed = opts.speed || 4.5; this.colors = {};
    const mats = { body: new B.StandardMaterial('bodyM', scene) }; mats.body.diffuseColor = C3('#242838'); mats.body.specularColor = B.Color3.Black(); this.mats = mats;
    const ground = B.MeshBuilder.CreateGround('boardGround', { width: (L.COLS + 8) * L.STEP, height: (L.ROWS + 8) * L.STEP }, scene); const gm = new B.StandardMaterial('gm', scene); gm.diffuseColor = C3('#0c0e18'); gm.specularColor = B.Color3.Black(); ground.material = gm; ground.position.y = -0.02;
    const tpl = {}; for (const [k, c] of Object.entries(KIND_COLOR)) { const m = B.MeshBuilder.CreateBox('pad_' + k, { width: 3.6, height: 0.16, depth: 3.6 }, scene); const mt = new B.StandardMaterial('padM' + k, scene); mt.diffuseColor = C3(c).scale(0.25); mt.emissiveColor = C3(c).scale(k === 'property' ? 0.45 : 0.9); mt.specularColor = B.Color3.Black(); m.material = mt; m.setEnabled(false); tpl[k] = m; }
    for (const f of L.FIELDS) { const i = tpl[f.kind].createInstance('pad_' + f.id); i.position.set(f.x, 0.08, f.z); i.freezeWorldMatrix(); this.pads[f.id] = i; if (f.parcel) { const pv = this.provider.create(f, scene, { mats }); pv.setStage(0, 0); pv.setOwner(null); this.parcels[f.id] = pv; } }
    this.districtMarkers = L.DISTRICTS.map((d, k) => { const c = [[0, -(L.ROWS + 5) * L.STEP / 2], [(L.COLS + 5) * L.STEP / 2, 0], [0, (L.ROWS + 5) * L.STEP / 2], [-(L.COLS + 5) * L.STEP / 2, 0]][k]; const m = B.MeshBuilder.CreateCylinder('lm_' + d.id, { diameterTop: 1.2, diameterBottom: 2, height: 22 }, scene); m.position.set(c[0], 11, c[1]); const mt = new B.StandardMaterial('lmM' + k, scene); mt.emissiveColor = C3(d.hue); mt.diffuseColor = B.Color3.Black(); mt.disableLighting = true; m.material = mt; return m; });
  }
  BoardView.prototype.fieldPos = function (fid, slot, n) { const f = L.BY_ID[fid], a = n > 1 ? (slot / n) * Math.PI * 2 : 0, r = n > 1 ? 0.9 : 0; return new B.Vector3(f.x + Math.cos(a) * r, 0.16, f.z + Math.sin(a) * r); };
  BoardView.prototype.addPlayer = function (id, avatar, color) { this.players[id] = avatar; this.colors[id] = color || PLAYER_COLORS[Object.keys(this.players).length - 1]; avatar.root.setEnabled(true); };
  // apply a snapshot: ownership/stage immediately, tokens animate along the route (never teleport across fields)
  BoardView.prototype.apply = function (snap) {
    L.describe(snap); // validates ids and ownership
    for (const [fid, pv] of Object.entries(this.parcels)) { const p = (snap.props || {})[fid]; pv.setStage(p ? p.stage : 0, p ? p.equip : 0); pv.setOwner(p && this.colors[p.owner] ? this.colors[p.owner] : null); }
    for (const [pid, fid] of Object.entries(snap.tokens || {})) {
      const t = this.tokens[pid] = this.tokens[pid] || { field: null, route: [], pos: null, yaw: 0 }, av = this.players[pid]; if (!av) continue;
      if (t.field === null) { t.field = fid; t.target = fid; t.pos = this.fieldPos(fid, 0, 1); av.setPosition(t.pos.x, t.pos.y, t.pos.z); av.play('Idle'); continue; }
      if (t.target !== fid) { t.route = t.route.concat(L.path(t.target, fid)); t.target = fid; }
    }
    this.snap = JSON.parse(JSON.stringify(snap));
  };
  BoardView.prototype.busy = function () { return Object.values(this.tokens).some(t => t.route.length > 0); };
  BoardView.prototype.update = function (dt) {
    for (const [pid, t] of Object.entries(this.tokens)) { const av = this.players[pid]; if (!av || !t.pos) continue;
      if (t.route.length) { const nf = t.route[0], tp = this.fieldPos(nf, 0, 1), d = tp.subtract(t.pos), len = d.length(), step = this.speed * dt;
        if (len <= step) { t.pos.copyFrom(tp); t.field = nf; t.route.shift(); } else { d.scaleInPlace(1 / len); t.pos.addInPlace(d.scale(step)); const want = Math.atan2(d.x, d.z); let diff = ((want - t.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; t.yaw += diff * Math.min(1, dt * 9); }
        av.play(this.speed > 6 ? 'Run' : 'Walk'); if (av.current) av.current.speedRatio = 1.35; }
      else av.play('Idle');
      av.setPosition(t.pos.x, t.pos.y, t.pos.z); av.face(t.yaw); }
  };
  // what the 3D view currently shows, in the same shape as Board.describe() — used by the 2D/3D parity check
  BoardView.prototype.describeView = function () { const tokens = {}; for (const [pid, t] of Object.entries(this.tokens)) if (!t.route.length) tokens[pid] = t.field; const props = {}; for (const [fid, pv] of Object.entries(this.parcels)) { const owner = Object.keys(this.colors).find(k => this.colors[k] === pv.owner); if (owner || pv.stage > 0) props[fid] = { owner: owner || null, stage: pv.stage, equip: pv.equip || 0 }; } return L.describe({ tokens, props }); };
  BoardView.prototype.dispose = function () { Object.values(this.parcels).forEach(p => p.dispose()); };
  G.AH3D.BoardView = BoardView; G.AH3D.PlaceholderParcelProvider = PlaceholderProvider; G.AH3D.PLAYER_COLORS = PLAYER_COLORS;
})(window);
