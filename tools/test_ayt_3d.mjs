#!/usr/bin/env node
/*
 * AFTERHOURS — Abnahmetest WP01 (3D-Integration): N getrennte Browser-Kontexte (= N Handys, eigener localStorage)
 * spielen gegen den lokalen Testserver eine komplette Partie in der 3D-Ansicht.
 * Geprüft:
 *  - alle 40 Felder haben eine eindeutige Zuordnung (Platte + Grundstück/Platzhalter), 16 Grundstücke überlappungsfrei
 *  - an mehreren Prüfpunkten: was jede 3D-Szene zeigt (Besitzer, Stufe, Spielerfelder, aktiver Spieler) == Serverzustand,
 *    und alle Clients zeigen dasselbe
 *  - Kaufen, Ausbauen, Gebühren und Spielende kommen tatsächlich vor; Endstand identisch
 *  - Wiedereinstieg: ein Handy lädt mitten im Spiel neu, die 3D-Szene wird aus dem Serverzustand rekonstruiert
 *  - Messwerte (Draw Calls, aktive Meshes/Dreiecke, Speicherobjekte, Ladezeit) mit und ohne Sichtbarkeitssteuerung
 * Headless Chromium + SwiftShader (Software-WebGL): FPS hier NICHT aussagekräftig, kein echtes Gerät.
 * Babylon 7.54.3 kommt im Test aus dem lokalen npm-Paket (CDN ist in der Testumgebung gesperrt):
 *   BABYLON_NM=/pfad/zu/node_modules node tools/test_ayt_3d.mjs [spieler=4] [screenshotDir]
 */
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const { createApp } = require('./ayt-server.js');
const Map40 = require('../aal-you-ready/play/ayt/ayt-board-map.js');

const N = Number(process.argv[2] || 4), SHOTS = process.argv[3] || null;
const NM = process.env.BABYLON_NM || (() => { try { return path.dirname(path.dirname(require.resolve('babylonjs/package.json'))); } catch (e) { return null; } })();
if (!NM || !fs.existsSync(path.join(NM, 'babylonjs', 'babylon.js'))) { console.log('BABYLON_NM fehlt (Ordner mit babylonjs@7.54.3 und babylonjs-loaders@7.54.3)'); process.exit(2); }
let ok = true;
const check = (c, m) => { console.log((c ? 'ok ' : 'FAIL ') + m); if (!c) ok = false; return c; };
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

// ---------- statische Prüfung: Feldzuordnung ----------
{
  const src = fs.readFileSync(new URL('../aal-you-ready/play/labs/js/dv3-venues.js', import.meta.url), 'utf8'), V = {};
  for (const m of src.matchAll(/(\w+): \{ name: '[^']+', short: '[^']+', W: (\d+), D: (\d+)/g)) V[m[1]] = { W: +m[2], D: +m[3] };
  check(Map40.validate(Object.keys(V)).length === 0, '40 Felder eindeutig zugeordnet, 8 Designs je 2x, Venue-Keys bekannt');
  const R = Map40.lotRects(v => V[v], Map40.placeLots(v => V[v]));
  let overlap = 0; for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const a = R[i], b = R[j]; if (a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1) overlap++; }
  check(R.length === 16 && overlap === 0, '16 Grundstücke ohne Überlappung');
  const H = Map40.HALF, rd = 3, roads = [[-H - rd, H + rd, -H - rd, -H + rd], [-H - rd, H + rd, H - rd, H + rd], [-H - rd, -H + rd, -H - rd, H + rd], [H - rd, H + rd, -H - rd, H + rd]];
  const onRoad = R.filter(r => roads.some(([x0, x1, z0, z1]) => r.x0 < x1 && x0 < r.x1 && r.z0 < z1 && z0 < r.z1)).map(r => r.id);
  check(onRoad.length === 0, 'keine Gebäudefläche auf der Ringstraße' + (onRoad.length ? ': ' + onRoad.join(', ') : ''));
  const P = Map40.placeLots(v => V[v]), maxOff = Math.max(...Object.values(P).map(x => Math.abs(x.offset)));
  console.log('   größter Versatz Gebäude zu Feld: ' + maxOff.toFixed(1) + ' m');
}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ayt3d-'));
const app = createApp({ dataDir: dir, seed: 'wp01-3d', deadlines: { roll: 15000, buy: 15000, manage: 15000, minigame: 15000, battle_pick: 15000, battle: 15000 } });
const server = await new Promise(r => { const s = http.createServer(app.handler).listen(0, '127.0.0.1', () => r(s)); });
const URL0 = `http://127.0.0.1:${server.address().port}/play/ayt/?view=3d&tier=low&maxfps=` + (process.env.MAXFPS || 2);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pages = [], errors = [];
const metrics = {};

