'use strict';
/* Browsertest der Siegerzeremonie (Headless-Chromium, Software-Rendering: belegt Bild- und Zustandslogik, KEINE FPS).
 * node tools/victory/test_victory_browser.cjs --players 4 [--url http://127.0.0.1:8901/victory/] [--lib /nm/]
 * Je Spielerzahl ein eigener Lauf, damit 2/4/8 parallel laufen können. */
const { chromium } = require('playwright'), assert = require('assert'), fs = require('fs'), path = require('path');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const N = +arg('players', 4), url = arg('url', 'http://127.0.0.1:8901/victory/'), lib = arg('lib', '/nm/'), tier = arg('tier', 'low');
const FX = JSON.parse(fs.readFileSync(path.join(__dirname, '../../aal-you-ready/play/victory/fixtures/game-' + N + '.json'), 'utf8'));
let ok = 0, bad = 0; async function test(name, fn) { try { const r = await fn(); ok++; console.log(`ok   [${N}] ${name}${r ? ' — ' + r : ''}`); } catch (e) { bad++; console.log(`FAIL [${N}] ${name}: ${e.message.split('\n').slice(0, 6).join(' ')}`); } }
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } }), errs = []; p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push(String(e)));
  const open = async q => { await p.goto(`${url}?players=${N}&tier=${tier}&lib=${encodeURIComponent(lib)}&t=0${q || ''}`); await p.waitForFunction('window.ready||window.failed', null, { timeout: 90000 }); const f = await p.evaluate('window.failed'); assert(!f, f); };
  const game = FX.game || FX, table = game.result.table; const num = s => +String(s).replace(/[^\d-]/g, '');
  await open();
  await test('ein Podest und eine Figur je Person, keine leeren Plätze', async () => { const r = await p.evaluate(() => ({ pods: ceremony.pods.length, chars: ceremony.chars.length, roots: ceremony.scene.transformNodes.filter(n => /^pod\d+$/.test(n.name)).length })); assert.deepStrictEqual(r, { pods: N, chars: N, roots: N }); });
  await test('Sieger, Reihenfolge und Beträge der Tafel = result.table', async () => {
    const rows = await p.evaluate(() => { ceremony.seek(ceremony.timeline.race + ceremony.timeline.raceDur + .5); return [...document.querySelectorAll('.vc-row')].map(r => ({ y: r.getBoundingClientRect().y, rank: r.querySelector('.rk').textContent, name: r.querySelector('.nm u').textContent, tot: r.querySelector('.tot').textContent, pr: r.querySelector('.pr').textContent, ca: r.querySelector('.ca').textContent })).sort((a, b) => a.y - b.y); });
    const nm = {}; Object.values(game.players).forEach(q => { nm[q.id] = q.name; }); assert.strictEqual(table[0].playerId, game.result.winnerId);
    assert.deepStrictEqual(rows.map(r => [+r.rank, r.name, num(r.tot), num(r.ca), num(r.pr)]), table.map(t => [t.rank, nm[t.playerId], t.netWorth, t.cash, t.netWorth - t.cash]));
  });
  await test('Tafel: nichts abgeschnitten, im 5-%-Rand, Schrift ≥ 22 px bei 1080p', async () => {
    const r = await p.evaluate(() => { const bad = [], sc = 1080 / innerHeight; let min = 99; document.querySelectorAll('.vc-board *').forEach(e => { if (!e.childNodes.length || ![...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())) return; if (getComputedStyle(e).display === 'none') return; min = Math.min(min, parseFloat(getComputedStyle(e).fontSize) * sc); if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth) bad.push('breit ' + e.textContent); }); const q = document.querySelector('.vc-board').getBoundingClientRect(); if (q.left < innerWidth * .049 || q.top < innerHeight * .049 || q.bottom > innerHeight * .951) bad.push('Rand ' + JSON.stringify(q)); return { bad, min }; }); assert.deepStrictEqual(r.bad, []); assert(r.min >= 22, 'min ' + r.min); return 'kleinste Schrift ' + r.min.toFixed(1) + ' px';
  });
  await test('Tafel im Verlauf: Kopfzeile im Rahmen, Minispielsiege erst beim Endstand', async () => {
    const r = await p.evaluate(() => { const tl = ceremony.timeline, q = s => document.querySelector(s), out = { over: 0, early: 0 }; for (let k = 0; k < .95; k += .1) { ceremony.seek(tl.race + tl.raceDur * k); out.over = Math.max(out.over, q('.vc-legend').getBoundingClientRect().right - q('.vc-rows').getBoundingClientRect().right); if (getComputedStyle(q('.vc-row .mg')).opacity !== '0') out.early++; } ceremony.seek(tl.race + tl.raceDur + .2); out.end = getComputedStyle(q('.vc-row .mg')).opacity; return out; }); assert(r.over <= .5 && !r.early && r.end === '1', JSON.stringify(r)); });
  await test('Endscreen: im sicheren Rand, Knopf fokussierbar, Auszeichnungen vorhanden', async () => {
    const r = await p.evaluate(() => { ceremony.seek(ceremony.timeline.settled + 1); const sc = 1080 / innerHeight; let min = 99; document.querySelectorAll('.vc-end small,.vc-end span,.vc-end u,.vc-end button').forEach(e => { min = Math.min(min, parseFloat(getComputedStyle(e).fontSize) * sc); }); const q = document.querySelector('.vc-end').getBoundingClientRect(); return { top: q.top / innerHeight, bottom: q.bottom / innerHeight, aw: document.querySelectorAll('.vc-awards li').length, min }; }); assert(r.top >= .045 && r.bottom <= .955, JSON.stringify(r)); assert(r.aw > 0); assert(r.min >= 22, 'Schrift ' + r.min); return r.aw + ' Auszeichnungen, kleinste Schrift ' + r.min.toFixed(1) + ' px';
  });
  await test('Bodenkontakt: tiefster Schuhpunkt am Teller (gehäutete Vertices, ganze Zeitachse)', async () => {
    const r = await p.evaluate(() => {
      const B = BABYLON, tl = ceremony.timeline, out = { max: 0, at: '', air: 0, n: 0, off: -9 }, v = new B.Vector3();
      for (let t = .5; t < tl.settled + 4; t += .43) { ceremony.seek(t); for (const c of ceremony.chars) { let lo = 9, far = -9; for (const m of c.src.meshes) { if (!m.skeleton || !/^Shoes$/.test(m.vcPart)) continue; const d = m.getPositionData(true, false), w = m.computeWorldMatrix(true); for (let i = 0; i < d.length; i += 3) { B.Vector3.TransformCoordinatesFromFloatsToRef(d[i], d[i + 1], d[i + 2], w, v); if (v.y < lo) lo = v.y; far = Math.max(far, Math.hypot(v.x - c.pod.L.x, v.z - c.pod.L.z) - c.pod.L.r); } }
        const gap = lo - (1.1 + c.pod.y); out.n++; out.off = Math.max(out.off, far); const jump = c.p.rank === 1 && t > tl.winner && t < tl.crowd; if (jump) out.air = Math.max(out.air, gap); if (jump ? gap < -.02 : Math.abs(gap) > out.max) { out.max = Math.max(out.max, Math.abs(gap)); out.at = c.p.name + ' t=' + t.toFixed(2) + ' ' + gap.toFixed(3); } } }
      return out; });
    assert(r.n > 0 && r.max < .02, JSON.stringify(r)); assert(r.off < 0, 'Fuß über Tellerrand ' + r.off); return `${r.n} Messungen, max. Abweichung ${(r.max * 1000).toFixed(1)} mm (${r.at}), Siegersprung ${(r.air * 100).toFixed(0)} cm`;
  });
  await test('Tasten: Leertaste = nächstes Kapitel, Esc = Endscreen, ohne Wartezeit', async () => {
    const r = await p.evaluate(() => { const k = key => dispatchEvent(new KeyboardEvent('keydown', { key })); ceremony.seek(1); const ch = []; for (let i = 0; i < 4; i++) { k(' '); ch.push(+ceremony.time.toFixed(2)); } const tl = ceremony.timeline; ceremony.seek(1); k('Escape'); return { ch, want: tl.chapters.slice(1).map(c => +c.at.toFixed(2)), esc: ceremony.time === tl.settled, vis: document.querySelector('.vc-end').style.visibility }; }); assert.deepStrictEqual(r.ch, r.want); assert(r.esc && r.vis === 'visible');
  });
  await test('Zustand ist reine Funktion der Zeit (vor/zurück gleich)', async () => { const r = await p.evaluate(() => { const snap = t => { ceremony.seek(t); return JSON.stringify([ceremony.camera.position.asArray(), ceremony.chars.map(c => c.rig.list.map(n => n.rotationQuaternion.asArray().map(x => +x.toFixed(5))))]); }; const t = ceremony.timeline.winner + 1.1, a = snap(t); snap(40); snap(2); return a === snap(t); }); assert(r); });
  await test('Knöpfe: Überspringen, Endstand ansehen, Nächste Partie', async () => {
    await p.evaluate(() => { ceremony.pause(); ceremony.seek(5); }); await p.click('.vc-skip', { timeout: 20000 }); const a = await p.evaluate(() => ceremony.time === ceremony.timeline.settled);
    const r = await p.evaluate(() => { const q = document.querySelectorAll('.vc-btns button'); q[0].click(); const nx = (window.cues || []).map(c => c.name || c[0] || c).includes('next'); q[1].click(); const back = ceremony.time >= ceremony.timeline.results - .01 && ceremony.time < ceremony.timeline.end; ceremony.pause(); return { nx, back }; }); assert(a && r.nx && r.back, JSON.stringify([a, r]));
  });
  await test('spielt in Echtzeit ab und meldet Cues einmal', async () => { const r = await p.evaluate(async () => { window.cues.length = 0; ceremony.pause(); ceremony.seek(ceremony.timeline.winner - .1); ceremony.play(); const t0 = performance.now(); while (ceremony.time < ceremony.timeline.winner + .2 && performance.now() - t0 < 20000) await new Promise(q => setTimeout(q, 50)); ceremony.pause(); return window.cues.map(c => c.name || c[0] || c).filter(c => c === 'winner').length; }); assert.strictEqual(r, 1); });
  await test('dispose räumt Szene, Canvas und Oberfläche weg', async () => { const r = await p.evaluate(() => { ceremony.dispose(); ceremony.dispose(); dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); return [document.querySelectorAll('.vc-ui,.vc-host').length, BABYLON.EngineStore.Instances.length]; }); assert.deepStrictEqual(r, [0, 0]); });
  if (N === 4) { await open('&motion=0'); await test('reduzierte Bewegung: kein Konfetti, feste Kamera, gleiche Werte', async () => { const r = await p.evaluate(() => { const tl = ceremony.timeline; ceremony.seek(tl.winner + .5); const a = ceremony.camera.position.clone(); ceremony.seek(tl.winner + 1.5); return [a.equals(ceremony.camera.position), !!ceremony.scene.getMeshByName('vc_confetti')]; }); assert.deepStrictEqual(r, [true, false]); }); }
  await test('keine Konsolenfehler', async () => assert.deepStrictEqual(errs, []));
  console.log(`[${N}] ${ok} bestanden, ${bad} fehlgeschlagen`); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
