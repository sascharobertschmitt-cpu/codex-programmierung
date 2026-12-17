/* AFTERHOURS District — lot controller: builds stage 0/1/2 + equipment groups once per lot, then only toggles visibility.
 * A lot keeps one anchor/collider footprint across all stages; signs, beams, owner flag and light pool are state-driven. */
(function (G) {
  'use strict';
  const B = G.BABYLON, DV = G.DV3, h = DV._h, V = DV.VENUES, H = h.H, C3 = h.C3;
  const SIGN = { // [x,y,z offset from front line, width, height, onRoof]
    club: [0, 11.55, 2.0, 7.2, 1.7], hall: [0, 7.0, -.05, 6.4, 1.2], tower: [0, 3.85, -.12, 3.4, .8], factory: [-2, 9.9, -.05, 6.2, 1.2],
    loft: [0, 9.8, -.05, 5.4, 1.0], after: [0, 6.9, -.05, 6.6, 1.1], market: [0, 6.95, -.05, 6.8, 1.1], depot: [0, 6.9, -.05, 5.8, 1.1]
  };
  let sharedBeamTex = null;
  function beamTexture(scene) { if (sharedBeamTex) return sharedBeamTex; const t = new B.DynamicTexture('beamTex', { width: 8, height: 128 }, scene, false), c = t.getContext(); const g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(255,255,255,0.0)'); g.addColorStop(.25, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0.0)'); c.fillStyle = g; c.fillRect(0, 0, 8, 128); t.update(); t.hasAlpha = true; return (sharedBeamTex = t); }
  function poolTexture(scene) { const t = new B.DynamicTexture('poolTex', { width: 128, height: 128 }, scene, true), c = t.getContext(), g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(.5, 'rgba(255,255,255,0.28)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); t.update(); t.hasAlpha = true; return t; }

  async function buildLots(scene, kit, world, shadow) {
    const lots = {}, pool = poolTexture(scene), t0 = performance.now();
    for (const f of world.fields) {
      if (f.kind !== 'lot') continue;
      const v = V[f.venue], root = new B.TransformNode('lot_' + f.id, scene), L = f.lot;
      root.parent = world.root;
      if (L.yaw === 0) root.position.set(L.c, 0, L.front + v.D / 2); else root.position.set(L.front + v.D / 2, 0, L.c);
      root.rotation.y = L.yaw * Math.PI / 180;
      const S = h.styleFor(kit, f.venue), lot = { id: f.id, key: f.venue, v, root, S, groups: {}, state: { stage: -1, equip: -1, owner: null }, beams: [] };
      lot.groups.s0 = h.buildPlot(kit, f.venue, S, +f.id.slice(1) + 3); lot.groups.s1 = DV.build.bar(kit, f.venue, S); lot.groups.s2 = DV.build.club(kit, f.venue, S);
      lot.groups.e1 = DV.build.equip(kit, f.venue, S, 1); lot.groups.e2 = DV.build.equip(kit, f.venue, S, 2); lot.groups.e3 = DV.build.equip(kit, f.venue, S, 3);
      // rollout lots: flat decals, glows and tiny foliage cast no readable shadow, so keep them out of the shadow pass
      const NOCAST = DV.REF && DV.REF[f.venue] && DV.REF[f.venue].lightShadows ? /Glow|Pool|Wash|Cone|Decal|Puddle|Crowd|Bulb|Interior|Glass|Asphalt/i : null;
      for (const k in lot.groups) lot.groups[k].forEach(m => { m.parent = root; const bb = NOCAST && m.getBoundingInfo && m.getBoundingInfo().boundingBox; if (shadow && !/ground/.test(m.name) && !(NOCAST && (NOCAST.test(m.name.split('/')[1] || '') || (bb && bb.maximum.y - bb.minimum.y < .25)))) shadow.addShadowCaster(m); /* rollout lots: flat ground and light cards cast nothing useful */ m.setEnabled(false); });
      // signs
      const FX = (DV.REF && DV.REF[f.venue] && DV.REF[f.venue].fx) || {}, RS = DV.REF && DV.REF[f.venue] && DV.REF[f.venue].sign, sp = (RS && RS.club) || SIGN[v.arch], E = h.edges(v);
      lot.signBar = h.signPlane(scene, 'signBar_' + f.id, v.name, v.accent, (RS && RS.bar && RS.bar[3]) || Math.min(v.W - 5, 5.2), (RS && RS.bar && RS.bar[4]) || .85, { fs: 54 }); lot.signBar.parent = root; lot.signBar.position.set(-v.W / 2 + (v.W - 4 > 10 ? 5 : 2) + Math.min(v.W - 4, 10) / 2 - 0, 3.65, E.z0 - .12); if (RS && RS.bar) lot.signBar.position.set(RS.bar[0], RS.bar[1], E.z0 + RS.bar[2]); lot.signBar.setEnabled(false);
      if (v.W < 12 && !(RS && RS.bar)) lot.signBar.position.x = -v.W / 2 + Math.min(v.W - 4, 10) / 2;
      lot.sign = h.signPlane(scene, 'sign_' + f.id, v.name, v.accent, sp[3], sp[4], { fs: sp[4] > 1.3 ? 70 : 58 }); lot.sign.parent = root; lot.sign.position.set(sp[0], sp[1], E.z0 + sp[2]); lot.sign.setEnabled(false);
      if (RS && RS.side) { const [sx, sy, sz, sw, sh] = RS.side; lot.signSide = h.signPlane(scene, 'signSide_' + f.id, v.name, v.accent, sw, sh, { fs: 58 }); lot.signSide.parent = root; lot.signSide.position.set(sx, sy, E.z0 + sz); lot.signSide.rotation.z = Math.PI / 2; lot.signSide.setEnabled(false); } // vertical blade sign
      lot.board = h.plotBoard(scene, f.venue, DV3State.LOTS[f.id].plot); lot.board.parent = root;
      // owner flag
      const pole = B.MeshBuilder.CreateCylinder('pole_' + f.id, { diameter: .1, height: 5.2, tessellation: 6 }, scene); pole.parent = root; pole.position.set(v.W / 2 + .8, 2.6, E.z0 - 1.6); pole.material = kit.procMetal; pole.useVertexColors = false; pole.isPickable = false;
      const flag = B.MeshBuilder.CreatePlane('flag_' + f.id, { width: 1.7, height: 1.0, sideOrientation: B.Mesh.DOUBLESIDE }, scene); flag.parent = root; flag.position.set(v.W / 2 + .8 + .9, 4.6, E.z0 - 1.6);
      const fm = new B.StandardMaterial('flagM_' + f.id, scene); fm.disableLighting = true; fm.emissiveColor = C3(.8, .8, .8); fm.specularColor = C3(0, 0, 0); flag.material = fm; flag.isPickable = false; lot.flag = flag; lot.pole = pole;
      // entrance light pool
      const lp = B.MeshBuilder.CreateGround('pool_' + f.id, { width: 11, height: 7 }, scene); lp.parent = root; lp.position.set(0, .06, E.z0 - 3); const pmx = new B.StandardMaterial('poolM_' + f.id, scene);
      pmx.diffuseTexture = pool; pmx.opacityTexture = pool; pmx.emissiveColor = H(v.accent); pmx.disableLighting = true; pmx.specularColor = C3(0, 0, 0); pmx.alphaMode = B.Engine.ALPHA_ADD; pmx.alpha = .0; lp.material = pmx; lp.isPickable = false; lot.pool = lp;
      // beams (equipment 2/3)
      const bm = new B.StandardMaterial('beamM_' + f.id, scene); bm.emissiveColor = H(v.accent); bm.disableLighting = true; bm.opacityTexture = beamTexture(scene); bm.backFaceCulling = false; bm.alphaMode = B.Engine.ALPHA_ADD; bm.alpha = FX.beam != null ? FX.beam : .15; bm.specularColor = C3(0, 0, 0);
      const top = v.floors * 3 + (v.arch === 'factory' || v.arch === 'depot' ? 0 : 0);
      for (let i = 0; i < 3; i++) { const c = B.MeshBuilder.CreateCylinder('beam_' + f.id + i, { diameterTop: 1.6, diameterBottom: .08, height: 20, tessellation: 12, cap: B.Mesh.NO_CAP }, scene); c.material = bm; c.parent = root; c.isPickable = false; c.position.set((i - 1) * 2.2, top + 1.0 + 10, E.z0 + 1.2); c.rotation.x = Math.PI; c.metadata = { i }; c.setEnabled(false); lot.beams.push(c); }
      const lm = new B.StandardMaterial('laserM_' + f.id, scene); lm.emissiveColor = H(v.accent).scale(1.0).add(new B.Color3(.35, .35, .35)); lm.disableLighting = true; lm.alphaMode = B.Engine.ALPHA_ADD; lm.alpha = FX.laser != null ? FX.laser : .3; lot.lasers = [];
      for (let i = 0; i < 2; i++) { const c = B.MeshBuilder.CreateCylinder('laser_' + f.id + i, { diameter: .09, height: 15, tessellation: 4 }, scene); c.material = lm; c.parent = root; c.isPickable = false; c.position.set(0, top + 2.4, E.z0 + 1.2); c.setPivotPoint(new B.Vector3(0, -7.5, 0)); c.setEnabled(false); c.metadata = { i }; lot.lasers.push(c); }
      lot.anchor = { entrance: new B.Vector3(0, 0, E.z0 - 1.5) };
      lot.setState = st => setState(lot, st, scene);
      lots[f.id] = lot;
    }
    scene.onBeforeRenderObservable.add(() => { const t = performance.now() / 1000; for (const id in lots) { const l = lots[id]; if (l.state.equip >= 2) l.beams.forEach(c => { const i = c.metadata.i; c.rotation.z = Math.sin(t * .8 + i * 1.7 + (+id.slice(1))) * .55; c.rotation.x = Math.PI + Math.cos(t * .6 + i) * .18; }); if (l.state.equip >= 3) l.lasers.forEach(c => { const i = c.metadata.i; c.rotation.z = (i - 1) * .3 + Math.sin(t * 1.4 + i) * .25; c.rotation.x = Math.sin(t * .9 + i * .7) * .35; }); l.flag.rotation.y = Math.sin(t * 2 + l.flag.uniqueId) * .12; } });
    Object.defineProperty(lots, '_buildMs', { value: Math.round(performance.now() - t0), enumerable: false });
    return lots;
  }
  function setState(lot, st, scene) {
    const s0 = st.stage, eq = st.equip | 0, S = lot.S, v = lot.v;
    lot.groups.s0.forEach(m => m.setEnabled(s0 === 0)); lot.groups.s1.forEach(m => m.setEnabled(s0 === 1)); lot.groups.s2.forEach(m => m.setEnabled(s0 === 2));
    for (let i = 1; i <= 3; i++) lot.groups['e' + i].forEach(m => m.setEnabled(s0 >= 1 && eq >= i));
    lot.board.setEnabled(s0 === 0); lot.signBar.setEnabled(s0 === 1); lot.sign.setEnabled(s0 === 2); if (lot.signSide) lot.signSide.setEnabled(s0 === 2);
    S.__lit(s0 === 0 ? 0 : s0 === 1 ? 1 : 2);
    lot.pool.material.alpha = s0 === 0 ? 0 : s0 === 1 ? .12 : .16 + eq * .04;
    lot.beams.forEach(c => c.setEnabled(s0 >= 1 && eq >= 2)); lot.lasers.forEach(c => c.setEnabled(s0 >= 1 && eq >= 3));
    // owner flag colour
    const owned = st.owner != null; lot.flag.setEnabled(owned); lot.pole.setEnabled(owned);
    if (owned) lot.flag.material.emissiveColor = H(st.ownerColor).scale(.8);
    lot.state = { stage: s0, equip: eq, owner: st.owner };
  }
  DV.buildLots = buildLots;
})(window);
