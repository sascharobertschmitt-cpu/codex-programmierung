/*
 * AFTERHOURS — Server-API (rein, ohne HTTP und ohne Speicher-Implementierung).
 *
 * Gemeinsame Schicht für ALLE Hosts des Spielservers:
 *   - tools/ayt-server.js          (Node, lokale Dateien)
 *   - deploy/ayt-test/src/*.js     (Cloudflare Worker + Durable Object)
 *   - später: Supabase Edge Function
 * Sie verbindet die Funktionen von ayt-room.js (UNVERÄNDERT, enthält den unveränderten Batch-A-Reducer) mit
 *  - strenger Eingabeprüfung (Typen, Längen, Formate, erlaubte Aktionsfelder),
 *  - Zugriffsschutz fürs Anlegen von Räumen (Einladungsschlüssel),
 *  - Mengenbegrenzung je Token (Missbrauchsschutz).
 * Es ändert KEINE Spielregel. Fachliche Fehler kommen weiter aus ayt-room.js / dem Reducer.
 *
 * store: { exists(code) -> bool, put(room), withRoom(code, fn) -> Promise }  (withRoom wirft room_not_found)
 */
'use strict';
const Room = require('./ayt-room.js');

const TOKEN_RE = /^[0-9a-f]{32}$/;
const CODE_RE = /^[A-Za-z0-9]{6}$/;
const ID_RE = /^[A-Za-z0-9_.:-]{1,64}$/;
const AVATAR_RE = /^[a-z0-9_]{1,24}$/;
const SITE_RE = /^f\d{1,2}$/;
const PLAYER_RE = /^p[1-8]$/;
const BAD_KEYS = ['__proto__', 'constructor', 'prototype'];
// Spiegel von FORBIDDEN_FIELDS im Reducer (+ playerId): diese Felder dürfen NIE vom Client kommen.
// Sie werden nicht hier abgewiesen, sondern unverändert durchgereicht, damit Raum/Reducer den bekannten Fehler client_value_not_allowed melden.
const FORBIDDEN = ['playerId', 'price', 'cost', 'amount', 'cash', 'fee', 'roll', 'dice', 'xp', 'reward', 'rent', 'level'];
// erlaubte Zusatzfelder je Aktionstyp (zusätzlich id, type, expectedRevision)
const PARAMS = {
  roll: [], buy: ['siteId'], decline: [], upgrade: ['siteId'], end_turn: [], battle_challenge: ['opponentId'], battle_skip: [],
  battle_choose: ['useMagic'], allocate: ['stat'], minigame_submit: ['matchId', 'reactionMs', 'falseStart', 'taps'],
};

function bad(code) { return Room.err(code); }
const isStr = (v, max) => typeof v === 'string' && v.length <= (max || 64);
const isPlain = v => v !== null && typeof v === 'object' && !Array.isArray(v) && (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null);

function safeEqual(a, b) {                       // zeitkonstant genug für kurze Schlüssel
  a = String(a == null ? '' : a); b = String(b == null ? '' : b);
  let d = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}

function code(b) {
  if (!isStr(b.code, 6) || !CODE_RE.test(b.code)) throw bad('invalid_code');
  return b.code.toUpperCase();
}
function token(v) { if (!isStr(v, 32) || !TOKEN_RE.test(v)) throw bad('no_access'); return v; }
function avatar(v) {
  if (v == null || v === '') return undefined;
  if (!isStr(v, 24) || !AVATAR_RE.test(v)) throw bad('unknown_avatar');
  return v;
}
function name(v) {                                                   // gleiche Regel wie ayt-room.js (1..24 Zeichen), hier schon vor dem Raumzugriff
  if (!isStr(v, 200)) throw bad('invalid_name');
  const n = v.replace(/\s+/g, ' ').trim(); if (n.length < 1 || n.length > 24) throw bad('invalid_name');
  return v;
}

/** Aktion prüfen und bereinigen. Wirft bei Formfehlern; Regelfehler bleiben beim Reducer. */
function cleanAction(a) {
  if (!isPlain(a)) throw bad('invalid_action');
  const keys = Object.keys(a);
  if (keys.length > 8) throw bad('invalid_action');
  for (const k of keys) if (BAD_KEYS.indexOf(k) >= 0) throw bad('invalid_action');
  if (!isStr(a.id, 64) || !ID_RE.test(a.id)) throw bad('invalid_action');
  if (typeof a.type !== 'string' || !Object.prototype.hasOwnProperty.call(PARAMS, a.type)) throw bad('unknown_action');
  const allowed = ['id', 'type', 'expectedRevision'].concat(PARAMS[a.type]);
  const out = {};
  for (const k of keys) {
    if (allowed.indexOf(k) >= 0) out[k] = a[k];
    else if (FORBIDDEN.indexOf(k) >= 0) out[k] = a[k];            // Raum/Reducer lehnen mit client_value_not_allowed ab
    else throw bad('invalid_action');
  }
  if ('expectedRevision' in out && !(Number.isSafeInteger(out.expectedRevision) && out.expectedRevision >= 0)) throw bad('invalid_action');
  if ('siteId' in out && !(isStr(out.siteId, 3) && SITE_RE.test(out.siteId))) throw bad('invalid_action');
  if ('opponentId' in out && !(isStr(out.opponentId, 2) && PLAYER_RE.test(out.opponentId))) throw bad('invalid_action');
  if ('stat' in out && !isStr(out.stat, 16)) throw bad('invalid_action');
  if ('useMagic' in out && typeof out.useMagic !== 'boolean') throw bad('invalid_action');
  if ('matchId' in out && !(isStr(out.matchId, 64) && ID_RE.test(out.matchId))) throw bad('invalid_action');
  if ('falseStart' in out && typeof out.falseStart !== 'boolean') throw bad('invalid_action');
  if ('taps' in out && !(Number.isInteger(out.taps) && out.taps >= 0 && out.taps <= 1000)) throw bad('invalid_action');
  if ('reactionMs' in out && !(typeof out.reactionMs === 'number' && isFinite(out.reactionMs))) throw bad('invalid_action');
  return out;
}

