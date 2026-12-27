/* AFTERHOURS Siegerzeremonie — Timeline (rein). Jeder Bildzustand ist eine Funktion der Zeit t:
 * dadurch sind Überspringen, Zurückspulen und bildgenaues Rendern dasselbe wie seek(t). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.VCTimeline = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, k) => a + (b - a) * k;
  const ease = {
    linear: k => k, inOut: k => k * k * (3 - 2 * k), out: k => 1 - Math.pow(1 - k, 3), inOutSine: k => .5 - .5 * Math.cos(Math.PI * k),
    outBack: k => { const c = 1.35; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); },
  };
  /** Fortschritt 0..1 von t im Fenster [a, a+d] */
  const span = (t, a, d, e) => (e || ease.inOut)(clamp((t - a) / d, 0, 1));

  function build(n, opts) {
    opts = opts || {};
    const tl = { n, reveals: {}, chapters: [] };
    let t = 0;
    tl.open = 1.15;                                 // Lamellen öffnen sich
    t = 4.6; tl.introEnd = t;
    for (let r = n; r >= 2; r--) {                  // letzter Platz zuerst; ab Platz 4 zügig, damit 8 Spieler nicht warten
      const d = r > 3 ? (n > 5 ? 1.15 : 1.7) : 2.1;
      tl.reveals[r] = { at: t, dur: d }; t += d;
    }
    tl.blackout = t; t += .95;
    tl.winner = t; tl.reveals[1] = { at: t, dur: 2.6 };
    tl.crowd = t + 2.6; tl.over = tl.crowd + 1.5; tl.wide = tl.over + 1.6; t = tl.wide + 2.1;
    tl.results = t; tl.race = t + .9; tl.raceDur = opts.hasHistory === false ? 1.4 : 4.2; t = tl.race + tl.raceDur + 2.6;
    tl.end = t; tl.settled = t + 1.6;
    tl.chapters = [['intro', 0], ['places', tl.introEnd], ['winner', tl.blackout], ['results', tl.results], ['end', tl.end]].map(c => ({ id: c[0], at: c[1] }));
    return tl;
  }
  function chapterAt(tl, t) { let c = tl.chapters[0]; tl.chapters.forEach(x => { if (t >= x.at) c = x; }); return c; }
  function nextChapter(tl, t) { return tl.chapters.find(c => c.at > t + .001) || null; }

  /* Podestplan: nur so viele Plätze wie Spieler. Einheit m, Bühne: x rechts, z nach hinten, Publikum bei -z. */
  function layout(n) {
    const H = [0, 1.06, .76, .56, .36], R = [0, .92, .84, .84, .70], p = {};
    const set = (r, x, z) => { p[r] = { rank: r, x, z, h: H[Math.min(r, 4)], r: R[Math.min(r, 4)] }; };
    if (n === 2) { set(1, -1.05, .1); set(2, 1.2, .35); }
    else if (n === 4) { set(1, -.95, 0); set(2, -3.05, .5); set(3, 1.15, .5); set(4, 3.05, .95); }
    else {
      set(1, 0, 0); if (n >= 2) set(2, -2.1, .5); if (n >= 3) set(3, 2.1, .5);
      const wing = n - 3, L = Math.ceil(wing / 2), Rr = wing - L; let l = 0, r = 0;
      for (let k = 4; k <= n; k++) {
        if ((k % 2 === 0 && l < L) || r >= Rr) { l++; set(k, -2.1 - 1.62 * l, .75 + .42 * l); } else { r++; set(k, 2.1 + 1.62 * r, .75 + .42 * r); }
      }
    }
    return p;
  }
  return { build, layout, chapterAt, nextChapter, clamp, lerp, ease, span };
}));
