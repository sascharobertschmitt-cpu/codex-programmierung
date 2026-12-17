/*
 * AFTERHOURS — Spielzustand und Reducer (rein lokal, Referenz für späteren Server).
 *
 * apply(state, action) -> { ok, state, events, duplicate } | { ok:false, error, state }
 *  - Zustand ist JSON-serialisierbar; apply verändert den übergebenen Zustand NICHT (applyInPlace für Simulationen).
 *  - Jede Aktion hat eine eindeutige id (Wiederholung = wirkungslos, duplicate:true) und optional expectedRevision.
 *  - Preise, Gebühren, Würfel, XP und Belohnungen kommen nie aus der Aktion; Aktionen mit solchen Feldern werden abgelehnt.
 *  - Reihenfolge je Handler: erst prüfen (Rückgabe Fehlercode), dann verändern.
 *  - Immer ein Ausweg: 'timeout' löst jede wartende Phase mit einer sicheren Standardaktion auf.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./rng.js'), require('./board-rules.js'), require('./economy.js'),
      require('./characters.js'), require('./battle.js'), require('./minigame-adapter.js'));
  } else {
    root.TakeoverGame = factory(root.TakeoverRng, root.TakeoverBoard, root.TakeoverEconomy,
      root.TakeoverCharacters, root.TakeoverBattle, root.TakeoverMinigame);
  }
}(typeof self !== 'undefined' ? self : this, function (Rng, Board, Eco, Chars, Battle, Mini) {
  'use strict';

  const STATE_VERSION = 1;
  const MIN_PLAYERS = 2;
  const MAX_PLAYERS = 8;
  const ROUND_PRESETS = { short: 10, standard: 20, long: 30 };
  const MAGIC_CHARGES = 3;
  const LOG_LIMIT = 400;
  const FORBIDDEN_FIELDS = ['price', 'cost', 'amount', 'cash', 'fee', 'roll', 'dice', 'xp', 'reward', 'rent', 'level'];

  // ---------- Hilfen ----------
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  const ID_PATTERN = /^[A-Za-z0-9_.:-]{1,64}$/;
  function currentId(s) { return s.order[s.seat]; }
  function nameOf(s, id) { return s.players[id] ? s.players[id].name : id; }
  function streamOf(s) { return Rng.from(s.rng); }
  function saveRng(s, r) { s.rng = r.state; }
  function ev(ctx, s, type, extra, text) {
    ctx.events.push(Object.assign({ type, round: s.round, text: text || '' }, extra));
  }
  function pairKey(a, b) { return a < b ? a + '|' + b : b + '|' + a; }
  function money(n) { return n + ' ¢'; }

  // ---------- Neues Spiel ----------
  /**
   * opts: { seed, players:[{name, avatarId?}], rounds | preset, config }
   * Gleicher Seed + gleiche Optionen => identischer Anfangszustand (inkl. Sitzreihenfolge).
   */
  function createGame(opts) {
    const list = opts.players || [];
    if (list.length < MIN_PLAYERS || list.length > MAX_PLAYERS) throw new Error(`Spieleranzahl ${MIN_PLAYERS}..${MAX_PLAYERS}`);
    const rounds = opts.rounds || ROUND_PRESETS[opts.preset || 'standard'];
    if (!Number.isInteger(rounds) || rounds < 1 || rounds > 100) throw new Error('ungültige Rundenzahl');
    const cfg = Eco.resolveConfig(opts.config);
    const seed = opts.seed === undefined ? 'seed' : opts.seed;
    const rng = Rng.fromSeed(seed);

    const used = new Set();
    const avatars = list.map(p => p.avatarId).filter(Boolean);
    avatars.forEach(a => { if (used.has(a)) throw new Error('Avatar doppelt: ' + a); used.add(a); if (!Chars.avatar(a)) throw new Error('unbekannter Avatar: ' + a); });
    const free = Chars.AVATARS.map(a => a.id).filter(a => !used.has(a));

    const players = {};
    const ids = [];
    list.forEach((p, i) => {
      const id = 'p' + (i + 1);
      const avatarId = p.avatarId || free.shift();
      players[id] = {
        id, name: String(p.name || ('Spieler ' + (i + 1))).slice(0, 24), avatarId,
        cash: cfg.startCash, pos: 0, xp: 0, level: 1, points: 0, turns: 0,
        upgrades: { resist: 0, clarity: 0, stamina: 0, cognition: 0, shield: 0 },
        charges: MAGIC_CHARGES,
      };
      ids.push(id);
    });
    const order = rng.shuffle(ids);
    order.forEach((pid, seat) => { players[pid].cash += Math.round(seat * (cfg.seatCashBonus || 0) * ids.length / 4 * Math.min(rounds, 20) / 20); });

    const sites = {};
    Board.SITE_IDS.forEach(id => { sites[id] = { owner: null, tier: 0 }; });

    const s = {
      version: STATE_VERSION, boardId: Board.BOARD_ID, seed: String(seed), rng: rng.state, revision: 0,
      config: cfg, rounds, round: 1, seat: 0, order, players, sites,
      phase: 'roll', pending: null, turn: { upgrades: 0 },
      duelPairs: {}, minigameSeq: 0, battleSeq: 0, eventSeq: 0,
      xpLedger: {}, applied: {}, log: [], logTotal: 0, result: null,
    };
    return s;
  }

  // ---------- XP / Level ----------
  function grantXp(s, ctx, pid, amount, key) {
    if (amount <= 0 || s.xpLedger[key]) return 0;
    s.xpLedger[key] = 1;
    const p = s.players[pid];
    const old = p.level;
    p.xp += amount;
    p.level = Chars.levelForXp(p.xp);
    if (p.level > old) {
      p.points += (p.level - old) * Chars.LEVELS.pointsPerLevel;
      ev(ctx, s, 'level_up', { playerId: pid, level: p.level, points: p.points },
        `${p.name} erreicht Level ${p.level} (+${(p.level - old) * Chars.LEVELS.pointsPerLevel} Punkte zu verteilen)`);
    }
    return amount;
  }
  function addCash(s, pid, delta) {          // Bargeld bleibt immer ganzzahlig und ≥ 0
    const p = s.players[pid];
    p.cash = Math.max(0, p.cash + Math.trunc(delta));
  }

  // ---------- Landung ----------
  function startManage(s) { s.phase = 'manage'; s.pending = null; }

  function resolveLanding(s, ctx, pid) {
    const p = s.players[pid];
    const f = Board.field(p.pos);
    if (f.type === 'start') {
      if (p.pos === 0) {
        addCash(s, pid, s.config.landStartBonus);
        ev(ctx, s, 'start_bonus', { playerId: pid, amount: s.config.landStartBonus }, `${p.name} landet genau am Einlass: +${money(s.config.landStartBonus)}`);
      }
      return startManage(s);
    }
    if (f.type === 'site') {
      const site = s.sites[f.id];
      if (site.owner === null) {
        if (p.cash >= f.price) {
          s.phase = 'buy'; s.pending = { siteId: f.id, price: f.price };
          return;
        }
        ev(ctx, s, 'cannot_afford', { playerId: pid, siteId: f.id, price: f.price },
          `${p.name} kann ${f.name} (${money(f.price)}) nicht bezahlen`);
        return startManage(s);
      }
      if (site.owner === pid) {
        ev(ctx, s, 'own_site', { playerId: pid, siteId: f.id }, `${p.name} besucht das eigene ${Eco.TIER_NAMES[site.tier]} ${f.name}`);
        return startManage(s);
      }
      const fee = Eco.visitFee(s.config, f.id, site.tier);
      const paid = Math.min(fee, p.cash);          // keine Schulden: Rest verfällt (Gnadenfrist)
      addCash(s, pid, -paid); addCash(s, site.owner, paid);
      ev(ctx, s, 'fee', { playerId: pid, ownerId: site.owner, siteId: f.id, fee, paid, shortfall: fee - paid },
        `${p.name} zahlt ${money(paid)} an ${nameOf(s, site.owner)} (${Eco.TIER_NAMES[site.tier]} ${f.name})` + (fee > paid ? ` – Gnadenfrist, ${money(fee - paid)} erlassen` : ''));
      return startManage(s);
    }
    if (f.type === 'minigame') {
      s.minigameSeq++;
      s.phase = 'minigame';
      s.pending = { matchId: 'mg-' + s.minigameSeq, gameId: s.minigameSeq % 2 === 1 ? 'reaction' : 'tap', participants: s.order.slice() };
      return;
    }
    if (f.type === 'battle') {
      const cands = duelCandidates(s, pid);
      if (cands.length === 0) {
        ev(ctx, s, 'no_opponent', { playerId: pid }, `${p.name} findet heute keinen neuen Gegner`);
        return startManage(s);
      }
      s.phase = 'battle_pick'; s.pending = { candidates: cands };
      return;
    }
    if (f.type === 'event') {
      s.eventSeq++;
      const r = streamOf(s);
      const card = s.config.eventCards[r.int(s.config.eventCards.length)];
      saveRng(s, r);
      const before = p.cash;
      addCash(s, pid, card.cash || 0);
      const delta = p.cash - before;
      if (card.xp) grantXp(s, ctx, pid, card.xp, 'event:' + s.eventSeq + ':' + pid);
      ev(ctx, s, 'event_card', { playerId: pid, cardId: card.id, cash: delta, xp: card.xp || 0 },
        `Nachtpost für ${p.name}: ${card.text}` + (delta ? ` (${delta > 0 ? '+' : ''}${delta} ¢)` : '') + (card.xp ? ` (+${card.xp} XP)` : ''));
      return startManage(s);
    }
    if (f.type === 'rest') {
      addCash(s, pid, s.config.restBonus);
      ev(ctx, s, 'rest', { playerId: pid, amount: s.config.restBonus }, `${p.name} entspannt in der Lounge: +${money(s.config.restBonus)}`);
      return startManage(s);
    }
    return startManage(s);
  }

  function duelCandidates(s, pid) {
    const used = s.duelPairs[s.round] || [];
    return s.order.filter(o => o !== pid && used.indexOf(pairKey(pid, o)) < 0);
  }

  // ---------- Handler ----------
  const H = {};

  H.roll = function (s, a, ctx) {
    if (s.phase !== 'roll') return 'wrong_phase';
    if (a.playerId !== currentId(s)) return 'not_your_turn';
    return doRoll(s, ctx);
  };
  function doRoll(s, ctx) {
    const pid = currentId(s), p = s.players[pid];
    const r = streamOf(s);
    const dice = [];
    for (let i = 0; i < s.config.diceCount; i++) dice.push(r.die(s.config.diceSides));
    saveRng(s, r);
    const total = dice.reduce((x, y) => x + y, 0);
    const raw = p.pos + total;
    const laps = Math.floor(raw / Board.COUNT);
    p.pos = raw % Board.COUNT;
    ev(ctx, s, 'moved', { playerId: pid, dice, total, to: Board.field(p.pos).id }, `${p.name} würfelt ${dice.join('+')} = ${total} → ${Board.field(p.pos).name}`);
    if (laps > 0) {
      const bonus = laps * s.config.passStartBonus;
      addCash(s, pid, bonus);
      ev(ctx, s, 'pass_start', { playerId: pid, amount: bonus }, `${p.name} zieht am Einlass vorbei: +${money(bonus)}`);
    }
    resolveLanding(s, ctx, pid);
  }

  H.buy = function (s, a, ctx) {
    if (s.phase !== 'buy') return 'wrong_phase';
    if (a.playerId !== currentId(s)) return 'not_your_turn';
    const p = s.players[a.playerId];
    const { siteId, price } = s.pending;
    if (s.sites[siteId].owner !== null) return 'already_owned';
    if (p.cash < price) return 'insufficient_funds';
    addCash(s, a.playerId, -price);
    s.sites[siteId] = { owner: a.playerId, tier: 0 };
    ev(ctx, s, 'bought', { playerId: a.playerId, siteId, price }, `${p.name} kauft ${Board.field(siteId).name} für ${money(price)}`);
    startManage(s);
  };
  H.decline = function (s, a, ctx) {
    if (s.phase !== 'buy') return 'wrong_phase';
    if (a.playerId !== currentId(s)) return 'not_your_turn';
    ev(ctx, s, 'declined', { playerId: a.playerId, siteId: s.pending.siteId }, `${nameOf(s, a.playerId)} verzichtet auf ${Board.field(s.pending.siteId).name}`);
    startManage(s);
  };

  H.upgrade = function (s, a, ctx) {
    if (s.phase !== 'manage') return 'wrong_phase';
    if (a.playerId !== currentId(s)) return 'not_your_turn';
    if (typeof a.siteId !== 'string' || !Board.isSite(a.siteId)) return 'unknown_site';
    const site = s.sites[a.siteId];
    if (site.owner !== a.playerId) return 'not_owner';
    if (site.tier >= 2) return 'max_tier';
    if (s.turn.upgrades >= s.config.maxUpgradesPerTurn) return 'upgrade_limit';
    const cost = Eco.upgradeCost(s.config, a.siteId, site.tier);
    const p = s.players[a.playerId];
    if (p.cash < cost) return 'insufficient_funds';
    addCash(s, a.playerId, -cost);
    site.tier++; s.turn.upgrades++;
    ev(ctx, s, 'upgraded', { playerId: a.playerId, siteId: a.siteId, tier: site.tier, cost },
      `${p.name} baut ${Board.field(a.siteId).name} zum ${Eco.TIER_NAMES[site.tier]} aus (${money(cost)})`);
  };

  H.end_turn = function (s, a, ctx) {
    if (s.phase !== 'manage') return 'wrong_phase';
    if (a.playerId !== currentId(s)) return 'not_your_turn';
    doEndTurn(s, ctx);
  };
  function doEndTurn(s, ctx) {
    s.pending = null; s.turn = { upgrades: 0 };
    s.players[currentId(s)].turns++;
    s.seat++;
    if (s.seat >= s.order.length) {
      s.seat = 0; s.round++;
      if (s.round > s.rounds) { finishGame(s, ctx); return; }
      ev(ctx, s, 'round', { round: s.round }, `Runde ${s.round} von ${s.rounds}`);
    }
    s.phase = 'roll';
  }

  // ---- Minispiel ----
  H.minigame_result = function (s, a, ctx) {
    if (s.phase !== 'minigame') return 'wrong_phase';
    if (a.playerId !== currentId(s)) return 'not_your_turn';
    const pend = s.pending;
    if (a.matchId !== pend.matchId) return 'wrong_match';
    if (a.gameId !== pend.gameId) return 'wrong_game';
    if (!a.scores || typeof a.scores !== 'object') return 'invalid_scores';
    const max = Mini.GAME_DEFS[pend.gameId].maxScore;
    const keys = Object.keys(a.scores);
    for (const k of keys) {
      if (pend.participants.indexOf(k) < 0) return 'not_participant';
      const v = a.scores[k];
      if (v !== null && !(typeof v === 'number' && isFinite(v) && v >= 0 && v <= max)) return 'invalid_score';
    }
    const scores = {};
    pend.participants.forEach(pid => { scores[pid] = has(a.scores, pid) ? a.scores[pid] : null; });
    const ranks = Mini.rank(scores);
    const scored = pend.participants.filter(pid => scores[pid] !== null);
    const summary = [];
    scored.forEach(pid => {
      const cash = Eco.minigameCash(s.config, ranks[pid]);
      addCash(s, pid, cash);
      grantXp(s, ctx, pid, Chars.XP.minigameParticipation, pend.matchId + ':part:' + pid);
      if (scored.length > 1 && ranks[pid] === 0) grantXp(s, ctx, pid, Chars.XP.minigameWinnerBonus, pend.matchId + ':win:' + pid);
      summary.push(`${nameOf(s, pid)} #${ranks[pid] + 1} (${scores[pid]})` + (cash ? ` +${cash} ¢` : ''));
    });
    ev(ctx, s, 'minigame_done', { matchId: pend.matchId, gameId: pend.gameId, scores, ranks },
      `${Mini.GAME_DEFS[pend.gameId].title}: ` + (summary.join(', ') || 'keine Wertung'));
    startManage(s);
  };
  H.minigame_cancel = function (s, a, ctx) {
    if (s.phase !== 'minigame') return 'wrong_phase';
    if (a.playerId !== currentId(s)) return 'not_your_turn';
    if (a.matchId !== s.pending.matchId) return 'wrong_match';
    ev(ctx, s, 'minigame_cancelled', { matchId: s.pending.matchId }, 'Minispiel abgebrochen – keine Belohnung');
    startManage(s);
  };

  // ---- Duell ----
  H.battle_challenge = function (s, a, ctx) {
    if (s.phase !== 'battle_pick') return 'wrong_phase';
    if (a.playerId !== currentId(s)) return 'not_your_turn';
    if (typeof a.opponentId !== 'string' || !has(s.players, a.opponentId)) return 'unknown_opponent';
    if (a.opponentId === a.playerId) return 'self_duel';
    if (s.pending.candidates.indexOf(a.opponentId) < 0) return 'opponent_used_this_round';
    s.duelPairs[s.round] = (s.duelPairs[s.round] || []).concat(pairKey(a.playerId, a.opponentId));
    s.battleSeq++;
    const choices = {}; choices[a.playerId] = null; choices[a.opponentId] = null;
    s.phase = 'battle';
    s.pending = { matchId: 'bt-' + s.battleSeq, a: a.playerId, b: a.opponentId, choices };
    ev(ctx, s, 'duel_start', { matchId: s.pending.matchId, a: a.playerId, b: a.opponentId },
      `${nameOf(s, a.playerId)} fordert ${nameOf(s, a.opponentId)} zum Duell heraus`);
  };
  H.battle_skip = function (s, a, ctx) {
    if (s.phase !== 'battle_pick') return 'wrong_phase';
    if (a.playerId !== currentId(s)) return 'not_your_turn';
    ev(ctx, s, 'duel_skipped', { playerId: a.playerId }, `${nameOf(s, a.playerId)} lässt das Duell aus`);
    startManage(s);
  };
  H.battle_choose = function (s, a, ctx) {
    if (s.phase !== 'battle') return 'wrong_phase';
    const pend = s.pending;
    if (!has(pend.choices, a.playerId)) return 'not_participant';
    if (pend.choices[a.playerId] !== null) return 'already_chosen';
    if (typeof a.useMagic !== 'boolean') return 'invalid_choice';
    if (a.useMagic && s.players[a.playerId].charges <= 0) return 'no_magic_charge';
    pend.choices[a.playerId] = a.useMagic;
    if (pend.choices[pend.a] !== null && pend.choices[pend.b] !== null) resolveBattle(s, ctx);
  };
  function resolveBattle(s, ctx) {
    const pend = s.pending;
    const ids = [pend.a, pend.b];
    const fighters = ids.map(id => {
      const p = s.players[id];
      return Battle.fighter(id, Chars.avatar(p.avatarId), p.upgrades, pend.choices[id] === true && p.charges > 0);
    });
    const r = streamOf(s);
    const res = Battle.runDuel(r, fighters[0], fighters[1]);
    saveRng(s, r);
    ids.forEach((id, i) => { if (res.magicUsed[i]) s.players[id].charges--; });
    ids.forEach(id => grantXp(s, ctx, id, Chars.XP.duelParticipation, pend.matchId + ':part:' + id));
    let text;
    if (res.winner) {
      addCash(s, res.winner, s.config.duelWinCash);
      grantXp(s, ctx, res.winner, Chars.XP.duelWinnerBonus, pend.matchId + ':win:' + res.winner);
      text = `${nameOf(s, res.winner)} gewinnt das Duell ${res.wins[0]}:${res.wins[1]} (${res.decidedBy === 'margin' ? 'Punktvorsprung' : 'Runden'}) +${money(s.config.duelWinCash)}`;
    } else text = 'Duell endet unentschieden';
    ev(ctx, s, 'duel_done', { matchId: pend.matchId, a: pend.a, b: pend.b, winner: res.winner, result: res }, text);
    startManage(s);
  }

  // ---- Charakter ----
  H.allocate = function (s, a, ctx) {
    if (s.phase === 'finished') return 'game_finished';
    const p = s.players[a.playerId];
    if (!p) return 'unknown_player';
    if (s.phase === 'battle' && (a.playerId === s.pending.a || a.playerId === s.pending.b)) return 'locked_in_battle';
    if (Chars.CATEGORIES.indexOf(a.stat) < 0) return 'unknown_stat';
    if (p.points <= 0) return 'no_points';
    if (p.upgrades[a.stat] >= Chars.LEVELS.perStatCap) return 'stat_cap';
    p.points--; p.upgrades[a.stat]++;
    ev(ctx, s, 'allocated', { playerId: a.playerId, stat: a.stat }, `${p.name}: ${Chars.CATEGORY_LABELS[a.stat]} +1`);
  };

  // ---- Zeitüberschreitung / Systemaktion ----
  H.timeout = function (s, a, ctx) {
    if (a.playerId !== 'system') return 'system_only';
    ev(ctx, s, 'timeout', { phase: s.phase }, 'Zeit abgelaufen – Standardaktion');
    switch (s.phase) {
      case 'roll': return doRoll(s, ctx);
      case 'buy': return H.decline(s, { playerId: currentId(s) }, ctx);
      case 'manage': return doEndTurn(s, ctx);
      case 'minigame': return H.minigame_cancel(s, { playerId: currentId(s), matchId: s.pending.matchId }, ctx);
      case 'battle_pick': return H.battle_skip(s, { playerId: currentId(s) }, ctx);
      case 'battle':
        Object.keys(s.pending.choices).forEach(k => { if (s.pending.choices[k] === null) s.pending.choices[k] = false; });
        return resolveBattle(s, ctx);
      default: return 'wrong_phase';
    }
  };

  // ---------- Spielende ----------
  function standings(s) {
    const rows = s.order.map((id, seat) => {
      const p = s.players[id];
      return { playerId: id, seat, netWorth: Eco.netWorth(s.config, p.cash, s.sites, id), cash: p.cash, xp: p.xp, level: p.level };
    });
    // Gleichstand: Vermögen, dann Bargeld, dann XP, dann der SPÄTERE Sitzplatz (gleicht den Startvorteil aus)
    rows.sort((x, y) => y.netWorth - x.netWorth || y.cash - x.cash || y.xp - x.xp || y.seat - x.seat);
    rows.forEach((r, i) => { r.rank = i + 1; });
    return rows;
  }
  function finishGame(s, ctx) {
    s.phase = 'finished'; s.pending = null;
    const table = standings(s);
    const top = table[0], second = table[1];
    s.result = {
      winnerId: top.playerId, table,
      tieBreak: !!second && second.netWorth === top.netWorth ? (second.cash === top.cash ? (second.xp === top.xp ? 'seat' : 'xp') : 'cash') : null,
    };
    ev(ctx, s, 'game_over', { winnerId: top.playerId }, `Spielende! ${nameOf(s, top.playerId)} gewinnt mit ${money(top.netWorth)} Vermögen`);
  }

  // ---------- Reducer-Kern ----------
  function fail(s, error) { return { ok: false, error, state: s, events: [] }; }

  function run(s, action, inPlace) {
    if (!action || typeof action !== 'object' || typeof action.id !== 'string' || !ID_PATTERN.test(action.id)) return fail(s, 'invalid_action');
    if (has(s.applied, action.id)) return { ok: true, duplicate: true, state: s, events: [] };
    if (typeof action.type !== 'string' || !has(H, action.type)) return fail(s, 'unknown_action');
    if (s.phase === 'finished') return fail(s, 'game_finished');
    if (action.expectedRevision !== undefined && action.expectedRevision !== s.revision) return fail(s, 'stale_revision');
    for (const k of FORBIDDEN_FIELDS) if (k in action) return fail(s, 'client_value_not_allowed');
    if (action.type !== 'timeout' && !(typeof action.playerId === 'string' && has(s.players, action.playerId))) return fail(s, 'unknown_player');

    const target = inPlace ? s : clone(s);
    const ctx = { events: [] };
    const err = H[action.type](target, action, ctx);
    if (err) return fail(s, err);
    target.revision++;
    target.applied[action.id] = 1;
    ctx.events.forEach(e => { e.rev = target.revision; target.log.push(e); target.logTotal++; });
    if (target.log.length > LOG_LIMIT) target.log.splice(0, target.log.length - LOG_LIMIT);
    return { ok: true, state: target, events: ctx.events };
  }
  function apply(state, action) { return run(state, action, false); }
  /** Wie apply, verändert aber den Zustand direkt (nur für Simulationen/Bots; bei Fehler bleibt er unverändert). */
  function applyInPlace(state, action) { return run(state, action, true); }

  // ---------- Abfragen ----------
  /** Welche Aktionen sind für den Spieler jetzt erlaubt? (UI-Hilfe; der Reducer prüft trotzdem selbst.) */
  function legalActions(s, pid) {
    const out = [];
    if (s.phase === 'finished') return out;
    const me = s.players[pid];
    const cur = currentId(s) === pid;
    if (cur) {
      if (s.phase === 'roll') out.push({ type: 'roll' });
      if (s.phase === 'buy') { out.push({ type: 'buy' }); out.push({ type: 'decline' }); }
      if (s.phase === 'manage') {
        if (s.turn.upgrades < s.config.maxUpgradesPerTurn) {
          Board.SITE_IDS.forEach(id => {
            const st = s.sites[id];
            if (st.owner === pid && st.tier < 2 && me.cash >= Eco.upgradeCost(s.config, id, st.tier)) out.push({ type: 'upgrade', siteId: id });
          });
        }
        out.push({ type: 'end_turn' });
      }
      if (s.phase === 'battle_pick') {
        s.pending.candidates.forEach(o => out.push({ type: 'battle_challenge', opponentId: o }));
        out.push({ type: 'battle_skip' });
      }
    }
    if (s.phase === 'battle' && has(s.pending.choices, pid) && s.pending.choices[pid] === null) {
      out.push({ type: 'battle_choose', useMagic: false });
      if (me.charges > 0) out.push({ type: 'battle_choose', useMagic: true });
    }
    const locked = s.phase === 'battle' && (pid === s.pending.a || pid === s.pending.b);
    if (me.points > 0 && !locked) Chars.CATEGORIES.forEach(c => { if (me.upgrades[c] < Chars.LEVELS.perStatCap) out.push({ type: 'allocate', stat: c }); });
    return out;
  }

  function netWorthOf(s, pid) { return Eco.netWorth(s.config, s.players[pid].cash, s.sites, pid); }

  // ---------- Serialisierung / Prüfung ----------
  function serialize(s) { return JSON.stringify(s); }
  function deserialize(json) {
    const s = typeof json === 'string' ? JSON.parse(json) : json;
    if (!s || s.version !== STATE_VERSION || s.boardId !== Board.BOARD_ID) throw new Error('unbekanntes Spielstandformat');
    const problems = checkInvariants(s);
    if (problems.length) throw new Error('Spielstand ungültig: ' + problems.join('; '));
    return s;
  }
  function checkInvariants(s) {
    const p = [];
    if (!Number.isInteger(s.revision) || s.revision < 0) p.push('revision');
    const ids = Object.keys(s.players);
    if (ids.length < MIN_PLAYERS || ids.length > MAX_PLAYERS) p.push('Spieleranzahl');
    if (s.order.length !== ids.length || s.order.some(i => !s.players[i])) p.push('order');
    ids.forEach(id => {
      const pl = s.players[id];
      if (!Number.isInteger(pl.cash) || pl.cash < 0) p.push('cash ' + id);
      if (!Number.isInteger(pl.pos) || pl.pos < 0 || pl.pos >= Board.COUNT) p.push('pos ' + id);
      if (pl.level !== Chars.levelForXp(pl.xp)) p.push('level ' + id);
      const spent = Chars.CATEGORIES.reduce((x, c) => x + pl.upgrades[c], 0);
      if (spent + pl.points !== (pl.level - 1) * Chars.LEVELS.pointsPerLevel) p.push('punkte ' + id);
      Chars.CATEGORIES.forEach(c => { if (pl.upgrades[c] < 0 || pl.upgrades[c] > Chars.LEVELS.perStatCap) p.push('cap ' + id + c); });
      if (pl.charges < 0 || pl.charges > MAGIC_CHARGES) p.push('charges ' + id);
      if (!Number.isInteger(pl.turns) || pl.turns < 0 || pl.turns > s.rounds) p.push('turns ' + id);
    });
    Object.keys(s.sites).forEach(id => {
      const st = s.sites[id];
      if (st.owner !== null && !s.players[st.owner]) p.push('owner ' + id);
      if (st.tier < 0 || st.tier > 2) p.push('tier ' + id);
      if (st.owner === null && st.tier !== 0) p.push('tier ohne Besitzer ' + id);
    });
    if (s.round < 1 || s.round > s.rounds + 1) p.push('round');
    return p;
  }

  return {
    STATE_VERSION, MIN_PLAYERS, MAX_PLAYERS, ROUND_PRESETS, MAGIC_CHARGES,
    createGame, apply, applyInPlace, legalActions, standings, netWorthOf, currentId,
    serialize, deserialize, checkInvariants, duelCandidates,
  };
}));
