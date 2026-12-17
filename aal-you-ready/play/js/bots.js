/*
 * AFTERHOURS — Bot-Spieler und Spielschleife für Tests, Simulationen und den "Auto"-Knopf im Lab.
 * Bots benutzen nur die öffentliche Aktionsschnittstelle (legalActions/apply), nie direkte Zustandsänderungen.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./rng.js'), require('./board-rules.js'), require('./economy.js'),
      require('./characters.js'), require('./minigame-adapter.js'), require('./game-state.js'));
  } else {
    root.TakeoverBots = factory(root.TakeoverRng, root.TakeoverBoard, root.TakeoverEconomy,
      root.TakeoverCharacters, root.TakeoverMinigame, root.TakeoverGame);
  }
}(typeof self !== 'undefined' ? self : this, function (Rng, Board, Eco, Chars, Mini, Game) {
  'use strict';

  const POLICIES = {
    balanced:   { reserve: 150, upgradeReserve: 100, alloc: 'spread' },
    aggressive: { reserve: 0,   upgradeReserve: 0,   alloc: 'focus' },
    cautious:   { reserve: 400, upgradeReserve: 300, alloc: 'spread' },
    random:     { reserve: 100, upgradeReserve: 100, alloc: 'random', randomChoices: true },
  };

  function pickAllocation(s, pid, policy, r) {
    const p = s.players[pid];
    const open = Chars.CATEGORIES.filter(c => p.upgrades[c] < Chars.LEVELS.perStatCap);
    if (!open.length) return null;
    const base = Chars.avatar(p.avatarId).stats;
    if (policy.alloc === 'random') return open[r.int(open.length)];
    const sorted = open.slice().sort((a, b) => (base[a] + p.upgrades[a]) - (base[b] + p.upgrades[b]));
    // spread: schwächsten Wert stärken; focus: stärksten Wert weiter ausbauen
    return policy.alloc === 'focus' ? sorted[sorted.length - 1] : sorted[0];
  }

  /** Wählt die nächste Aktion für den Spieler, der gerade handeln muss; null wenn nichts zu tun ist. */
  function nextAction(s, pid, policy, r, skillMs) {
    const legal = Game.legalActions(s, pid);
    const me = s.players[pid];
    const has = t => legal.filter(a => a.type === t);

    // Charakterpunkte direkt verteilen (jederzeit erlaubt)
    if (has('allocate').length) {
      const stat = pickAllocation(s, pid, policy, r);
      if (stat) return { type: 'allocate', stat };
    }
    if (s.phase === 'battle') {
      const c = has('battle_choose');
      if (!c.length) return null;
      return { type: 'battle_choose', useMagic: me.charges > 0 };
    }
    if (Game.currentId(s) !== pid) return null;
    switch (s.phase) {
      case 'roll': return { type: 'roll' };
      case 'buy': {
        const price = s.pending.price;
        if (me.cash - price >= policy.reserve || (policy.randomChoices && r.next() < 0.5 && me.cash >= price)) return { type: 'buy' };
        return { type: 'decline' };
      }
      case 'manage': {
        const ups = has('upgrade').filter(a => {
          const cost = Eco.upgradeCost(s.config, a.siteId, s.sites[a.siteId].tier);
          return me.cash - cost >= policy.upgradeReserve;
        });
        if (ups.length) {
          // höchster Hebel zuerst: größter Gebührenzuwachs je Kosten
          ups.sort((a, b) => gain(s, b) - gain(s, a) || (a.siteId < b.siteId ? -1 : 1));
          return ups[0];
        }
        return { type: 'end_turn' };
      }
      case 'battle_pick': {
        const cands = has('battle_challenge');
        if (!cands.length) return { type: 'battle_skip' };
        return cands[r.int(cands.length)];
      }
      case 'minigame': return { type: '__minigame__' };
      default: return null;
    }
  }
  function gain(s, a) {
    const t = s.sites[a.siteId].tier;
    const dFee = Eco.visitFee(s.config, a.siteId, t + 1) - Eco.visitFee(s.config, a.siteId, t);
    return dFee / Eco.upgradeCost(s.config, a.siteId, t);
  }

  /**
   * Spielt ein komplettes Spiel durch. opts: { seed, players:n | [{name,avatarId}], preset, rounds, config,
   *   policies:[name...], skills:[ms...], maxActions, inPlace }
   * Rückgabe: { state, actions, rejected:[...] }
   */
  function playGame(opts) {
    const list = typeof opts.players === 'number'
      ? Array.from({ length: opts.players }, (_, i) => ({ name: 'Bot ' + (i + 1) }))
      : opts.players;
    let s = Game.createGame({ seed: opts.seed, players: list, preset: opts.preset, rounds: opts.rounds, config: opts.config });
    const ids = Object.keys(s.players);
    const botRng = Rng.fromSeed('bots|' + opts.seed);
    const policyOf = {}, skillOf = {};
    ids.forEach((id, i) => {
      policyOf[id] = POLICIES[(opts.policies && opts.policies[i % opts.policies.length]) || 'balanced'];
      skillOf[id] = (opts.skills && opts.skills[i % opts.skills.length]) || 300;
    });
    const apply = opts.inPlace ? Game.applyInPlace : Game.apply;
    const maxActions = opts.maxActions || 20000;
    let n = 0;
    const rejected = [];
    function dispatch(a) {
      a.id = 'bot-' + (++n);
      const r = apply(s, a);
      if (!r.ok) rejected.push({ action: a, error: r.error });
      else { s = r.state; if (opts.onEvent) r.events.forEach(opts.onEvent); }
      return r;
    }
    while (s.phase !== 'finished' && n < maxActions) {
      let acted = false;
      // 1) Charakterpunkte aller Spieler zuerst
      for (const id of ids) {
        const a = nextAction(s, id, policyOf[id], botRng, skillOf[id]);
        if (a && a.type === 'allocate') { a.playerId = id; dispatch(a); acted = true; }
      }
      if (acted) continue;
      if (s.phase === 'battle') {
        for (const id of ids) {
          const a = nextAction(s, id, policyOf[id], botRng);
          if (a && a.type === 'battle_choose') { a.playerId = id; dispatch(a); acted = true; break; }
        }
        if (!acted) dispatch({ type: 'timeout', playerId: 'system' });
        continue;
      }
      const cur = Game.currentId(s);
      const a = nextAction(s, cur, policyOf[cur], botRng, skillOf[cur]);
      if (!a) { dispatch({ type: 'timeout', playerId: 'system' }); continue; }
      if (a.type === '__minigame__') { dispatchMinigame(); continue; }
      a.playerId = cur;
      dispatch(a);
    }
    function dispatchMinigame() {
      const pend = s.pending;
      const sess = Mini.createSession({ matchId: pend.matchId, gameId: pend.gameId, participants: pend.participants, seed: s.seed }).start(0);
      pend.participants.forEach(pid => {
        const ms = Math.max(120, Math.round(skillOf[pid] + (botRng.next() + botRng.next() + botRng.next() - 1.5) * 120));
        if (pend.gameId === 'tap') sess.submit(pid, { taps: 40 + botRng.int(60) }, 100);
        else sess.submit(pid, { reactionMs: ms }, 100);
      });
      const act = sess.toAction('bot-' + (++n), Game.currentId(s));
      const r = apply(s, act);
      if (!r.ok) rejected.push({ action: act, error: r.error }); else { s = r.state; if (opts.onEvent) r.events.forEach(opts.onEvent); }
      sess.dispose();
    }
    return { state: s, actions: n, rejected };
  }

  return { POLICIES, nextAction, playGame };
}));
