// Headless render evidence for the AFTERHOURS 3D lab (SwiftShader software GL: FPS is NOT representative).
// Usage: node tools/ah3d_shots.cjs <outDir> "<query1>|<query2>..." [width] [height]
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '../aal-you-ready/play'); const out = process.argv[2]; const queries = (process.argv[3] || 'q=mid').split('|');
const W = +(process.argv[4] || 430), H = +(process.argv[5] || 932);
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const srv = http.createServer((req, res) => { let p = path.join(root, decodeURIComponent(req.url.split('?')[0])); if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': mime[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res); });
(async () => {
  fs.mkdirSync(out, { recursive: true }); await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
  let i = 0, bad = 0;
  for (const qs of queries) {
    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    const logs = []; page.on('console', m => { if (/error/i.test(m.type()) || /boot|avatar/.test(m.text())) logs.push(m.type() + ': ' + m.text().slice(0, 200)); }); page.on('pageerror', e => logs.push('pageerror: ' + e.message));
    await page.goto(`http://localhost:${port}/labs/${process.env.LAB || 'afterhours-3d-lab'}.html?${qs}&shot=1`, { waitUntil: 'load', timeout: 120000 });
    let res = null; try { await page.waitForFunction(() => window.TEST_RESULT !== undefined, null, { timeout: 150000 }); res = await page.evaluate(() => window.TEST_RESULT); } catch (e) { logs.push('timeout ' + e.message); }
    await page.waitForTimeout(800);
    const name = qs.replace(/[^a-z0-9]+/gi, '_'); await page.screenshot({ path: path.join(out, name + '.png') });
    console.log('==', qs, res ? (res.ok ? 'OK' : 'FAIL') : 'NO RESULT'); if (res) { for (const c of res.checks) if (!c.ok) console.log('  FAIL', c.name, JSON.stringify(c.info)); console.log('  ', JSON.stringify(res.stats)); } if (!res || !res.ok) bad++;
    logs.slice(0, 8).forEach(l => console.log('  ' + l)); await page.close(); i++;
  }
  await browser.close(); srv.close(); process.exit(bad ? 1 : 0);
})();
