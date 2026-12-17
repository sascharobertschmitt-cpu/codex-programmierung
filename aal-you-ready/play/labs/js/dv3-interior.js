/* AFTERHOURS District — club interior cutaway (Kesselhaus): separate room far from the board; N and E walls are real kit modules,
 * S and W are cut away for the isometric view. Players' avatars are borrowed for the dance floor while it is open. */
(function (G) {
  'use strict';
  const B = G.BABYLON, DV = G.DV3, h = DV._h, H = h.H, C3 = h.C3;
  const IC = new B.Vector3(220, 0, 0);

  async function loadProp(scene, file, parent, pos, rotY, scale) {
    try { const r = await B.SceneLoader.ImportMeshAsync('', '../assets/', file, scene); const n = new B.TransformNode('prop_' + file, scene); r.meshes[0].parent = n; n.parent = parent; n.position.copyFrom(pos); n.rotation.y = rotY || 0; n.scaling.setAll(scale || 1); r.meshes.forEach(m => m.isPickable = false); return { node: n, meshes: r.meshes }; } catch (e) { console.warn('[interior] prop missing', file, e && e.message); return null; }
  }

  async function buildInterior(scene, kit, app, avatars) {
    const root = new B.TransformNode('interior', scene); root.position.copyFrom(IC);
    const S = h.styleFor(kit, 'kessel'); S.__lit(2); const pm = h.pm.bind(null, kit), emis = h.emis.bind(null, kit);
    const b = kit.build('interior', n => S[n] || kit.mats[n]), W = 14, D = 12, x0 = -W / 2, x1 = W / 2, z0 = -D / 2, z1 = D / 2;
    // floor: dark concrete tiles + plinth edge
    for (let x = x0; x < x1 - .01; x += 4) for (let z = z0; z < z1 - .01; z += 4) b.put('Floor_4x4', x + 2, .1, z + 2, 0, { mat: { MI_InteriorFloor: S.MI_Concrete, MI_InteriorRoof: S.MI_Concrete } });
    b.box(pm('plinth', '#14171d', { rough: .9 }), 0, -.5, 0, W + .6, 1.0, D + .6);
    // N wall (inside faces south) and E wall (inside faces west), 2 floors high
    const wall = (edge, f) => { const n = edge === 'N' ? W / 2 : D / 2; for (let i = 0; i < n; i++) { const c = (edge === 'N' ? x0 : z0) + 1 + i * 2, name = (i % 3 === 1 ? 'Brick_Inset_Window' : 'Brick_Plain_3'); const dbl = name === 'Brick_Inset_Window'; void dbl;
      for (let k = 0; k < 2; k++) { const nm = (i % 3 === 1 && k === 1) ? 'Brick_Window_Square_Single' : (i === 3 && k === 0 ? 'Brick_Plain_3_noWear' : 'Brick_Plain_3'); if (edge === 'N') b.put(nm, c, k * 3, z1, 0); else b.put(nm, x1, k * 3, c, 90); } } };
    wall('N'); wall('E');
    for (const [x, z] of [[x1, z1]]) for (let k = 0; k < 2; k++) b.put('Trim_Column_Center', x, k * 3, z, 0);
    // dance floor LED tiles (animated)
    const led = [0, 1, 2, 3].map(i => { const m = new B.StandardMaterial('led' + i, scene); m.disableLighting = true; m.emissiveColor = C3(.5, .5, .5); m.diffuseColor = C3(0, 0, 0); m.specularColor = C3(0, 0, 0); return m; });
    const tiles = []; for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const m = B.MeshBuilder.CreateBox('ledTile', { width: 1.2, depth: 1.2, height: .05 }, scene); m.parent = root; m.position.set(-3.85 + i * 1.54, .2, -4.2 + j * 1.54); m.material = led[(i + j) % 4]; m.isPickable = false; tiles.push(m); }
    // DJ booth on a riser against the N wall
    b.box(pm('riser', '#262a33', { rough: .8 }), 0, .45, z1 - 1.5, 6.4, .7, 2.6); b.box(pm('booth', '#3a3f4b', { rough: .5 }), 0, 1.4, z1 - 1.6, 3.6, 1.0, 1.0); b.box(emis('djscr', '#46e6ff', 1.4), 0, 1.95, z1 - 2.14, 3.0, .06, .04);
    b.box(pm('deck', '#15171b', {}), -.9, 1.93, z1 - 1.6, .9, .05, .7); b.box(pm('deck', '#15171b', {}), .9, 1.93, z1 - 1.6, .9, .05, .7);
    // bar along the east wall + shelf + stools
    b.box(pm('bar', '#3a2a22', { rough: .6 }), x1 - 1.4, .65, 1.2, 1.0, 1.3, 7.0); b.box(pm('barTop', '#cfd6e2', { metal: .4, rough: .3 }), x1 - 1.4, 1.33, 1.2, 1.1, .06, 7.1);
    b.box(emis('barLed', '#ff3d8a', 1.2), x1 - 1.95, .9, 1.2, .04, .05, 6.8); for (let k = 0; k < 3; k++) b.box(pm('shelf', '#2a2f39', {}), x1 - .35, 1.6 + k * .75, 1.2, .5, .06, 6.6);
    for (let k = 0; k < 18; k++) b.cyl(emis('bot' + (k % 3), ['#46e6ff', '#ff3d8a', '#b6ff3c'][k % 3], .7), x1 - .35, 1.78 + (k % 3) * .75, -1.8 + (k * .4), .14, .14, .36, 8);
    for (let k = 0; k < 6; k++) { b.cyl(pm('stool', '#d65bff', { rough: .5 }), x1 - 3.0, .45, -1.5 + k * 1.3, .45, .45, .08, 10); b.cyl(pm('stoolL', '#444a58', { metal: .8 }), x1 - 3.0, .22, -1.5 + k * 1.3, .08, .08, .44, 6); }
    // lighting truss over the floor
    const tr = pm('truss', '#7b808a', { metal: .9, rough: .35 }); for (const sx of [-1, 1]) b.cyl(tr, sx * 6.6, 3.3, -1.5, .16, .16, 6.4, 6); b.box(tr, 0, 6.3, -1.5, 13.2, .22, .22); b.box(tr, 0, 5.6, -1.5, 13.2, .22, .22);
    for (let i = -5; i <= 5; i++) { b.cyl(pm('can', '#15171b', {}), i * 1.2, 5.3, -1.5, .32, .36, .5, 10); b.box(emis('can' + (i & 3), ['#ff3d8a', '#46e6ff', '#b6ff3c', '#ffb347'][i & 3], 1.4), i * 1.2, 5.02, -1.5, .26, .04, .26); }
    // neon wall sign + posters
    const sg = h.signPlane(scene, 'intSign', DV.VENUES.kessel.name, '#ff3d8a', 6.4, 1.3, { fs: 78 }); sg.parent = root; sg.position.set(0, 4.6, z1 - .22);
    const post = (txt, hex, x) => { const p = h.signPlane(scene, 'poster' + txt, txt, hex, 2.0, 1.4, { fs: 40, w: 256, h: 180 }); p.parent = root; p.rotation.y = Math.PI / 2; p.position.set(x1 - .22, 3.9, -3 + (hex === '#46e6ff' ? 0 : 3.6)); return p; };
    post('LIVE', '#46e6ff', 0); post('DJ SET', '#b6ff3c', 0);
    const meshes = b.emit(root);
    // disco ball + beams
    const ball = B.MeshBuilder.CreateSphere('discoBall', { diameter: 1.1, segments: 12 }, scene), bm = new B.PBRMaterial('ballM', scene); bm.metallic = 1; bm.roughness = .12; bm.albedoColor = C3(.9, .9, .95); bm.emissiveColor = C3(.18, .18, .22); ball.material = bm; ball.parent = root; ball.position.set(0, 6.0, 1.5); ball.isPickable = false;
    const beamMat = new B.StandardMaterial('ibeam', scene); beamMat.emissiveColor = H('#ff3d8a'); beamMat.disableLighting = true; beamMat.backFaceCulling = false; beamMat.alphaMode = B.Engine.ALPHA_ADD; beamMat.alpha = .32; beamMat.specularColor = C3(0, 0, 0);
    const bt = new B.DynamicTexture('ibt', { width: 8, height: 64 }, scene, false), c = bt.getContext(), gr = c.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.3, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 8, 64); bt.update(); bt.hasAlpha = true; beamMat.opacityTexture = bt;
    const beams = []; for (let i = 0; i < 6; i++) { const cyl = B.MeshBuilder.CreateCylinder('ib' + i, { diameterTop: 1.8, diameterBottom: .08, height: 6.2, tessellation: 10, cap: B.Mesh.NO_CAP }, scene); cyl.material = beamMat; cyl.parent = root; cyl.position.set((i - 2.5) * 2.2, 2.7, -1.5); cyl.rotation.x = Math.PI; cyl.isPickable = false; beams.push(cyl); }
    // props from the repo's own GLBs (speaker stacks, sub, sofa); missing files fall back silently to nothing
    const props = [];
    const sp = [[-4.6, z1 - 1.0], [4.6, z1 - 1.0]]; for (const [x, z] of sp) { const p = await loadProp(scene, 'club_speaker_pa212.glb', root, new B.Vector3(x, .8, z), Math.PI, 1.0); if (p) props.push(p); }
    for (const x of [-3.4, 3.4]) { const p = await loadProp(scene, 'club_sub_118.glb', root, new B.Vector3(x, .0, z1 - 4.2), Math.PI, 1.0); if (p) props.push(p); }
    const sofa = await loadProp(scene, 'sofa_02.glb', root, new B.Vector3(-5.8, 0, 3.0), Math.PI / 2, 1.0); if (sofa) props.push(sofa);
    // interior point lights (only for interior meshes)
    const pl = new B.PointLight('iL', new B.Vector3(0, 5.5, -1), scene); pl.parent = root; pl.diffuse = H('#ff3d8a'); pl.intensity = 55; pl.range = 20; pl.includedOnlyMeshes = [...meshes, ...tiles, ...props.flatMap(p => p.meshes)];
    const shadowless = true; void shadowless;
    // dance-floor spots for the borrowed avatars
    const spots = [[-1.8, -1.6], [1.8, -1.6], [-1.8, 1.4], [1.8, 1.4]].map(([x, z]) => new B.Vector3(IC.x + x, .2, IC.z + z));
    let saved = null, visible = false;
    const nodes = [root]; root.setEnabled(false);
    const obs = scene.onBeforeRenderObservable.add(() => {
      if (!visible) return; const t = performance.now() / 1000;
      led.forEach((m, i) => { const k = (Math.sin(t * 2.2 + i * 1.6) + 1) / 2; const col = B.Color3.FromHSV(((t * 40 + i * 90) % 360), .85, 1).scale(.18 + .42 * k); m.emissiveColor = col; });
      beams.forEach((c2, i) => { c2.rotation.z = Math.sin(t * .9 + i * 1.3) * .5; c2.rotation.x = Math.PI + Math.cos(t * .7 + i * .8) * .35; }); ball.rotation.y = t * .6;
      beamMat.emissiveColor = B.Color3.FromHSV((t * 50) % 360, .8, 1); pl.diffuse = B.Color3.FromHSV((t * 50 + 180) % 360, .8, 1);
    });
    return {
      center: new B.Vector3(IC.x, 2.2, IC.z), root, meshes, led, beams, props, avatarCount: avatars.length,
      setVisible(v) {
        visible = v; root.setEnabled(v);
        if (v) { saved = avatars.map(a => ({ p: a.root.position.clone(), yaw: a.yaw })); avatars.forEach((a, i) => { const s = spots[i % 4]; a.place(s.x, s.y, s.z); a.face(Math.PI * (.65 + i * .12)); a.play('Dance'); a.ring.setEnabled(false); a.arrow.setEnabled(false); }); }
        else if (saved) { avatars.forEach((a, i) => { a.place(saved[i].p.x, saved[i].p.y, saved[i].p.z); a.face(saved[i].yaw); a.play('Idle'); a.ring.setEnabled(true); }); saved = null; }
      },
      dispose() { scene.onBeforeRenderObservable.remove(obs); root.dispose(false, true); }
    };
  }
  DV.buildInterior = buildInterior;
})(window);
