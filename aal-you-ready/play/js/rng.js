/*
 * After Hour Takeover — deterministischer Zufall (mulberry32).
 * Der Zustand ist eine einzelne Ganzzahl und lässt sich im Spielstand speichern.
 * Im Browser: window.TakeoverRng, in Node: require().
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TakeoverRng = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /** Textseed -> 32-Bit-Zahl (FNV-1a). */
  function hashSeed(str) {
    let h = 0x811c9dc5;
    const s = String(str);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h | 0;
  }

  /** Zufallsstrom ab einem Ganzzahl-Zustand. `state` ist jederzeit auslesbar. */
  function from(state) {
    const stream = {
      state: state | 0,
      next() {
        stream.state = (stream.state + 0x6D2B79F5) | 0;
        let t = Math.imul(stream.state ^ (stream.state >>> 15), 1 | stream.state);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      },
      /** Ganzzahl 0..n-1 */
      int(n) { return Math.floor(stream.next() * n); },
      /** Würfel 1..sides */
      die(sides) { return 1 + Math.floor(stream.next() * sides); },
      /** Fisher-Yates, liefert neue Liste */
      shuffle(list) {
        const a = list.slice();
        for (let i = a.length - 1; i > 0; i--) {
          const j = Math.floor(stream.next() * (i + 1));
          const t = a[i]; a[i] = a[j]; a[j] = t;
        }
        return a;
      },
    };
    return stream;
  }

  function fromSeed(seed) { return from(typeof seed === 'number' ? seed : hashSeed(seed)); }

  return { hashSeed, from, fromSeed };
}));