/** Zeitpunkt der letzten Anfrage eines Mitglieds (oder Erstellung). Grundlage fürs Aufräumen alter Räume. */
function lastActivity(r) { let t = r.createdAt || 0; for (const k in r.lastSeen) if (r.lastSeen[k] > t) t = r.lastSeen[k]; return t; }

/** Einfacher Zähler je Schlüssel (festes Zeitfenster). Nur im Speicher des jeweiligen Prozesses/Objekts. */
function createLimiter(max, windowMs) {
  const hits = new Map();
  return function hit(key, now) {
    const h = hits.get(key);
    if (!h || now - h.t0 >= windowMs) {
      hits.set(key, { t0: now, n: 1 });
      if (hits.size > 2000) for (const [k, v] of hits) if (now - v.t0 >= windowMs) hits.delete(k);
      return true;
    }
    return ++h.n <= max;
  };
}

/**
 * opts: { store, now(), rand(), deadlines?, seed?, createKey?, requireCreateKey?, perTokenPerWindow?, windowMs? }
 *  createKey: Einladungsschlüssel zum Anlegen neuer Räume. Ist requireCreateKey true und kein Schlüssel gesetzt, ist Anlegen gesperrt (fail closed).
 */
function createApi(opts) {
  const store = opts.store, now = opts.now || (() => Date.now()), rand = opts.rand;
  const limiter = createLimiter(opts.perTokenPerWindow || 60, opts.windowMs || 5000);
  const createLimiterAll = createLimiter(opts.createPerMinute || 20, 60000);

  function gate(b) {                                   // Mengenbegrenzung je Token (nur wenn ein Token mitgeschickt wird)
    const t = isStr(b.token, 32) ? b.token : (isStr(b.hostToken, 32) ? b.hostToken : null);
    if (t && !limiter(t, now())) throw bad('rate_limited');
  }
  function checkCreateKey(b) {
    if (opts.createKey) { if (!isStr(b.key, 200) || !safeEqual(b.key, opts.createKey)) throw bad('invite_required'); }
    else if (opts.requireCreateKey) throw bad('create_disabled');
  }

  const api = {
    async create(b) {
      checkCreateKey(b);
      if (!createLimiterAll('create', now())) throw bad('rate_limited');
      const av = avatar(b.avatarId), nm = name(b.name);
      for (let i = 0; i < 20; i++) {
        const forced = typeof opts.forcedCode === 'function' ? opts.forcedCode() : opts.forcedCode;   // Durable Object: Code = Objektname
        const { room, session } = Room.createRoom({ name: nm, avatarId: av, now: now(), rand, deadlines: opts.deadlines || null, code: forced || undefined });
        if (await store.exists(room.code)) { if (forced) throw bad('code_taken'); continue; }
        await store.put(room); return session;
      }
      throw bad('code_exhausted');
    },
    join: b => { const c = code(b), nm = name(b.name), av = avatar(b.avatarId); return store.withRoom(c, room => Room.join(room, { name: nm, avatarId: av, now: now(), rand })); },
    avatar: b => { const c = code(b), t = token(b.token), av = avatar(b.avatarId); gate(b); return store.withRoom(c, room => { Room.setAvatar(room, t, av); return {}; }); },
    preset: b => { const c = code(b), t = token(b.hostToken); if (!isStr(b.preset, 16)) throw bad('unknown_preset'); gate(b); return store.withRoom(c, room => { Room.setPreset(room, t, b.preset); return {}; }); },
    start: b => { const c = code(b), t = token(b.hostToken); gate(b); return store.withRoom(c, room => { Room.start(room, { hostToken: t, now: now(), rand, seed: opts.seed }); return {}; }); },
    action: b => { const c = code(b), t = token(b.token), a = cleanAction(b.action); gate(b); return store.withRoom(c, room => Room.action(room, t, a, now())); },
    snapshot: b => {
      const c = code(b), t = token(b.token); gate(b);
      let since = null;
      if (b.since != null) { if (!Number.isSafeInteger(b.since) || b.since < 0) throw bad('invalid_action'); since = b.since; }
      return store.withRoom(c, room => Room.snapshot(room, t, now(), since));
    },
  };

  /** Eine Anfrage bearbeiten. Rückgabe immer { ok, data? | error? } — wirft nie. */
  async function handle(fn, body) {
    if (typeof fn !== 'string' || !Object.prototype.hasOwnProperty.call(api, fn)) return { ok: false, error: 'unknown_function' };
    if (!isPlain(body)) return { ok: false, error: 'bad_json' };
    try {
      const data = await api[fn](body);
      if (data && data.ok === false) return { ok: false, error: data.error };      // fachlicher Fehler aus action()
      return { ok: true, data };
    } catch (e) {
      if (e && e.code) return { ok: false, error: e.code };
      if (opts.onError) opts.onError(e);
      return { ok: false, error: 'server_error' };
    }
  }
  return { handle, functions: Object.keys(api) };
}

module.exports = { createApi, cleanAction, createLimiter, safeEqual, lastActivity, PARAMS, FORBIDDEN };
