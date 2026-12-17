/*
 * AFTERHOURS — Performance-Panel für den Teststand (nur mit ?perf=1).
 * Verwendet das BESTEHENDE Panel labs/js/dv3-perf.js unverändert (Live-FPS, Median/p95/max, Auflösung, Tier, 15-Minuten-Test, Bericht, Heap).
 * Diese Datei ist nur der Adapter: stellt die Objekte APP und RENDER bereit, die das Panel erwartet, entfernt die Bedienelemente,
 * die für den Teststand keinen Sinn haben (Profilwechsel A/B/C2, Kessel-Fokus) und ergänzt einen Block mit Netzwerk- und Spielstand
 * plus einem gemeinsamen Bericht zum Kopieren. Liest nur, verändert weder Spiel noch Szene (außer Auflösung/Tier-Schaltern des Panels).
 */
(function (G) {
  'use strict';
  const f1 = x => (Math.round(x * 10) / 10).toFixed(1);
  const pct = (a, p) => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };

  G.AytPerf = {
    /** view = Rückgabe von AYT3D.mount; net = AytNet-Client */
    install(view, net, scriptBase) {
      const app = view.app, B = G.BABYLON, inst = new B.SceneInstrumentation(app.scene); inst.captureFrameTime = true;
      const mark = () => { try { return Math.round(performance.now()); } catch (e) { return 0; } };
      G.APP = { engine: app.engine, scene: app.scene, tier: app.tier, api: { view: m => view.setView(m === 'overview' ? 'overview' : 'follow') } };
      G.RENDER = {
        profile: 'AYT', app: G.APP, active: new Set(), apply() { /* kein Profilwechsel im Teststand */ },
        metrics() {
          const s = app.scene, e = app.engine, am = s.getActiveMeshes();
          return { profile: 'AYT-Teststand', fx: 'ayt', activeTris: Math.round(s.getActiveIndices() / 3), meshes: s.meshes.length, activeMeshes: am.length, materials: s.materials.length,
            textureObjects: s.textures.length, drawCalls: inst.drawCallsCounter.current, lights: s.lights.length, renderW: e.getRenderWidth(), renderH: e.getRenderHeight(),
            hwScale: e.getHardwareScalingLevel(), dpr: window.devicePixelRatio || 1 };
        },
      };
      // Netz: Antwortzeiten der API-Aufrufe aus der Resource-Timing-Liste des Browsers (ohne Änderung an ayt-net.js)
      const rtt = []; let calls = 0;
      try {
        new PerformanceObserver(list => list.getEntries().forEach(en => { if (en.name.indexOf('/api/ayt/') >= 0) { calls++; rtt.push(en.duration); if (rtt.length > 400) rtt.shift(); } })).observe({ type: 'resource', buffered: true });
      } catch (e) { /* ältere Browser: keine Netzwerte */ }
      const t0 = mark();

      const wait = () => {
        const pf = document.getElementById('pf');
        if (!pf || !pf.querySelector('.pnl')) return setTimeout(wait, 300);
        // nicht sinnvolle Bedienelemente entfernen
        const kill = ['A Basis', 'B Mobil', 'C2 Standard', 'Test B/C2 ×2 (4 min)', 'Kessel', 'Ladephasen'];
        pf.querySelectorAll('button').forEach(b => { if (kill.indexOf(b.textContent) >= 0) b.remove(); });
        const pnl = pf.querySelector('.pnl');
        const info = document.createElement('div'); info.className = 'dim'; info.style.cssText = 'white-space:pre-wrap;font:11px ui-monospace,monospace;margin-top:4px';
        const row = document.createElement('div'); row.className = 'row';
        const b = document.createElement('button'); b.textContent = 'Gesamtbericht kopieren';
        const out = document.createElement('textarea'); out.readOnly = true; out.style.display = 'none';
        row.append(b); pnl.append(row, info, out);
        const netText = () => {
          const s = net.snap, g = s && s.game;
          const lines = [`NETZ  API-Aufrufe ${calls} · Antwortzeit Median ${f1(pct(rtt, .5))} ms · p95 ${f1(pct(rtt, .95))} ms · max ${f1(Math.max(0, ...rtt))} ms`];
          if (s) lines.push(`SPIEL  Raum ${s.code} · ${s.status} · Rev ${s.rev}` + (g ? ` · Runde ${g.round}/${g.rounds} · Phase ${g.phase} · ${s.members.filter(m => m.connected).length}/${s.members.length} verbunden` : ''));
          return lines.join('\n');
        };
        setInterval(() => { info.textContent = netText(); }, 1000);
        b.onclick = () => {
          const head = G.PERF ? G.PERF.report(false, 'AFTERHOURS Teststand · Dauer ' + Math.round((mark() - t0) / 1000) + ' s seit Panel-Start') : '(Panel-Bericht nicht verfügbar)';
          const txt = head + '\n' + netText() + '\nURL: ' + location.origin + location.pathname;
          out.value = txt; out.style.display = ''; out.select();
          try { navigator.clipboard && navigator.clipboard.writeText(txt).catch(() => {}); } catch (e) { /* manuell kopieren */ }
        };
      };
      // das bestehende Panel laden (liest APP/RENDER beim Start)
      const el = document.createElement('script'); el.src = (scriptBase || '../labs/js/') + 'dv3-perf.js'; el.onload = wait; document.head.append(el);
    },
  };
})(window);
