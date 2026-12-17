/*
 * AFTERHOURS — Raumspeicher für den LOKALEN Testserver (Node). Ersetzt später durch eine Supabase-Tabelle ayt_rooms.
 * - eine JSON-Datei je Raum, atomar geschrieben (tmp + rename) => übersteht Server-Neustart (Wiedereinstieg testbar)
 * - Sperre je Raum (Promise-Kette): Aktionen eines Raums laufen strikt nacheinander, wie "select ... for update"
 */
'use strict';
const fs = require('fs');
const path = require('path');

function createStore(dir, opts) {
  opts = opts || {};
  const mem = new Map();          // Cache
  const locks = new Map();
  if (dir) fs.mkdirSync(dir, { recursive: true });
  const file = code => path.join(dir, code + '.json');

  function get(code) {
    code = String(code || '').toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(code)) return null;
    if (mem.has(code)) return mem.get(code);
    if (dir && fs.existsSync(file(code))) { const r = JSON.parse(fs.readFileSync(file(code), 'utf8')); mem.set(code, r); return r; }
    return null;
  }
  function put(room) {
    if (opts.maxRooms && !mem.has(room.code) && !(dir && fs.existsSync(file(room.code))) && listCodes().length >= opts.maxRooms) { const e = new Error('server_full'); e.code = 'server_full'; throw e; }
    mem.set(room.code, room);
    if (!dir) return;
    const tmp = file(room.code) + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(room));
    fs.renameSync(tmp, file(room.code));
  }
  function exists(code) { return !!get(code); }
  function listCodes() {
    const set = new Set(mem.keys());
    if (dir) for (const f of fs.readdirSync(dir)) if (/^[A-Z0-9]{6}\.json$/.test(f)) set.add(f.slice(0, 6));
    return [...set];
  }
  function lastActivity(r) { let t = r.createdAt || 0; for (const k in r.lastSeen) if (r.lastSeen[k] > t) t = r.lastSeen[k]; return t; }
  /** Räume löschen, die länger als maxIdleMs niemand angefragt hat. Läuft höchstens alle 60 s. */
  let lastSweep = 0;
  function sweep(now, maxIdleMs) {
    if (now - lastSweep < 60000) return 0;
    lastSweep = now; let n = 0;
    for (const code of listCodes()) {
      const r = get(code);
      if (!r || now - lastActivity(r) > maxIdleMs) { mem.delete(code); if (dir) { try { fs.unlinkSync(file(code)); } catch (e) { /* schon weg */ } } n++; }
    }
    return n;
  }
  /** fn(room) läuft exklusiv für diesen Raum; Änderungen werden danach gespeichert (auch bei fachlichem Fehler, falls rev stieg). */
  function withRoom(code, fn) {
    code = String(code || '').toUpperCase();
    const prev = locks.get(code) || Promise.resolve();
    const run = prev.then(async () => {
      const room = get(code);
      if (!room) { const e = new Error('room_not_found'); e.code = 'room_not_found'; throw e; }
      const before = room.rev;
      try { return await fn(room); } finally { if (room.rev !== before) put(room); }
    });
    locks.set(code, run.catch(() => {}));
    return run;
  }
  function dropCache() { mem.clear(); }  // für Neustart-Tests
  return { get, put, exists, withRoom, dropCache, sweep, listCodes };
}
module.exports = { createStore };
