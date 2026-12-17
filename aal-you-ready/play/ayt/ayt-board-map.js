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
  const SIDE = 10, STEP = 8;                 // 40 Felder = 4 Seiten x 10; Feldabstand in Metern (Straßenring 80 x 80 m)
  const HALF = SIDE * STEP / 2, FRONT_GAP = 5, LOT_GAP = 1.2;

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

  /**
   * Gebäudeplatzierung (nur Darstellung). Alle Fassaden schauen nach Süden oder Westen (zur isometrischen Kamera):
   * Süd- und Westseite stehen innen am Ring, Nord- und Ostseite außen. yaw 0 = Front nach -Z, yaw 90 = Front nach -X
   * (Konvention von dv3-lots.js). Grundstücke einer Seite werden entlang der Straße überlappungsfrei verteilt,
   * möglichst nah an ihrem Feld (symmetrische Relaxation). sizeOf(venue) -> {W, D}.
   * Rückgabe: { fieldId: { c, front, yaw, along, offset } }  (offset = Abstand Gebäudemitte zu Feldmitte entlang der Straße)
   */
  function placeLots(sizeOf) {
    const out = {};
    for (let side = 0; side < 4; side++) {
      const items = FIELDS.filter(f => f.side === side && f.kind === 'site').map(f => ({ f, want: side % 2 === 0 ? f.x : f.z, w: sizeOf(f.venue).W }));
      items.forEach(it => { it.a = it.want; });
      items.sort((p, q) => p.want - q.want);
      const inside = side === 0 || side === 3, ROAD = 3;           // Innenseite: Gebäude dürfen nicht in die Querstraßen ragen
      const clamp = it => { if (!inside) return; const lo = -HALF + ROAD + LOT_GAP + it.w / 2, hi = HALF - ROAD - LOT_GAP - it.w / 2; it.a = Math.min(hi, Math.max(lo, it.a)); };
      items.forEach(clamp);
      for (let it = 0; it < 400; it++) {
        let moved = false;
        for (let i = 1; i < items.length; i++) {
          const p = items[i - 1], q = items[i], need = (p.w + q.w) / 2 + LOT_GAP, d = q.a - p.a;
          if (d < need - 1e-6) { const push = (need - d) / 2; p.a -= push; q.a += push; clamp(p); clamp(q); moved = true; }
        }
        if (!moved) break;
      }
      const yaw = side % 2 === 0 ? 0 : 90;
      const front = (side === 0 || side === 3) ? -HALF + FRONT_GAP : HALF + FRONT_GAP;
      items.forEach(it => { out[it.f.id] = { c: it.a, front, yaw, along: it.a, offset: it.a - it.want }; });
    }
    return out;
  }
  /** Überlappungsprüfung der Grundflächen (Rechtecke in Weltkoordinaten). */
  function lotRects(sizeOf, placed) {
    return Object.keys(placed).map(id => {
      const f = FIELDS.find(x => x.id === id), v = sizeOf(f.venue), L = placed[id];
      return L.yaw === 0 ? { id, x0: L.c - v.W / 2, x1: L.c + v.W / 2, z0: L.front, z1: L.front + v.D }
                         : { id, x0: L.front, x1: L.front + v.D, z0: L.c - v.W / 2, z1: L.c + v.W / 2 };
    });
  }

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
  return { FIELDS, SITE_DESIGN, KIND_MODULE, KIND_LABEL, placement, placeLots, lotRects, validate, SIDE, STEP, HALF, FRONT_GAP };
}));
