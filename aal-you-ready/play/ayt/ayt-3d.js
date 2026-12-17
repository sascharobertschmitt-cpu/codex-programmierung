/*
 * AFTERHOURS — 3D-Ansicht des 40-Felder-Bretts (Babylon.js 7.54.3), gespeist ausschließlich aus dem Server-Snapshot.
 *
 * Entkopplung: Diese Datei kennt keine Regeln und hat keinen eigenen Spielstand. render(snap) übernimmt
 *   - Grundstück: Besitzer + Stufe (sites[id].tier: 0 Grundstück, 1 Bar, 2 Club) -> dv3-lots setState
 *   - Ausstattung: die 40-Felder-Regeln kennen keine Ausstattung -> immer 0 (keine erfundene Mechanik)
 *   - Spieler: Feldindex (players[pid].pos), aktiver Spieler (current), Ereignisse aus dem Log nur als Animation
 * Wiederverwendet aus dem Visual-Branch (play/labs/js): Kit, 8 Clubdesigns (dv3-venues/-ref/-ref2/-lots), Kamera, Gehanimation.
 * NICHT verwendet: dv3-state.js (Mock), dv3-world.js (12-Felder-Welt), dv3-corners.js, dv3-play.js.
 * Nicht-Grundstücke sind TEMPORÄRE Platzhalter aus Grundformen (Einlass, Duell, Minispiel, Nachtpost, Lounge).
 */
