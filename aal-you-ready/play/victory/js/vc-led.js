/* AFTERHOURS Siegerzeremonie — Bild der LED-Wand, Laufband, Podestschilder, Banner. Typografisch, Bernstein/Warmweiß. */
(function (G) {
  'use strict';
  const B = G.BABYLON, T = G.VCTimeline, F = '"VC Bebas","Bebas Neue",Impact,sans-serif', AMB = '#FFB04A', PI = Math.PI;
  function fit(c, txt, max, size) { c.font = size + 'px ' + F; const w = c.measureText(txt).width; if (w > max) c.font = Math.floor(size * max / w) + 'px ' + F; }
  function tint(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; }
  function create(scene, mats, vm, tl, plan) {
    const W = 1440, H = 420, tex = new B.DynamicTexture('ledWall', { width: W, height: H }, scene, true), c = tex.getContext(), m = new B.PBRMaterial('vc_led', scene); m.unlit = true; m.albedoTexture = tex; mats.led = m; tex.anisotropicFilteringLevel = 8;
    const mask = document.createElement('canvas'); mask.width = mask.height = 4; const mc = mask.getContext('2d'); mc.fillStyle = 'rgba(0,0,0,.62)'; mc.fillRect(3, 0, 1, 4); mc.fillRect(0, 3, 3, 1);
    const pat = c.createPattern(mask, 'repeat');
    const ft = new B.DynamicTexture('ledFascia', { width: 1420, height: 100 }, scene, true), fm = new B.PBRMaterial('vc_fascia', scene); fm.unlit = true; fm.albedoTexture = ft; mats.fasciaLed = fm; const fc = ft.getContext(), fp = fc.createPattern(mask, 'repeat');
    const bt = G.VCMaterials.canvasTex(scene, 'banner', 256, 1084, (x, w, h) => { x.fillStyle = '#0c0c0e'; x.fillRect(0, 0, w, h); x.save(); x.translate(w / 2, h / 2); x.rotate(-PI / 2); x.fillStyle = '#cfa468'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '236px ' + F; x.fillText('AFTERHOURS', 0, 14); x.restore(); x.fillStyle = '#cfa468'; x.fillRect(18, 18, w - 36, 3); x.fillRect(18, h - 21, w - 36, 3); });
    const bm = new B.PBRMaterial('vc_banner', scene); bm.albedoTexture = bt; bm.metallic = 0; bm.roughness = .9; bm.maxSimultaneousLights = 3; bm.backFaceCulling = false; mats.banner = bm;
    const win = vm.players[0], sideX = W / 2 + (plan[1].x + 1.0) * W / 14.4;      // Endstand: Schrift hinter der Siegerfigur, nicht hinter der Tafel
    const bars = (t, k, col, y, h) => { for (let i = 0; i < 72; i++) { const x = i * W / 72, d = Math.abs(i - 35.5) / 36, v = (.25 + .75 * Math.abs(Math.sin(t * 2.1 + i * .53) * Math.sin(t * PI * 2.2 + i * .19))) * (1 - d * .55) * k, n = Math.round(v * h / 12); for (let j = 0; j < n; j++) { c.fillStyle = tint(col, .16 + .5 * j / (h / 12)); c.fillRect(x + 2, y - j * 12, W / 72 - 5, 8); } } };
    const word = (a, y, s) => { c.globalAlpha = a; c.fillStyle = '#FFE7C4'; c.textAlign = 'center'; c.textBaseline = 'middle'; fit(c, 'AFTERHOURS', W * .62, s); c.fillText('AFTERHOURS', W / 2, y); c.globalAlpha = 1; };
    function draw(t) {
      c.globalAlpha = 1; c.fillStyle = '#050506'; c.fillRect(0, 0, W, H); c.textAlign = 'center'; c.textBaseline = 'middle';
      if (t < tl.introEnd) { const a = T.span(t, 1.5, .9); bars(t, a * .75, '#FF9A3A', H - 10, 190); word(a * (t < 2.2 && Math.floor(t * 17) % 3 === 0 ? .35 : 1), H * .38, 300); if (a > .9) { c.fillStyle = AMB; c.font = '46px ' + F; c.fillText('O W N   T H E   N I G H T', W / 2, H * .75); } }
      else if (t < tl.blackout) {
        let r = vm.players.length; for (const k in tl.reveals) if (+k > 1 && t >= tl.reveals[k].at) r = Math.min(r, +k); const q = t - tl.reveals[r].at, k = T.ease.out(T.clamp(q / .4, 0, 1));
        for (let i = 0; i < 9; i++) { const x = ((i / 9 + t * .05) % 1) * (W + 300) - 150; c.fillStyle = 'rgba(255,160,70,.10)'; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 60, 0); c.lineTo(x - 80, H); c.lineTo(x - 140, H); c.fill(); }
        const L = plan[r], s = L.x < 0 ? 1 : -1; c.fillStyle = AMB; c.globalAlpha = k; c.font = '430px ' + F; c.fillText(String(r), W / 2 + (L.x + s * 1.15) * W / 14.4, H * .54 + (1 - k) * 60); c.globalAlpha = 1;   // Ziffer steht im Bild neben der Person
      } else if (t < tl.winner) { const k = (t - tl.blackout) / (tl.winner - tl.blackout); c.fillStyle = tint('#FFB04A', .9); const w = W * (1 - T.ease.inOut(k)); c.fillRect(W / 2 - w / 2, H / 2 - 2, w, 4); }
      else if (t < tl.end) {
        const q = t - tl.winner, b = Math.exp(-q * 3), k = T.ease.out(T.clamp(q / .5, 0, 1)), calm = t > tl.results ? .45 : 1;
        c.save(); c.translate(W / 2, H * .5); for (let i = 0; i < 40; i++) { const a = i / 40 * PI * 2 + q * .12; c.fillStyle = i % 2 ? tint(win.color, .5 * calm) : `rgba(255,170,80,${.34 * calm})`; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, W, a, a + PI / 40); c.fill(); } c.restore();
        const g = c.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, W * .5); g.addColorStop(0, 'rgba(5,5,6,.86)'); g.addColorStop(.72, 'rgba(5,5,6,.35)'); g.addColorStop(1, 'rgba(5,5,6,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); bars(t, .8 * calm, win.color, H - 6, 110);
        const m2 = T.span(t, tl.results, .8), s = 1.25 - .25 * k; c.save(); c.translate(T.lerp(W / 2, sideX, m2), T.lerp(H * .5, H * .24, m2)); c.scale(s, s); c.fillStyle = '#FFF3DF'; fit(c, win.name.toUpperCase(), T.lerp(W * .6, W * .17, m2), T.lerp(300, 150, m2)); c.fillText(win.name.toUpperCase(), 0, 10); c.restore(); if (b > .02) { c.fillStyle = `rgba(255,236,205,${b})`; c.fillRect(0, 0, W, H); }
      } else { bars(t * .4, .5, '#FF9A3A', H - 10, 150); c.fillStyle = '#FFE7C4'; fit(c, 'AFTERHOURS', W * .2, 150); c.fillText('AFTERHOURS', sideX, H * .24); }
      c.fillStyle = pat; c.fillRect(0, 0, W, H); tex.update();
      fc.fillStyle = '#060607'; fc.fillRect(0, 0, 1420, 100); fc.fillStyle = AMB; fc.font = '84px ' + F; fc.textBaseline = 'middle'; fc.textAlign = 'left'; const s = 'AFTERHOURS   /   OWN THE NIGHT   /   ', w = fc.measureText(s).width, o = (t * 70) % w; for (let x = -o; x < 1420; x += w) fc.fillText(s, x, 55); fc.fillStyle = fp; fc.fillRect(0, 0, 1420, 100); ft.update();
    }
    function badge(rank) { // Schild am Podest: Messingrahmen, Ziffer leuchtet
      const t = G.VCMaterials.canvasTex(scene, 'badge' + rank, 256, 256, (x, w) => { x.fillStyle = '#08080a'; x.fillRect(0, 0, w, w); x.strokeStyle = '#c98f45'; x.lineWidth = 9; x.strokeRect(14, 14, w - 28, w - 28); x.fillStyle = rank === 1 ? '#FFD48A' : '#FFE9CF'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '222px ' + F; x.fillText(rank, w / 2, w / 2 + 14); });
      const q = new B.PBRMaterial('vc_badge' + rank, scene); q.unlit = true; q.albedoTexture = t; return q;
    }
    const label = G.VCMaterials.canvasTex(scene, 'label', 256, 256, (x, w) => { x.fillStyle = '#d39a4c'; x.fillRect(0, 0, w, w); x.strokeStyle = '#1a120a'; x.lineWidth = 3; for (const r of [118, 92, 30]) { x.beginPath(); x.arc(w / 2, w / 2, r, 0, 7); x.stroke(); } x.fillStyle = '#1a120a'; x.textAlign = 'center'; x.font = '44px ' + F; x.fillText('AFTERHOURS', w / 2, 92); x.font = '22px ' + F; x.fillText('OWN THE NIGHT', w / 2, 184); });
    const lm = new B.PBRMaterial('vc_label', scene); lm.albedoTexture = label; lm.metallic = 0; lm.roughness = .6; lm.maxSimultaneousLights = 3; mats.label = lm;
    return { draw, badge, wall: m, fascia: fm };
  }
  G.VCLed = { create };
})(typeof self !== 'undefined' ? self : this);
