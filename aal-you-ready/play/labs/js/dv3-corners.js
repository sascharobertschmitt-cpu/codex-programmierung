/* AFTERHOURS District — the four corner fields (gate, duel, open-air stage, arcade) and the 12 field tiles (number + ownership ring). */
(function (G) {
  'use strict';
  const B = G.BABYLON, DV = G.DV3, h = DV._h, H = h.H, C3 = h.C3;

  function tileTexture(scene, f, label, num) {
    const t = new B.DynamicTexture('tile_' + f.id, { width: 256, height: 256 }, scene, true), c = t.getContext(), col = DV.KIND_COLOR[f.kind];
    c.clearRect(0, 0, 256, 256); const r = 26;
    c.beginPath(); c.moveTo(r, 8); c.lineTo(256 - r, 8); c.quadraticCurveTo(248, 8, 248, r); c.lineTo(248, 256 - r); c.quadraticCurveTo(248, 248, 256 - r, 248); c.lineTo(r, 248); c.quadraticCurveTo(8, 248, 8, 256 - r); c.lineTo(8, r); c.quadraticCurveTo(8, 8, r, 8); c.closePath();
    c.fillStyle = 'rgba(14,17,24,.6)'; c.fill(); c.lineWidth = 9; c.strokeStyle = col; c.shadowColor = col; c.shadowBlur = 16; c.stroke(); c.shadowBlur = 0;
    c.fillStyle = col; c.font = '700 96px system-ui,Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(num).padStart(2, '0'), 128, 100);
    c.fillStyle = '#eef2f8'; let fs = 34; c.font = '600 ' + fs + 'px system-ui,Arial'; while (c.measureText(label.toUpperCase()).width > 216 && fs > 16) { fs -= 2; c.font = '600 ' + fs + 'px system-ui,Arial'; } c.fillText(label.toUpperCase(), 128, 180); t.update(); t.hasAlpha = true; return t;
  }
  // flush pavement inlay: an opaque weathered stone plate with a bevelled frame, a thin painted colour line and flat painted number / label (no glow, no transparency); ?off=tiles restores the old floating glass card
  function inlayTexture(scene, f, label, num) {
    const t = new B.DynamicTexture('tile_' + f.id, { width: 256, height: 256 }, scene, true), c = t.getContext(), col = DV.KIND_COLOR[f.kind];
    c.fillStyle = '#6b665f'; c.fillRect(0, 0, 256, 256); // stone frame (light bevel top-left, dark bottom-right)
    c.fillStyle = '#8a847a'; c.fillRect(0, 0, 256, 7); c.fillRect(0, 0, 7, 256); c.fillStyle = '#3a3733'; c.fillRect(0, 249, 256, 7); c.fillRect(249, 0, 7, 256);
    const g = c.createLinearGradient(0, 0, 256, 256); g.addColorStop(0, '#2b2e36'); g.addColorStop(1, '#1f2229'); c.fillStyle = g; c.fillRect(16, 16, 224, 224); // dark slate field
    for (let i = 0; i < 520; i++) { const a = Math.random() * .08; c.fillStyle = 'rgba(' + (Math.random() < .5 ? '255,255,255' : '0,0,0') + ',' + a + ')'; c.fillRect(16 + Math.random() * 224, 16 + Math.random() * 224, 1 + Math.random() * 3, 1 + Math.random() * 2); }
    c.lineWidth = 4; c.strokeStyle = col; c.strokeRect(22, 22, 212, 212); c.lineWidth = 1.5; c.strokeStyle = 'rgba(0,0,0,.55)'; c.strokeRect(19, 19, 218, 218);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 100px system-ui,Arial'; const n = String(num).padStart(2, '0');
    c.lineWidth = 6; c.strokeStyle = 'rgba(0,0,0,.6)'; c.strokeText(n, 128, 96); c.fillStyle = col; c.fillText(n, 128, 96);
    let fs = 32; c.font = '700 ' + fs + 'px system-ui,Arial'; while (c.measureText(label.toUpperCase()).width > 190 && fs > 15) { fs -= 2; c.font = '700 ' + fs + 'px system-ui,Arial'; }
    c.fillStyle = '#e9e4da'; c.fillText(label.toUpperCase(), 128, 176); t.update(); return t;
  }
  function ringTexture(scene) { const t = new B.DynamicTexture('ownRing', { width: 128, height: 128 }, scene, true), c = t.getContext(); c.clearRect(0, 0, 128, 128); const g = c.createRadialGradient(64, 64, 34, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.55, 'rgba(255,255,255,.95)'); g.addColorStop(.8, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); t.update(); t.hasAlpha = true; return t; }

  async function buildCorners(scene, kit, world, shadow) {
    const pm = h.pm.bind(null, kit), emis = h.emis.bind(null, kit), met = pm('cmet', '#20242b', { metal: .8, rough: .35 }), conc = world.plazaMat;
    const tiles = {}, ring = ringTexture(scene);
    // ---- field tiles ----
    world.fields.forEach((f, i) => {
      const lab = f.kind === 'lot' ? DV.VENUES[f.venue].short : f.label;
      const m = B.MeshBuilder.CreateGround('tile_' + f.id, { width: 2.7, height: 2.7 }, scene), mat = new B.StandardMaterial('tileM_' + f.id, scene);
      let tx, y = .19; if (DV.FLAGS.on('tiles')) { tx = inlayTexture(scene, f, lab, i); mat.diffuseTexture = tx; mat.emissiveTexture = tx; mat.emissiveColor = C3(.62, .62, .62); mat.specularColor = C3(0, 0, 0); mat.zOffset = -3; y = .176; }
      else { tx = tileTexture(scene, f, lab, i); mat.diffuseTexture = tx; mat.opacityTexture = tx; mat.emissiveTexture = tx; mat.emissiveColor = C3(.9, .9, .9); mat.disableLighting = true; mat.specularColor = C3(0, 0, 0); mat.zOffset = -3; }
      m.material = mat; m.position.set(f.pos[0], y, f.pos[1]); m.rotation.y = Math.PI / 4; m.parent = world.root; m.metadata = { field: f.id };
      const rg = B.MeshBuilder.CreateGround('own_' + f.id, { width: 4.8, height: 4.8 }, scene), rm = new B.StandardMaterial('ownM_' + f.id, scene);
      rm.diffuseTexture = ring; rm.opacityTexture = ring; rm.emissiveColor = C3(1, 1, 1); rm.disableLighting = true; rm.alphaMode = B.Engine.ALPHA_ADD; rm.specularColor = C3(0, 0, 0); rm.zOffset = -4; rm.alpha = .6;
      rg.material = rm; rg.position.set(f.pos[0], .21, f.pos[1]); rg.parent = world.root; rg.setEnabled(false); rg.isPickable = false;
      tiles[f.id] = { mesh: m, ring: rg, setOwner: col => { if (!col) { rg.setEnabled(false); return; } rg.setEnabled(true); rm.emissiveColor = H(col); } };
      f.world = { x: f.pos[0], y: .15, z: f.pos[1] };
    });
    world.tiles = tiles;

    // ---- corner dressings (kit modules + procedural fittings), one merged build ----
    const b = kit.build('corners', n => kit.mats[n]);
    const post = (x, z, hh) => b.cyl(met, x, hh / 2 + .15, z, .2, .24, hh, 8);
    // Einlass gate (SW, path corner (-21.5,-11.5)): arch over the sidewalk, velvet rope, neon sign
    { const gx = -21.5, gz = -11.5, acc = '#c3ef79'; post(gx - 3.2, gz, 4.6); post(gx + 3.2, gz, 4.6); b.box(met, gx, 4.9, gz, 7.2, .5, .6);
      b.box(emis('gateN', acc, 1.2), gx, 4.62, gz - .32, 6.6, .08, .06);
      h.queue(b, kit, null, gx - 4.2, gz - 3.5, 3, 1.6);
      b.put('Prop_Bollard', gx - 3.2, .15, gz - 1.6, 0); b.put('Prop_Bollard', gx + 3.2, .15, gz - 1.6, 0); }
    // Duell (SE): raised square ring with ropes, away from the path
    { const rx = 37, rz = -18, s = 8; b.box(pm('ring', '#2a2f39', { rough: .8 }), rx, .5, rz, s, 1.0, s); b.box(pm('mat', '#8f1d2c', { rough: .9 }), rx, 1.03, rz, s - .4, .06, s - .4);
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.cyl(met, rx + dx * (s / 2 - .2), 2.1, rz + dz * (s / 2 - .2), .22, .22, 2.2, 8);
      for (const y of [1.6, 2.1, 2.6]) for (const [dx, dz, w, d] of [[0, -1, s - .4, .06], [0, 1, s - .4, .06], [-1, 0, .06, s - .4], [1, 0, .06, s - .4]]) b.box(pm('rope' + y, y === 2.1 ? '#dfe3ea' : '#e0314b', { rough: .6 }), rx + dx * (s / 2 - .2), y, rz + dz * (s / 2 - .2), w, .07, d);
      b.box(emis('duel', '#ff4d5e', .9), rx, 4.4, rz, .4, .4, .4); }
    // Open Air (NE): stage with truss, speaker towers, lights
    { const sx = 38, sz = 29, tr = pm('truss', '#7b808a', { metal: .9, rough: .35 }); b.box(pm('stage', '#262a33', { rough: .85 }), sx, .6, sz + 1.5, 11, 1.2, 6);
      for (const dx of [-5.2, 5.2]) b.cyl(tr, sx + dx, 3.6, sz + 3.8, .16, .16, 6.4, 6); b.box(tr, sx, 6.6, sz + 3.8, 10.6, .22, .22); b.box(tr, sx, 5.6, sz + 3.8, 10.6, .22, .22);
      for (let i = -4; i <= 4; i++) { b.cyl(pm('cans', '#15171b', {}), sx + i * 1.2, 6.2, sz + 3.5, .32, .36, .55, 10); b.box(emis('par' + (i & 1), i & 1 ? '#ffb347' : '#ff3d8a', 1.4), sx + i * 1.2, 5.9, sz + 3.5, .28, .04, .28); }
      for (const dx of [-5.6, 5.6]) for (let k = 0; k < 4; k++) b.box(pm('spkb', '#15171b', { rough: .8 }), sx + dx, 1.6 + k * 1.0, sz + 1.2, 1.5, .95, 1.2);
      b.box(pm('dj', '#3a3f4b', { rough: .6 }), sx, 1.7, sz + 1.2, 3.2, .9, 1.2); b.box(emis('djled', '#46e6ff', 1.2), sx, 2.18, sz + .58, 3.0, .05, .04); }
    // Spielhalle (NW): shipping container arcade with neon fascia
    { const ax = -27, az = 27, cm = pm('arc', '#2d6aa3', { metal: .5, rough: .55 }); b.box(cm, ax, 1.45, az, 8.4, 2.9, 3.0); b.box(pm('arcd', '#111318', {}), ax, 1.2, az - 1.52, 5.2, 2.0, .06); b.box(emis('arcw', '#6fb7ff', 1.0), ax, 1.2, az - 1.55, 4.6, 1.6, .03);
      for (let k = -3; k <= 3; k++) b.box(pm('arcr', '#1b4673', { metal: .5 }), ax + k * 1.2, 1.45, az - 1.52, .08, 2.8, .05);
      b.box(cm, ax + 1.5, 4.35, az, 6.0, 2.9, 3.0, 8); b.box(emis('arcf', '#6fb7ff', 1.3), ax, 3.0, az - 1.6, 8.0, .12, .06);
      for (let k = 0; k < 4; k++) b.box(pm('cab', ['#d65bff', '#b6ff3c', '#46e6ff', '#ffb347'][k], { rough: .4 }), ax - 2.4 + k * 1.6, 1.0, az - 2.4, .9, 1.6, .8); }
    world.cornerMeshes = b.emit(world.root, { shadow });
    world.cornerSigns = [];
    const sg = (name, txt, hex, x, y, z, w, hh, ry) => { const s = h.signPlane(scene, name, txt, hex, w, hh, { fs: 62 }); s.position.set(x, y, z); s.rotation.y = ry || 0; s.parent = world.root; world.cornerSigns.push(s); return s; };
    sg('sgGate', 'EINLASS', '#c3ef79', -21.5, 4.9, -11.5 - .36, 5.2, 0.85); sg('sgDuel', 'DUELL', '#ff4d5e', 37, 4.9, -18 - 4.2, 4.2, .85); // (placeholder positions refined below)
    sg('sgEvent', 'OPEN AIR', '#ffb347', 38, 8.0, 29 + 3.8, 6.0, 1.0); sg('sgArcade', 'SPIELHALLE', '#6fb7ff', -27, 3.7, 27 - 1.62, 6.6, .8);
    return world;
  }
  DV.buildCorners = buildCorners;
})(window);