(function (G) {
  'use strict';
  const B = G.BABYLON, DV = G.DV3, M = G.AytBoardMap, Board = G.TakeoverBoard, Chars = G.TakeoverCharacters;
  const h = DV._h, H = h.H;
  // 8 Regel-Avatare -> 4 vorhandene GLBs (je zweimal; unterscheidbar durch Ringfarbe = Avatarfarbe)
  const AV_FILE = { nova: 'diva_f', rico: 'raver_m', mimi: 'lean_f', bruno: 'brute_m', zed: 'raver_m', lotta: 'diva_f', kuro: 'brute_m', pepe: 'lean_f' };
  const SLOT = [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1.45], [0, 1.45], [-1.45, 0], [1.45, 0]].map(([x, z]) => [x * .95, z * .95]);
  const KIND_COLOR = { start: '#c3ef79', site: '#cfd6e2', minigame: '#6fb7ff', battle: '#ff4d5e', event: '#ffb347', rest: '#d65bff' };
  const HALF = M.HALF;

  async function mount(canvas, opts) {
    opts = opts || {};
    const tier = opts.tier || (/Mobi|Android|iPhone/.test(navigator.userAgent) ? 'mid' : 'high');
    const t0 = performance.now(), marks = {};
    const engine = new B.Engine(canvas, true, { alpha: true, antialias: tier !== 'low', preserveDrawingBuffer: !!opts.preserve, stencil: false, powerPreference: 'high-performance' });
    // Auflösung: DPR begrenzen (Handy mit DPR 3 rendert sonst 9x so viele Pixel)
    const dpr = Math.min(window.devicePixelRatio || 1, tier === 'high' ? 2 : 1.5);
    engine.setHardwareScalingLevel(1 / dpr * (tier === 'low' ? 1.5 : 1));
    const scene = new B.Scene(engine); scene.clearColor = new B.Color4(0, 0, 0, 0); scene.skipPointerMovePicking = true;
    const app = { engine, scene, tier };

    // Licht wie dv3-app (Profil B), keine neuen Experimente
    const hemi = new B.HemisphericLight('sky', new B.Vector3(.1, 1, -.2), scene); hemi.diffuse = new B.Color3(.52, .6, .85); hemi.groundColor = new B.Color3(.16, .12, .2); hemi.intensity = .95;
    const moon = new B.DirectionalLight('moon', new B.Vector3(.55, -.8, .5), scene); moon.diffuse = new B.Color3(.7, .78, 1); moon.intensity = 1.75; moon.position = new B.Vector3(-90, 110, -80);
    const warm = new B.DirectionalLight('warmFill', new B.Vector3(-.5, -.35, -.7), scene); warm.diffuse = new B.Color3(1, .66, .4); warm.intensity = .38;
    let shadow = null;
    if (tier === 'high') { shadow = new B.ShadowGenerator(2048, moon); shadow.useBlurExponentialShadowMap = true; shadow.blurKernel = 12; shadow.bias = .0008; moon.shadowMinZ = 1; moon.shadowMaxZ = 320; }
    const ip = scene.imageProcessingConfiguration; ip.toneMappingEnabled = true; ip.toneMappingType = B.ImageProcessingConfiguration.TONEMAPPING_ACES; ip.exposure = 1.4; ip.contrast = 1.18;
    scene.environmentIntensity = .9;

    status(opts, 'Lade Module …');
    const kit = new DV.Kit(scene, opts.kitBase || '../labs/assets/district-v3/'); app.kit = kit;
    await kit.load(); marks.kit = performance.now() - t0;

    // ---------- Welt: Boden, Straßenring, Feldplatten, Platzhalter ----------
    const root = new B.TransformNode('world40', scene);
    const ext = HALF + 24, world = { root, bounds: { x0: -ext, x1: ext, z0: -ext, z1: ext + 4 } };
    const mats = kit.mats;
    const land = B.MeshBuilder.CreateGround('land', { width: ext * 2, height: ext * 2 + 4 }, scene); land.position.z = 2;
    const landM = new B.StandardMaterial('landM', scene); landM.diffuseColor = H('#0d0f13'); landM.specularColor = new B.Color3(0, 0, 0); land.material = landM; land.receiveShadows = true; land.parent = root; land.isPickable = true;
    const g = kit.build('ground40', n => mats[n]);
    for (let a = -HALF - 3; a <= HALF + 3.01; a += 6) for (const s of [-1, 1]) { g.put('Street_Asphalt_6x6', a, .16, s * HALF, 0); g.put('Street_Asphalt_6x6', s * HALF, .1605, a, 0); }
    const walk = h.pm(kit, 'walk40', '#4a4c52', { rough: .9 });
    for (const s of [-1, 1]) for (const off of [-4.1, 4.1]) { const L = 2 * (HALF + (off * s > 0 ? 5.2 : -5.2)); g.box(walk, 0, .17, s * HALF + off, L, .14, 2.2); g.box(walk, s * HALF + off, .171, 0, 2.2, .14, L); } // Gehwege innen/außen, Kreuzungen bleiben frei
    world.ground = g.emit(root, { receive: true });
    world.tiles = buildTiles(scene, root);
    world.specials = buildSpecials(kit, root, shadow);
    marks.world = performance.now() - t0;

    // ---------- 16 Grundstücke mit den 8 vorhandenen Clubdesigns ----------
    status(opts, 'Baue Clubs …');
    const placed = M.placeLots(v => DV.VENUES[v]);
    G.DV3State = G.DV3State || { LOTS: {} };     // dv3-lots liest nur den Preis für das Grundstücksschild -> echte Preise aus den Regeln
    const lotFields = M.FIELDS.filter(f => f.kind === 'site').map(f => { G.DV3State.LOTS[f.id] = { plot: Board.field(f.id).price }; return { id: f.id, kind: 'lot', venue: f.venue, pos: [f.x, f.z], lot: placed[f.id] }; });
    const lots = await DV.buildLots(scene, kit, { root, fields: lotFields }, shadow); app.lots = lots;
    for (const id in lots) if (id[0] === 'f') lots[id].setState({ stage: 0, equip: 0, owner: null });
    marks.lots = performance.now() - t0;

    app.world = world; DV.makeCamera(app, canvas);
    const cam = app.cam; cam.upperRadiusLimit = cam.lowerRadiusLimit = 260; cam.radius = 260; cam.maxZ = 900;

    // ---------- Avatare (eine AssetContainer-Ladung je GLB, Klone teilen Geometrie/Texturen) ----------
    const containers = {}, avatars = {};
    function container(file) {
      if (!containers[file]) containers[file] = B.SceneLoader.LoadAssetContainerAsync(opts.avatarBase || '../assets/avatars/', file + '.' + (opts.lod || 'mobile') + '.glb', scene);
      return containers[file];
    }
    function makeAvatar(pid, avatarId) {
      const color = (Chars.avatar(avatarId) || {}).color || '#ffffff';
      const av = { pid, root: new B.TransformNode('av_' + pid, scene), groups: {}, current: null, name: null, yaw: 0, field: null, queue: Promise.resolve(), ready: null };
      av.root.scaling.setAll(1.5);
      const rg = B.MeshBuilder.CreateDisc('ring_' + pid, { radius: .95, tessellation: 24 }, scene), rm = new B.StandardMaterial('ringM_' + pid, scene);
      rm.emissiveColor = H(color); rm.disableLighting = true; rm.alpha = .55; rg.material = rm; rg.rotation.x = Math.PI / 2; rg.position.y = .05; rg.parent = av.root; rg.isPickable = false;
      const ar = B.MeshBuilder.CreateCylinder('arrow_' + pid, { diameterTop: .55, diameterBottom: 0, height: .6, tessellation: 4 }, scene), am = new B.StandardMaterial('arrowM_' + pid, scene);
      am.emissiveColor = H(color); am.disableLighting = true; ar.material = am; ar.parent = av.root; ar.position.y = 2.3; ar.isPickable = false; ar.setEnabled(false); av.arrow = ar;
      av.play = (name, o) => { o = o || {}; const gr = av.groups[name]; if (!gr) return false; if (av.current === gr) { if (o.speed) gr.speedRatio = o.speed; return true; } if (av.current) av.current.stop(); gr.start(o.loop !== false, o.speed || 1, gr.from, gr.to, false); av.current = gr; av.name = name; return true; };
      av.place = (x, y, z) => av.root.position.set(x, y, z); av.face = yaw => { av.yaw = yaw; av.root.rotation.y = yaw; };
      av.ready = container(AV_FILE[avatarId] || 'raver_m').then(c => {
        const inst = c.instantiateModelsToScene(n => n + '_' + pid, false, { doNotInstantiate: true });
        inst.rootNodes.forEach(n => { n.parent = av.root; });
        inst.animationGroups.forEach((gr, i) => { gr.stop(); av.groups[c.animationGroups[i].name] = gr; });
        av.root.getChildMeshes().forEach(m => { m.isPickable = false; if (m.skeleton) m.alwaysSelectAsActiveMesh = true; if (shadow && m.getTotalVertices() > 0) shadow.addShadowCaster(m); });
        av.play('Idle'); return av;
      }).catch(e => { console.warn('[ayt3d] Avatar-Fallback', pid, e && e.message); const m = B.MeshBuilder.CreateCapsule('cap_' + pid, { height: 1.75, radius: .3 }, scene); m.parent = av.root; m.position.y = .9; const mm = new B.StandardMaterial('capM_' + pid, scene); mm.diffuseColor = H(color); m.material = mm; av.fallback = true; return av; });
      avatars[pid] = av; return av;
    }
    const spot = (fieldIndex, slot) => { const f = M.FIELDS[fieldIndex], o = SLOT[slot % SLOT.length]; return { x: f.x + o[0], y: .2, z: f.z + o[1] }; };

    // ---------- Snapshot -> Darstellung ----------
    const applied = { sites: {}, players: {}, current: null, rev: -1, logTotal: -1, finished: false };
    let camMode = 'follow', first = true;
    function render(snap) {
      if (!snap || !snap.game) return;
      const gm = snap.game;
      // Grundstücke
      for (const f of lotFields) {
        const st = gm.sites[f.id], key = (st.owner || '-') + ':' + st.tier;
        if (applied.sites[f.id] === key) continue;
        applied.sites[f.id] = key;
        const owner = st.owner ? gm.players[st.owner] : null;
        lots[f.id].setState({ stage: st.tier, equip: 0, owner: st.owner, ownerColor: owner ? (Chars.avatar(owner.avatarId) || {}).color : null });
        world.tiles.setOwner(f.id, owner ? (Chars.avatar(owner.avatarId) || {}).color : null);
      }
      // Spieler
      gm.order.forEach((pid, seat) => {
        const p = gm.players[pid];
        const av = avatars[pid] || makeAvatar(pid, p.avatarId);
        const target = p.pos;
        if (av.field === null || first) { const s = spot(target, seat); av.place(s.x, s.y, s.z); av.face(-Math.PI * .25); av.field = target; }
        else if (av.field !== target) {
          const from = av.field, steps = (target - from + Board.COUNT) % Board.COUNT;
          av.field = target;                                                   // logisch sofort beim Serverstand
          if (steps > 14 || document.hidden) { const s = spot(target, seat); av.queue = av.queue.then(() => av.place(s.x, s.y, s.z)); }
          else { const pts = []; for (let i = 1; i <= steps; i++) pts.push(spot((from + i) % Board.COUNT, seat)); av.queue = av.queue.then(() => DV.walkAvatar(scene, av, pts, 10)).then(() => av.face(-Math.PI * .25)); }
        }
        av.arrow.setEnabled(pid === gm.current);
        applied.players[pid] = target;
      });
      applied.current = gm.current;
      // Ereignisse (nur Animation, nach dem ersten Bild; Wiedereinstieg spielt nichts nach)
      if (!first && gm.log.length) {
        const newest = gm.log.filter(e => e.rev > applied.rev);
        newest.forEach(e => {
          const av = e.playerId && avatars[e.playerId];
          if (!av) return;
          const clip = { bought: 'Cheer', upgraded: 'Cheer', fee: 'Hit_reaction', level_up: 'Cheer', duel_done: null }[e.type];
          if (clip) av.queue = av.queue.then(() => new Promise(r => { av.play(clip, { loop: false }); setTimeout(() => { av.play('Idle'); r(); }, 1500); }));
        });
        if (gm.phase === 'finished' && !applied.finished && gm.result && avatars[gm.result.winnerId]) avatars[gm.result.winnerId].play('Dance');
      }
      applied.finished = gm.phase === 'finished';
      applied.rev = gm.revision;
      if (camMode === 'follow' && gm.current && avatars[gm.current]) { app.camState.follow = avatars[gm.current].root.position; }
      first = false;
    }

    // ---------- Sichtbarkeit: nur Grundstücke in der Nähe des Kameraziels aktiv (Follow), Übersicht = alle ----------
    let cull = opts.cull !== false, cullT = 0;
    const lotCenters = lotFields.map(f => ({ id: f.id, x: lots[f.id].root.position.x, z: lots[f.id].root.position.z }));
    scene.onBeforeRenderObservable.add(() => {
      cullT += engine.getDeltaTime(); if (cullT < 250) return; cullT = 0;
      const t = app.camState.target, r = app.camState.half / app.camState.zoom * 2.2 + 18;
      for (const c of lotCenters) { const on = !cull || camMode === 'overview' || Math.hypot(c.x - t.x, c.z - t.z) < r; const node = lots[c.id].root; if (node.isEnabled() !== on) node.setEnabled(on); }
    });

    // ---------- Bedienung ----------
    function setView(mode) {
      camMode = mode;
      if (mode === 'overview') { app.camState.follow = null; app.frame('overview'); }
      else { const r = engine.getRenderWidth() / engine.getRenderHeight(); app.frame('follow', null, Math.max(13, 15 / r)); app.camState.zoom = 1; }
    }
    setView('follow');
    let maxFps = opts.maxFps || 0, last = 0, paused = false;
    engine.runRenderLoop(() => { if (paused) return; if (maxFps) { const n = performance.now(); if (n - last < 1000 / maxFps) return; last = n; } scene.render(); });
    marks.ready = performance.now() - t0;
    status(opts, '');

    const inst = new B.SceneInstrumentation(scene); inst.captureFrameTime = true; inst.captureActiveMeshesEvaluationTime = true;
    function stats() {
      return { tier, dpr, marks, fps: Math.round(engine.getFps()), frameMs: +inst.frameTimeCounter.lastSecAverage.toFixed(1), evalMs: +inst.activeMeshesEvaluationTimeCounter.lastSecAverage.toFixed(2), drawCalls: inst.drawCallsCounter.current,
        activeMeshes: scene.getActiveMeshes().length, activeTris: Math.round(scene.getActiveIndices() / 3), meshes: scene.meshes.length,
        materials: scene.materials.length, textures: scene.textures.length, lotsEnabled: lotCenters.filter(c => lots[c.id].root.isEnabled()).length, cull };
    }
    /** Logischer Darstellungsstand (für Sync-Tests): was die 3D-Szene gerade zeigt. */
    function digest() {
      const sites = {}; lotFields.forEach(f => { const k = applied.sites[f.id].split(':'); sites[f.id] = { owner: k[0] === '-' ? null : k[0], tier: +k[1] }; });
      return { rev: applied.rev, current: applied.current, players: Object.assign({}, applied.players), sites, finished: applied.finished,
        avatarsLoaded: Object.values(avatars).every(a => a.root.getChildMeshes().length > 3) };
    }
    function dispose() { engine.stopRenderLoop(); scene.dispose(); engine.dispose(); }
    return { app, render, setView, stats, digest, dispose, setCull: v => { cull = v; }, setMaxFps: v => { maxFps = v; }, pause: v => { paused = !!v; if (!v) engine.resize(); }, avatars, lots, world,
      ready: () => Promise.all(Object.values(avatars).map(a => a.ready)), placed };
  }

  function status(opts, t) { if (opts.onStatus) opts.onStatus(t); }

  // Alle 40 Feldplatten in EINEM Mesh mit EINER Atlas-Textur (1 Draw Call). Besitzerfarbe über Vertexfarben des Rands.
  function buildTiles(scene, root) {
    const N = M.FIELDS.length, COLS = 8, CELL = 128, ROWS = Math.ceil(N / COLS);
    const tex = new B.DynamicTexture('tileAtlas', { width: COLS * CELL, height: 8 * CELL }, scene, true), c = tex.getContext();
    c.fillStyle = '#000'; c.fillRect(0, 0, COLS * CELL, 8 * CELL);
    M.FIELDS.forEach((f, i) => {
      const x = (i % COLS) * CELL, y = Math.floor(i / COLS) * CELL, col = KIND_COLOR[f.kind];
      c.fillStyle = '#1d2028'; c.fillRect(x + 2, y + 2, CELL - 4, CELL - 4);
      c.strokeStyle = col; c.lineWidth = 6; c.strokeRect(x + 7, y + 7, CELL - 14, CELL - 14);
      c.fillStyle = col; c.font = '800 46px system-ui,Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(f.index).padStart(2, '0'), x + CELL / 2, y + 48);
      let fs = 19, label = (f.kind === 'site' ? f.name : f.label).toUpperCase(); c.font = '700 ' + fs + 'px system-ui,Arial';
      while (c.measureText(label).width > CELL - 20 && fs > 10) { fs--; c.font = '700 ' + fs + 'px system-ui,Arial'; }
      c.fillStyle = '#e9e4da'; c.fillText(label, x + CELL / 2, y + 92);
    });
    tex.update();
    const pos = [], uv = [], ind = [], nrm = [], col = [], S = 3.0;
    M.FIELDS.forEach((f, i) => {
      const u0 = (i % COLS) / COLS, u1 = u0 + 1 / COLS, v1 = 1 - Math.floor(i / COLS) / 8, v0 = v1 - 1 / 8, b = pos.length / 3;
      for (const [dx, dz, u, v] of [[-1, -1, u0, v0], [1, -1, u1, v0], [1, 1, u1, v1], [-1, 1, u0, v1]]) { pos.push(f.x + dx * S / 2, .21, f.z + dz * S / 2); uv.push(u, v); nrm.push(0, 1, 0); col.push(1, 1, 1, 1); }
      ind.push(b, b + 2, b + 1, b, b + 3, b + 2);
    });
    const mesh = new B.Mesh('fieldTiles', scene), vd = new B.VertexData(); vd.positions = pos; vd.indices = ind; vd.uvs = uv; vd.normals = nrm; vd.colors = col; vd.applyToMesh(mesh, true);
    const mat = new B.StandardMaterial('fieldTilesM', scene); mat.diffuseTexture = tex; mat.emissiveTexture = tex; mat.emissiveColor = new B.Color3(.75, .75, .75); mat.specularColor = new B.Color3(0, 0, 0); mat.disableLighting = true; mat.zOffset = -3; mat.backFaceCulling = false;
    mesh.material = mat; mesh.parent = root; mesh.isPickable = false; mesh.hasVertexAlpha = false; mesh.useVertexColors = true;
    // Besitzerring: ebenfalls ein Mesh, Farbe je Feld über Vertexfarben, unsichtbar = Alpha 0 -> 1 Draw Call
    const rp = [], ri = [], rc = [], rn = [], idx = {};
    M.FIELDS.forEach(f => { if (f.kind !== 'site') return; idx[f.id] = rc.length; const b = rp.length / 3, R = 2.05, r = 1.6;
      for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; rp.push(f.x + Math.cos(a) * R, .22, f.z + Math.sin(a) * R, f.x + Math.cos(a) * r, .22, f.z + Math.sin(a) * r); rn.push(0, 1, 0, 0, 1, 0); rc.push(0, 0, 0, 0, 0, 0, 0, 0); }
      for (let k = 0; k < 16; k++) { const a = b + k * 2, n = b + ((k + 1) % 16) * 2; ri.push(a, n, a + 1, a + 1, n, n + 1); } });
    const ring = new B.Mesh('ownerRings', scene), rv = new B.VertexData(); rv.positions = rp; rv.indices = ri; rv.normals = rn; rv.colors = rc; rv.applyToMesh(ring, true);
    const rmat = new B.StandardMaterial('ownerRingsM', scene); rmat.disableLighting = true; rmat.emissiveColor = new B.Color3(1, 1, 1); rmat.specularColor = new B.Color3(0, 0, 0); rmat.backFaceCulling = false; rmat.zOffset = -4;
    ring.material = rmat; ring.parent = root; ring.isPickable = false; ring.hasVertexAlpha = true; ring.useVertexColors = true; rmat.alpha = .999;
    return {
      mesh, ring,
      setOwner(id, hex) { const cols = ring.getVerticesData(B.VertexBuffer.ColorKind), o = idx[id]; if (o == null) return; const c3 = hex ? H(hex) : null;
        for (let k = 0; k < 32; k++) { cols[o + k * 4] = c3 ? c3.r : 0; cols[o + k * 4 + 1] = c3 ? c3.g : 0; cols[o + k * 4 + 2] = c3 ? c3.b : 0; cols[o + k * 4 + 3] = c3 ? .9 : 0; }
        ring.updateVerticesData(B.VertexBuffer.ColorKind, cols); },
    };
  }

  // TEMPORÄRE Platzhalter für Nicht-Grundstücke, alle in einem Build zusammengeführt (wenige Draw Calls).
  // Stehen auf der den Gebäuden gegenüberliegenden Straßenseite.
  function buildSpecials(kit, root, shadow) {
    const b = kit.build('specials40', n => kit.mats[n]), pm = (n, hex, o) => h.pm(kit, n, hex, o), em = (n, hex, k) => h.emis(kit, n, hex, k);
    const met = pm('sp_met', '#20242b', { metal: .8, rough: .35 });
    M.FIELDS.forEach(f => {
      if (f.kind === 'site') return;
      const side = f.side, out = (side === 0 || side === 3) ? -1 : 1;              // Gebäudeseite innen (S/W) bzw. außen (N/E) -> Platzhalter gegenüber
      const nx = side % 2 === 1 ? 1 : 0, nz = side % 2 === 0 ? 1 : 0;            // Normale der Straße
      const d = 7.2 * out, x = f.x + nx * d, z = f.z + nz * d, col = KIND_COLOR[f.kind], yaw = side % 2 === 1 ? 90 : 0;
      if (f.kind === 'start') { for (const s of [-3, 3]) b.cyl(met, f.x + (nz ? s : 0), 2.4, f.z + (nx ? s : 0), .22, .26, 4.8, 8); b.box(met, f.x, 4.9, f.z, nz ? 6.8 : .5, .5, nx ? 6.8 : .5); b.box(em('sp_gate', col, 1.3), f.x, 4.55, f.z, nz ? 6.2 : .12, .1, nx ? 6.2 : .12); }
      else if (f.kind === 'battle') { b.box(pm('sp_ring', '#2a2f39', { rough: .8 }), x, .5, z, 5, 1, 5); b.box(pm('sp_mat', '#8f1d2c', { rough: .9 }), x, 1.03, z, 4.6, .06, 4.6); for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.cyl(met, x + dx * 2.3, 1.9, z + dz * 2.3, .18, .18, 1.8, 8); b.box(em('sp_duel', col, 1), x, 3.2, z, .35, .35, .35); }
      else if (f.kind === 'minigame') { b.box(pm('sp_arc', '#2d6aa3', { metal: .5, rough: .55 }), x, 1.3, z, nz ? 5.6 : 2.6, 2.6, nx ? 5.6 : 2.6); b.box(em('sp_arcw', col, 1.1), x - nx * 1.33 * out, 1.2, z - nz * 1.33 * out, nz ? 4 : .05, 1.4, nx ? 4 : .05); }
      else if (f.kind === 'event') { b.box(pm('sp_post', '#3a2e1c', { rough: .7 }), x, 1.1, z, 1.4, 2.2, 1.0); b.box(em('sp_postl', col, 1.2), x, 2.32, z, 1.5, .18, 1.1); }
      else if (f.kind === 'rest') { const bench = pm('sp_bench', '#3d4452', { rough: .8 }); for (const s of [-1.3, 1.3]) { b.box(bench, x + (nz ? s : 0), .45, z + (nx ? s : 0), nz ? 2 : .6, .12, nx ? 2 : .6, 0); } b.cyl(pm('sp_pl', '#2c3a2c', {}), x, .4, z, 1.1, 1.2, .8, 12); b.box(em('sp_lounge', col, 1), x, .9, z, .6, .6, .6); }
      void yaw;
    });
    return b.emit(root, { shadow });
  }

  G.AYT3D = { mount, AV_FILE };
})(window);
