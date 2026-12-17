#!/usr/bin/env node
/*
 * AFTERHOURS — WP03: Browser-Abnahme des GEHOSTETEN Teststands (Worker + Durable Object oder lokaler Node-Server).
 * N getrennte Browser-Kontexte (= N Handys) öffnen die Adressen so, wie echte Spieler sie bekommen:
 *   Host:  <base>/play/ayt/?key=<Schlüssel>&perf=1        Gäste: der Einladungslink aus der Lobby
 * Geprüft: Host-Link legt an, Einladungslink tritt bei (ohne Schlüssel), Lobby, Start, 3D-Szene auf allen Handys, Performance-Panel,
 * einige Züge, 3D == Serverstand auf jedem Handy, Neuladen (Wiedereinstieg), keine JS-Fehler, Schlüssel nicht in Adresse/Links.
 *   node tools/test_ayt_hosted_browser.mjs --base http://127.0.0.1:8799 --key testkey-123 [--phones 4] [--shots dir]
 * Headless Chromium + SwiftShader: FPS und Ladezeit sind NICHT aussagekräftig (kein Gerät). Babylon kommt vom Teststand selbst (/vendor).
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const BASE = arg('--base'), KEY = arg('--key'), N = Number(arg('--phones') || 4), SHOTS = arg('--shots');
if (!BASE || !KEY) { console.log('--base und --key nötig'); process.exit(2); }
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let ok = true;
const check = (c, m) => { console.log((c ? 'ok ' : 'FAIL ') + m); if (!c) ok = false; return c; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const br = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const phones = [];
for (let i = 0; i < N; i++) {
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(), errs = [];
  page.on('pageerror', e => errs.push(String(e))); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  phones.push({ ctx, page, errs, i });
}
const [host, ...guests] = phones;
await host.page.goto(`${BASE}/play/ayt/?key=${encodeURIComponent(KEY)}&perf=1`);
await host.page.fill('#name', 'Host'); await host.page.click('#create');
await host.page.waitForSelector('#lobby:not(.hide)', { timeout: 20000 });
const invite = (await host.page.textContent('#invite')).trim(), code = (await host.page.textContent('#lcode')).trim();
check(/^[A-Z2-9]{6}$/.test(code) && invite.includes('code=' + code), 'Host-Link legt Spiel an, Einladungslink enthält den Code: ' + invite);
check(!invite.includes(KEY) && !host.page.url().includes(KEY), 'Einladungsschlüssel steht weder im Einladungslink noch in der Adresszeile des Hosts');
await Promise.all(guests.map(async g => {
  await g.page.goto(invite);
  await g.page.fill('#name', 'Gast ' + g.i); await g.page.click('#join');
  await g.page.waitForSelector('#lobby:not(.hide)', { timeout: 20000 });
}));
await host.page.waitForFunction(n => document.querySelectorAll('#lmembers li').length === n, N, { timeout: 20000 });
check(true, `${N} Handys in der Lobby`);
// Gast ohne Schlüssel kann nichts anlegen
const g0 = guests[0];
const denied = await g0.page.evaluate(async () => (await (await fetch('/api/ayt/create', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'X' }) })).json()).error);
check(denied === 'invite_required' || denied === 'create_disabled', 'Gast ohne Schlüssel kann kein Spiel anlegen (' + denied + ')');
await host.page.click('#start');
await Promise.all(phones.map(p => p.page.waitForSelector('#game:not(.hide)', { timeout: 20000 })));
const t0 = Date.now();
await Promise.all(phones.map(p => p.page.waitForFunction(() => (() => { try { return !!(window.AYT_VIEW && window.AYT_VIEW.digest().avatarsLoaded); } catch (e) { return false; } })(), null, { timeout: 180000 })));
check(true, `3D-Szene auf allen ${N} Handys bereit (${Math.round((Date.now() - t0) / 1000)} s nach Start, headless)`);
await host.page.waitForSelector('#pf .pnl', { timeout: 20000 }).then(() => check(true, 'Performance-Panel erscheint mit ?perf=1'), () => check(false, 'Performance-Panel fehlt'));
const noPanel = await g0.page.$('#pf');
check(!noPanel, 'Gäste ohne ?perf=1 sehen kein Panel');
await sleep(3500);
const panel = await host.page.$eval('#pf .pnl', e => e.innerText);
check(/FPS/.test(panel) && /NETZ\s+API-Aufrufe/.test(panel) && /SPIEL\s+Raum/.test(panel), 'Panel zeigt FPS, Netz- und Spielstand');
check(!/B Mobil|C2 Standard|Kessel/.test(panel), 'Panel enthält keine unpassenden Profil-Schalter');

// Züge: gespielt über Netz-Clients mit den Sitzungen der Handys (Software-WebGL macht Klicks im Browser zu langsam, siehe WP01); die Handys zeigen den Stand per Abfrage
const Net = require('../aal-you-ready/play/ayt/ayt-net.js'), Bots = require('../aal-you-ready/play/js/bots.js'), Rng = require('../aal-you-ready/play/js/rng.js');
const sessions = await Promise.all(phones.map(p => p.page.evaluate(() => JSON.parse(localStorage.getItem('afterhours-ayt-session')))));
const clients = sessions.map(se => Net.createClient({ base: BASE + '/api/ayt/', fetch, storage: { getItem: () => JSON.stringify(se), setItem() {}, removeItem() {} }, retries: 1 }));
clients.forEach(c => c.resume());
const rs = clients.map((_, i) => Rng.fromSeed('hb' + i)), seen = {};
for (let k = 0; k < 400; k++) {
  for (let i = 0; i < clients.length; i++) {
    const snap = await clients[i].refresh(true); if (snap.status !== 'playing') continue;
    const g = snap.game, me = snap.you.playerId;
    try {
      if (g.phase === 'minigame' && g.minigame && g.minigame.submitted.indexOf(me) < 0) { if (g.pending.gameId === 'tap') { await new Promise(res => setTimeout(res, 7300)); await clients[i].act('minigame_submit', { matchId: g.minigame.matchId, taps: 60 }); } else await clients[i].act('minigame_submit', { matchId: g.minigame.matchId, reactionMs: 300 }); seen.mini = (seen.mini || 0) + 1; continue; }
      const a = Bots.nextAction(g, me, Bots.POLICIES.balanced, rs[i]); if (!a || a.type === '__minigame__') continue;
      const par = Object.assign({}, a); delete par.type; await clients[i].act(a.type, par); seen[a.type] = (seen[a.type] || 0) + 1;
    } catch (e) { seen['err:' + (e.code || e.message)] = (seen['err:' + (e.code || e.message)] || 0) + 1; }
  }
  if ((seen.roll || 0) >= N * 3 && (seen.buy || 0) + (seen.upgrade || 0) >= 2) break;
  await sleep(300);
}
console.log('   Aktionen:', JSON.stringify(seen));
check((seen.roll || 0) >= N * 3 && (seen.buy || 0) >= 1, 'mehrere Runden gespielt, es wurde gekauft');
const target = (await clients[0].refresh(true)).game.revision;
await Promise.all(phones.map(p => p.page.waitForFunction(r => { try { return window.AYT_NET.snap.game.revision >= r && window.AYT_VIEW.digest().rev >= r; } catch (e) { return false; } }, target, { timeout: 120000, polling: 1000 })));

async function compare(label) {
  const rows = await Promise.all(phones.map(p => p.page.evaluate(async () => { const s = await window.AYT_NET.refresh(true), d = window.AYT_VIEW.digest(); return { rev: s.game.revision, dRev: d.rev, cur: s.game.current, dCur: d.current,
    sites: Object.fromEntries(Object.entries(s.game.sites).filter(([id]) => d.sites[id]).map(([id, v]) => [id, v.owner + ':' + v.tier])), dsites: Object.fromEntries(Object.entries(d.sites).map(([id, v]) => [id, v.owner + ':' + v.tier])),
    pos: Object.fromEntries(Object.entries(s.game.players).map(([id, v]) => [id, v.pos])), dpos: d.players }; })));
  const rows2 = await Promise.all(phones.map(p => p.page.evaluate(() => { const s = window.AYT_NET.snap, d = window.AYT_VIEW.digest(); return { rev: s.game.revision, dRev: d.rev, cur: s.game.current, dCur: d.current,
    sites: Object.fromEntries(Object.entries(s.game.sites).filter(([id]) => d.sites[id]).map(([id, v]) => [id, v.owner + ':' + v.tier])), dsites: Object.fromEntries(Object.entries(d.sites).map(([id, v]) => [id, v.owner + ':' + v.tier])) }; })));
  const same = rows2.every(r => JSON.stringify(r.sites) === JSON.stringify(r.dsites) && r.cur === r.dCur);
  check(same, `${label}: 3D-Szene zeigt auf jedem Handy Besitzer, Stufen und aktiven Spieler wie der Server (Rev ${rows2.map(r => r.rev).join('/')})`);
}
await compare('Mitte');
if (SHOTS) await host.page.screenshot({ path: `${SHOTS}/hosted-host-panel.png` });
// Wiedereinstieg: Gast lädt neu
const re = guests[guests.length - 1];
// Software-WebGL: die anderen Handys pausieren ihr Zeichnen kurz, damit das Neuladen nicht um die 2 CPU-Kerne konkurriert (Zustand wird weiter übernommen)
await Promise.all(phones.filter(p => p !== re).map(p => p.page.evaluate(() => window.AYT_VIEW.pause(true))));
await re.page.reload();
try {
  await re.page.waitForFunction(() => { try { return !!(window.AYT_VIEW && window.AYT_VIEW.digest().avatarsLoaded); } catch (e) { return false; } }, null, { timeout: 150000, polling: 1000 });
} catch (e) {
  const d = await re.page.evaluate(() => ({ url: location.href, game: !document.getElementById('game').classList.contains('hide'), view: !!window.AYT_VIEW, net: !!(window.AYT_NET && window.AYT_NET.snap), toast: document.getElementById('net').textContent, v3: document.getElementById('v3status').textContent })).catch(x => String(x));
  console.log('   Diagnose Neuladen:', JSON.stringify(d), 'Fehler:', re.errs.slice(0, 3)); check(false, 'Wiedereinstieg: 3D-Szene steht nach Neuladen nicht'); await br.close(); process.exit(1);
}
await Promise.all(phones.filter(p => p !== re).map(p => p.page.evaluate(() => window.AYT_VIEW.pause(false))));
check(true, 'Wiedereinstieg: Gast lädt neu und die 3D-Szene steht wieder');
await compare('Nach Neuladen');
for (const p of phones) check(p.errs.length === 0, `Handy ${p.i}: keine JS-Fehler` + (p.errs.length ? ' → ' + p.errs.slice(0, 2).join(' | ') : ''));
await br.close();
console.log(ok ? 'ALLES BESTANDEN' : 'FEHLER');
process.exit(ok ? 0 : 1);
