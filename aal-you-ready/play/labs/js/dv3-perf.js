/* AFTERHOURS — on-device performance panel for the render test page (no developer console needed).
 * Frame-time statistics (median / p95 / max / FPS), profile switch B <-> C2, render-scale switch, A/B/A/B timed test, 15-minute log, copyable report.
 * Lab-only; reads APP/RENDER, changes nothing in game state. */
(function (G) {
  'use strict';
  const q = new URLSearchParams(location.search), $ = (t, p, c) => { const e = document.createElement(t); if (p) Object.assign(e, p); if (c) c.forEach(x => e.append(x)); return e; };
  const pct = (a, p) => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
  const f1 = x => (Math.round(x * 10) / 10).toFixed(1);
  const css = `#pf{position:fixed;left:0;right:0;bottom:0;z-index:50;font:12px/1.3 system-ui,sans-serif;color:#e8eefc;pointer-events:none}
  #pf *{box-sizing:border-box}#pf .pnl{pointer-events:auto;margin:6px;background:#0b0f1ae8;border:1px solid #2c3550;border-radius:12px;padding:8px}
  #pf .row{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0}#pf button{flex:1;min-width:64px;min-height:44px;border-radius:10px;border:1px solid #2c3550;background:#151c2e;color:#e8eefc;font:600 13px system-ui}
  #pf button.on{border-color:#c3ef79;color:#c3ef79}#pf .big{font:700 20px ui-monospace,monospace}#pf .dim{color:#8d9bb8}#pf .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;text-align:center}
  #pf textarea{width:100%;height:90px;background:#05070c;color:#cfe;border:1px solid #2c3550;border-radius:8px;font:11px ui-monospace,monospace}#pf .tog{position:absolute;right:8px;top:-42px;pointer-events:auto;min-height:36px;flex:none;padding:0 12px}`;
  const boot = () => {
    const A = G.APP, R = G.RENDER; if (!A || !R || !R.app || !A.engine) return setTimeout(boot, 300);
    document.head.append($('style', { textContent: css }));
    const root = $('div', { id: 'pf' }), pnl = $('div', { className: 'pnl' }), tog = $('button', { className: 'tog', textContent: 'Panel' });
    let open = q.get('panel') !== '0'; tog.onclick = () => { open = !open; pnl.style.display = open ? '' : 'none'; };
    const ph = $('div', { className: 'dim', style: 'display:none;white-space:pre-wrap;font:11px ui-monospace,monospace;max-height:34vh;overflow:auto' }), live = $('div'), info = $('div', { className: 'dim' }), msg = $('div', { className: 'dim' }), out = $('textarea', { readOnly: true, style: 'display:none' });
    const rowP = $('div', { className: 'row' }), rowV = $('div', { className: 'row' }), rowT = $('div', { className: 'row' });
    const bt = {}, mk = (row, key, label, fn) => { const b = $('button', { textContent: label }); b.onclick = fn; bt[key] = b; row.append(b); return b; };
    pnl.append(live, rowP, rowV, rowT, ph, msg, info, out); root.append(tog, pnl); document.body.append(root);

    /* ---- frame statistics: time between rendered frames (what the player feels), per profile+scale bucket ---- */
    const key = () => `${R.profile}|${A.tier}|x${(1 / A.engine.getHardwareScalingLevel()).toFixed(2)}`;
    const win = [], buckets = {}; let last = performance.now(), frames = 0, t0 = last, log = null;
    A.scene.onAfterRenderObservable.add(() => {
      const now = performance.now(), dt = now - last; last = now; if (dt > 1000) return; frames++;
      win.push(dt); if (win.length > 300) win.shift();
      const k = key(), b = buckets[k] || (buckets[k] = { dt: [], n: 0 }); b.n++; if (b.dt.length < 20000) b.dt.push(dt);
      if (log) log.cur.push(dt);
    });
    const stat = a => ({ med: pct(a, .5), p95: pct(a, .95), max: Math.max(0, ...a), fps: a.length ? 1000 / (a.reduce((s, x) => s + x, 0) / a.length) : 0, n: a.length });
    const cur = () => stat(win);

    /* ---- controls ---- */
    for (const p of ['A', 'B', 'C2']) mk(rowP, 'p' + p, p === 'A' ? 'A Basis' : p === 'B' ? 'B Mobil' : 'C2 Standard', () => { R.apply(p); refreshBtn(); });
    mk(rowV, 'vo', 'Übersicht', () => A.api && A.api.view('overview'));
    mk(rowV, 'vk', 'Kesselhaus', () => A.api && A.api.view('close', 'f08'));
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    mk(rowV, 's1', 'Auflösung 1×', () => { A.engine.setHardwareScalingLevel(1); A.engine.resize(); refreshBtn(); });
    mk(rowV, 'sd', 'Nativ ×' + dpr.toFixed(1), () => { A.engine.setHardwareScalingLevel(1 / dpr); A.engine.resize(); refreshBtn(); });
    for (const t of ['low', 'mid', 'high']) mk(rowT, 't' + t, 'Tier ' + t, () => { const u = new URL(location.href); u.searchParams.set('tier', t); u.searchParams.set('profile', R.profile); location.href = u.toString(); });
    mk(rowT, 'ab', 'Test B/C2 ×2 (4 min)', () => runAB());
    mk(rowT, 'long', '15 min Dauertest', () => runLong());
    mk(rowT, 'rep', 'Bericht', () => report(true));
    mk(rowT, 'ph', 'Ladephasen', () => { ph.style.display = ph.style.display === 'none' ? '' : 'none'; renderPh(); });
    const refreshBtn = () => { for (const p of ['A', 'B', 'C2']) bt['p' + p].classList.toggle('on', R.profile === p || (p === 'C2' && R.profile === 'C')); for (const t of ['low', 'mid', 'high']) bt['t' + t].classList.toggle('on', A.tier === t); const sc = A.engine.getHardwareScalingLevel(); bt.s1.classList.toggle('on', sc === 1); bt.sd.classList.toggle('on', sc !== 1); };
    refreshBtn();

    /* ---- timed runs ---- */
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    let busy = false;
    async function runAB() { // B, C2, B, C2 — 60 s each after a 5 s warm-up; alternating cancels thermal drift
      if (busy) return; busy = true; const keepP = R.profile; const res = [];
      for (const p of ['B', 'C2', 'B', 'C2']) {
        R.apply(p); refreshBtn(); win.length = 0; const a = []; const h = () => 0; msg.textContent = `Test ${p}: Aufwärmen …`; await sleep(5000); const mark = performance.now(); log = { cur: a };
        while (performance.now() - mark < 60000) { msg.textContent = `Test ${p}: ${Math.round((performance.now() - mark) / 1000)}/60 s · ${f1(cur().fps)} FPS`; await sleep(500); }
        log = null; res.push({ profile: p, ...stat(a) });
      }
      busy = false; R.apply(keepP); refreshBtn(); msg.textContent = 'Test fertig.';
      const lines = res.map(r => `${r.profile.padEnd(3)} median ${f1(r.med)} ms · p95 ${f1(r.p95)} ms · max ${f1(r.max)} ms · ${f1(r.fps)} FPS (${r.n} Frames)`); report(true, 'A/B-Test (B,C2,B,C2; je 60 s nach 5 s Aufwärmen)\n' + lines.join('\n'));
    }
    async function runLong() { // 15 minutes on the current profile, one line per minute
      if (busy) return; busy = true; const mins = [], p = R.profile; msg.textContent = '15-Minuten-Test läuft (Bildschirm anlassen) …';
      for (let m = 1; m <= 15; m++) { const a = []; log = { cur: a }; const m0 = performance.now(); while (performance.now() - m0 < 60000) { msg.textContent = `Dauertest ${p}: Minute ${m}/15 · ${f1(cur().fps)} FPS`; await sleep(1000); } log = null; const s = stat(a); mins.push(`min ${String(m).padStart(2)}: median ${f1(s.med)} ms · p95 ${f1(s.p95)} ms · max ${f1(s.max)} ms · ${f1(s.fps)} FPS` + (performance.memory ? ` · heap ${Math.round(performance.memory.usedJSHeapSize / 1048576)} MB` : '')); }
      busy = false; msg.textContent = 'Dauertest fertig.'; report(true, '15-Minuten-Test, Profil ' + p + '\n' + mins.join('\n'));
    }
    function device() {
      const gl = A.engine._gl, ex = gl && gl.getExtension('WEBGL_debug_renderer_info');
      return { ua: navigator.userAgent, gpu: ex ? gl.getParameter(ex.UNMASKED_RENDERER_WEBGL) : 'n/a', dpr: window.devicePixelRatio, screen: `${screen.width}x${screen.height}`, viewport: `${innerWidth}x${innerHeight}`, render: `${A.engine.getRenderWidth()}x${A.engine.getRenderHeight()}`, hwScale: A.engine.getHardwareScalingLevel(), tier: A.tier, webgl: A.engine.webGLVersion, cores: navigator.hardwareConcurrency, ramGB: navigator.deviceMemory || 'n/a', babylon: G.BABYLON.Engine.Version, build: 'mobile-test-1' };
    }
    function report(show, head) {
      const lines = [`AFTERHOURS Render-Test · ${new Date().toISOString()}`, head || '', 'Gerät: ' + JSON.stringify(device()), 'Metriken: ' + JSON.stringify(R.metrics()), 'Buckets (Profil|Tier|Skalierung):'];
      for (const k in buckets) { const s = stat(buckets[k].dt); lines.push(`  ${k}: median ${f1(s.med)} ms, p95 ${f1(s.p95)} ms, max ${f1(s.max)} ms, ${f1(s.fps)} FPS, ${buckets[k].n} Frames`); }
      lines.push('Ladephasen:\n' + phText());
      lines.push('Notiz: Akku/Temperatur/Gerät-Modell bitte ergänzen; Ziel vorläufig 30 FPS = 33,3 ms, optional 60 FPS = 16,7 ms.');
      const txt = lines.filter(Boolean).join('\n'); out.value = txt; out.style.display = show ? '' : 'none'; if (show) { out.select(); try { navigator.clipboard && navigator.clipboard.writeText(txt).catch(() => { }); } catch (e) { } } return txt;
    }
    const PH = () => G.PHASES;
    function phText() {
      const P = PH(); if (!P) return 'Phasen-Messung nicht geladen.'; const S = P.summary(), m = S.atMs, L = [];
      const ms = x => x == null || x === 'n/a' ? '   –  ' : String(x).padStart(6) + ' ms';
      L.push('LADEPHASEN (ab Seitenstart)'); L.push(`Skripte fertig      ${ms(m.scripts)}`); L.push(`Boot-Start          ${ms(m.boot)}`); L.push(`Kit geladen         ${ms(m.kitDone)}  (Netz+Parse ${S.builds.kitLoad} ms)`); L.push(`Welt gebaut         ${ms(m.world)}  (${S.builds.world} ms)`); L.push(`Lokale gebaut       ${ms(m.lots)}  (${S.builds.lots} ms)`); L.push(`Details/Marker      ${ms(m.corners)}  (${S.builds.corners} ms)`); L.push(`Avatare geladen     ${ms(m.avatars || m.play)}  (je ${S.builds.avatarOne} ms Summe)`);
      L.push(`Spiel-Skript fertig ${ms(m.play)}`); L.push(`Warten Texturen+Shader ${S.readyWaitMs ?? '…'} ms → bereit bei ${ms(m.ready)}`);
      L.push('NETZ (Anzahl · MB · Zeitspanne)'); for (const k in S.network) L.push(`  ${k.slice(2).padEnd(18)} ${String(S.network[k].n).padStart(3)} · ${String(S.network[k].MB).padStart(5)} MB · ${S.network[k].spanMs} ms`);
      L.push(`DECODIERUNG Texturen: ${S.decode.textures} Stück, Warte+Decode je Textur max ${S.decode.maxMs} ms (Summe ${S.decode.sumMs} ms läuft parallel, keine Wanduhrzeit) · GPU-Texturen ${S.decode.gpuTextures} ≈ ${S.decode.gpuTextureMB} MB`);
      L.push(`SHADER: ${S.shaderCompileCalls} Programme, CPU ${S.shaderCpuMs} ms (+ Wartezeit oben)`);
      if (P.si) L.push(`FRAME-CPU: gesamt ${f1(P.si.frameTimeCounter.lastSecAverage)} ms · aktive Meshes ${f1(P.si.activeMeshesEvaluationTimeCounter.lastSecAverage)} ms · Zeichnen ${f1(P.si.drawCallsTimeCounter ? P.si.drawCallsTimeCounter.lastSecAverage : 0)} ms · Render-Targets/Schatten ${f1(P.si.renderTargetsRenderTimeCounter.lastSecAverage)} ms · Draw Calls ${P.si.drawCallsCounter.current}`);
      return L.join('\n');
    }
    function renderPh() { if (ph.style.display !== 'none') ph.textContent = phText(); }
    setInterval(renderPh, 1000);
    G.PERF = { report, cur, buckets };

    /* ---- live readout ---- */
    setInterval(() => {
      const s = cur(), m = R.metrics(), warn = s.med > 33.3 ? '#ff6b6b' : s.med > 16.7 ? '#ffd166' : '#c3ef79';
      live.innerHTML = `<div class="grid"><div><div class="big" style="color:${warn}">${f1(s.fps)}</div><span class="dim">FPS</span></div><div><div class="big">${f1(s.med)}</div><span class="dim">Median ms</span></div><div><div class="big">${f1(s.p95)}</div><span class="dim">p95 ms</span></div><div><div class="big">${f1(s.max)}</div><span class="dim">max ms</span></div></div>`;
      info.textContent = `Profil ${R.profile} · Tier ${A.tier} · ${m.renderW}×${m.renderH} (DPR ${m.dpr}) · ${(m.activeTris / 1000).toFixed(0)}k Dreiecke · ${m.activeMeshes} Meshes · ${m.lights} Lichter` + (performance.memory ? ` · Heap ${Math.round(performance.memory.usedJSHeapSize / 1048576)} MB` : '') + ` · ${Math.round((performance.now() - t0) / 1000)} s`;
    }, 500);
  };
  if (document.readyState !== 'loading') boot(); else addEventListener('DOMContentLoaded', boot);
})(window);
