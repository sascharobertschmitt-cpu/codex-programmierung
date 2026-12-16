/*
 * After Hour Takeover — Spielbrett "ayt-40" (eigene Route, 40 Felder).
 * Bewusst NICHT die 64er-Route des Rundkurs (club-circuit-rules.js) und nicht die alte 80er-Route:
 * Die Routen werden nie gemischt. Stabile Feld-IDs "f00".."f39" sind der Vertrag für 2D, 3D und Server.
 *
 * Typen: start, site (Grundstück -> Bar -> Club), minigame, battle, event, rest.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TakeoverBoard = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const BOARD_ID = 'ayt-40';

  const DISTRICTS = [
    { id: 'harbor', name: 'Hafenkai', color: '#2ec4b6' },
    { id: 'old', name: 'Altstadt', color: '#ff9f1c' },
    { id: 'factory', name: 'Fabrikviertel', color: '#e71d73' },
    { id: 'sky', name: 'Skyline', color: '#8a5cff' },
  ];

  // Reihenfolge der Felder 0..39. Zahlen hinter "site" = Grundstückspreis.
  const LAYOUT = [
    ['start', 'Einlass'],
    ['site', 'Kaimauer', 'harbor', 100],
    ['site', 'Fischhalle', 'harbor', 100],
    ['event', 'Nachtpost'],
    ['site', 'Lagerhaus 7', 'harbor', 120],
    ['minigame', 'Reaktionsrunde'],
    ['site', 'Leuchtturm', 'harbor', 140],
    ['battle', 'Duell-Bühne'],
    ['site', 'Gasse 3', 'old', 150],
    ['event', 'Nachtpost'],
    ['site', 'Brunnenplatz', 'old', 150],
    ['rest', 'Lounge'],
    ['site', 'Uhrturm', 'old', 170],
    ['minigame', 'Reaktionsrunde'],
    ['site', 'Kellergewölbe', 'old', 180],
    ['event', 'Nachtpost'],
    ['battle', 'Duell-Bühne'],
    ['site', 'Walzwerk', 'factory', 190],
    ['site', 'Kesselhaus', 'factory', 200],
    ['minigame', 'Reaktionsrunde'],
    ['rest', 'Lounge'],
    ['site', 'Gießerei', 'factory', 210],
    ['event', 'Nachtpost'],
    ['site', 'Schornstein', 'factory', 220],
    ['battle', 'Duell-Bühne'],
    ['site', 'Dachgarten', 'sky', 230],
    ['minigame', 'Reaktionsrunde'],
    ['site', 'Panoramadeck', 'sky', 240],
    ['event', 'Nachtpost'],
    ['site', 'Glasturm', 'sky', 250],
    ['rest', 'Lounge'],
    ['site', 'Wolkenbar-Terrasse', 'sky', 260],
    ['minigame', 'Reaktionsrunde'],
    ['event', 'Nachtpost'],
    ['battle', 'Duell-Bühne'],
    ['event', 'Nachtpost'],
    ['minigame', 'Reaktionsrunde'],
    ['event', 'Nachtpost'],
    ['rest', 'Lounge'],
    ['event', 'Nachtpost'],
  ];

  const FIELDS = LAYOUT.map((row, i) => {
    const f = { id: 'f' + String(i).padStart(2, '0'), index: i, type: row[0], name: row[1] };
    if (row[0] === 'site') { f.district = row[2]; f.price = row[3]; }
    return f;
  });
  const COUNT = FIELDS.length;
  const BY_ID = {};
  FIELDS.forEach(f => { BY_ID[f.id] = f; });
  const SITE_IDS = FIELDS.filter(f => f.type === 'site').map(f => f.id);

  function field(idOrIndex) {
    if (typeof idOrIndex === 'number') return FIELDS[((idOrIndex % COUNT) + COUNT) % COUNT];
    return BY_ID[idOrIndex] || null;
  }
  function isSite(id) { return !!(BY_ID[id] && BY_ID[id].type === 'site'); }
  function district(id) { return DISTRICTS.find(d => d.id === id) || null; }

  /** Prüft die Brettdefinition (für Tests und Server-Vertrag). */
  function validate() {
    const errors = [];
    const seen = new Set();
    FIELDS.forEach((f, i) => {
      if (seen.has(f.id)) errors.push('doppelte ID ' + f.id);
      seen.add(f.id);
      if (f.index !== i) errors.push('Index ' + f.id);
      if (f.type === 'site' && !(f.price > 0 && Number.isInteger(f.price))) errors.push('Preis ' + f.id);
      if (f.type === 'site' && !district(f.district)) errors.push('Viertel ' + f.id);
    });
    if (FIELDS[0].type !== 'start') errors.push('Feld 0 muss Start sein');
    if (COUNT < 40 || COUNT > 64) errors.push('Feldzahl ausserhalb 40..64');
    return errors;
  }

  return { BOARD_ID, DISTRICTS, FIELDS, COUNT, SITE_IDS, field, isSite, district, validate };
}));
