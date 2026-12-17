#!/usr/bin/env node
/*
 * Baut den Ordner deploy/ayt-test/public/ (nur das, was die Spielseite wirklich lädt; gemessen per Browser-Lauf am 17.12.2026).
 * Quelle bleibt aal-you-ready/ (unverändert). Optional: Babylon 7.54.3 selbst ausliefern statt vom CDN (BABYLON_NM=<node_modules mit babylonjs@7.54.3 und babylonjs-loaders@7.54.3>).
 *   node deploy/ayt-test/build-public.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(HERE, '..', '..', 'aal-you-ready');
const OUT = path.join(HERE, 'public');
fs.rmSync(OUT, { recursive: true, force: true });

function copy(rel, filter) {
  const from = path.join(SRC, rel), to = path.join(OUT, rel);
  const st = fs.statSync(from);
  if (st.isDirectory()) { for (const f of fs.readdirSync(from)) if (!filter || filter(f, rel)) copy(path.join(rel, f), filter); return; }
  fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to);
}
copy('play/ayt', f => !/\.md$/.test(f) && !/^ayt-(room|store|api)\.js$/.test(f));     // Server-Dateien gehören nicht auf die Handys
for (const f of ['rng', 'board-rules', 'economy', 'characters']) copy(`play/js/${f}.js`);
for (const f of ['kit', 'venues', 'venues2', 'ref', 'ref2', 'lots', 'camera', 'avatars', 'perf']) copy(`play/labs/js/dv3-${f}.js`);
copy('play/labs/assets/district-v3', f => f !== 'kit' || false);                           // nur gepackter Baukasten (kit.bin/kit.json/textures)
copy('play/assets/avatars', f => /\.mobile(\.lite)?\.glb$/.test(f));

// Babylon selbst ausliefern (kein Fremdserver am Spielabend)
const NM = process.env.BABYLON_NM;
if (NM && fs.existsSync(path.join(NM, 'babylonjs', 'babylon.js'))) {
  const v = path.join(OUT, 'vendor');
  fs.mkdirSync(v, { recursive: true });
  fs.copyFileSync(path.join(NM, 'babylonjs', 'babylon.js'), path.join(v, 'babylon.js'));
  fs.copyFileSync(path.join(NM, 'babylonjs-loaders', 'babylonjs.loaders.min.js'), path.join(v, 'babylonjs.loaders.min.js'));
  const app = path.join(OUT, 'play/ayt/ayt-app.js');
  let s = fs.readFileSync(app, 'utf8'), n = 0;
  s = s.replace('https://cdn.jsdelivr.net/npm/babylonjs@7.54.3/babylon.js', () => { n++; return '/vendor/babylon.js'; })
       .replace('https://cdn.jsdelivr.net/npm/babylonjs-loaders@7.54.3/babylonjs.loaders.min.js', () => { n++; return '/vendor/babylonjs.loaders.min.js'; });
  if (n !== 2) throw new Error('Babylon-Adressen in ayt-app.js nicht gefunden (' + n + ')');
  fs.writeFileSync(app, s);
  console.log('Babylon selbst ausgeliefert (vendor/)');
} else console.log('Hinweis: BABYLON_NM nicht gesetzt, Babylon kommt vom CDN (cdn.jsdelivr.net)');

fs.writeFileSync(path.join(OUT, '_headers'), `/*
  X-Robots-Tag: noindex, nofollow
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  X-Frame-Options: DENY
/play/ayt/*
  Cache-Control: no-cache
/play/labs/js/*
  Cache-Control: no-cache
/play/assets/*
  Cache-Control: public, max-age=86400
/play/labs/assets/*
  Cache-Control: public, max-age=86400
/vendor/*
  Cache-Control: public, max-age=604800
`);
fs.writeFileSync(path.join(OUT, '_redirects'), '/ /play/ayt/ 302\n');
fs.writeFileSync(path.join(OUT, 'robots.txt'), 'User-agent: *\nDisallow: /\n');

let files = 0, bytes = 0, big = [];
(function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f), st = fs.statSync(p); if (st.isDirectory()) walk(p); else { files++; bytes += st.size; if (st.size > 24 * 1024 * 1024) big.push(p); } } })(OUT);
console.log(`public/: ${files} Dateien, ${(bytes / 1048576).toFixed(1)} MB` + (big.length ? ' ZU GROSS: ' + big.join(', ') : ''));
if (big.length || files > 20000) process.exit(1);
