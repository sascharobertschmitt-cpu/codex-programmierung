/*
 * AFTERHOURS — Wirtschaft (virtuelle Währung, keine echten Zahlungen).
 * Alle Zahlen sind PROVISORISCHE TESTWERTE (siehe labs/BATCH_A_NOTES.md), kein finales Balancing.
 * Preise, Gebühren und Belohnungen kommen ausschließlich aus dieser Konfiguration (nie vom Client).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./board-rules.js'));
  else root.TakeoverEconomy = factory(root.TakeoverBoard);
}(typeof self !== 'undefined' ? self : this, function (Board) {
  'use strict';

  const TIER_NAMES = ['Grundstück', 'Bar', 'Club'];

  const DEFAULT_CONFIG = {
    startCash: 1000,
    seatCashBonus: 80,        // Ausgleich Startvorteil: Sitz k (0-basiert) erhält k * Bonus * Spielerzahl / 4 zusätzlich (skaliert mit min(Runden,20)/20)
    passStartBonus: 150,      // Start überqueren oder betreten
    landStartBonus: 50,       // zusätzlich, wenn genau auf Start gelandet
    restBonus: 40,            // Lounge
    diceCount: 2,
    diceSides: 6,
    // Ausbaukosten relativ zum Grundstückspreis (Tier 0 -> 1 -> 2)
    upgradeCostRate: [0.6, 1.0],
    // Besuchsgebühr relativ zum Grundstückspreis je Tier (0 Grundstück, 1 Bar, 2 Club)
    feeRate: [0.2, 0.5, 1.2],
    maxUpgradesPerTurn: 1,
    // Minispiel (alle Spieler nehmen teil): Bargeld nach Rang (0-basiert), Rest = 0
    minigameCashByRank: [120, 70, 40, 20],
    // Duell: Bargeld für Sieger
    duelWinCash: 100,
    // Nachtpost-Karten: cash/xp werden begrenzt (kein negatives Guthaben)
    eventCards: [
      { id: 'tip', text: 'Großzügiges Trinkgeld an der Bar', cash: 80 },
      { id: 'guest', text: 'Prominenter Gast checkt ein', cash: 120 },
      { id: 'sponsor', text: 'Getränkehersteller sponsert den Abend', cash: 60 },
      { id: 'workshop', text: 'DJ-Workshop besucht', cash: 0, xp: 20 },
      { id: 'blackout', text: 'Kurzer Stromausfall, Reparatur', cash: -50 },
      { id: 'noise', text: 'Lärmbeschwerde, Strafe', cash: -70 },
      { id: 'repair', text: 'Defekte Anlage ersetzt', cash: -40 },
      { id: 'lucky', text: 'Glückstreffer an der Tombola', cash: 40, xp: 10 },
    ],
  };

  function resolveConfig(overrides) {
    const c = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
    if (overrides) Object.keys(overrides).forEach(k => { c[k] = overrides[k]; });
    return c;
  }

  function plotPrice(siteId) {
    const f = Board.field(siteId);
    if (!f || f.type !== 'site') throw new Error('kein Grundstück: ' + siteId);
    return f.price;
  }

  /** Kosten für den Ausbau von `tier` auf `tier+1`; null wenn Club bereits erreicht. */
  function upgradeCost(cfg, siteId, tier) {
    if (tier >= 2) return null;
    return Math.round(plotPrice(siteId) * cfg.upgradeCostRate[tier]);
  }

  function visitFee(cfg, siteId, tier) {
    return Math.round(plotPrice(siteId) * cfg.feeRate[tier]);
  }

  /** In das Grundstück investierter Betrag (Kaufpreis + Ausbauten) — Basis des Vermögenswerts. */
  function investedValue(cfg, siteId, tier) {
    let v = plotPrice(siteId);
    for (let t = 0; t < tier; t++) v += upgradeCost(cfg, siteId, t);
    return v;
  }

  /** Vermögen = Bargeld + investierter Wert aller eigenen Grundstücke. */
  function netWorth(cfg, cash, sites, playerId) {
    let w = cash;
    Object.keys(sites).forEach(id => {
      const s = sites[id];
      if (s.owner === playerId) w += investedValue(cfg, id, s.tier);
    });
    return w;
  }

  function minigameCash(cfg, rank) {
    return cfg.minigameCashByRank[rank] || 0;
  }

  return { TIER_NAMES, DEFAULT_CONFIG, resolveConfig, plotPrice, upgradeCost, visitFee, investedValue, netWorth, minigameCash };
}));