async function newPhone(i) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.route('https://cdn.jsdelivr.net/npm/**', r => {
    const m = new URL(r.request().url()).pathname.match(/\/npm\/(babylonjs(?:-loaders)?)@7\.54\.3\/(.+)$/);
    if (!m) return r.abort();
    return r.fulfill({ body: fs.readFileSync(path.join(NM, m[1], m[2])), contentType: 'text/javascript' });
  });
  const p = await ctx.newPage();
  p.on('pageerror', e => errors.push('p' + i + ': ' + e.message));
  return p;
}
const serverRoom = code => app.store.get(code);
const view3d = p => p.waitForFunction(() => window.AYT_VIEW && window.AYT_NET && window.AYT_NET.snap && window.AYT_NET.snap.game, null, { timeout: 120000 });

/** Vergleicht 3D-Darstellung aller Handys mit dem Serverzustand (Revision muss überall gleich sein). */
async function checkpoint(label, code) {
  for (let attempt = 0; attempt < 6; attempt++) {
    await pages[0].waitForTimeout(2200);                                   // > Abfrageintervall 1,8 s
    const g = serverRoom(code).game;
    const views = await Promise.all(pages.map(p => p.evaluate(() => ({ d: window.AYT_VIEW.digest(), rev: window.AYT_NET.snap.game.revision }))));
    if (!views.every(v => v.rev === g.revision && v.d.rev === g.revision)) continue;   // Server hat sich zwischendurch bewegt -> nochmal
    const want = { current: g.phase === 'finished' ? null : g.order[g.seat], players: {}, sites: {} };
    for (const pid of g.order) want.players[pid] = g.players[pid].pos;
    for (const id in g.sites) want.sites[id] = { owner: g.sites[id].owner, tier: g.sites[id].tier };
    const bad = views.map((v, i) => {
      const d = v.d; const diffs = [];
      if (d.current !== want.current) diffs.push('aktiv ' + d.current + '!=' + want.current);
      for (const pid in want.players) if (d.players[pid] !== want.players[pid]) diffs.push(pid + ' Feld ' + d.players[pid] + '!=' + want.players[pid]);
      for (const id in want.sites) if (d.sites[id].owner !== want.sites[id].owner || d.sites[id].tier !== want.sites[id].tier) diffs.push(id);
      return diffs.length ? 'Handy ' + (i + 1) + ': ' + diffs.slice(0, 4).join(', ') : null;
    }).filter(Boolean);
    const owned = Object.values(want.sites).filter(s => s.owner).length, built = Object.values(want.sites).filter(s => s.tier > 0).length;
    return check(bad.length === 0, `Prüfpunkt ${label}: ${N} Handys zeigen Serverstand rev ${g.revision} (Besitz ${owned}, ausgebaut ${built})` + (bad.length ? ' ' + bad.join(' | ') : ''));
  }
  return check(false, `Prüfpunkt ${label}: keine stabile gemeinsame Revision erreicht`);
}

