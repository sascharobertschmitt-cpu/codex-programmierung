#!/usr/bin/env node
/*
 * AFTERHOURS — Browsertest des Handy-Clients: N getrennte Browser-Kontexte (eigener localStorage = eigenes Handy)
 * erstellen/betreten eine Lobby und spielen per Klick eine komplette Partie gegen den lokalen Testserver.
 * Prüft außerdem Wiedereinstieg (Seite neu laden mitten im Spiel). Headless Chromium, kein echtes Gerät.
 *   node tools/test_ayt_browser.mjs [spieler=3] [screenshotDir]
 */
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const { createApp } = require('./ayt-server.js');

const N = Number(process.argv[2] || 3), SHOTS = process.argv[3] || null;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aytb-'));
const app = createApp({ dataDir: dir, seed: 'browser', deadlines: { roll: 4000, buy: 4000, manage: 4000, minigame: 20000, battle_pick: 4000, battle: 4000 } });
const server = await new Promise(r => { const s = http.createServer(app.handler).listen(0, '127.0.0.1', () => r(s)); });
const URL0 = `http://127.0.0.1:${server.address().port}/play/ayt/`;
const browser = await chromium.launch();
const pages = [], errors = [];
let ok = true, tapSeen = false, tapDone = false;
const check = (c, m) => { console.log((c ? 'ok ' : 'FAIL ') + m); if (!c) ok = false; };
try {
  for (let i = 0; i < N; i++) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const p = await ctx.newPage(); p.on('pageerror', e => errors.push(e.message)); pages.push(p);
  }
  await pages[0].goto(URL0); await pages[0].fill('#name', 'Host'); await pages[0].click('#create');
  await pages[0].waitForSelector('#lobby:not(.hide)'); const code = (await pages[0].textContent('#lcode')).trim();
  check(/^[A-Z0-9]{6}$/.test(code), 'Lobby-Code ' + code);
  for (let i = 1; i < N; i++) {
    await pages[i].goto(URL0 + '?code=' + code); await pages[i].fill('#name', 'Gast' + i); await pages[i].click('#join');
    await pages[i].waitForSelector('#lobby:not(.hide)');
    await pages[i].click(`#avatars button:nth-child(${i + 1})`);
  }
  await pages[0].waitForFunction(n => document.querySelectorAll('#lmembers li').length === n, N);
  if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await pages[0].screenshot({ path: path.join(SHOTS, 'ayt-lobby.png') }); }
  await pages[0].waitForFunction(() => !document.querySelector('#preset').disabled);
  await pages[0].selectOption('#preset', 'short');
  await pages[0].waitForFunction(() => document.querySelector('#preset').value === 'short' && !document.querySelector('#preset').disabled);
  await pages[0].click('#start');
  for (const p of pages) await p.waitForSelector('#game:not(.hide)', { timeout: 8000 });
  check(true, `${N} Handys im Spiel`);
  check(/\/10$/.test(await pages[0].textContent('#round')), 'Länge Kurz übernommen: ' + await pages[0].textContent('#round'));
  const t0 = Date.now(); let reloaded = false, shot = false;
  while (Date.now() - t0 < 240000) {
    let finished = false;
    for (const [i, p] of pages.entries()) {
      const s = await p.evaluate(() => { const r = document.querySelector('#react'); const b = [...document.querySelectorAll('#panel button[data-a]:not([disabled])')];
        const prim = b.find(x => x.classList.contains('primary')) || b.find(x => x.dataset.a === 'buy') || b[0];
        return { tapLog: /Tap-Rennen:/.test((document.querySelector('#log') || {}).textContent || ''), fin: document.querySelector('#round').textContent === 'Spielende', react: r ? r.textContent : null, btn: prim ? prim.dataset.a + '|' + prim.textContent : null }; });
      if (s.tapLog) tapDone = true;
      if (s.fin) { finished = true; continue; }
      if (await p.$('#tapbtn')) { const t = await p.$eval('#tapbtn', b => b.textContent); if (/starten/i.test(t)) { await p.click('#tapbtn').catch(() => {}); for (let k = 0; k < 8; k++) await p.click('#tapbtn').catch(() => {}); tapSeen = true; } continue; }
      if (s.react) { await p.click('#react'); await p.waitForSelector('#react.go', { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(150); if (await p.$('#react')) await p.click('#react').catch(() => {}); continue; }
      if (s.btn) { await p.click(`#panel button[data-a="${s.btn.split('|')[0]}"]:not([disabled])`).catch(() => {}); }
      if (!shot && SHOTS && s.btn && s.btn.startsWith('buy')) { await p.screenshot({ path: path.join(SHOTS, 'ayt-kauf.png') }); shot = true; }
    }
    if (!reloaded && Date.now() - t0 > 6000) {        // Wiedereinstieg: Handy 2 lädt neu (z. B. Browser im Hintergrund beendet)
      await pages[1].reload(); await pages[1].waitForSelector('#game:not(.hide)', { timeout: 8000 }); reloaded = true; check(true, 'Wiedereinstieg nach Neuladen');
    }
    if (finished) break;
    await pages[0].waitForTimeout(120);
  }
  for (const p of pages) await p.waitForFunction(() => document.querySelector('#round').textContent === 'Spielende', null, { timeout: 15000 }).catch(() => {});
  const ends = await Promise.all(pages.map(p => p.evaluate(() => document.querySelector('#panel table') ? document.querySelector('#panel table').innerText : '')));
  check(ends[0].length > 0, 'Endstand angezeigt');
  const logs = await Promise.all(pages.map(p => p.evaluate(() => document.body.innerText)));
  check(tapSeen && tapDone, 'Tap-Rennen im Browser gespielt und gewertet (tapSeen=' + tapSeen + ')');
  check(new Set(ends).size === 1, 'alle Handys zeigen denselben Endstand');
  if (SHOTS) await pages[0].screenshot({ path: path.join(SHOTS, 'ayt-ende.png'), fullPage: true });
  check(errors.length === 0, 'keine JS-Fehler ' + errors.slice(0, 3).join(' | '));
  console.log('Dauer ' + Math.round((Date.now() - t0) / 1000) + ' s');
} catch (e) { console.log('FAIL ' + e.message); ok = false; }
await browser.close(); server.close(); fs.rmSync(dir, { recursive: true, force: true });
console.log(ok ? 'BROWSERTEST BESTANDEN' : 'BROWSERTEST FEHLGESCHLAGEN'); process.exit(ok ? 0 : 1);
