/*
 * After Hour Takeover — Charaktere, Level, XP, Effekte.
 * Fünf normalisierte Kampfwerte (0..100, Budget 300) werden getrennt von den ursprünglichen Rohwerten geführt.
 * Alle Namen sind fiktive Spielwerte, keine Aussagen über reale Personen. Alle Avatare hier sind SYNTHETISCH.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TakeoverCharacters = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CATEGORIES = ['resist', 'clarity', 'stamina', 'cognition', 'shield'];
  const CATEGORY_LABELS = {
    resist: 'Widerstand', clarity: 'Klarheit', stamina: 'Ausdauer', cognition: 'Kognition', shield: 'Schutz',
  };

  const BUDGET = 300;
  const STAT_MIN = 25;
  const STAT_MAX = 90;

  const LEVELS = {
    max: 5,
    xpThresholds: [0, 60, 140, 240, 360],  // XP für Level 1..5
    pointsPerLevel: 6,
    perStatCap: 8,
    // maximaler Gesamtbonus = (max-1) * pointsPerLevel = 24
  };

  const XP = {
    minigameParticipation: 20,
    minigameWinnerBonus: 10,
    duelParticipation: 25,
    duelWinnerBonus: 15,
  };

  /**
   * Rohwerte beliebiger Skala -> normalisierte Kampfwerte mit exakt 300 Punkten, je Wert 25..90.
   * Fehlende/zusätzliche Rohattribute benachteiligen nicht: nur die fünf Kategorien zählen,
   * Extras werden über `extras` auf Fähigkeiten abgebildet (siehe Avatar-Definition).
   */
  function normalizeProfile(raw) {
    const vals = CATEGORIES.map(c => Math.max(0, Number(raw[c]) || 0));
    const sum = vals.reduce((a, b) => a + b, 0);
    if (!(sum > 0)) return CATEGORIES.reduce((o, c) => { o[c] = BUDGET / CATEGORIES.length; return o; }, {});
    let v = vals.map(x => x * BUDGET / sum);
    // Wasserstand-Verfahren: Werte außerhalb [MIN,MAX] festsetzen, Rest proportional verteilen
    const fixed = CATEGORIES.map(() => false);
    for (let iter = 0; iter < 10; iter++) {
      let changed = false;
      v.forEach((x, i) => {
        if (!fixed[i] && x < STAT_MIN) { v[i] = STAT_MIN; fixed[i] = true; changed = true; }
        else if (!fixed[i] && x > STAT_MAX) { v[i] = STAT_MAX; fixed[i] = true; changed = true; }
      });
      if (!changed) break;
      const fixedSum = v.reduce((a, x, i) => a + (fixed[i] ? x : 0), 0);
      const freeIdx = v.map((x, i) => i).filter(i => !fixed[i]);
      const freeRawSum = freeIdx.reduce((a, i) => a + vals[i], 0);
      freeIdx.forEach(i => { v[i] = (BUDGET - fixedSum) * (freeRawSum > 0 ? vals[i] / freeRawSum : 1 / freeIdx.length); });
    }
    // Ganzzahlen mit größtem Rest, Summe exakt 300
    const fl = v.map(Math.floor);
    let rest = BUDGET - fl.reduce((a, b) => a + b, 0);
    const order = v.map((x, i) => ({ i, f: x - Math.floor(x) })).sort((a, b) => b.f - a.f || a.i - b.i);
    for (let k = 0; rest > 0 && k < order.length; k++, rest--) fl[order[k].i]++;
    const out = {};
    CATEGORIES.forEach((c, i) => { out[c] = fl[i]; });
    return out;
  }

  /*
   * Effekte. magic: einmal pro Duell, kostet eine Ladung (Spieler startet mit 3 Ladungen).
   * deficit: passive, begrenzte Schwäche. Alle Beträge sind kleine, feste Zahlen (kein Dauerabzug, kein K.o.).
   * Trigger "behind": greift in der ersten Runde, in der der Träger vor dem Effekt nicht vorne liegt.
   */
  const MAGIC_KINDS = {
    boost: { label: 'Aufwind', describe: p => `+${p.bonus} auf den Rundenwert, sobald du zurückliegst` },
    reroll: { label: 'Zweite Chance', describe: p => `wirf deinen Würfel neu (Ergebnis −${p.penalty}) und nimm den besseren, sobald du zurückliegst` },
    counter: { label: 'Konter', describe: p => `Gegner −${p.penalty} in der Runde, sobald du zurückliegst` },
    steady: { label: 'Ruhige Hand', describe: p => `dein Würfel ist in jeder Runde mindestens ${p.floor}` },
  };
  const DEFICIT_KINDS = {
    weakCat: { label: 'Schwachstelle', describe: p => `−${p.penalty} in ${CATEGORY_LABELS[p.cat]}-Runden` },
    slowStart: { label: 'Kaltstart', describe: p => `−${p.penalty} in der ersten Runde` },
    jitter: { label: 'Nervenflattern', describe: p => `Würfel höchstens ${p.cap}` },
  };

  /**
   * Synthetische Demo-Avatare. `raw` hat bewusst unterschiedliche Skalen, `extras` sind originale Zusatzattribute,
   * die nur Fähigkeiten beeinflussen (hier: nur Beschreibung/Flavor, keine Zusatzwerte im Kampf).
   */
  const AVATARS = [
    { id: 'nova', name: 'Nova', tagline: 'Laserfrau mit kühlem Kopf', color: '#ff2e93',
      raw: { resist: 7, clarity: 5.5, stamina: 4.5, cognition: 7.5, shield: 5.5 }, extras: { Charme: 8 },
      magic: { kind: 'boost', bonus: 2 }, deficit: { kind: 'slowStart', penalty: 2 } },
    { id: 'rico', name: 'Rico', tagline: 'Dauertänzer, kaum zu stoppen', color: '#2ec4b6',
      raw: { resist: 50, clarity: 55, stamina: 80, cognition: 50, shield: 65 }, extras: { Rhythmus: 90 },
      magic: { kind: 'steady', floor: 6 }, deficit: { kind: 'weakCat', cat: 'cognition', penalty: 4 } },
    { id: 'mimi', name: 'Mimi', tagline: 'Hellwach und blitzschnell', color: '#ffd23f',
      raw: { resist: 5.5, clarity: 7.5, stamina: 5.5, cognition: 6.5, shield: 5 }, extras: { Tempo: 7 },
      magic: { kind: 'reroll', penalty: 4 }, deficit: { kind: 'jitter', cap: 15 } },
    { id: 'bruno', name: 'Bruno', tagline: 'Türsteher, Fels in der Brandung', color: '#8a5cff',
      raw: { resist: 75, clarity: 50, stamina: 65, cognition: 45, shield: 65 }, extras: { Statur: 95 },
      magic: { kind: 'counter', penalty: 2 }, deficit: { kind: 'weakCat', cat: 'clarity', penalty: 4 } },
    { id: 'zed', name: 'Zed', tagline: 'Solider Allrounder', color: '#4cc9f0',
      raw: { resist: 6, clarity: 6, stamina: 6, cognition: 6, shield: 6 }, extras: { Glück: 5 },
      magic: { kind: 'boost', bonus: 2 }, deficit: { kind: 'slowStart', penalty: 2 } },
    { id: 'lotta', name: 'Lotta', tagline: 'Plant jeden Abend durch', color: '#ff9f1c',
      raw: { resist: 55, clarity: 70, stamina: 65, cognition: 55, shield: 55 }, extras: { Organisation: 80 },
      magic: { kind: 'reroll', penalty: 4 }, deficit: { kind: 'jitter', cap: 15 } },
    { id: 'kuro', name: 'Kuro', tagline: 'Schweigsamer Denker', color: '#06d6a0',
      raw: { resist: 4, clarity: 7.5, stamina: 5.5, cognition: 8, shield: 5 }, extras: { Geheimnis: 9 },
      magic: { kind: 'counter', penalty: 2 }, deficit: { kind: 'weakCat', cat: 'stamina', penalty: 4 } },
    { id: 'pepe', name: 'Pepe', tagline: 'Stets gut abgeschirmt', color: '#ef476f',
      raw: { resist: 65, clarity: 50, stamina: 60, cognition: 45, shield: 80 }, extras: { Humor: 85 },
      magic: { kind: 'steady', floor: 6 }, deficit: { kind: 'slowStart', penalty: 2 } },
  ].map(a => Object.assign({}, a, { stats: normalizeProfile(a.raw) }));

  function avatar(id) { return AVATARS.find(a => a.id === id) || null; }

  function levelForXp(xp) {
    let lv = 1;
    for (let i = 0; i < LEVELS.xpThresholds.length; i++) if (xp >= LEVELS.xpThresholds[i]) lv = i + 1;
    return Math.min(lv, LEVELS.max);
  }
  function maxBonusTotal() { return (LEVELS.max - 1) * LEVELS.pointsPerLevel; }

  /** Kampfwerte = Basiswerte + verteilte Level-Punkte. */
  function combatStats(base, upgrades) {
    const out = {};
    CATEGORIES.forEach(c => { out[c] = base[c] + ((upgrades && upgrades[c]) || 0); });
    return out;
  }

  function describeEffect(e) {
    if (!e) return '';
    const k = MAGIC_KINDS[e.kind] || DEFICIT_KINDS[e.kind];
    return k ? `${k.label}: ${k.describe(e)}` : e.kind;
  }

  function validateAvatar(a) {
    const errors = [];
    const sum = CATEGORIES.reduce((s, c) => s + a.stats[c], 0);
    if (sum !== BUDGET) errors.push(`${a.id}: Budget ${sum}`);
    CATEGORIES.forEach(c => { if (a.stats[c] < STAT_MIN || a.stats[c] > STAT_MAX) errors.push(`${a.id}: ${c}`); });
    if (!MAGIC_KINDS[a.magic.kind]) errors.push(`${a.id}: Magie`);
    if (!DEFICIT_KINDS[a.deficit.kind]) errors.push(`${a.id}: Defizit`);
    return errors;
  }

  return {
    CATEGORIES, CATEGORY_LABELS, BUDGET, STAT_MIN, STAT_MAX, LEVELS, XP, MAGIC_KINDS, DEFICIT_KINDS, AVATARS,
    normalizeProfile, avatar, levelForXp, maxBonusTotal, combatStats, describeEffect, validateAvatar,
  };
}));
