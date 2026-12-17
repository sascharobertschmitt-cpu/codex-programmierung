#!/usr/bin/env node
/*
 * AFTERHOURS — isolierter lokaler Testserver (keine Supabase, keine Produktion, keine Abhängigkeiten).
 * Liefert aal-you-ready/ statisch aus und bietet die Spiel-API unter POST /api/ayt/<fn>.
 *   node tools/ayt-server.js [--port 8787] [--data .ayt-data] [--host 0.0.0.0] [--fast]
 * --host 0.0.0.0 macht ihn im Heim-WLAN für Handys erreichbar (nur im eigenen Netz verwenden).
 * --fast verkürzt alle Fristen auf 3 s (für Tests).
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Room = require('../aal-you-ready/play/ayt/ayt-room.js');
const { createStore } = require('../aal-you-ready/play/ayt/ayt-store.js');

const ROOT = path.resolve(__dirname, '..', 'aal-you-ready');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary',
  '.bin': 'application/octet-stream', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ktx2': 'image/ktx2', '.env': 'application/octet-stream' };
const rand = () => crypto.randomInt(0, 1 << 30) / (1 << 30);

function createApp(opts) {
  opts = opts || {};
  const store = createStore(opts.dataDir || null);
  const now = opts.now || (() => Date.now());
  const deadlines = opts.deadlines || null;

  const api = {
    async create(b) {
      for (let i = 0; i < 20; i++) {
        const { room, session } = Room.createRoom({ name: b.name, avatarId: b.avatarId, now: now(), rand, deadlines });
        if (store.exists(room.code)) continue;
        store.put(room); return session;
      }
      throw Room.err('code_exhausted');
    },
    join: b => store.withRoom(b.code, room => Room.join(room, { name: b.name, avatarId: b.avatarId, now: now(), rand })),
    avatar: b => store.withRoom(b.code, room => { Room.setAvatar(room, b.token, b.avatarId); return {}; }),
    preset: b => store.withRoom(b.code, room => { Room.setPreset(room, b.hostToken, b.preset); return {}; }),
    start: b => store.withRoom(b.code, room => { Room.start(room, { hostToken: b.hostToken, now: now(), rand, seed: opts.seed }); return {}; }),
    action: b => store.withRoom(b.code, room => Room.action(room, b.token, b.action, now())),
    snapshot: b => store.withRoom(b.code, room => Room.snapshot(room, b.token, now(), b.since)),
  };

  async function handleApi(fn, body) {
    if (!Object.prototype.hasOwnProperty.call(api, fn)) return { ok: false, error: 'unknown_function' };
    try {
      const data = await api[fn](body || {});
      if (data && data.ok === false) return { ok: false, error: data.error };   // fachlicher Fehler aus action()
      return { ok: true, data };
    } catch (e) {
      if (e.code) return { ok: false, error: e.code };
      console.error(e); return { ok: false, error: 'server_error' };
    }
  }

  function handler(req, res) {
    const url = new URL(req.url, 'http://x');
    if (url.pathname.startsWith('/api/ayt/')) {
      if (req.method !== 'POST') { res.writeHead(405); return res.end(); }
      let raw = '';
      req.on('data', c => { raw += c; if (raw.length > 64 * 1024) req.destroy(); });
      req.on('end', async () => {
        let body; try { body = JSON.parse(raw || '{}'); } catch (e) { body = null; }
        const out = body ? await handleApi(url.pathname.slice(9), body) : { ok: false, error: 'bad_json' };
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify(out));
      });
      return;
    }
    // statische Dateien, nur innerhalb von aal-you-ready/
    let p = decodeURIComponent(url.pathname);
    if (p === '/') p = '/play/ayt/index.html';
    if (p.endsWith('/')) p += 'index.html';
    const f = path.normalize(path.join(ROOT, p));
    if (!f.startsWith(ROOT + path.sep)) { res.writeHead(403); return res.end(); }
    fs.stat(f, (err, st) => {
      if (err || !st.isFile()) { res.writeHead(404); return res.end('not found'); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      fs.createReadStream(f).pipe(res);
    });
  }
  return { handler, handleApi, store };
}

if (require.main === module) {
  const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
  const port = Number(arg('--port') || 8787), host = arg('--host') || '127.0.0.1';
  const fast = process.argv.includes('--fast');
  const app = createApp({ dataDir: path.resolve(arg('--data') || path.join(__dirname, '..', '.ayt-data')),
    deadlines: fast ? { roll: 3000, buy: 3000, manage: 3000, minigame: 3000, battle_pick: 3000, battle: 3000 } : null });
  http.createServer(app.handler).listen(port, host, () => console.log(`AFTERHOURS Testserver: http://${host}:${port}/play/ayt/  (Daten: lokal, isoliert)`));
}
module.exports = { createApp };
