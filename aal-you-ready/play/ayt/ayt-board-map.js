/*
 * AFTERHOURS — Zuordnung der 40 Regelfelder (board-rules.js, ayt-40) zur Darstellung.
 * Reine Darstellung: ändert weder Felder noch Regeln. Venue-Keys sind die des Visual-Branches (dv3-venues.js), unverändert.
 * VORSCHLAG aus dem Integrationsplan, Owner-Freigabe offen: 16 Grundstücke = 8 Clubdesigns je zweimal.
 * Layout: geschlossene Rechteckroute, 4 Seiten je Bezirk (Start-Ecke unten links, im Uhrzeigersinn wie Batch B).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/board-rules.js'));
  else root.AytBoardMap = factory(root.TakeoverBoard);
}(typeof self !== 'undefined' ? self : this, function (Board) {
  'use strict';
  // Feldname (Regeln) -> Venue-Key des 3D-Baukastens
  const SITE_DESIGN = {
    'Kaimauer': 'hof', 'Fischhalle': 'lager', 'Lagerhaus 7': 'fruh', 'Leuchtturm': 'nacht',
    'Gasse 3': 'loft', 'Brunnenplatz': 'markt', 'Uhrturm': 'nacht', 'Kellergewölbe': 'loft',
    'Walzwerk': 'fabrik', 'Kesselhaus': 'kessel', 'Gießerei': 'lager', 'Schornstein': 'fabrik',
    'Dachgarten': 'markt', 'Panoramadeck': 'kessel', 'Glasturm': 'hof', 'Wolkenbar-Terrasse': 'fruh',
  };
  // Nicht-Grundstücke -> vorhandene oder neu zu bauende Module (dv3-corners.js kennt gate/duel/event/arcade)
  const KIND_MODULE = { start: 'gate', battle: 'duel', minigame: 'arcade', event: 'event', rest: 'lounge' };
  const KIND_LABEL = { start: 'Einlass', site: 'Grundstück', minigame: 'Minispiel', battle: 'Duell', event: 'Nachtpost', rest: 'Lounge' };
  const SIDE = 10, STEP = 6;                 // 40 Felder = 4 Seiten x 10; Feldabstand in Metern (Vorschlag)

  /** Position auf der Rechteckroute: Feld 0 unten links, dann nach rechts (Süd), hoch (Ost), links (Nord), runter (West). */
  function placement(i) {
    const side = Math.floor(i / SIDE), k = i % SIDE, L = SIDE * STEP, h = L / 2;
    const pos = [[-h + k * STEP, -h], [h, -h + k * STEP], [h - k * STEP, h], [-h, h - k * STEP]][side];
    const outward = [[0, -1], [1, 0], [0, 1], [-1, 0]][side];      // Gebäude stehen außen an der Straße
    const yaw = [0, 90, 180, 270][side];                            // Fassade zeigt zur Straße (nach innen)
    return { x: pos[0], z: pos[1], side, outward, yaw };
  }

  const FIELDS = Board.FIELDS.map(f => Object.assign({
    id: f.id, index: f.index, kind: f.type, name: f.name, district: f.district || null,
    venue: f.type === 'site' ? SITE_DESIGN[f.name] : null,
    module: f.type === 'site' ? 'lot' : KIND_MODULE[f.type],
    label: f.type === 'site' ? f.name : KIND_LABEL[f.type],
  }, placement(f.index)));

  function validate(knownVenues) {
    const errs = [];
    if (FIELDS.length !== 40) errs.push('Feldzahl ' + FIELDS.length);
    const count = {};
    FIELDS.forEach(f => {
      if (f.kind === 'site') {
        if (!f.venue) errs.push('kein Design für ' + f.name);
        else count[f.venue] = (count[f.venue] || 0) + 1;
        if (knownVenues && knownVenues.indexOf(f.venue) < 0) errs.push('unbekannter Venue-Key ' + f.venue);
      } else if (!f.module) errs.push('kein Modul für ' + f.kind);
    });
    Object.keys(count).forEach(v => { if (count[v] !== 2) errs.push(v + ' kommt ' + count[v] + 'x vor'); });
    if (Object.keys(count).length !== 8) errs.push('nicht alle 8 Designs genutzt');
    return errs;
  }
  return { FIELDS, SITE_DESIGN, KIND_MODULE, KIND_LABEL, placement, validate, SIDE, STEP };
}));
