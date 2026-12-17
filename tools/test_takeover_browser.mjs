// Browser-Test des AFTERHOURS-Labs (Headless-Chromium). Aufruf: node tools/test_takeover_browser.mjs [screenshot-ordner]
// Prueft: Branding, Bedienung per Klick/Tastatur, Minispiel, Duell-Anzeige, Reload/Wiederherstellung, Auto-Spiel bis zum Sieger, Mobil-Layout.
// Hinweis: Software-Rendering, keine echten Geraete (iOS/Android bleiben ungetestet).
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
import path from 'path';
import { fileURLToPath } from 'url';
import assert from 'assert';
const here = path.dirname(fileURLToPath(import.meta.url));
const url = 'file://' + path.join(here, '../aal-you-ready/play/labs/takeover-lab.html');
const shots = process.argv[2] || null;
const launch = {};
if (process.env.PW_EXECUTABLE) launch.executablePath = process.env.PW_EXECUTABLE;
const browser = await chromium.launch(launch);
const errors = [];
let n = 0; const ok = m => { n++; console.log('ok', m); };
async function open(viewport) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('request', r => { if (!r.url().startsWith('file://') && !r.url().startsWith('data:')) errors.push('Netzwerkzugriff: ' + r.url()); });
  await page.goto(url);
  return { ctx, page };
}
const shot = async (page, name) => { if (shots) await page.screenshot({ path: path.join(shots, name + '.png') }); };

// ---------- Desktop ----------
let { ctx, page } = await open({ width: 1280, height: 900 });
assert.match(await page.title(), /AFTERHOURS/);
const bodyText = await page.innerText('body');
assert.ok(bodyText.includes('AFTERHOURS') && bodyText.includes('OWN THE NIGHT.'));
assert.ok(!/aal you ready|after hour takeover|dominik/i.test(bodyText));
ok('Branding AFTERHOURS / OWN THE NIGHT. sichtbar, kein Altname');
await shot(page, '1-setup');

await page.selectOption('#selCount', '3');
await page.fill('#inSeed', 'browser1');
await page.selectOption('#selPreset', 'short');
await page.click('#btnStart');
await page.waitForSelector('#board .cell');
assert.strictEqual(await page.locator('#board .cell').count(), 40);
ok('Spiel startet, 40 Felder');

// Tastatur: Fokus auf "Wuerfeln" und Enter
await page.focus('#acts button.primary');
await page.keyboard.press('Enter');
await page.waitForFunction(() => AfterhoursLab.getState().revision >= 1);
ok('Wuerfeln per Tastatur');

// Kauf/Ausbau/Zugende per Klick, bis ein paar Zuege gespielt sind
async function clickPrimary() {
  const b = page.locator('#acts button.primary:not([disabled])').first();
  if (await b.count()) { await b.click(); return true; } return false;
}
for (let i = 0; i < 12; i++) {
  if (await page.locator('#overlay:not(.hidden) #mgReady').count()) break;
  if (await page.locator('#overlay:not(.hidden) #ovOk').count()) { await page.click('#ovOk'); continue; }
  await clickPrimary();
}
ok('Mehrere Zuege per Klick');

// Minispiel erzwingen: aktueller Spieler direkt vor Reaktionsrunde (Feld 5), Wurf 5
// zur Wurfphase
for (let i = 0; i < 20; i++) {
  const ph = await page.evaluate(() => AfterhoursLab.getState().phase);
  if (ph === 'roll') break;
  if (await page.locator('#overlay:not(.hidden) #ovOk').count()) { await page.click('#ovOk'); continue; }
  if (!(await clickPrimary())) await page.click('#btnTimeout');
}
await page.evaluate(() => {
  const s = AfterhoursLab.getState(), pid = s.order[s.seat];
  s.players[pid].pos = 0;
  for (let k = 1; k < 9999; k++) { const r = TakeoverRng.from(k); if (r.die(6) + r.die(6) === 5) { s.rng = k; break; } }
  window.__cashBefore = Object.fromEntries(Object.entries(s.players).map(([i, p]) => [i, p.cash]));
});
await page.click('#acts button.primary');          // Wuerfeln -> Feld 5 Reaktionsrunde
await page.waitForSelector('#mgReady');
await shot(page, '2-minigame-ready');
for (let i = 0; i < 3; i++) {
  if (!(await page.locator('#mgReady').count())) break;
  await page.click('#mgReady');
  await page.waitForSelector('#arena.go', { timeout: 6000 });
  await page.click('#arena');
  await page.waitForSelector('#mgNext');
  await page.click('#mgNext');
}
await page.waitForFunction(() => AfterhoursLab.getState().phase === 'manage');
const mgLog = await page.evaluate(() => AfterhoursLab.getState().log.filter(e => e.type === 'minigame_done').length);
assert.strictEqual(mgLog, 1);
ok('Minispiel per Klick gespielt, Ergebnis einmal verbucht');

