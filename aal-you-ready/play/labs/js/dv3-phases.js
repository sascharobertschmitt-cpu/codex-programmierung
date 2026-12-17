/* AFTERHOURS — load-phase instrumentation + loading gate for the mobile test page (lab-only; the game lab does not load this file).
 * Separates network time (PerformanceResourceTiming), asset decoding (texture ready minus response end), scene build (wrapped builders),
 * shader compilation (createShaderProgram CPU time + wait until all materials are ready). Exposes window.PHASES and a progress overlay.
 * The canvas stays hidden until scene.whenReadyAsync() resolved, so meshes whose textures/shaders are still loading can no longer pop in. */
(function (G) {
  'use strict';
  const B = G.BABYLON, DV = G.DV3, now = () => performance.now();
  const P = G.PHASES = { marks: {}, tex: [], shader: { calls: 0, ms: 0 }, builds: {}, gate: true, done: false };
  const mark = (k, t) => { if (P.marks[k] == null) P.marks[k] = t == null ? now() : t; update(); };
  /* ---- overlay ---- */
  let bar, label, wrap, texTotal = 0, texReady = 0, step = 'Lade Engine …', pct = 6;
  const css = '#ld{position:fixed;inset:0;z-index:60;background:#070a12;color:#e8eefc;display:flex;flex-direction:column;align-items:center;justify-content:center;font:14px system-ui,sans-serif;transition:opacity .4s}#ld b{letter-spacing:.2em;font-size:18px}#ld i{font-style:normal;color:#c3ef79;letter-spacing:.3em;font-size:10px;margin-bottom:22px}#ld .tr{width:min(280px,70vw);height:8px;border-radius:6px;background:#1a2236;overflow:hidden}#ld .br{height:100%;width:0;background:linear-gradient(90deg,#46e6ff,#c3ef79);transition:width .25s}#ld small{margin-top:12px;color:#8d9bb8;text-align:center;min-height:2.6em}';
  function ui() { if (wrap || !document.body) return; document.head.append(Object.assign(document.createElement('style'), { textContent: css })); wrap = document.createElement('div'); wrap.id = 'ld'; wrap.innerHTML = '<b>AFTERHOURS</b><i>OWN THE NIGHT.</i><div class="tr"><div class="br"></div></div><small></small>'; document.body.append(wrap); bar = wrap.querySelector('.br'); label = wrap.querySelector('small'); }
  function update() {
    const m = P.marks; let p = 6, s = 'Lade Engine …';
    if (m.boot) { p = 10; s = 'Lade Module und Geometrie …'; } if (m.kitDone) { p = 34; s = 'Baue Welt …'; } if (m.world) { p = 46; s = 'Baue Lokale …'; } if (m.lots) { p = 60; s = 'Baue Details …'; }
    if (m.corners) { p = 68; s = 'Lade Avatare …'; } if (m.avatars) { p = 78; s = 'Lade Texturen …'; }
    if (m.play) { const f = texTotal ? texReady / texTotal : 0; p = 78 + 16 * f; s = `Texturen ${texReady}/${texTotal} · Shader …`; }
    if (m.ready) { p = 100; s = 'Bereit'; }
    pct = Math.max(pct, p); step = s; ui(); if (bar) { bar.style.width = pct + '%'; label.textContent = `${Math.round(pct)} % · ${step}`; }
  }
  mark('scripts'); addEventListener('DOMContentLoaded', update);
  /* ---- shader compile time (CPU side of the link call; with parallel compile the remaining wait shows up in the 'ready' gate) ---- */
  const csp = B.Engine.prototype.createShaderProgram; B.Engine.prototype.createShaderProgram = function () { const t = now(); const r = csp.apply(this, arguments); P.shader.calls++; P.shader.ms += now() - t; return r; };
  /* ---- wrapped builders ---- */
  const wrap1 = (obj, name, key) => { const f = obj[name]; if (!f) return; obj[name] = function () { const t = now(); mark(key + 'Start', t); const r = f.apply(this, arguments); const fin = () => { P.builds[key] = (P.builds[key] || 0) + (now() - t); mark(key); }; if (r && r.then) return r.then(v => { fin(); return v; }); fin(); return r; }; };
  const kl = DV.Kit.prototype.load; DV.Kit.prototype.load = async function () { const t = now(); const r = await kl.apply(this, arguments); P.builds.kitLoad = now() - t; mark('kitDone'); return r; };
  wrap1(DV, 'createWorld', 'world'); wrap1(DV, 'buildLots', 'lots'); wrap1(DV, 'buildCorners', 'corners'); wrap1(DV, 'loadAvatar', 'avatarOne');
  const boot = DV.boot; DV.boot = async function () { mark('boot'); const app = await boot.apply(this, arguments); mark('bootDone'); return app; };
  /* hook the scene the moment app.js assigns APP (before the kit loads) */
  { let _a = G.APP; Object.defineProperty(G, 'APP', { configurable: true, get() { return _a; }, set(v) { _a = v; if (v && v.scene && !P._hooked) { P._hooked = 1; hook(v); } } }); }
  function hook(app) {
    const sc = app.scene; sc.onNewTextureAddedObservable.add(t0 => queueMicrotask(() => { const t = t0; const nm = String(t.url || t.name || ''); if (!/\.(jpg|jpeg|png|webp|ktx2?|basis)(\?|$)/i.test(nm) && !/^blob:/.test(nm)) return; texTotal++; const c = now(); const done = () => { texReady++; P.tex.push({ name: nm.split('/').pop(), created: c, ready: now() }); update(); }; if (t.isReady()) done(); else t.onLoadObservable.addOnce(done); }));
    sc.getEngine().onBeginFrameObservable.addOnce(() => mark('firstFrame'));
    if (B.SceneInstrumentation) { const si = new B.SceneInstrumentation(sc); si.captureFrameTime = si.captureActiveMeshesEvaluationTime = si.captureRenderTargetsRenderTime = si.captureDrawCallsPerfCounter = si.captureRenderTime = true; si.captureCameraRenderTime = true; P.si = si; }
    if (P.gate) { const cv = document.querySelector('#view'); if (cv) cv.style.visibility = 'hidden'; }
  }
  /* play script finished -> wait for textures + shaders, then reveal */
  const iv = setInterval(() => {
    if (!G.TEST_RESULT || !G.APP) return; clearInterval(iv); mark('play'); const sc = G.APP.scene, t = now();
    const lateAv = !!G.APP.avatarsReady; /* late avatars: scene.whenReadyAsync would also wait for the streaming GLBs, so gate on the world only */
    const worldReady = () => lateAv ? new Promise(res => { const tot0 = texTotal, chk = () => { const wm = sc.meshes.filter(m => m.isEnabled(false) && !m.skeleton && m.material && !/^av/.test(m.name)); if (texReady >= tot0 * 0.999 && wm.every(m => m.isReady(false))) res(); else setTimeout(chk, 120); }; chk(); }) : sc.whenReadyAsync();
    worldReady().then(() => { P.builds.readyWait = now() - t; mark('ready'); P.done = true; const cv = document.querySelector('#view'); if (cv) cv.style.visibility = ''; if (wrap) { wrap.style.opacity = 0; setTimeout(() => wrap.remove(), 500); } });
  }, 100);
  /* ---- network aggregation from Resource Timing ---- */
  P.network = function () {
    const g = {}, es = performance.getEntriesByType('resource'), grp = u => /jsdelivr/.test(u) ? '1 Babylon (CDN)' : /\.js(\?|$)/.test(u) ? '2 Game-JS' : /kit\.(json|bin)/.test(u) ? '3 Kit (json+bin)' : /\.glb/.test(u) ? '5 Avatare (GLB)' : /\.(jpg|png|webp)(\?|$)/.test(u) ? '4 Texturen' : null;
    for (const e of es) { const k = grp(e.name); if (!k) continue; const o = g[k] || (g[k] = { n: 0, bytes: 0, start: 1e9, end: 0, sum: 0 }); o.n++; o.bytes += e.encodedBodySize || e.transferSize || 0; o.start = Math.min(o.start, e.startTime); o.end = Math.max(o.end, e.responseEnd); o.sum += e.duration; }
    return g;
  };
  /* texture decode = ready minus response end of that URL (decode + upload latency) */
  P.decode = function () { const es = {}; performance.getEntriesByType('resource').forEach(e => { es[e.name.split('/').pop()] = e; }); let sum = 0, n = 0, max = 0, memMB = 0; const eng = G.APP && G.APP.engine;
    for (const t of P.tex) { const e = es[t.name]; if (e) { const d = Math.max(0, t.ready - e.responseEnd); sum += d; n++; max = Math.max(max, d); } }
    if (eng) for (const it of eng.getLoadedTexturesCache()) { if (it.width && it.height) memMB += it.width * it.height * 4 * (it.generateMipMaps ? 1.333 : 1) / 1048576; }
    return { n, sumMs: sum, maxMs: max, gpuTextureMB: memMB, gpuTextures: eng ? eng.getLoadedTexturesCache().length : 0 }; };
  P.summary = function () { const m = P.marks, f = x => x == null ? 'n/a' : Math.round(x), net = P.network(), dec = P.decode(); return { atMs: Object.fromEntries(Object.entries(m).map(([k, v]) => [k, f(v)])), builds: Object.fromEntries(Object.entries(P.builds).map(([k, v]) => [k, f(v)])), shaderCompileCalls: P.shader.calls, shaderCpuMs: f(P.shader.ms), readyWaitMs: f(P.builds.readyWait), network: Object.fromEntries(Object.entries(net).map(([k, v]) => [k, { n: v.n, MB: +(v.bytes / 1048576).toFixed(2), spanMs: f(v.end - v.start) }])), decode: { textures: dec.n, sumMs: f(dec.sumMs), maxMs: f(dec.maxMs), gpuTextures: dec.gpuTextures, gpuTextureMB: +dec.gpuTextureMB.toFixed(1) } }; };
})(window);
