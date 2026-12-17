/* AFTERHOURS avatar lab: line-up of all avatars under club lighting, clip switching, close-up, measurable checks. */
(function () {
  'use strict'; const A = AH3D, B = BABYLON, $ = id => document.getElementById(id), q = new URLSearchParams(location.search);
  const C3 = h => B.Color3.FromHexString(h); const checks = []; const check = (n, ok, info) => checks.push({ name: n, ok: !!ok, info });
  (async function () {
    const canvas = $('c'); const engine = new B.Engine(canvas, true, { stencil: true, preserveDrawingBuffer: q.has('shot') }, false); engine.setHardwareScalingLevel(1 / Math.min(devicePixelRatio || 1, 2));
    const scene = new B.Scene(engine); scene.clearColor = C3('#06070e').toColor4(1); scene.fogMode = B.Scene.FOGMODE_EXP2; scene.fogDensity = 0.02; scene.fogColor = C3('#0d0820');
    const hemi = new B.HemisphericLight('h', new B.Vector3(0, 1, -0.3), scene); hemi.intensity = 0.9; hemi.diffuse = C3('#8a96ff'); hemi.groundColor = C3('#2a1236');
    const mk = (n, c, pos, dir, inten, ang) => { const s = new B.SpotLight(n, pos, dir, ang, 2, scene); s.diffuse = C3(c); s.intensity = inten; return s; };
    mk('key', '#fff1e0', new B.Vector3(0, 6, -7), new B.Vector3(0, -0.55, 1), 260, 1.5); mk('rimC', '#00e5ff', new B.Vector3(-7, 4, 5), new B.Vector3(0.8, -0.35, -1), 320, 1.3); mk('rimM', '#ff2bd6', new B.Vector3(7, 4, 5), new B.Vector3(-0.8, -0.35, -1), 320, 1.3);
    // stage: dark reflective floor, neon ring and backdrop
    const floor = B.MeshBuilder.CreateGround('floor', { width: 40, height: 30 }, scene); floor.position.z = 4; const fm = new B.PBRMaterial('fm', scene); fm.albedoColor = C3('#0b0c12'); fm.metallic = 0.7; fm.roughness = 0.28; floor.material = fm;
    const back = B.MeshBuilder.CreatePlane('back', { width: 40, height: 14 }, scene); back.position.set(0, 6, 11); back.rotation.y = 0; const bm = new B.StandardMaterial('bm', scene); bm.disableLighting = true; bm.diffuseColor = B.Color3.Black(); bm.emissiveTexture = A.canvasTex(scene, 512, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#05050c'); g.addColorStop(1, '#1b0d33'); c.fillStyle = g; c.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) { c.strokeStyle = ['#ff2bd6', '#00e5ff', '#a64bff', '#b6ff3c'][i]; c.shadowColor = c.strokeStyle; c.shadowBlur = 24; c.lineWidth = 5; c.beginPath(); c.arc(w / 2, h * .62, 60 + i * 40, 0, 6.3); c.stroke(); } }, { w: 512, h: 256, wrap: false }); back.material = bm;
    const ring = B.MeshBuilder.CreateTorus('ring', { diameter: 11, thickness: 0.08, tessellation: 64 }, scene); ring.position.set(0, 0.03, 1); ring.material = A.emissiveMat(scene, 'rg', '#00e5ff');
    const cam = new B.ArcRotateCamera('cam', -Math.PI / 2, 1.38, 9.5, new B.Vector3(0, 1.0, 1), scene); cam.minZ = 0.1; cam.lowerRadiusLimit = 1.4; cam.upperRadiusLimit = 16; cam.attachControl(canvas, true); cam.wheelDeltaPercentage = 0.01; cam.fov = 0.8;
    const pipe = new B.DefaultRenderingPipeline('p', true, scene, [cam]); pipe.bloomEnabled = true; pipe.bloomThreshold = 0.62; pipe.bloomWeight = 0.45; pipe.bloomKernel = 48; pipe.bloomScale = 0.5; pipe.fxaaEnabled = true; pipe.imageProcessingEnabled = true; pipe.imageProcessing.toneMappingEnabled = true; pipe.imageProcessing.toneMappingType = 1; pipe.imageProcessing.exposure = 1.25; pipe.imageProcessing.contrast = 1.15; pipe.imageProcessing.vignetteEnabled = true;
    const avs = []; const CAT = A.Avatars.CATALOG; const xs = [-3.6, -1.2, 1.2, 3.6];
    for (let i = 0; i < CAT.length; i++) { const av = new A.Avatars.Avatar(scene, CAT[i], q.get('lod') || 'full'); await av.load('../'); av.setPosition(xs[i], 0, 0); av.face(Math.PI + (i % 2 ? -0.18 : 0.18)); avs.push(av); }
    const CLIPS = ['Idle', 'Walk', 'Run', 'Cheer', 'Dance', 'Wave', 'Talk', 'Punch', 'Hit_reaction']; let clip = q.get('clip') || 'Idle';
    const setClip = c => { clip = c; avs.forEach((a, i) => { a.play(c); if (a.current) { a.current.goToFrame(0); } }); document.querySelectorAll('[data-c]').forEach(b => b.classList.toggle('on', b.dataset.c === c)); };
    const animT = { t: 0 }; scene.onBeforeRenderObservable.add(() => { animT.t += engine.getDeltaTime() / 1000; if (['Walk', 'Run'].includes(clip)) avs.forEach(a => { /* in-place clips: nothing to move */ }); });
    CLIPS.forEach(c => { const b = document.createElement('button'); b.textContent = c.replace('_', ' '); b.dataset.c = c; b.onclick = () => setClip(c); $('rClip').appendChild(b); });
    const views = { 'Alle': [0, 1.0, 1, 9.5, -Math.PI / 2, 1.38], 'Raver': [xs[0], 1.1, 0, 3.6, -Math.PI / 2, 1.4], 'Diva': [xs[1], 1.0, 0, 3.4, -Math.PI / 2, 1.4], 'Doorman': [xs[2], 1.1, 0, 3.8, -Math.PI / 2, 1.4], 'Cyan': [xs[3], 0.95, 0, 3.3, -Math.PI / 2, 1.4], 'Gesicht Raver': [xs[0], 1.62, 0, 1.5, -Math.PI / 2, 1.5], 'Gesicht Diva': [xs[1], 1.5, 0, 1.4, -Math.PI / 2, 1.5], 'Rücken': [0, 1.0, 1, 9.5, Math.PI / 2, 1.38] };
    Object.keys(views).forEach(k => { const b = document.createElement('button'); b.textContent = k; b.onclick = () => { const v = views[k]; cam.setTarget(new B.Vector3(v[0], v[1], v[2])); cam.radius = v[3]; cam.alpha = v[4]; cam.beta = v[5]; }; $('rCam').appendChild(b); });
    setClip(clip); const v = views[q.get('view') || 'Alle']; if (v) { cam.setTarget(new B.Vector3(v[0], v[1], v[2])); cam.radius = v[3]; cam.alpha = v[4]; cam.beta = v[5]; }
    const inst = new B.SceneInstrumentation(scene); let fps = 0, fr = 0, ft = performance.now();
    scene.onAfterRenderObservable.add(() => { fr++; const n = performance.now(); if (n - ft > 700) { fps = fr * 1000 / (n - ft); fr = 0; ft = n; $('stat').textContent = `${fps.toFixed(0)} fps · ${(scene.getActiveIndices() / 3000).toFixed(0)}k tris · ${inst.drawCallsCounter.current} draws`; } });
    engine.runRenderLoop(() => scene.render()); window.addEventListener('resize', () => engine.resize());
    await new Promise(r => setTimeout(r, +(q.get('wait') || 3500)));
    // --- measurable checks ---
    const need = ['Idle', 'Walk', 'Run', 'Cheer', 'Dance'];
    avs.forEach(a => {
      check(a.entry.id + ': GLB loaded, no fallback', !a.fallback, { tris: Math.round(a.stats.tris), height: +a.height.toFixed(2) });
      check(a.entry.id + ': skinned mesh + clips ' + need.join('/'), a.stats.skeletons >= 1 && need.every(n => a.groups[n]), a.stats.clips);
      check(a.entry.id + ': height plausible 1.3–2.1 m', a.height > 1.3 && a.height < 2.1, a.height);
      const bb = a.root.getHierarchyBoundingVectors(true); check(a.entry.id + ': feet on floor (min y within ±8 cm)', Math.abs(bb.min.y) < 0.08, +bb.min.y.toFixed(3));
    });
    // every clip plays without NaN bone transforms
    let nan = 0, tested = 0; for (const a of avs) for (const n of need) { const g = a.groups[n]; if (!g) continue; g.start(false); g.goToFrame((g.from + g.to) / 2); g.pause(); tested++; scene.render(); const bad = a.skinned.some(m => { const t = m.skeleton && m.skeleton.getTransformMatrices(m); return t && Array.prototype.some.call(t, x => !isFinite(x)); }); if (bad) nan++; g.stop(); }
    check('no NaN skin matrices across ' + tested + ' clip samples', nan === 0, nan);
    setClip(clip);
    window.TEST_RESULT = { ok: checks.every(c => c.ok), checks, stats: { avatars: avs.map(a => ({ id: a.entry.id, tris: Math.round(a.stats.tris), height: +a.height.toFixed(2), clips: a.stats.clips.length })), fps, draws: inst.drawCallsCounter.current, materials: scene.materials.length } };
  })().catch(e => { console.error('boot failed', e); window.TEST_RESULT = { ok: false, checks, error: String(e && e.stack || e) }; });
})();
