/* AFTERHOURS Siegerzeremonie — Datenadapter (rein, ohne DOM/3D, in Node testbar).
 * VERBINDLICH: Platzierung, Vermögen, Bargeld und Sieger stammen aus game.result (Reducer finishGame/standings).
 * Hier wird nichts sortiert, bewertet oder entschieden. Passt etwas nicht zusammen, wird geworfen statt geraten. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.VCData = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  // Form zusätzlich zur Farbe: Spieler bleiben auch ohne Farbsehen unterscheidbar.
  const SYMBOLS = ['▲', '●', '■', '◆', '✚', '★', '⬢', '▼'];

  function emptyStats() { return { minigameWins: 0, minigames: 0, duelWins: 0, duels: 0, feesEarned: 0, bought: 0, upgraded: 0 }; }

  /** Sammelt während der Partie, was result nicht enthält: Rundenstände und Ereignis-Zähler.
   *  opts.standings = Game.standings (Reducer-Funktion). Der Recorder rechnet kein Vermögen selbst. */
  function createRecorder(opts) {
    const standings = opts && opts.standings;
    if (typeof standings !== 'function') throw new Error('createRecorder: Game.standings fehlt');
    const frames = [], stats = {}, seen = new Set(); let lastRound = null, gapless = true, lastRev = null;
    const st = id => stats[id] || (stats[id] = emptyStats());
    function event(e) {
      if (e.type === 'minigame_done') Object.keys(e.scores).forEach(id => { if (e.scores[id] === null) return; st(id).minigames++; if (e.ranks[id] === 0) st(id).minigameWins++; });
      else if (e.type === 'duel_done') { st(e.a).duels++; st(e.b).duels++; if (e.winner) st(e.winner).duelWins++; }
      else if (e.type === 'fee') st(e.ownerId).feesEarned += e.paid;
      else if (e.type === 'bought') st(e.playerId).bought++;
      else if (e.type === 'upgraded') st(e.playerId).upgraded++;
    }
    /** Mit jedem neuen Spielzustand aufrufen (voller Reducer-State oder öffentlicher Server-Snapshot snap.game). */
    function observe(game) {
      if (!game || !game.players) return;
      const log = game.log || [];
      // Lücke erkennen: Der Server liefert nur die letzten Log-Einträge. Fehlen dazwischen welche, sind Zähler unvollständig.
      if (log.length && log[0].rev > (lastRev === null ? 1 : lastRev + 1)) gapless = false;
      log.forEach(e => { const k = e.rev + ':' + e.type + ':' + (e.playerId || '') + ':' + (e.siteId || '') + ':' + e.text; if (seen.has(k)) return; seen.add(k); event(e); });
      if (game.revision != null) lastRev = game.revision;
      const done = game.phase === 'finished', round = done ? game.rounds : game.round - 1;
      if (done || lastRound === null || round > lastRound) {
        const rows = (done && game.result ? game.result.table : standings(game)).map(r => ({ id: r.playerId, rank: r.rank, netWorth: r.netWorth, cash: r.cash }));
        if (done && frames.length && frames[frames.length - 1].round === round) frames.pop();
        frames.push({ round, rows }); lastRound = round;
      }
    }
    return { observe, export: () => JSON.parse(JSON.stringify({ frames, stats, gapless })) };
  }

  /* Auszeichnungen beschreiben gezählte Ereignisse. Sie ändern weder Platzierung noch Punkte. */
  const AWARDS = [
    { id: 'minigame', title: 'Reflex der Nacht', key: 'minigameWins', text: n => n + (n === 1 ? ' Minispiel gewonnen' : ' Minispiele gewonnen') },
    { id: 'duel', title: 'Stark im Duell', key: 'duelWins', text: n => n + (n === 1 ? ' Duell gewonnen' : ' Duelle gewonnen') },
    { id: 'fees', title: 'Volle Abendkasse', key: 'feesEarned', text: n => money(n) + ' Gebühren kassiert' },
    { id: 'build', title: 'Nachtschicht am Bau', key: 'upgraded', text: n => n + (n === 1 ? ' Ausbau' : ' Ausbauten') },
    { id: 'sites', title: 'Viertelherrschaft', key: 'bought', text: n => n + (n === 1 ? ' Grundstück gekauft' : ' Grundstücke gekauft') },
  ];
  function money(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' ¢'; }

  function awardsFrom(stats, ids, max) {
    const out = [], used = {};
    const cand = AWARDS.map(a => {
      const best = Math.max(...ids.map(id => (stats[id] || {})[a.key] || 0));
      if (best <= 0) return null;
      const who = ids.filter(id => ((stats[id] || {})[a.key] || 0) === best);
      return who.length > 2 ? null : { id: a.id, title: a.title, playerIds: who, value: best, text: a.text(best) };   // geteilt höchstens zu zweit
    }).filter(Boolean);
    // erst Auszeichnungen für noch nicht genannte Personen, dann auffüllen
    cand.forEach(c => { if (out.length < max && c.playerIds.every(p => !used[p])) { out.push(c); c.playerIds.forEach(p => { used[p] = 1; }); } });
    cand.forEach(c => { if (out.length < max && out.indexOf(c) < 0) out.push(c); });
    return out;
  }

  /** game: Zustand mit phase 'finished'. record: recorder.export() oder null. opts.avatar(id) -> {name,color}. opts.appearance: {playerId: Character-Studio-Konfiguration} */
  function build(game, record, opts) {
    opts = opts || {};
    if (!game || game.phase !== 'finished' || !game.result) throw new Error('Siegerzeremonie: Spiel ist nicht beendet (result fehlt)');
    const table = game.result.table;
    if (!table.length || table[0].playerId !== game.result.winnerId) throw new Error('Siegerzeremonie: winnerId passt nicht zu Platz 1');
    table.forEach((r, i) => { if (r.rank !== i + 1 || !game.players[r.playerId]) throw new Error('Siegerzeremonie: Tabelle inkonsistent an Position ' + (i + 1)); });
    const stats = record && record.stats || {}, complete = !!record && record.gapless !== false;
    const seats = game.order || table.map(r => r.playerId);
    const players = table.map(r => {
      const p = game.players[r.playerId], av = (opts.avatar && opts.avatar(p.avatarId)) || {}, own = Object.keys(game.sites).filter(k => game.sites[k].owner === r.playerId);
      return {
        id: r.playerId, rank: r.rank, name: p.name, avatarId: p.avatarId, color: av.color || '#F5B54A', symbol: SYMBOLS[seats.indexOf(r.playerId) % SYMBOLS.length],
        netWorth: r.netWorth, cash: r.cash, property: r.netWorth - r.cash, level: r.level, xp: r.xp,
        sites: own.length, clubs: own.filter(k => game.sites[k].tier === 2).length,
        minigameWins: complete ? (stats[r.playerId] || {}).minigameWins || 0 : null, duelWins: complete ? (stats[r.playerId] || {}).duelWins || 0 : null,
        appearance: opts.appearance && opts.appearance[r.playerId] || null,
      };
    });
    const final = { round: game.rounds, rows: table.map(r => ({ id: r.playerId, rank: r.rank, netWorth: r.netWorth, cash: r.cash })) };
    let frames = (record && record.frames || []).filter(f => f.rows.length === table.length && f.round < game.rounds);
    frames = frames.concat([final]);                       // letzter Stand ist immer game.result
    return { winnerId: game.result.winnerId, tieBreak: game.result.tieBreak || null, rounds: game.rounds, players, frames, hasHistory: frames.length > 2, statsComplete: complete, awards: complete ? awardsFrom(stats, table.map(r => r.playerId), 4) : [] };
  }
  return { createRecorder, build, money, SYMBOLS, AWARDS };
}));
