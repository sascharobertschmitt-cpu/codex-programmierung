'use strict';
/* Zählwerte je Stufe: Draw Calls (SceneInstrumentation, gesamt), Dreiecke, Schatten-Pass separat, Materialien, Texturen, übertragene Bytes.
 * node tools/victory/measure.cjs --tier mid --players 4   |  Headless: KEINE Aussage über FPS oder Ladezeit auf Geräten. */
const { chromium } = require('playwright'); const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
(async () => {
  const tier = arg('tier', 'mid'), n = arg('players', '4'), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 640, height: 360 } }), by = {};
  const wait = []; p.on('response', r => r.url().startsWith('blob:') || wait.push(r.body().then(d => { const u = new URL(r.url()).pathname, k = /babylon/.test(u) ? 'babylon' : /\.glb$/.test(u) ? 'figuren' : /\.(jpg|png|webp)$/.test(u) ? 'texturen' : /woff2$/.test(u) ? 'schrift' : 'code'; by[k] = (by[k] || 0) + d.length; }).catch(() => {})));
  await p.goto(`${arg('url', 'http://127.0.0.1:8901/victory/')}?players=${n}&tier=${tier}&t=0&ui=0&lib=${arg('lib', '/nm/')}`); await p.waitForFunction('window.ready||window.failed', null, { timeout: 90000 }); await Promise.all(wait);
  const r = await p.evaluate(() => { const s = ceremony.scene, I = new BABYLON.SceneInstrumentation(s), tl = ceremony.timeline, out = {}; const sg = s.lights.map(l => l.getShadowGenerator && l.getShadowGenerator()).find(Boolean);
    for (const [k, t] of [['Einzug', 3.6], ['Platz 2', tl.reveals[2].at + 1.2], ['Sieger', tl.winner + 1.2], ['Publikum', tl.crowd + .7], ['Gegenschuss', tl.over + .8], ['Totale', tl.wide + 1], ['Endscreen', tl.settled + 1]]) { ceremony.seek(t); ceremony.seek(t); const m = sg && sg.getShadowMap(), dc = I.drawCallsCounter.current, st = ceremony.stats(); let sdc = 0, st3 = 0; if (m) { const e = m.refreshRate; m.refreshRate = 0; m.renderList.forEach(q => { if (q.isEnabled() && q.isVisible) st3 += q.getTotalIndices() / 3; }); m.renderListPredicate = null; const keep = m.renderList; m.renderList = []; ceremony.seek(t); ceremony.seek(t); sdc = dc - I.drawCallsCounter.current; m.renderList = keep; m.refreshRate = e; }
      out[k] = { drawCalls: dc, davonSchatten: sdc, dreiecke: st.triangles, schattenDreiecke: Math.round(st3) }; }
    const st = ceremony.stats(); return { out, meshes: st.meshes, materials: st.materials, textures: st.textures, lights: st.lights, tierRes: ceremony.engine.getHardwareScalingLevel() }; });
  const mb = {}; for (const k in by) mb[k] = +(by[k] / 1048576).toFixed(2); console.log(JSON.stringify({ tier, n, mb, ...r })); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
