/*
 * AFTERHOURS Teststand — Worker. Nimmt nur POST /api/ayt/<fn> an (alles andere liefern die statischen Assets direkt aus).
 * Prüft Form und Größe, wählt das Durable Object über den Raumcode und reicht die Antwort durch.
 */
import { safeEqual } from '../../../aal-you-ready/play/ayt/ayt-api.js';
export { AytRoom } from './room-do.js';

const MAX_BODY = 16 * 1024;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_RE = /^[A-Za-z0-9]{6}$/;
const FUNCTIONS = ['create', 'join', 'avatar', 'preset', 'start', 'action', 'snapshot'];
const SEC = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex' };
const reply = (status, obj, extra) => new Response(JSON.stringify(obj), { status, headers: Object.assign({}, SEC, extra || {}) });
function randomCode() {
  const b = crypto.getRandomValues(new Uint8Array(6)); let c = '';
  for (let i = 0; i < 6; i++) c += CODE_ALPHABET[b[i] % CODE_ALPHABET.length];
  return c;
}
const toRoom = (env, code, fn, body) => env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(`https://room/${code}/${fn}`, { method: 'POST', body: JSON.stringify(body) });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/ayt/')) return env.ASSETS.fetch(request);
    if (request.method !== 'POST') return reply(405, { ok: false, error: 'method_not_allowed' }, { Allow: 'POST' });
    if (!/^application\/json/i.test(request.headers.get('content-type') || '')) return reply(415, { ok: false, error: 'bad_json' });
    if (Number(request.headers.get('content-length') || 0) > MAX_BODY) return reply(413, { ok: false, error: 'too_large' });
    const text = await request.text();
    if (text.length > MAX_BODY) return reply(413, { ok: false, error: 'too_large' });
    let body; try { body = JSON.parse(text || '{}'); } catch (e) { return reply(200, { ok: false, error: 'bad_json' }); }
    if (body === null || typeof body !== 'object' || Array.isArray(body)) return reply(200, { ok: false, error: 'bad_json' });
    const fn = url.pathname.slice(9);
    if (FUNCTIONS.indexOf(fn) < 0) return reply(200, { ok: false, error: 'unknown_function' });

    if (fn === 'create') {                       // Einladungsschlüssel zuerst prüfen, bevor irgendein Objekt angelegt wird (fail closed)
      if (!env.AYT_CREATE_KEY) return reply(200, { ok: false, error: 'create_disabled' });
      if (typeof body.key !== 'string' || body.key.length > 200 || !safeEqual(body.key, env.AYT_CREATE_KEY)) return reply(200, { ok: false, error: 'invite_required' });
      // freien Code suchen: das Objekt meldet code_taken, wenn der Raum schon existiert
      for (let i = 0; i < 10; i++) {
        const out = await (await toRoom(env, randomCode(), 'create', body)).json();
        if (!(out.ok === false && out.error === 'code_taken')) return reply(200, out);
      }
      return reply(200, { ok: false, error: 'code_exhausted' });
    }
    if (typeof body.code !== 'string' || !CODE_RE.test(body.code)) return reply(200, { ok: false, error: 'invalid_code' });
    const res = await toRoom(env, body.code.toUpperCase(), fn, body);
    return reply(200, await res.json());
  },
};
