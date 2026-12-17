/*
 * AFTERHOURS — Minispiel-Schnittstelle (Lebenszyklus + Ergebnis-ID).
 *
 * Vertrag für jedes Minispiel (lokal heute, später serverseitig geprüft):
 *   Spieldefinition: { id, title, maxScore, timeLimitMs, create({matchId, participants, seed}) -> Instanz }
 *   Instanz:         init(), start(), snapshot(), submit(playerId, input) -> {ok, score}|{ok:false,error}, timeout(), dispose()
 * Eine Session verwaltet Teilnehmer, Zeitlimit, Abbruch und liefert GENAU EIN typisiertes Ergebnis
 *   { matchId, gameId, status: 'done'|'timeout'|'cancelled', scores:{playerId:number|null}, ranks:{playerId:rank|null} }
 * Der Reducer (game-state.js) prüft das Ergebnis erneut und vergibt Belohnungen genau einmal.
 * Vertrauensgrenze: lokal liefert der Client die Punkte; ein späterer Server muss Plausibilität selbst ableiten.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./rng.js'));
  else root.TakeoverMinigame = factory(root.TakeoverRng);
}(typeof self !== 'undefined' ? self : this, function (Rng) {
  'use strict';

  const GAME_DEFS = {
    reaction: { id: 'reaction', title: 'Reaktionsrunde', maxScore: 1000, timeLimitMs: 30000 },
    tap: { id: 'tap', title: 'Tap-Rennen', maxScore: 120, timeLimitMs: 30000 },
  };

  // ---------- Reaktionsspiel (original, ohne Fremdgrafik) ----------
  const REACTION = { minHumanMs: 100, goDelayMin: 1200, goDelayMax: 3500 };

  /** Punkte: 1000 − Reaktionszeit (ms). Fehlstart oder unmöglich schnell/ungültig = 0. */
  function scoreReaction(reactionMs, falseStart) {
    if (falseStart) return 0;
    if (typeof reactionMs !== 'number' || !isFinite(reactionMs)) return 0;
    if (reactionMs < REACTION.minHumanMs) return 0;
    return Math.max(0, Math.min(GAME_DEFS.reaction.maxScore, Math.round(1000 - reactionMs)));
  }

  // ---------- Tap-Rennen (original): 10 Sekunden so oft wie möglich tippen ----------
  const TAP = { durationMs: 10000, maxTapsPerSec: 12 };
  /** Punkte = Anzahl Taps. Ungültig oder über der menschlich möglichen Rate (12/s) = 0 (Verdacht auf Manipulation). */
  function scoreTaps(taps) {
    if (typeof taps !== 'number' || !isFinite(taps) || taps < 0 || Math.floor(taps) !== taps) return 0;
    const cap = Math.round(TAP.maxTapsPerSec * TAP.durationMs / 1000);
    return taps > cap ? 0 : taps;
  }
  function createTapGame(opts) {
    const participants = opts.participants.slice();
    const scores = {};
    let state = 'created';
    return {
      init() { state = 'ready'; },
      start() { if (state !== 'ready') throw new Error('Tap-Rennen nicht bereit'); state = 'running'; },
      snapshot() { return { state, scores: Object.assign({}, scores) }; },
      submit(playerId, input) {
        if (state !== 'running') return { ok: false, error: 'not_running' };
        if (participants.indexOf(playerId) < 0) return { ok: false, error: 'not_participant' };
        if (playerId in scores) return { ok: false, error: 'already_submitted' };
        const s = scoreTaps((input || {}).taps);
        scores[playerId] = s;
        return { ok: true, score: s };
      },
      timeout() { state = 'timeout'; },
      dispose() { state = 'disposed'; },
    };
  }
  GAME_DEFS.tap.create = createTapGame;

  function createReactionGame(opts) {
    const participants = opts.participants.slice();
    const delays = {};
    participants.forEach(pid => {
      const r = Rng.fromSeed(String(opts.seed) + '|' + opts.matchId + '|' + pid);
      delays[pid] = REACTION.goDelayMin + r.int(REACTION.goDelayMax - REACTION.goDelayMin + 1);
    });
    const scores = {};
    let state = 'created';
    return {
      init() { state = 'ready'; },
      start() { if (state !== 'ready') throw new Error('Reaktionsspiel nicht bereit'); state = 'running'; },
      snapshot() { return { state, goDelays: Object.assign({}, delays), scores: Object.assign({}, scores) }; },
      submit(playerId, input) {
        if (state !== 'running') return { ok: false, error: 'not_running' };
        if (!(playerId in delays)) return { ok: false, error: 'not_participant' };
        if (playerId in scores) return { ok: false, error: 'already_submitted' };
        input = input || {};
        const s = scoreReaction(input.reactionMs, !!input.falseStart);
        scores[playerId] = s;
        return { ok: true, score: s };
      },
      timeout() { state = 'timeout'; },
      dispose() { state = 'disposed'; },
    };
  }
  GAME_DEFS.reaction.create = createReactionGame;

  // ---------- Session ----------
  /**
   * Eine Minispiel-Runde. Zeit wird von außen übergeben (now in ms) => testbar ohne Timer.
   */
  function createSession(opts) {
    const def = GAME_DEFS[opts.gameId];
    if (!def) throw new Error('unbekanntes Minispiel: ' + opts.gameId);
    const participants = opts.participants.slice();
    const timeLimit = opts.timeLimitMs || def.timeLimitMs;
    const scores = {};
    participants.forEach(p => { scores[p] = null; });
    let status = 'ready';                 // ready | running | done | timeout | cancelled | disposed
    let startedAt = null;
    let finalResult = null;
    const listeners = [];
    let game = null;

    function emit() {
      if (finalResult) return;
      const ranked = rank(scores);
      finalResult = { matchId: opts.matchId, gameId: opts.gameId, status, scores: Object.assign({}, scores), ranks: ranked };
      listeners.splice(0).forEach(cb => cb(finalResult));
    }
    function allIn() { return participants.every(p => scores[p] !== null); }

    const api = {
      get status() { return status; },
      get result() { return finalResult; },
      get game() { return game; },
      participants,
      init() {
        if (status !== 'ready' || game) throw new Error('Session bereits initialisiert');
        game = def.create({ matchId: opts.matchId, participants, seed: opts.seed || opts.matchId });
        game.init();
        return api;
      },
      start(now) {
        if (!game) api.init();
        if (status !== 'ready') throw new Error('Session nicht startbereit');
        game.start(); status = 'running'; startedAt = now || 0;
        return api;
      },
      /** Reicht das Rohergebnis eines Teilnehmers ein; die Spielinstanz berechnet die Punkte. */
      submit(playerId, input, now) {
        if (status !== 'running') return { ok: false, error: 'not_running' };
        if (api.tick(now)) return { ok: false, error: 'timeout' };
        if (participants.indexOf(playerId) < 0) return { ok: false, error: 'not_participant' };
        if (scores[playerId] !== null) return { ok: false, error: 'already_submitted' };
        const r = game.submit(playerId, input);
        if (!r.ok) return r;
        if (!(r.score >= 0 && r.score <= def.maxScore && isFinite(r.score))) return { ok: false, error: 'invalid_score' };
        scores[playerId] = r.score;
        if (allIn()) { status = 'done'; emit(); }
        return { ok: true, score: r.score };
      },
      /** Zeitprüfung; true, wenn dadurch abgelaufen. */
      tick(now) {
        if (status !== 'running' || now === undefined || startedAt === null) return false;
        if (now - startedAt >= timeLimit) { game.timeout(); status = 'timeout'; emit(); return true; }
        return false;
      },
      cancel() {
        if (status === 'done' || status === 'timeout' || status === 'cancelled' || status === 'disposed') return false;
        status = 'cancelled';
        participants.forEach(p => { scores[p] = null; });
        emit();
        return true;
      },
      onResult(cb) { if (finalResult) cb(finalResult); else listeners.push(cb); },
      /** Reducer-Aktion zum Ergebnis (Belohnung wird dort genau einmal vergeben). */
      toAction(actionId, playerId) {
        if (!finalResult) throw new Error('noch kein Ergebnis');
        if (finalResult.status === 'cancelled') return { id: actionId, type: 'minigame_cancel', playerId, matchId: finalResult.matchId };
        return { id: actionId, type: 'minigame_result', playerId, matchId: finalResult.matchId, gameId: finalResult.gameId, scores: finalResult.scores };
      },
      dispose() {
        if (game) game.dispose();
        status = 'disposed'; listeners.length = 0;
        return api;
      },
    };
    return api;
  }

  /** Wettbewerbsrang (gleiche Punktzahl = gleicher Rang), null = ohne Wertung (Rang null). */
  function rank(scores) {
    const ids = Object.keys(scores).filter(p => scores[p] !== null && scores[p] !== undefined);
    const sorted = ids.slice().sort((a, b) => scores[b] - scores[a] || (a < b ? -1 : 1));
    const out = {};
    Object.keys(scores).forEach(p => { out[p] = null; });
    let r = 0;
    sorted.forEach((p, i) => {
      if (i > 0 && scores[p] === scores[sorted[i - 1]]) out[p] = out[sorted[i - 1]];
      else { r = i; out[p] = r; }
    });
    return out;
  }

  return { GAME_DEFS, REACTION, TAP, scoreReaction, scoreTaps, createSession, rank };
}));
