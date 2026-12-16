/*
 * After Hour Takeover — Duell-Engine (1 gegen 1, best of three, verschiedene Kategorien).
 * Rein deterministisch: gleiche Kämpfer + gleicher Zufallszustand => gleiches Ergebnis.
 * Formel (provisorisch, per Simulation geprüft, siehe labs/BATCH_A_NOTES.md):
 *   Rundenwert = Kampfwert * statWeight + Würfel(d20) + Effekt-Modifikatoren
 * Magie (einmal pro Duell, vorher gewählt) greift in der ersten Runde, in der der Träger nicht vorne liegt.
 * Defizite sind passiv und klein begrenzt. Kein Effekt wirkt dauerhaft oder kann allein ein Duell entscheiden.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./characters.js'));
  else root.TakeoverBattle = factory(root.TakeoverCharacters);
}(typeof self !== 'undefined' ? self : this, function (Chars) {
  'use strict';

  const DUEL_CONFIG = {
    statWeight: 0.35,
    dieSides: 20,
    rounds: 3,          // best of three
    winsNeeded: 2,
    rerollOnTie: 1,     // genau ein Wiederwurf bei Rundengleichstand, danach Unentschieden
  };

  /**
   * Kämpfer: { id, stats:{5 Kategorien, inkl. Level-Punkte}, magic:{kind,...}|null, deficit:{kind,...}|null, useMagic:boolean }
   * rng: Strom aus rng.js. Liefert vollständiges Rundenprotokoll.
   */
  function runDuel(rng, A, B, cfg) {
    cfg = cfg || DUEL_CONFIG;
    const cats = rng.shuffle(Chars.CATEGORIES).slice(0, cfg.rounds);   // ohne Zurücklegen
    const side = [A, B];
    const magicUsed = [false, false];
    const wins = [0, 0];
    let margin = 0;
    const rounds = [];

    function rollDie(f) {
      let d = rng.die(cfg.dieSides);
      if (f.deficit && f.deficit.kind === 'jitter') d = Math.min(d, f.deficit.cap);
      if (f.useMagic && f.magic && f.magic.kind === 'steady') d = Math.max(d, f.magic.floor);
      return d;
    }
    function baseScore(f, cat, roundIdx, die) {
      let s = f.stats[cat] * cfg.statWeight + die;
      if (f.deficit) {
        if (f.deficit.kind === 'weakCat' && f.deficit.cat === cat) s -= f.deficit.penalty;
        if (f.deficit.kind === 'slowStart' && roundIdx === 0) s -= f.deficit.penalty;
      }
      return s;
    }

    for (let r = 0; r < cfg.rounds; r++) {
      if (wins[0] >= cfg.winsNeeded || wins[1] >= cfg.winsNeeded) break;
      const cat = cats[r];
      const dice = [rollDie(A), rollDie(B)];
      let score = [baseScore(A, cat, r, dice[0]), baseScore(B, cat, r, dice[1])];
      const notes = [];

      // Magie: Entscheidung anhand der Werte VOR allen Magie-Effekten dieser Runde (gleichzeitig).
      const pre = score.slice();
      for (let i = 0; i < 2; i++) {
        const f = side[i];
        const me = i, op = 1 - i;
        if (!f.useMagic || !f.magic || magicUsed[i]) continue;
        if (f.magic.kind === 'steady') { magicUsed[i] = true; notes.push({ side: i, kind: 'steady' }); continue; }
        if (pre[me] > pre[op]) continue;   // nur wenn nicht vorne
        magicUsed[i] = true;
        notes.push({ side: i, kind: f.magic.kind });
        if (f.magic.kind === 'boost') score[me] += f.magic.bonus;
        else if (f.magic.kind === 'counter') score[op] -= f.magic.penalty;
        else if (f.magic.kind === 'reroll') {
          const nd = rollDie(f) - (f.magic.penalty || 0);
          if (nd > dice[me]) { score[me] += nd - dice[me]; dice[me] = nd; }
        }
      }
      score = score.map(x => Math.round(x * 100) / 100);

      let diff = score[0] - score[1];
      let tieRerolled = false;
      if (diff === 0) {
        for (let t = 0; t < cfg.rerollOnTie && diff === 0; t++) {
          tieRerolled = true;
          const d2 = [rollDie(A), rollDie(B)];
          score = [Math.round(baseScore(A, cat, r, d2[0]) * 100) / 100, Math.round(baseScore(B, cat, r, d2[1]) * 100) / 100];
          dice[0] = d2[0]; dice[1] = d2[1];
          diff = score[0] - score[1];
        }
      }
      let result = 'draw';
      if (diff > 0) { wins[0]++; result = 'a'; } else if (diff < 0) { wins[1]++; result = 'b'; }
      margin += diff;
      rounds.push({ cat, dice: dice.slice(), score: score.slice(), notes, tieRerolled, result });
    }

    let winner = null, decidedBy = 'draw';
    if (wins[0] !== wins[1]) { winner = wins[0] > wins[1] ? A.id : B.id; decidedBy = 'rounds'; }
    else if (Math.abs(margin) > 1e-9) { winner = margin > 0 ? A.id : B.id; decidedBy = 'margin'; }
    return { cats, rounds, wins, margin: Math.round(margin * 100) / 100, winner, decidedBy, magicUsed: magicUsed.slice() };
  }

  /** Baut einen Kämpfer aus Spielerzustand + Avatar-Definition. */
  function fighter(playerId, avatarDef, upgrades, useMagic) {
    return {
      id: playerId,
      stats: Chars.combatStats(avatarDef.stats, upgrades),
      magic: avatarDef.magic || null,
      deficit: avatarDef.deficit || null,
      useMagic: !!useMagic,
    };
  }

  return { DUEL_CONFIG, runDuel, fighter };
}));
