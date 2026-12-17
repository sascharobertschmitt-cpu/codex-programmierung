/*
 * AFTERHOURS — autoritative Raumverwaltung (Server-Seite, rein, ohne I/O).
 *
 * Umhüllt den UNVERÄNDERTEN Batch-A-Reducer (play/js/game-state.js) und ergänzt nur, was ein Server braucht:
 *  - Lobby (Code, Gast-Token, Host-Token, 2..8 Spieler, Avatarwahl) nach dem Muster von Build 9.2
 *  - Zuordnung Token -> Spieler-ID; der Client kann playerId NICHT selbst setzen
 *  - wiederholungssichere Aktionen (Aktions-ID), veraltete Revision -> stale_revision
 *  - Fristen je Phase (Server-Zeit); abgelaufene Fristen lösen die Reducer-Standardaktion 'timeout' aus
 *  - Minispiel: jedes Handy gibt seine Reaktionszeit selbst ab, der Server rechnet die Punkte (scoreReaction)
 *  - öffentliche Sicht: kein Seed/RNG-Zustand, verdeckte Duellwahl anderer Spieler
 *
 * Alle Funktionen arbeiten auf einem JSON-Raumdatensatz und bekommen die Zeit (now, ms) von außen => testbar.
 * Speicherung/Sperren übernimmt der Aufrufer (lokaler Node-Server oder später Supabase Edge Function).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../js/game-state.js'), require('../js/board-rules.js'),
      require('../js/characters.js'), require('../js/minigame-adapter.js'), require('../js/economy.js'));
  } else {
    root.AytRoom = factory(root.TakeoverGame, root.TakeoverBoard, root.TakeoverCharacters, root.TakeoverMinigame, root.TakeoverEconomy);
  }
}(typeof self !== 'undefined' ? self : this, function (Game, Board, Chars, Mini, Eco) {
  'use strict';

  const ROOM_VERSION = 1;
  const MAX_MEMBERS = Game.MAX_PLAYERS;           // 8
  const MIN_MEMBERS = Game.MIN_PLAYERS;           // 2
  // Fristen je Phase in ms. VORLÄUFIG (Entscheidung E3 im Integrationsplan offen).
  const DEFAULT_DEADLINES = { roll: 45000, buy: 30000, manage: 60000, minigame: 30000, battle_pick: 30000, battle: 20000 };
  const CONNECTED_MS = 8000;                      // "verbunden", wenn letzte Anfrage jünger ist
  const LOG_TAIL = 30;
  const ID_RE = /^[A-Za-z0-9_.:-]{1,64}$/;
  const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';  // ohne 0/O/1/I

  function err(code) { const e = new Error(code); e.code = code; return e; }
  function cleanName(n) {
    const s = String(n == null ? '' : n).replace(/\s+/g, ' ').trim();
    if (s.length < 1 || s.length > 24) throw err('invalid_name');
    return s;
  }
  function randomToken(rand) {             // rand(): 0..1, z. B. crypto-basiert
    let t = '';
    for (let i = 0; i < 32; i++) t += '0123456789abcdef'[Math.floor(rand() * 16)];
    return t;
  }
  function randomCode(rand) {
    let c = '';
    for (let i = 0; i < 6; i++) c += CODE_ALPHABET[Math.floor(rand() * CODE_ALPHABET.length)];
    return c;
  }
  function member(room, token) {
    if (typeof token !== 'string') throw err('no_access');
    const m = room.members.find(x => x.token === token);
    if (!m) throw err('no_access');
    return m;
  }
  function touch(room) { room.rev++; }

  // ---------------- Lobby ----------------
  function createRoom(opts) {
    const now = opts.now, rand = opts.rand;
    const room = {
      v: ROOM_VERSION, code: opts.code || randomCode(rand), createdAt: now, rev: 1,
      hostToken: randomToken(rand), status: 'lobby',
      settings: { preset: 'standard', deadlines: Object.assign({}, DEFAULT_DEADLINES, opts.deadlines || {}) },
      members: [], game: null, pidOf: {}, phaseKey: null, deadline: null,
      mini: null, seen: {}, lastSeen: {},
    };
    const m = addMember(room, opts.name, opts.avatarId, now, rand);
    return { room, session: { code: room.code, token: m.token, memberId: m.id, hostToken: room.hostToken } };
  }
  function addMember(room, name, avatarId, now, rand) {
    if (room.status !== 'lobby') throw err('game_running');
    if (room.members.length >= MAX_MEMBERS) throw err('room_full');
    const nm = cleanName(name);
    if (room.members.some(m => m.name.toLowerCase() === nm.toLowerCase())) throw err('name_taken');
    const m = { id: 'm' + (room.members.length + 1), token: randomToken(rand), name: nm, avatarId: null, joinedAt: now };
    room.members.push(m);
    if (avatarId) setAvatarOf(room, m, avatarId);
    room.lastSeen[m.id] = now;
    touch(room);
    return m;
  }
  function join(room, opts) {
    const m = addMember(room, opts.name, opts.avatarId, opts.now, opts.rand);
    return { code: room.code, token: m.token, memberId: m.id };
  }
  function setAvatarOf(room, m, avatarId) {
    if (!Chars.avatar(avatarId)) throw err('unknown_avatar');
    if (room.members.some(o => o !== m && o.avatarId === avatarId)) throw err('avatar_taken');
    m.avatarId = avatarId;
  }
  function setAvatar(room, token, avatarId) {
    if (room.status !== 'lobby') throw err('game_running');
    setAvatarOf(room, member(room, token), avatarId); touch(room);
  }
  function setPreset(room, hostToken, preset) {
    if (hostToken !== room.hostToken) throw err('host_only');
    if (room.status !== 'lobby') throw err('game_running');
    if (!Game.ROUND_PRESETS[preset]) throw err('unknown_preset');
    room.settings.preset = preset; touch(room);
  }

  function start(room, opts) {
    if (opts.hostToken !== room.hostToken) throw err('host_only');
    if (room.status !== 'lobby') throw err('game_running');
    if (room.members.length < MIN_MEMBERS) throw err('not_enough_players');
    const seed = opts.seed != null ? String(opts.seed) : randomToken(opts.rand);
    const game = Game.createGame({ seed, preset: room.settings.preset,
      players: room.members.map(m => ({ name: m.name, avatarId: m.avatarId || undefined })) });
    // createGame vergibt p1..pn in Beitrittsreihenfolge und mischt nur die Zugreihenfolge
    room.members.forEach((m, i) => { room.pidOf[m.id] = 'p' + (i + 1); m.avatarId = game.players['p' + (i + 1)].avatarId; });
    room.game = game; room.status = 'playing';
    afterChange(room, opts.now);
  }

  // ---------------- Spiel ----------------
  function phaseKeyOf(g) {
    if (g.phase === 'finished') return 'finished';
    const pend = g.pending && (g.pending.matchId || g.pending.siteId || '');
    return [g.phase, g.round, g.seat, pend].join(':');
  }
  /** Nach jeder Zustandsänderung: Frist neu setzen, wenn eine neue Phase/ein neuer Zug begonnen hat. */
  function afterChange(room, now) {
    const g = room.game;
    if (g.phase === 'finished') { room.status = 'finished'; room.deadline = null; room.phaseKey = 'finished'; room.mini = null; touch(room); return; }
    const key = phaseKeyOf(g);
    if (key !== room.phaseKey) {
      room.phaseKey = key;
      room.deadline = now + (room.settings.deadlines[g.phase] || 60000);
      if (g.phase === 'minigame') room.mini = { matchId: g.pending.matchId, scores: {}, startedAt: now };
      else room.mini = null;
    }
    touch(room);
  }

  function applyReducer(room, action, now) {
    const res = Game.apply(room.game, action);
    if (!res.ok) return res;
    if (!res.duplicate) { room.game = res.state; afterChange(room, now); }
    return res;
  }

  const CLIENT_TYPES = ['roll', 'buy', 'decline', 'upgrade', 'end_turn', 'battle_challenge', 'battle_skip', 'battle_choose', 'allocate', 'minigame_submit'];

  /**
   * Aktion eines Spielers. a = { id, type, expectedRevision?, ...Parameter }.
   * Rückgabe { ok, duplicate?, error?, events? }. Fehler im Reducer werden als ok:false gemeldet (kein throw).
   */
  function action(room, token, a, now) {
    const m = member(room, token);
    room.lastSeen[m.id] = now;
    if (room.status !== 'playing') return { ok: false, error: room.status === 'finished' ? 'game_finished' : 'not_started' };
    if (!a || typeof a !== 'object' || typeof a.id !== 'string' || !ID_RE.test(a.id)) return { ok: false, error: 'invalid_action' };
    if (CLIENT_TYPES.indexOf(a.type) < 0) return { ok: false, error: 'unknown_action' };
    if ('playerId' in a) return { ok: false, error: 'client_value_not_allowed' };
    tick(room, now);                       // abgelaufene Fristen zuerst auflösen
    if (room.status !== 'playing') return { ok: false, error: 'game_finished' };
    const pid = room.pidOf[m.id];
    const sid = m.id + ':' + a.id;         // Aktions-IDs sind je Mitglied eindeutig
    if (room.seen[sid]) return { ok: true, duplicate: true, events: [] };

    if (a.type === 'minigame_submit') {
      const r = minigameSubmit(room, pid, a, now);
      if (r.ok) { room.seen[sid] = 1; touch(room); }
      return r;
    }
    const act = Object.assign({}, a, { id: sid, playerId: pid });
    const res = applyReducer(room, act, now);
    if (!res.ok) return { ok: false, error: res.error };
    room.seen[sid] = 1;
    return { ok: true, duplicate: !!res.duplicate, events: res.events };
  }

  function minigameSubmit(room, pid, a, now) {
    const g = room.game;
    if (g.phase !== 'minigame' || !room.mini) return { ok: false, error: 'wrong_phase' };
    if (a.matchId !== room.mini.matchId) return { ok: false, error: 'wrong_match' };
    if (g.pending.participants.indexOf(pid) < 0) return { ok: false, error: 'not_participant' };
    if (pid in room.mini.scores) return { ok: false, error: 'already_submitted' };
    if (g.pending.gameId === 'tap') {
      const n = a.taps;
      if (!(typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 1000)) return { ok: false, error: 'invalid_input' };
      // Zeitprüfung: 10 s Spielzeit, Abgabe vor Ablauf (abzüglich Toleranz für Netz/Uhr) ist unplausibel
      const minMs = typeof room.settings.deadlines.tapMinMs === 'number' ? room.settings.deadlines.tapMinMs : Mini.TAP.durationMs - 3000;
      if (now - room.mini.startedAt < minMs) return { ok: false, error: 'too_early' };
      room.mini.scores[pid] = Mini.scoreTaps(n);
    } else {
      const ms = a.reactionMs;
      if (!(a.falseStart === true || (typeof ms === 'number' && isFinite(ms) && ms >= 0 && ms <= 60000))) return { ok: false, error: 'invalid_input' };
      room.mini.scores[pid] = Mini.scoreReaction(ms, a.falseStart === true);
    }
    if (g.pending.participants.every(p => p in room.mini.scores)) finishMinigame(room, now);
    return { ok: true, events: [] };
  }
  /** Reicht die gesammelten Punkte als regulären Reducer-Schritt 'minigame_result' ein (im Namen des aktiven Spielers). */
  function finishMinigame(room, now) {
    const g = room.game, pend = g.pending;
    const scores = {};
    pend.participants.forEach(p => { scores[p] = p in room.mini.scores ? room.mini.scores[p] : null; });
    return applyReducer(room, { id: 'srv:' + pend.matchId + ':result', type: 'minigame_result',
      playerId: Game.currentId(g), matchId: pend.matchId, gameId: pend.gameId, scores }, now);
  }

  /**
   * Fristen prüfen. Wird bei jeder Anfrage (auch Abfrage) aufgerufen; schreitet höchstens `max` Phasen voran.
   * Minispiel: Bei Fristablauf zählen die bereits abgegebenen Punkte (fehlende = keine Wertung).
   * Hat niemand abgegeben, greift die Reducer-Standardaktion (Abbruch ohne Belohnung). VORLÄUFIG: Entscheidung E2.
   */
  function tick(room, now, max) {
    let n = 0; max = max || 8;
    while (room.status === 'playing' && room.deadline != null && now >= room.deadline && n < max) {
      const g = room.game;
      if (g.phase === 'minigame' && room.mini && Object.keys(room.mini.scores).length > 0) finishMinigame(room, now);
      else {
        const res = applyReducer(room, { id: 'srv:timeout:' + g.revision, type: 'timeout', playerId: 'system' }, now);
        if (!res.ok) { room.deadline = null; break; }       // sollte nie passieren; verhindert Endlosschleife
      }
      n++;
    }
    return n;
  }

  // ---------------- Sicht für den Client ----------------
  function publicGame(room, pid) {
    const g = room.game;
    if (!g) return null;
    let pending = g.pending;
    if (g.phase === 'battle' && pending) {      // verdeckte Wahl: nur eigene Wahl sichtbar, sonst nur "hat gewählt"
      const choices = {};
      Object.keys(pending.choices).forEach(k => { choices[k] = k === pid ? pending.choices[k] : (pending.choices[k] === null ? null : 'hidden'); });
      pending = Object.assign({}, pending, { choices });
    }
    return {
      boardId: g.boardId, revision: g.revision, rounds: g.rounds, round: g.round, seat: g.seat, order: g.order,
      current: g.phase === 'finished' ? null : Game.currentId(g), phase: g.phase, pending,
      players: g.players, sites: g.sites, turn: g.turn, result: g.result, config: g.config,
      log: g.log.slice(-LOG_TAIL),
      minigame: room.mini ? { matchId: room.mini.matchId, submitted: Object.keys(room.mini.scores), mine: pid in room.mini.scores ? room.mini.scores[pid] : null } : null,
    };
  }

  /** Snapshot für ein Mitglied. sinceRev: letzte bekannte Raumrevision -> {unchanged} spart Daten. */
  function snapshot(room, token, now, sinceRev) {
    const m = member(room, token);
    room.lastSeen[m.id] = now;
    tick(room, now);
    const base = { rev: room.rev, serverNow: now, deadline: room.deadline };
    if (sinceRev != null && Number(sinceRev) === room.rev) return Object.assign({ unchanged: true }, base);
    const pid = room.pidOf[m.id] || null;
    return Object.assign(base, {
      code: room.code, status: room.status, preset: room.settings.preset, deadlines: room.settings.deadlines,
      you: { memberId: m.id, playerId: pid, isHost: m.id === 'm1', name: m.name },
      members: room.members.map(x => ({ id: x.id, name: x.name, avatarId: x.avatarId, playerId: room.pidOf[x.id] || null,
        connected: now - (room.lastSeen[x.id] || 0) < CONNECTED_MS })),
      game: publicGame(room, pid),
      legal: pid && room.game ? Game.legalActions(room.game, pid) : [],
    });
  }

  return {
    ROOM_VERSION, DEFAULT_DEADLINES, MAX_MEMBERS, MIN_MEMBERS, CODE_ALPHABET, CLIENT_TYPES,
    createRoom, join, setAvatar, setPreset, start, action, tick, snapshot, publicGame, err,
  };
}));