/** Ein Spielzug-Schritt je Handy: Minispiel abgeben, sonst Kaufen > Ausbauen > Primärknopf > erster Knopf. */
async function stepAll() {
  let finished = 0;
  for (const p of pages) {
    const s = await p.evaluate(() => {
      const r = document.querySelector('#react'); const b = [...document.querySelectorAll('#panel button[data-a]:not([disabled])')];
      const pick = b.find(x => x.dataset.a === 'buy') || b.find(x => x.dataset.a === 'upgrade') || b.find(x => x.dataset.a === 'battle_choose') || b.find(x => x.classList.contains('primary')) || b[0];
      return { fin: document.querySelector('#round').textContent === 'Spielende', react: r ? r.className : null, sel: pick ? { a: pick.dataset.a, p: pick.dataset.p || null } : null };
    });
    if (s.fin) { finished++; continue; }
    // Knöpfe werden über ihre echten Klick-Handler ausgelöst (el.click()); Playwright-Aktionsprüfungen kosten unter Software-WebGL ~2 s je Klick
    if (s.react !== null) { await p.$eval('#react', b => b.click()).catch(() => {}); await p.waitForSelector('#react.go', { timeout: 5000 }).catch(() => {}); await p.$eval('#react', b => b.click()).catch(() => {}); continue; }
    if (s.sel) { const sel = `#panel button[data-a="${s.sel.a}"]` + (s.sel.p ? `[data-p='${s.sel.p}']` : '') + ':not([disabled])'; await p.$eval(sel, b => b.click()).catch(() => {}); }
  }
  return finished;
}

