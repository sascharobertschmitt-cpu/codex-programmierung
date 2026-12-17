#!/usr/bin/env node
/*
 * AFTERHOURS — isolierter lokaler Testserver (keine Supabase, keine Produktion, keine Abhängigkeiten).
 * Liefert aal-you-ready/ statisch aus und bietet die Spiel-API unter POST /api/ayt/<fn>.
 *   node tools/ayt-server.js [--port 8787] [--data .ayt-data] [--host 0.0.0.0] [--key GEHEIM] [--fast]
 * --host 0.0.0.0 macht ihn im Heim-WLAN für Handys erreichbar (nur im eigenen Netz verwenden).
 * --fast verkürzt alle Fristen auf 3 s (für Tests).
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { createApi } = require('../aal-you-ready/play/ayt/ayt-api.js');
const { createStore } = require('../aal-you-ready/play/ayt/ayt-store.js');

const ROOT = path.resolve(__dirname, '..', 'aal-you-ready');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary',
  '.bin': 'application/octet-stream', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ktx2': 'image/ktx2', '.env': 'application/octet-stream' };
const rand = () => crypto.randomInt(0, 1 << 30) / (1 << 30);
const MAX_BODY = 16 * 1024;
const SEC = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex' };

/* opts: dataDir, seed, deadlines, now, createKey (Einladungsschlüssel zum Anlegen), requireCreateKey, maxRooms, roomTtlMs */
function createApp(opts) {
  opts = opts || {};
  const store = createStore(opts.dataDir || null, { maxRooms: opts.maxRooms || 500 });
  const now = opts.now || (() => Date.now());
  const ttl = opts.roomTtlMs || 24 * 3600 * 1000;
  const core = createApi({ store, now, rand, deadlines: opts.deadlines || null, seed: opts.seed, createKey: opts.createKey, requireCreateKey: opts.requireCreateKey, perTokenPerWindow: opts.perTokenPerWindow,
    onError: e => console.error(e) });
  async function handleApi(fn, body) { store.sweep(now(), ttl); return core.handle(fn, body); }

  function send(res, code, obj, extra) {
    res.writeHead(code, Object.assign({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, SEC, extra || {}));
    res.end(JSON.stringify(obj));
  }
  function handler(req, res) {
    let url; try { url = new URL(req.url, 'http://x'); } catch (e) { res.writeHead(400); return res.end(); }
    if (url.pathname.startsWith('/api/ayt/')) {
      if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'method_not_allowed' }, { Allow: 'POST' });
      if (!/^application\/json/i.test(req.headers['content-type'] || '')) return send(res, 415, { ok: false, error: 'bad_json' });
      let raw = '', tooBig = false;
      req.on('data', c => { if (tooBig) return; raw += c; if (raw.length > MAX_BODY) { tooBig = true; raw = ''; } });
      req.on('end', async () => {
        if (tooBig) return send(res, 413, { ok: false, error: 'too_large' });
        let body; try { body = JSON.parse(raw || '{}'); } catch (e) { body = null; }
        send(res, 200, body ? await handleApi(url.pathname.slice(9), body) : { ok: false, error: 'bad_json' });
      });
      return;
    }
    // statische Dateien, nur innerhalb von aal-you-ready/
    let p; try { p = decodeURIComponent(url.pathname); } catch (e) { res.writeHead(400); return res.end(); }
    if (p.indexOf('\0') >= 0) { res.writeHead(400); return res.end(); }
    if (p === '/') p = '/play/ayt/index.html';
    if (p.endsWith('/')) p += 'index.html';
    const f = path.normalize(path.join(ROOT, p));
    if (!f.startsWith(ROOT + path.sep)) { res.writeHead(403); return res.end(); }
    fs.stat(f, (err, st) => {
      if (err || !st.isFile()) { res.writeHead(404); return res.end('not found'); }
      res.writeHead(200, Object.assign({ 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' }, SEC));
      fs.createReadStream(f).pipe(res);
    });
  }
  return { handler, handleApi, store };
}

if (require.main === module) {
  const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
  const port = Number(arg('--port') || 8787), host = arg('--host') || '127.0.0.1';
  const fast = process.argv.includes('--fast');
  const key = arg('--key') || process.env.AYT_CREATE_KEY || null;     // Einladungsschlüssel (empfohlen, sobald --host nicht 127.0.0.1 ist)
  if (host !== '127.0.0.1' && host !== 'localhost' && !key) console.warn('Hinweis: kein --key gesetzt, jeder im Netz kann Spiele anlegen.');
  const app = createApp({ dataDir: path.resolve(arg('--data') || path.join(__dirname, '..', '.ayt-data')), createKey: key,
    deadlines: fast ? { roll: 3000, buy: 3000, manage: 3000, minigame: 3000, battle_pick: 3000, battle: 3000 } : null });
  http.createServer(app.handler).listen(port, host, () => console.log(`AFTERHOURS Testserver: http://${host}:${port}/play/ayt/  (Daten: lokal, isoliert)`));
}
module.exports = { createApp };
