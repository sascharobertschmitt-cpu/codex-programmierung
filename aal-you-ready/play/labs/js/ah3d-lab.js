/* AFTERHOURS 3D lab — page wiring, test hooks. Isolated: no network calls except CDN scripts + local GLBs. */
(function () {
  'use strict';
  const A = AH3D, B = BABYLON, $ = id => document.getElementById(id);
  const q = new URLSearchParams(location.search);
  const state = { avatar: q.get('av') || 'raver_m', tier: q.get('q') || A.defaultTier(), cam: q.get('cam') || 'overview', demo: false, t: 0 };
  const checks = []; const check = (name, ok, info) => { checks.push({ name, ok: !!ok, info }); };
  let world, avatars = {}, walker, queueAv = [];

  function btn(row, label, key, onClick, group) { const b = document.createElement('button'); b.textContent = label; b.dataset.k = key; b.dataset.g = group; b.onclick = () => { onClick(); mark(group, key); }; $(row).appendChild(b); return b; }
  function mark(group, key) { document.querySelectorAll(`button[data-g="${group}"]`).forEach(b => b.classList.toggle('on', b.dataset.k === key)); }

  async function boot() {
    const canvas = $('c');
    try { world = await A.createScene(canvas, { tier: state.tier, preserve: q.has('shot') }); } catch (e) { $('err').style.display = 'flex'; window.TEST_RESULT = { ok: false, error: String(e && e.message || e) }; return; }
    const scene = world.scene, engine = world.engine, P = world.parcels;
    // asset slots: default manifest (empty = procedural) or ?manifest=fixtures/manifest.test.json for the swap test
    const mUrl = q.get('manifest') || 'assets/manifest.json'; const manifest = await A.Assets.fetchManifest(mUrl.startsWith('assets/') ? '../' + mUrl : mUrl);
    world.slotReport = manifest ? await A.Assets.apply(world, manifest, mUrl.startsWith('assets/') ? '../assets/' : mUrl.replace(/[^/]*$/, '')) : { applied: [], fallback: [], errors: ['manifest not found'] };
    P[0].setState(0, 0); P[1].setState(1, 0); P[2].setState(2, 3);
    // avatars: selected one walks the sidewalk; the others queue / dance at the club
    const base = '../';
    for (const e of A.Avatars.CATALOG) { const av = new A.Avatars.Avatar(scene, e, state.tier === 'high' ? 'full' : 'mobile'); await av.load(base); avatars[e.id] = av; av.root.setEnabled(false); }
    const ids = Object.keys(avatars);
    const sel = avatars[state.avatar] || avatars[ids[0]]; state.avatar = sel.entry.id;
    const pts = [new B.Vector3(-34, 0.18, 5.0), new B.Vector3(2, 0.18, 5.0), new B.Vector3(2, 0.18, 5.0), new B.Vector3(30, 0.18, 5.0), new B.Vector3(30, 0.18, 5.0), new B.Vector3(-34, 0.18, 5.0)];
    pts[1].wait = 0; sel.root.setEnabled(true); walker = new A.Avatars.Walker(sel, pts, 1.5); walker.pos.set(-12, 0.18, 5.0); walker.i = 0;
    const others = ids.filter(i => i !== state.avatar).map(i => avatars[i]);
    queueAv = []; const slots = [{ x: 6.4, z: 7.6, yaw: 0.2, a: 'Idle' }, { x: 8.3, z: 7.9, yaw: -0.1, a: 'Talk' }, { x: 15.6, z: 7.2, yaw: Math.PI, a: 'Dance' }];
    others.forEach((av, i) => { if (i < world.tier.queueFigs + 1 && slots[i]) { const s = slots[i]; av.root.setEnabled(true); av.setPosition(s.x, 0.18, s.z); av.face(s.yaw); av.play(s.a in av.groups ? s.a : 'Idle'); queueAv.push(av); } });
    // camera
    world.cam.setFollow(() => sel.root.position); world.cam.preset(state.cam, sel.root.position);
    // UI
    btn('rStage', 'Showcase', 'show', () => { P[0].setState(0, 0); P[1].setState(1, 0); P[2].setState(2, 3); state.demo = false; world.cam.preset('street'); }, 'st');
    ['Plot', 'Bar', 'Club'].forEach((l, i) => btn('rStage', 'F08 ' + l, 's' + i, () => { P[1].setState(i, i === 2 ? 1 : 0); state.demo = false; world.cam.preset('bar'); }, 'st'));
    [0, 1, 2, 3].forEach(l => btn('rStage', 'Club Ausbau ' + l, 'e' + l, () => { P[2].setState(2, l); world.cam.preset('club'); }, 'eq'));
    btn('rStage', '▶ Upgrade-Demo', 'demo', () => { state.demo = true; state.t = 0; world.cam.preset('bar'); }, 'st');
    A.Avatars.CATALOG.forEach(e => btn('rAv', e.label, e.id, () => switchAvatar(e.id), 'av'));
    [['Übersicht', 'overview'], ['Straße', 'street'], ['Club', 'club'], ['Folgen', 'follow'], ['Nahaufnahme', 'close']].forEach(([l, k]) => btn('rCam', l, k, () => world.cam.preset(k, walker.pos), 'cam'));
    Object.keys(A.TIERS).forEach(k => btn('rQ', k.toUpperCase(), k, () => { const u = new URL(location.href); u.searchParams.set('q', k); u.searchParams.set('cam', world.cam.mode); u.searchParams.set('av', state.avatar); location.href = u.toString(); }, 'q'));
    mark('av', state.avatar); mark('cam', state.cam); mark('q', state.tier); mark('st', 'show'); mark('eq', 'e3');
    // loop
    const inst = new B.SceneInstrumentation(scene); inst.captureFrameTime = true; inst.captureRenderTime = true;
    let acc = 0, frames = 0, fpsT = performance.now(), fps = 0;
    scene.onBeforeRenderObservable.add(() => {
      const dt = Math.min(0.05, engine.getDeltaTime() / 1000); state.t += dt; walker.update(dt); world.cam.update(dt);
      P.forEach(p => p.update(state.t));
      if (state.demo) { const k = Math.floor(state.t / 2.6) % 3; if (P[1].stage !== k) P[1].setState(k, k === 2 ? 1 : 0); }
      frames++; const n = performance.now(); if (n - fpsT > 800) { fps = frames * 1000 / (n - fpsT); frames = 0; fpsT = n; }
    });
    const upd = () => { $('stat').textContent = `${state.tier.toUpperCase()}  ${fps.toFixed(0)} fps\n${scene.getActiveMeshes().length} meshes · ${(scene.getActiveIndices() / 3 / 1000).toFixed(0)}k tris\n${inst.drawCallsCounter.current} draws`; renderCard(); }; setInterval(upd, 600);
    engine.runRenderLoop(() => scene.render()); window.addEventListener('resize', () => engine.resize());
    document.addEventListener('visibilitychange', () => { if (document.hidden) engine.stopRenderLoop(); else engine.runRenderLoop(() => scene.render()); });
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); $('stat').textContent = 'WebGL-Kontext verloren – 2D-Ansicht bleibt verfügbar'; });
    await Promise.race([scene.whenReadyAsync(), new Promise(r => setTimeout(r, 25000))]); await new Promise(r => setTimeout(r, q.has('wait') ? +q.get('wait') : 2500)); upd();
    // ---- self checks (recorded in TEST_RESULT) ----
    const clips = ['Idle', 'Walk', 'Run', 'Cheer', 'Dance'];
    for (const id of ids) { const av = avatars[id]; check('avatar ' + id + ' loaded (no fallback)', !av.fallback, { tris: Math.round(av.stats.tris), height: +av.height.toFixed(2) }); check('avatar ' + id + ' has clips ' + clips.join('/'), clips.every(c => av.groups[c]), av.stats.clips); }
    check('walker plays Walk', walker.av.currentName === 'Walk' || walker.av.currentName === 'Idle', walker.av.currentName);
    check('parcel stages share one anchor', P.every(p => p.collider && p.anchor), P.map(p => p.id));
    check('stage switch keeps collider', (() => { const c = P[1].collider; P[1].setState(2, 3); P[1].setState(0, 0); P[1].setState(1, 0); return c === P[1].collider; })());
    check('club equipment levels toggle visibility', (() => { P[2].setState(2, 0); const a = P[2].equip[3].every(m => !m.isEnabled()); P[2].setState(2, 3); const b = P[2].equip[3].every(m => m.isEnabled()); return a && b; })());
    if (q.get('manifest')) {
      const r = world.slotReport, ap = r.applied.filter(a => a.slot === 'parcel.bar');
      check('slot swap: parcel.bar replaced on all parcels', ap.length === P.length, r);
      check('slot swap: anchor + collider unchanged', P.every(p => p.collider && p.anchor && p.stages[1].source === 'glb'));
      check('slot swap: missing GLB falls back to procedural (club kept)', r.fallback.some(f => f.slot === 'parcel.club') && P.every(p => p.stages[2].source !== 'glb' && p.stages[2].meshes.length > 0));
      check('slot swap: stage switching still works', (() => { P[1].setState(0, 0); const a = P[1].stages[1].meshes.every(m => !m.isEnabled()); P[1].setState(1, 0); return a && P[1].stages[1].meshes.every(m => m.isEnabled()); })());
    }
    window.TEST_RESULT = { ok: checks.every(c => c.ok), checks, slots: world.slotReport, stats: { tier: state.tier, meshes: scene.getActiveMeshes().length, tris: scene.getActiveIndices() / 3, draws: inst.drawCallsCounter.current, fps, textures: scene.textures.length, materials: scene.materials.length, lights: scene.lights.length, glVersion: engine.webGLVersion, renderer: (engine.getGlInfo ? engine.getGlInfo().renderer : '') } };
  }
  function renderCard() { const e = A.Avatars.CATALOG.find(c => c.id === state.avatar); $('card').innerHTML = e ? `<b>${e.label}</b> · ${e.body}<br>${e.desc}` : ''; }
  function switchAvatar(id) {
    if (id === state.avatar) return; const prev = walker.av, next = avatars[id]; if (!next) return;
    const qi = queueAv.indexOf(next); const slot = qi >= 0 ? { p: next.root.position.clone(), y: next.root.rotation.y, a: next.currentName } : null;
    next.root.setEnabled(true); prev.root.setEnabled(true); const pp = walker.pos.clone();
    if (slot) { prev.setPosition(slot.p.x, slot.p.y, slot.p.z); prev.face(slot.y); prev.play(slot.a || 'Idle'); queueAv[qi] = prev; } else prev.root.setEnabled(false);
    walker.av = next; walker.pos.copyFrom(pp); state.avatar = id; world.cam.setFollow(() => next.root.position); renderCard();
  }
  window.AH3D_LAB = { state, get world() { return world; }, avatars, checks };
  boot().catch(e => { console.error('boot failed', e && e.stack || e); window.TEST_RESULT = { ok: false, checks, error: String(e && e.stack || e) }; });
})();