// Fehlstart gibt 0 Punkte
await page.evaluate(() => AfterhoursLab.dispatch({ type: 'end_turn', playerId: AfterhoursLab.getState().order[AfterhoursLab.getState().seat] }));
await page.evaluate(() => {
  const s = AfterhoursLab.getState(), pid = s.order[s.seat];
  s.players[pid].pos = 0;
  for (let k = 1; k < 9999; k++) { const r = TakeoverRng.from(k); if (r.die(6) + r.die(6) === 5) { s.rng = k; break; } }
});
await page.click('#acts button.primary');
await page.waitForSelector('#mgReady');
await page.click('#mgReady'); await page.waitForSelector('#arena.wait'); await page.click('#arena');
assert.match(await page.innerText('#overlayBox'), /Fehlstart/);
await page.click('#mgCancel2');
await page.waitForFunction(() => AfterhoursLab.getState().phase === 'manage');
assert.ok(await page.evaluate(() => AfterhoursLab.getState().log.some(e => e.type === 'minigame_cancelled')));
ok('Fehlstart erkannt, Abbruch ohne Belohnung');

// Reload / Wiederherstellung
const before = await page.evaluate(() => AfterhoursLab.getState().revision);
await shot(page, '3-game');
await page.reload();
await page.waitForSelector('#btnResume');
await page.click('#btnResume');
await page.waitForSelector('#board .cell');
assert.strictEqual(await page.evaluate(() => AfterhoursLab.getState().revision), before);
ok('Reload: Spielstand wiederhergestellt (gleiche Revision)');

// Auto-Spiel bis zum Sieger
await page.click('#btnAuto');
await page.waitForFunction(() => AfterhoursLab.getState().phase === 'finished', null, { timeout: 120000 });
await page.waitForSelector('#overlay:not(.hidden) #ovNew');
const fin = await page.evaluate(() => { const s = AfterhoursLab.getState(); return { w: s.result.winnerId, turns: Object.values(s.players).map(p => p.turns), r: s.rounds }; });
assert.ok(fin.turns.every(x => x === fin.r));
await shot(page, '4-finished');
ok('Auto-Spiel bis Spielende, Sieger, gleiche Zugzahl');
// Neues Spiel nach Ende (expliziter Reset)
await page.click('#ovNew');
await page.waitForSelector('#setup:not(.hidden)');
assert.strictEqual(await page.locator('#btnResume:visible').count(), 0);
ok('Explizites Zuruecksetzen loescht Speicherstand');
await ctx.close();

// ---------- Mobil ----------
({ ctx, page } = await open({ width: 390, height: 844 }));
await page.selectOption('#selCount', '8');
await page.click('#btnStart');
await page.waitForSelector('#board .cell');
const ov = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
assert.ok(ov <= 1, 'horizontaler Ueberlauf ' + ov);
const small = await page.evaluate(() => { const b = document.querySelector('#acts button'); return b ? b.getBoundingClientRect().height : 99; });
assert.ok(small >= 40, 'Touch-Ziel zu klein ' + small);
await shot(page, '5-mobile');
ok('Mobil 390 px: kein horizontaler Ueberlauf, Touch-Ziele >= 40 px (8 Spieler)');
await ctx.close();

await browser.close();
assert.deepStrictEqual(errors, [], errors.join('\n'));
ok('keine Konsolenfehler, keine Netzwerkzugriffe');
console.log(`\n${n} Browser-Pruefungen bestanden`);