try {
  for (let i = 0; i < N; i++) pages.push(await newPhone(i));
  const tLoad = Date.now();
  await pages[0].goto(URL0); await pages[0].fill('#name', 'Host'); await pages[0].click('#create');
  await pages[0].waitForSelector('#lobby:not(.hide)'); const code = (await pages[0].textContent('#lcode')).trim();
  for (let i = 1; i < N; i++) {
    await pages[i].goto(URL0.replace('?', '?code=' + code + '&')); await pages[i].fill('#name', 'Gast' + i); await pages[i].click('#join');
    await pages[i].waitForSelector('#lobby:not(.hide)'); await pages[i].click(`#avatars button:nth-child(${i + 1})`);
  }
  await pages[0].waitForFunction(n => document.querySelectorAll('#lmembers li').length === n, N);
  await pages[0].waitForFunction(() => !document.querySelector('#preset').disabled);
  await pages[0].selectOption('#preset', 'short');
  await pages[0].waitForFunction(() => document.querySelector('#preset').value === 'short' && !document.querySelector('#preset').disabled);
  await pages[0].click('#start');
  for (const p of pages) await view3d(p);
  await Promise.all(pages.map(p => p.evaluate(() => window.AYT_VIEW.ready().then(() => 1))));
  metrics.loadSeconds = Math.round((Date.now() - tLoad) / 100) / 10;
  check(true, `${N} Handys in der 3D-Ansicht (Spielstart bis alle Szenen bereit: ${metrics.loadSeconds} s inkl. Lobby)`);
  check((await pages[0].evaluate(() => document.querySelector('#board').classList.contains('hide'))) === true, '2D-Brett ausgeblendet, 3D aktiv');
  metrics.start = await pages[0].evaluate(() => window.AYT_VIEW.stats());
  await checkpoint('Start', code);
  if (SHOTS) await pages[0].screenshot({ path: path.join(SHOTS, 'wp01-start-follow.png') });

  const t0 = Date.now(); let reloaded = false, cps = 0, shotMid = false, lastLog = 0;
  while (Date.now() - t0 < 2400000) {
    const fin = await stepAll();
    if (fin === N) break;
    const g = serverRoom(code).game;
    if (Date.now() - lastLog > 30000) { lastLog = Date.now(); console.log(`.. ${Math.round((Date.now() - t0) / 1000)} s: Runde ${g.round}/${g.rounds}, rev ${g.revision}, Phase ${g.phase}`); }
    if (!reloaded && g.round >= 3) {                                        // Wiedereinstieg: Handy 2 lädt neu (Browser im Hintergrund beendet)
      await pages[1].reload(); await view3d(pages[1]); await pages[1].evaluate(() => window.AYT_VIEW.ready().then(() => 1)); reloaded = true;
      check(true, 'Handy 2 neu geladen, 3D-Szene neu aufgebaut');
      await checkpoint('nach Wiedereinstieg', code);
    }
    if (cps < 3 && g.round >= 3 + cps * 3) { cps++; await checkpoint('Runde ' + g.round, code); }
    if (!shotMid && SHOTS && Object.values(g.sites).filter(s => s.tier > 0).length >= 3) {
      shotMid = true;
      await pages[0].screenshot({ path: path.join(SHOTS, 'wp01-mid-follow.png') });
      await pages[2 % N].click('#b3over'); await pages[2 % N].waitForTimeout(2500); await pages[2 % N].screenshot({ path: path.join(SHOTS, 'wp01-mid-overview.png') }); await pages[2 % N].click('#b3follow');
    }
    await pages[0].waitForTimeout(150);
  }
  const room = serverRoom(code), g = room.game;
  check(room.status === 'finished', `Spielende erreicht (${g.revision} Aktionen, ${Math.round((Date.now() - t0) / 1000)} s)`);
  const types = {}; g.log.forEach(e => { types[e.type] = (types[e.type] || 0) + 1; });
  check((types.bought || 0) > 0, 'Kaufen: ' + (types.bought || 0) + 'x');
  check((types.upgraded || 0) > 0, 'Ausbauen: ' + (types.upgraded || 0) + 'x (Bar/Club)');
  check((types.fee || 0) > 0, 'Gebühren gezahlt: ' + (types.fee || 0) + 'x');
  metrics.events = types;
  for (const p of pages) await p.waitForFunction(() => document.querySelector('#round').textContent === 'Spielende', null, { timeout: 20000 }).catch(() => {});
  await checkpoint('Spielende', code);
  const ends = await Promise.all(pages.map(p => p.evaluate(() => document.querySelector('#panel table') ? document.querySelector('#panel table').innerText : '')));
  check(ends[0].length > 0 && new Set(ends).size === 1, 'alle Handys zeigen denselben Endstand');

  // ---------- Messwerte: Sichtbarkeitssteuerung an/aus, Folgen/Übersicht ----------
  const p0 = pages[0];
  const measure = async (cull, mode) => { await p0.evaluate(([c, m]) => { window.AYT_VIEW.setCull(c); window.AYT_VIEW.setView(m); window.AYT_VIEW.setMaxFps(0); }, [cull, mode]); await p0.waitForTimeout(2500); return p0.evaluate(() => window.AYT_VIEW.stats()); };
  metrics.followCull = await measure(true, 'follow');
  metrics.followNoCull = await measure(false, 'follow');
  metrics.overview = await measure(true, 'overview');
  if (SHOTS) { await p0.screenshot({ path: path.join(SHOTS, 'wp01-end-overview.png') }); await measure(true, 'follow'); await p0.screenshot({ path: path.join(SHOTS, 'wp01-end-follow.png'), fullPage: true }); }
  check(metrics.followCull.lotsEnabled < metrics.followNoCull.lotsEnabled, `Sichtbarkeitssteuerung aktiv: Grundstücke ${metrics.followNoCull.lotsEnabled} -> ${metrics.followCull.lotsEnabled}, Auswahl aktiver Meshes ${metrics.followNoCull.evalMs} -> ${metrics.followCull.evalMs} ms/Bild, Draw Calls ${metrics.followNoCull.drawCalls} -> ${metrics.followCull.drawCalls} (Frustum-Culling entfernt Unsichtbares ohnehin)`);
  check(errors.length === 0, 'keine JS-Fehler' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
} catch (e) { console.log('FAIL ' + (e.stack || e.message).split('\n').slice(0, 3).join(' ')); ok = false; }
console.log('METRICS ' + JSON.stringify(metrics));
await browser.close(); server.close(); fs.rmSync(dir, { recursive: true, force: true });
console.log(ok ? 'WP01-3D-TEST BESTANDEN' : 'WP01-3D-TEST FEHLGESCHLAGEN'); process.exit(ok ? 0 : 1);
