/*
 * AFTERHOURS — Netzwerkschicht für Handys (Browser) und simulierte Clients (Node-Tests).
 * Muster aus Build 9.2: rpc() mit 12-s-Zeitlimit, Sitzung im localStorage, Abfrage im Intervall, Nachladen bei Rückkehr.
 * Neu: wiederholungssichere Aktionen (gleiche Aktions-ID bei Wiederholung), Revision-Abgleich, "unchanged"-Antworten.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.AytNet = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const SESSION_KEY = 'afterhours-ayt-session';

  function uid() {
    const c = (typeof crypto !== 'undefined' && crypto.getRandomValues) ? crypto.getRandomValues(new Uint8Array(12)) : null;
    let s = 'a';
    for (let i = 0; i < 12; i++) s += ((c ? c[i] : Math.floor(Math.random() * 256)) % 36).toString(36);
    return s + Date.now().toString(36);
  }

  /**
   * opts: { base: '/api/ayt/', fetch, storage (getItem/setItem/removeItem), timeoutMs, retries }
   */
  function createClient(opts) {
    const base = opts.base || '/api/ayt/';
    const doFetch = opts.fetch || fetch.bind(globalThis);
    const storage = opts.storage || null;
    const timeoutMs = opts.timeoutMs || 12000;
    const retries = opts.retries == null ? 2 : opts.retries;
    let session = null, snap = null, timer = null;
    const listeners = [];

    function load() { try { const v = storage && storage.getItem(SESSION_KEY); session = v ? JSON.parse(v) : null; } catch (e) { session = null; } return session; }
    function save() { try { if (!storage) return; if (session) storage.setItem(SESSION_KEY, JSON.stringify(session)); else storage.removeItem(SESSION_KEY); } catch (e) { /* privater Modus */ } }

    async function rpc(fn, body) {
      const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const t = ctl ? setTimeout(() => ctl.abort(), timeoutMs) : null;
      try {
        const r = await doFetch(base + fn, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}), signal: ctl ? ctl.signal : undefined });
        const j = await r.json();
        if (!j.ok) { const e = new Error(j.error || 'server_error'); e.code = j.error; throw e; }
        return j.data;
      } finally { if (t) clearTimeout(t); }
    }
    function emit() { listeners.forEach(f => { try { f(snap, session); } catch (e) { console.error(e); } }); }

    let inflight = null;
    /** Snapshot holen. Läuft schon eine Abfrage, wird auf sie gewartet; force holt danach garantiert einen frischen Stand. */
    async function refresh(force) {
      if (!session) return snap;
      if (inflight) { await inflight.catch(() => {}); if (!force) return snap; }
      inflight = (async () => {
        const d = await rpc('snapshot', { code: session.code, token: session.token, since: force || !snap ? null : snap.rev });
        if (!d.unchanged) { snap = d; emit(); } else if (snap) { snap.serverNow = d.serverNow; snap.deadline = d.deadline; }
        return snap;
      })();
      try { return await inflight; } finally { inflight = null; }
    }

    /** Aktion senden. Bei Netzfehler wird mit DERSELBEN ID wiederholt (Server verwirft Duplikate). */
    async function act(type, params) {
      if (!session) throw new Error('no_session');
      const a = Object.assign({ id: uid(), type }, params || {});
      if (snap && snap.game) a.expectedRevision = snap.game.revision;
      let last;
      for (let i = 0; i <= retries; i++) {
        try {
          const r = await rpc('action', { code: session.code, token: session.token, action: a });
          await refresh(true);
          return r;
        } catch (e) {
          last = e;
          if (e.code) {                          // fachlicher Fehler (z. B. stale_revision): nicht wiederholen
            if (e.code === 'stale_revision') await refresh(true);
            throw e;
          }
        }
      }
      throw last;
    }

    async function create(name, avatarId, key) { session = await rpc('create', { name, avatarId, key }); save(); await refresh(true); return session; }
    async function join(code, name, avatarId) { session = await rpc('join', { code: String(code).toUpperCase().trim(), name, avatarId }); save(); await refresh(true); return session; }
    async function setAvatar(avatarId) { await rpc('avatar', { code: session.code, token: session.token, avatarId }); return refresh(true); }
    async function setPreset(preset) { await rpc('preset', { code: session.code, hostToken: session.hostToken, preset }); return refresh(true); }
    async function start() { await rpc('start', { code: session.code, hostToken: session.hostToken }); return refresh(true); }
    function leave() { session = null; snap = null; save(); emit(); }
    function resume() { return load(); }

    function startPolling(ms) {
      stopPolling();
      timer = setInterval(() => { if (typeof document !== 'undefined' && document.hidden) return; refresh(false).catch(() => {}); }, ms || 1800);
      if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(true).catch(() => {}); });
    }
    function stopPolling() { if (timer) clearInterval(timer); timer = null; }

    return {
      rpc, refresh, act, create, join, setAvatar, setPreset, start, leave, resume, startPolling, stopPolling,
      on(f) { listeners.push(f); }, get session() { return session; }, get snap() { return snap; }, uid,
    };
  }
  return { createClient, SESSION_KEY, uid };
}));
