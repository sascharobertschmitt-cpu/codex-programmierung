/*
 * AFTERHOURS — ein Durable Object je Spielraum (SQLite-Speicher).
 * Ersetzt NUR den Speicher von tools/ayt-server.js. Raumlogik (ayt-room.js, Batch-A-Reducer) und API-Schicht (ayt-api.js) sind dieselben Dateien.
 *  - Ein Objekt je Raumcode => Anfragen eines Raums laufen strikt nacheinander (wie `select ... for update`), Räume sind voneinander isoliert.
 *  - Der Raumzustand liegt im Speicher und wird bei jeder Revisionsänderung geschrieben; die Antwort wird erst nach dem Schreiben ausgeliefert.
 *  - Alarm: Raum ohne Aktivität wird nach ROOM_TTL_MS komplett gelöscht.
 */
import { createApi, lastActivity } from '../../../aal-you-ready/play/ayt/ayt-api.js';

const ROOM_TTL_MS = 24 * 3600 * 1000;
const rand = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
const notFound = () => { const e = new Error('room_not_found'); e.code = 'room_not_found'; return e; };
const HEADERS = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };

export class AytRoom {
  constructor(ctx, env) {
    this.ctx = ctx; this.env = env; this.room = null; this.code = null;
    ctx.blockConcurrencyWhile(async () => { this.room = (await ctx.storage.get('room')) || null; });
    const self = this;
    const store = {
      exists: async () => !!self.room,
      put: async room => { self.room = room; await ctx.storage.put('room', room); await self.armAlarm(); },
      withRoom: async (code, fn) => {
        if (!self.room) throw notFound();
        const before = self.room.rev;
        try { return await fn(self.room); }
        finally { if (self.room.rev !== before) { await ctx.storage.put('room', self.room); await self.armAlarm(); } }
      },
    };
    this.api = createApi({ store, now: () => Date.now(), rand, createKey: env.AYT_CREATE_KEY || null, requireCreateKey: true,
      forcedCode: () => this.code, onError: e => console.error(e && e.stack || e) });
  }
  async armAlarm() { await this.ctx.storage.setAlarm(Date.now() + ROOM_TTL_MS); }
  async alarm() {
    if (!this.room) return;
    if (Date.now() - lastActivity(this.room) > ROOM_TTL_MS) { await this.ctx.storage.deleteAll(); this.room = null; }
    else await this.armAlarm();
  }
  /** Interner Aufruf vom Worker: POST /<CODE>/<fn> mit JSON-Körper. */
  async fetch(request) {
    const [, code, fn] = new URL(request.url).pathname.split('/');
    this.code = code;
    let body = null; try { body = await request.json(); } catch (e) { /* bad_json */ }
    const out = await this.api.handle(fn, body);
    return new Response(JSON.stringify(out), { headers: HEADERS });
  }
}
