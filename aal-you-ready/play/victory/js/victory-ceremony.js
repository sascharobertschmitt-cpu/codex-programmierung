/* AFTERHOURS Siegerzeremonie — Regie. Öffentliche API: VictoryCeremony.create(options) -> Promise<ceremony>
 * Kein eigener Spielstand, keine Gewinnerberechnung (siehe vc-data.js). Zustand = f(t), siehe seek(t). */
(function (G) {
  'use strict';
  const B = G.BABYLON, T = G.VCTimeline, V = (x, y, z) => new B.Vector3(x, y, z), PI = Math.PI, DECK = 1.1;
  const TIER = {
    high: { dpr: 2, aa: true, shadow: 2048, post: true, crowd: 34, confetti: 1500, sparks: 70, lod: n => n <= 4 ? 'avatar' : 'mobile', lodWin: 'avatar', beams: 18 },
    mid: { dpr: 1.5, aa: true, shadow: 0, post: false, crowd: 14, confetti: 600, sparks: 30, lod: () => 'mobile', lodWin: 'mobile', beams: 14 },
    low: { dpr: 1, aa: false, shadow: 0, post: false, crowd: 8, confetti: 240, sparks: 0, lod: () => 'mobile.lite', lodWin: 'mobile.lite', beams: 8 },
  };
  const WARM = [1, .66, .34], WHITE = [1, .87, .7], COOL = [.62, .76, 1];

  async function create(o) {
    const host = o.host, vm = o.data, tierName = TIER[o.tier] ? o.tier : 'mid', Q = TIER[tierName], calm = !!o.reducedMotion, n = vm.players.length;
    if (n < 2 || n > 8) throw new Error('Siegerzeremonie: 2 bis 8 Spieler');
    const base = o.base || './', paths = Object.assign({ textures: base + '../labs/assets/district-v3/textures/', avatars: base + '../assets/avatars/' }, o.paths);
    const tl = T.build(n, { hasHistory: vm.hasHistory }), plan = T.layout(n), mark = {}, t00 = performance.now();
    host.classList.add('vc-host'); const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true'); host.appendChild(canvas);
    if (document.fonts) await Promise.all(['400 40px "VC Bebas"', '400 16px "VC Inter"', '600 16px "VC Inter"'].map(f => document.fonts.load(f)));
    const engine = new B.Engine(canvas, Q.aa && !Q.post, { preserveDrawingBuffer: !!o.capture, stencil: false, powerPreference: 'high-performance' }, false);
    const applyDpr = () => engine.setHardwareScalingLevel(1 / Math.min(o.dpr || G.devicePixelRatio || 1, Q.dpr)); applyDpr();
    const scene = new B.Scene(engine); scene.clearColor = new B.Color4(.008, .009, .012, 1); scene.skipPointerMovePicking = true; scene.autoClear = true;
    scene.fogMode = B.Scene.FOGMODE_EXP2; scene.fogDensity = .017; scene.fogColor = new B.Color3(.016, .015, .017);
    const cam = new B.FreeCamera('vcCam', V(0, 3, -12), scene); cam.minZ = .15; cam.maxZ = 70;
    scene.environmentTexture = G.VCMaterials.environment(scene);
    // drei echte Lichter: Führung (Schatten), kühles Gegenlicht, warme Grundhelligkeit
    const key = new B.SpotLight('key', V(-4.6, 8.4, -9.5), V(.42, -.55, 1), 1.25, 1.2, scene); key.diffuse = new B.Color3(1, .9, .77); key.shadowMinZ = 3; key.shadowMaxZ = 26;
    const rim = new B.SpotLight('rim', V(4.4, 7.4, 3.6), V(-.4, -.8, -.42), 2.0, 1, scene); rim.diffuse = new B.Color3(.7, .8, 1); /* Hallenboden bekommt kein Gegenlicht */
    const fill = new B.HemisphericLight('fill', V(0, .5, -1), scene); fill.diffuse = new B.Color3(1, .82, .62); fill.groundColor = new B.Color3(.12, .1, .09); fill.specular = B.Color3.Black();

    const mats = G.VCMaterials.create(scene, paths, tierName), led = G.VCLed.create(scene, mats, vm, tl, plan);
    const world = G.VCStage.build(scene, mats, plan); rim.excludedMeshes.push(world.hall.floor, world.hall.brick); mark.world = performance.now() - t00;
    // ---- Podeste ----
    const pods = vm.players.map(p => {
      const L = plan[p.rank], root = new B.TransformNode('pod' + p.rank, scene); root.position.set(L.x, DECK, L.z); const col = B.Color3.FromHexString(p.color).toLinearSpace(), mk = nn => { const m = new B.PBRMaterial('vc_' + nn + p.rank, scene); m.unlit = true; m.albedoColor = B.Color3.Black(); return m; }, core = mk('core'), dots = mk('dots');
      const ms = Object.values(G.VCStage.plinth(L).build(scene, Object.assign({ core, dots }, mats), 'pod' + p.rank)); ms.forEach(m => { m.parent = root; });
      const pl = Object.values(G.VCStage.platter(L).build(scene, mats, 'plat' + p.rank)), spin = new B.TransformNode('spin' + p.rank, scene); spin.parent = root; spin.position.y = -.006; pl.forEach(m => { m.parent = spin; });
      const s = Math.min(.42, L.h * .62, L.h - .1), bd = B.MeshBuilder.CreatePlane('badge' + p.rank, { size: s }, scene); bd.material = led.badge(p.rank); bd.parent = root; bd.position.set(0, -.12 - (L.h - .12) / 2, -L.r - .06); const fr = B.MeshBuilder.CreateBox('badgeF' + p.rank, { width: s + .03, height: s + .03, depth: .09 }, scene); fr.material = mats.brass; fr.parent = root; fr.position.set(0, bd.position.y, -L.r - .011); ms.push(bd, fr);
      return { p, L, root, spin, core, dots, col, badge: bd.material, ms: ms.concat(pl), pl };
    });
    pods.forEach(q => q.pl.forEach(m => rim.excludedMeshes.push(m)));      // Gegenlicht überstrahlt sonst die gebürsteten Teller
    // ---- Figuren ----
    const provider = o.characterProvider || G.VCChars.testProvider(paths), facts = { placeholder: !!provider.placeholder };
    const chars = await Promise.all(vm.players.map(async (p, i) => {
      const src = await provider.load({ scene, player: p, config: p.appearance, lod: p.rank === 1 ? Q.lodWin : Q.lod(n) }), rig = new G.VCChars.Rig(src), pod = pods[i]; rig.root = new B.TransformNode('char_' + p.id, scene); src.root.parent = rig.root;
      src.meshes.forEach(m => { m.isPickable = false; m.alwaysSelectAsActiveMesh = false; if (m.skeleton) m.doNotSyncBoundingInfo = false; }); src.root.getChildMeshes().forEach(m => { m.setBoundingInfo && m.setBoundingInfo(new B.BoundingInfo(V(-1.1, -.2, -1.1), V(1.1, 2.4, 1.1))); });
      const mt = [...new Set(src.meshes.map(m => m.material).filter(Boolean))]; mt.forEach(m => { m.vcE = m.emissiveColor && m.emissiveColor.clone(); }); return { p, src, rig, pod, mats: mt, style: G.VCChars.PERSONA[p.avatarId] || ['vup', 'salute'], ph: i * .37 };
    })); mark.characters = performance.now() - t00;
    const crowd = await G.VCCrowd.create(scene, paths, tierName, Q.crowd); mark.crowd = performance.now() - t00;
    const headList = G.VCStage.HEADS.slice(0, Q.beams), heads = G.VCFx.heads(scene, mats, headList, Q.post ? .5 : .3);
    const floorAt = (x, z) => { for (const q of pods) if (Math.hypot(x - q.L.x, z - q.L.z) < q.L.r) return DECK + q.L.h; return Math.abs(x) < 7.9 && z > -2.7 && z < 4.6 && !(z < -.9 && Math.abs(x) > 6.4 + (z + 2.7) / 1.8 * 1.5) ? DECK : 0; };
    const wc = B.Color3.FromHexString(vm.players[0].color).toLinearSpace(), conf = calm ? null : G.VCFx.confetti(scene, { count: Q.confetti, color: [wc.r, wc.g, wc.b], floorAt });
    const sparks = !calm && Q.sparks ? G.VCFx.sparks(scene, [-3.6, -1.9, 1.9, 3.6], -2.38, DECK + .22, Q.sparks, Q.post ? 1 : .55) : null;
    // Kontaktschatten auf den Tellern (alle Stufen)
    const blobT = G.VCMaterials.canvasTex(scene, 'blob', 128, 128, (c, w) => { c.clearRect(0, 0, w, w); for (const q of [.4, .6]) { const g = c.createRadialGradient(w * q, w * .5, 2, w * q, w * .5, w * .3); g.addColorStop(0, 'rgba(0,0,0,.8)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, w); } }); blobT.hasAlpha = true; blobT.wrapU = blobT.wrapV = 0;
    const blobM = new B.StandardMaterial('vc_blob', scene); blobM.diffuseTexture = blobT; blobM.useAlphaFromDiffuseTexture = true; blobM.disableLighting = true; blobM.emissiveColor = B.Color3.Black(); blobM.zOffset = -2; blobM.fogEnabled = false;
    chars.forEach(c => { const g = B.MeshBuilder.CreateGround('blob', { width: 1.0, height: .8 }, scene); g.material = blobM; g.parent = c.pod.root; g.position.y = .003; g.isPickable = false; });

    let sg = null; if (Q.shadow) {
      sg = new B.ShadowGenerator(Q.shadow, key); sg.usePercentageCloserFiltering = true; sg.filteringQuality = B.ShadowGenerator.QUALITY_MEDIUM; sg.bias = .0012; sg.normalBias = .012;
      chars.forEach(c => c.src.meshes.forEach(m => { if (!/Eyelash|Eyebrow|details|lens/.test(m.vcPart || '')) sg.addShadowCaster(m, false); })); pods.forEach(q => q.ms.forEach(m => { sg.addShadowCaster(m, false); }));
      [world.hall.floor, world.stage.deck, world.stage.steel].filter(Boolean).forEach(m => { m.receiveShadows = true; }); pods.forEach(q => q.ms.forEach(m => { m.receiveShadows = true; })); chars.forEach(c => c.src.meshes.forEach(m => { m.receiveShadows = true; }));
    }
    const ip = scene.imageProcessingConfiguration; ip.toneMappingEnabled = true; ip.toneMappingType = B.ImageProcessingConfiguration.TONEMAPPING_ACES; ip.exposure = 1.7; ip.contrast = 1.12; ip.vignetteEnabled = true; ip.vignetteWeight = 1.4; ip.vignetteColor = new B.Color4(0, 0, 0, 0); ip.vignetteBlendMode = B.ImageProcessingConfiguration.VIGNETTEMODE_MULTIPLY;
    let pipe = null; if (Q.post) { pipe = new B.DefaultRenderingPipeline('vcPost', true, scene, [cam]); pipe.samples = 4; pipe.bloomEnabled = true; pipe.bloomThreshold = .85; pipe.bloomWeight = .32; pipe.bloomKernel = 72; pipe.bloomScale = .5; pipe.imageProcessingEnabled = true; }
    ip.applyByPostProcess = !!pipe;

    // ---- Kamera: Einstellungen als Fahrten, fit = halbe Breite in m, die im Bild bleiben muss ----
    const W = plan[1], wy = DECK + W.h, spanX = Math.max(...Object.values(plan).map(q => Math.abs(q.x) + q.r));
    const shots = [{ at: 0, d: tl.introEnd, a: [V(-5.4, 1.85, -14.2), V(-.6, 3.5, 1), .74], b: [V(1.2, 3.5, -12.0), V(0, 3.75, 1), .74], e: T.ease.inOutSine, fit: 5 }];
    for (let r = n; r >= 2; r--) { const q = plan[r], v = tl.reveals[r], y = DECK + q.h, s = q.x < 0 ? 1 : -1, big = r <= 3; shots.push({ at: v.at, d: v.dur, a: [V(q.x + s * (big ? 1.5 : 1.0), y + .75, q.z - (big ? 5.0 : 4.6)), V(q.x + s * -.25, y + 1.0, q.z), .52], b: [V(q.x + s * (big ? .75 : .55), y + .95, q.z - (big ? 4.4 : 4.2)), V(q.x + s * -.25, y + 1.04, q.z), .52], e: T.ease.out, fit: 1.05, blend: r < n && r > 3 ? .3 : 0 }); }
    shots.push({ at: tl.blackout, d: tl.winner - tl.blackout, a: [V(W.x, 2.0, -9.6), V(W.x, 3.3, 1), .6], b: [V(W.x, 1.95, -9.0), V(W.x, 3.3, 1), .6], e: T.ease.linear, fit: 3 });
    shots.push({ at: tl.winner, d: tl.crowd - tl.winner, a: [V(W.x + 1.5, wy + .35, W.z - 4.9), V(W.x + .5, wy + 1.12, W.z), .54], b: [V(W.x - .75, wy + .85, W.z - 3.75), V(W.x + .42, wy + 1.24, W.z), .54], e: T.ease.out, fit: 1.05 });
    shots.push({ at: tl.crowd, d: tl.over - tl.crowd, a: [V(2.3, 2.15, -3.1), V(.35, 1.5, -6.4), .6], b: [V(1.1, 2.05, -3.0), V(-.35, 1.5, -6.4), .6], e: T.ease.linear, fit: 1.2 });
    shots.push({ at: tl.over, d: tl.wide - tl.over, a: [V(W.x + 1.5, wy + 2.35, W.z + 2.7), V(W.x - .25, wy + .55, -4.6), .72], b: [V(W.x + .7, wy + 2.45, W.z + 2.85), V(W.x - .25, wy + .6, -4.6), .72], e: T.ease.linear, fit: 2 });
    shots.push({ at: tl.wide, d: tl.results - tl.wide, a: [V(5.2, 2.9, -10.6), V(0, 3.3, .6), .68], b: [V(2.4, 3.5, -12.0), V(0, 3.35, .6), .68], e: T.ease.out, fit: Math.max(4.2, spanX) });
    const side = -3.0; shots.push({ at: tl.results, d: tl.end - tl.results, a: [V(W.x - 1.2, 3.0, -9.0), V(W.x + side, 3.15, .6), .6], b: [V(W.x - 1.9, 3.1, -8.5), V(W.x + side, 3.15, .6), .6], e: T.ease.inOutSine, fit: 0, blend: .9 });
    shots.push({ at: tl.end, d: 1e9, loop: tt => { const s = Math.sin(tt * .16), c = Math.cos(tt * .13); return [V(W.x - 1.9 + s * .55, 3.1 + (1 - c) * .22, -8.5 - (1 - c) * .4), V(W.x + side, 3.15, .6), .6]; }, fit: 0 });
    const shotAt = (s, t) => { if (s.loop) return s.loop(calm ? 0 : t - s.at); const k = calm ? 1 : s.e(T.clamp((t - s.at) / s.d, 0, 1)); return [B.Vector3.Lerp(s.a[0], s.b[0], k), B.Vector3.Lerp(s.a[1], s.b[1], k), T.lerp(s.a[2], s.b[2], k)]; };
    function camera(t) {
      let i = 0; shots.forEach((s, j) => { if (t >= s.at) i = j; }); const s = shots[i]; let [p, q, f] = shotAt(s, t);
      if (s.blend && i && !calm) { const k = T.ease.inOut(T.clamp((t - s.at) / s.blend, 0, 1)); if (k < 1) { const o0 = shotAt(shots[i - 1], s.at); p = B.Vector3.Lerp(o0[0], p, k); q = B.Vector3.Lerp(o0[1], q, k); f = T.lerp(o0[2], f, k); } }
      const as = engine.getRenderWidth() / engine.getRenderHeight(); if (as < 1.05 && t >= tl.results) { q = V(W.x, 1.2, W.z); p = V(p.x * .3 + W.x * .7, 3.6, -10.5); f = .85; }     // hochkant: Tafel unten, Bühne oben
      else if (as < 1.7 && s.fit) { const d = B.Vector3.Distance(p, q), half = d * Math.tan(f / 2) * as; if (half < s.fit) { f = Math.min(1.25, 2 * Math.atan(s.fit / as / d)); } }
      cam.position.copyFrom(p); cam.setTarget(q); cam.fov = f; return i;
    }

    // ---- Licht als Funktion der Zeit ----
    const lit = {};       // Rang -> Zeitpunkt der Enthüllung
    for (const r in tl.reveals) lit[r] = tl.reveals[r].at;
    function lights(t, eye) {
      const up = T.span(t, 1.4, 2.0), black = T.span(t, tl.blackout, .22) * (1 - T.span(t, tl.winner, .08)), burst = t >= tl.winner ? Math.exp(-(t - tl.winner) * 2.6) : 0, party = T.span(t, tl.winner, .25) * (1 - T.span(t, tl.results - .3, 1.2)), rest = T.span(t, tl.results, 1.2), g = (1 - black * .94);
      key.intensity = (t >= tl.over && t < tl.wide ? .4 : 1) * g * (110 + 230 * T.span(t, tl.introEnd - .3, .5) + 170 * party) * up * (1 - .3 * rest); rim.intensity = (t >= tl.over && t < tl.wide ? .3 : 1) * g * (150 + 130 * party + 420 * burst) * up; fill.intensity = g * (.05 + .26 * up + .12 * party + .6 * burst);
      scene.environmentIntensity = g * (.2 + .75 * up + .25 * party); mats.ledWarm.albedoColor.copyFrom(mats.ledWarm.userBase).scaleInPlace(g * (.3 + 1.5 * up) + .05); mats.ledWhite.albedoColor.copyFrom(mats.ledWhite.userBase).scaleInPlace(g * (.1 + 1.6 * up + 1.4 * party)); mats.window.albedoColor.copyFrom(mats.window.userBase).scaleInPlace(.55 + .2 * up);
      const back = t >= tl.over && t < tl.wide ? .1 : 1; key.specular.set(back, back * .9, back * .77);      // Gegenschuss: Bühnenboden spiegelt sonst das Führungslicht in die Kamera
      const hero = t >= tl.winner && t < tl.crowd ? .62 : 1; led.wall.albedoColor.set(hero, hero, hero).scaleInPlace(Q.post ? .95 + .25 * party - .35 * rest : .8 - .25 * rest); led.fascia.albedoColor.set(1, 1, 1).scaleInPlace(g * up * 1.1 + .02);
      crowd.setLight(g * (.25 + .35 * up + .5 * party));
      pods.forEach(q => { const k = T.span(t, lit[q.p.rank], .35), w = q.p.rank === 1; q.core.albedoColor.set(1, .52, .18).scaleInPlace((.04 + .62 * k) * (w || !black ? 1 : .2)); if (w) B.Color3.LerpToRef(q.core.albedoColor, q.col.scale(1.05), .8 * k, q.core.albedoColor); q.dots.albedoColor.set(1, .8, .55).scaleInPlace(.1 + 1.4 * k); q.badge.albedoColor.set(1, 1, 1).scaleInPlace(.06 + 1.2 * k); });
      chars.forEach(c => { const k = T.span(t, lit[c.p.rank], .25), d = c.p.rank === 1 ? 1 : 1 - .55 * T.span(t, tl.blackout, .2) * (1 - T.span(t, tl.crowd, .6)), v = (.07 + .93 * k) * d; if (c.v === v) return; c.v = v; c.mats.forEach(m => { m.directIntensity = v * (c.src.light || 1); m.environmentIntensity = .06 + .8 * v * Math.min(1, .3 + .7 * (c.src.light || 1)); if (m.vcNeon) m.emissiveColor.copyFrom(m.vcE).scaleInPlace(.1 + 1.1 * v); }); });
      // Moving Heads
      let cur = 0; for (let r = n; r >= 2; r--) if (t >= lit[r]) cur = r; const tgt = r => V(plan[r].x, DECK + plan[r].h + 1, plan[r].z), tm = calm ? 0 : t;
      heads.update(tm, headList.map((h, i) => {
        const s = h.i % 2 ? 1 : -1, sweep = V(Math.sin(tm * .55 + h.i * 1.1) * .55, h.up > 0 ? -1 : 1, Math.cos(tm * .43 + h.i * .8) * .4 + (h.g === 'front' ? .55 : h.g === 'floor' ? -.18 : -.1)); let dir = sweep, k = up * .3, col = h.g === 'halo' ? WARM : h.g === 'floor' ? COOL : WHITE, wide = .75, len = 9.5;
        if (t >= tl.introEnd && t < tl.blackout && cur) { const a = tgt(cur).subtract(h.p), q = T.span(t, lit[cur] - .02, .3); if (h.g !== 'floor') { const f = T.clamp(q, 0, 1), pr = cur < n ? tgt(cur + 1).subtract(h.p) : sweep.scale(a.length()); dir = B.Vector3.Lerp(pr, a, f); k = (h.i % 3 === 0 || h.g === 'front' && h.i % 2 === 0) ? .85 : .1; wide = .62; len = a.length() + 1; } else k = .07; }
        if (black > .01) { k *= 1 - black; if (h.g === 'halo' && h.i % 4 === 0) { dir = tgt(1).subtract(h.p); k = Math.max(k, .12 * black); } }
        if (t >= tl.winner) { const fan = V(s * (.35 + .45 * Math.abs(Math.sin(tm * 1.1 + h.i * .7))), h.up > 0 ? -.8 : 1, h.g === 'halo' ? -.75 : h.g === 'front' ? -.7 * Math.cos(tm * .8 + h.i) : -.45), w = tgt(1).subtract(h.p), pin = h.g === 'halo' && h.i % 2 === 0 || h.g === 'front' && (h.i === 2 || h.i === 3); dir = pin ? w : fan; const beat = calm ? .7 : .55 + .45 * Math.pow(.5 + .5 * Math.cos(t * PI * 2.2 + h.i * .9), 2); k = (pin ? .62 : .78 * beat) * party + burst * .6 + rest * (pin ? .3 : .13); col = pin ? WHITE : h.g === 'floor' ? [wc.r + .12, wc.g + .12, wc.b + .12] : WARM; wide = pin ? .6 : .8; len = pin ? w.length() + .8 : 11; if (rest > 0) dir = pin ? w : B.Vector3.Lerp(fan, sweep, rest); }
        return { dir, color: col, k: Math.min(1.3, k), wide, len };
      }), eye);
      if (conf) conf.update(t - tl.winner, eye); if (sparks) sparks.update(t, T.span(t, tl.winner, .15) * (1 - T.span(t, tl.crowd - .5, .5)) + T.span(t, tl.wide, .15) * (1 - T.span(t, tl.wide + 1.3, .5)), eye);
    }

    // ---- Figurenregie ----
    function actors(t) {
      pods.forEach(q => { const k = calm ? (t >= lit[q.p.rank] - .4 ? 1 : 0) : T.span(t, lit[q.p.rank] - .35, q.p.rank === 1 ? .8 : .6, T.ease.outBack); q.y = .05 + (q.L.h - .05) * k; q.root.position.y = DECK + q.y; q.spin.rotation.y = calm ? 0 : -Math.max(0, t - lit[q.p.rank]) * (q.p.rank === 1 ? .9 : .5); });
      chars.forEach(c => {
        const L = c.pod.L, r = c.p.rank, at = lit[r] + .15, tt = t + c.ph, w = r === 1, d = L.x - W.x; c.rig.root.position.set(L.x, DECK + c.pod.y, L.z - .02); const face = PI + Math.atan2(L.x, 13) * .9; let turn = 0;
        const st = { a: { clip: 'Idle', sec: tt }, b: null, k: 0, arms: [], nod: 0, jaw: 0 };
        if (w) {
          const k = T.span(t, tl.winner + .05, .35), cool = T.span(t, tl.results + .5, 1.2), s2 = T.span(t, tl.over - .2, .4); st.b = { clip: 'Dance', sec: t - tl.winner }; st.k = .8 * k * (1 - .55 * cool); st.nod = -.2 * k * (1 - cool); st.jaw = (.32 * k * (1 - cool)) * (.7 + .3 * Math.sin(t * 5));
          const swap = k * (1 - s2); st.arms.push({ fn: c.style[0], t: t - tl.winner, w: swap }, { fn: 'vup', t: t - tl.winner, w: k * s2 * (1 - T.span(t, tl.results, .6)) }, { fn: 'wide', t: t - tl.winner, w: T.span(t, tl.results + .1, .8) * (1 - T.span(t, tl.end - 2.2, 1)) * .9 });
          st.lift = k > .9 && t < tl.crowd ? Math.max(0, Math.sin((t - tl.winner - .35) * PI * 2.2)) * .13 * (1 - T.span(t, tl.crowd - .9, .5)) : 0;
          if (t > tl.end) st.b = { clip: 'Idle', sec: tt }, st.k = 1;
        } else {
          const e = lit[r] + tl.reveals[r].dur, k = T.span(t, at, .3) * (1 - T.span(t, Math.max(e + .3, at + 1.5), .5)); st.b = { clip: 'Dance', sec: t - at }; st.k = .5 * k; st.arms.push({ fn: c.style[1], t: t - at, w: k }); st.jaw = .16 * k; st.nod = -.08 * k;
          const c0 = tl.winner + .25 + c.ph * .12, cl = T.span(t, c0, .4) * (1 - T.span(t, tl.results + 1.4 + c.ph * .3, .6)); st.arms.push({ fn: 'clap', t: t - c0 + c.ph, w: cl }); st.jaw += .12 * cl; const to = T.span(t, tl.blackout + .1, .5) * (1 - T.span(t, tl.results + 1.5, .9)); turn = Math.sign(d) * .5 * to; st.look = Math.sign(d) * .5 * to;       // Unterlegene wenden sich dem Sieger zu und klatschen
        }
        c.rig.root.rotation.y = face + turn; c.rig.pose(st);
      });
    }
    const excite = [{ at: tl.introEnd - 1.6, dur: 1.4, spread: .7, share: .5 }]; for (let r = n; r >= 2; r--) if (r <= 3) excite.push({ at: lit[r] + .1, dur: 1.3, spread: .3, share: .65 }); excite.push({ at: tl.winner - .05, dur: tl.results - tl.winner + 1.2, spread: .35, share: 1 });

    const ui = G.VCUi.create(host, vm, tl, { skip: () => api.skip(), next: () => { cue('next'); if (o.onNext) o.onNext(); }, exit: () => { if (o.onExit) o.onExit(); }, hasExit: !!o.onExit, results: () => { api.seek(tl.results); api.play(); } }); host.querySelector('.vc-rows').style.setProperty('--count', n); host.querySelector('.vc-board').style.setProperty('--rs', n <= 3 ? 1.35 : n === 4 ? 1.22 : 1);
    let time = 0, playing = false, last = 0, lastCue = -1, disposed = false; const CUES = [['open', tl.open]].concat(Object.keys(tl.reveals).map(r => ['place-' + r, tl.reveals[r].at]), [['blackout', tl.blackout], ['winner', tl.winner], ['results', tl.results], ['end', tl.end]]).sort((a, b) => a[1] - b[1]);
    function cue(name) { if (o.onCue) o.onCue(name, time); }
    function frame() { camera(time); actors(time); lights(time, cam.position); crowd.update(calm ? 0 : time, excite); led.draw(calm ? Math.floor(time) : time); ui.update(time, !playing); }
    function render() { if (disposed) return; frame(); scene.render(); }
    const loop = () => { if (!playing) return; const now = performance.now(), dt = Math.min(.1, (now - last) / 1000); last = now; const p = time; time += dt; CUES.forEach(c => { if (c[1] > p && c[1] <= time) cue(c[0]); }); render(); };
    const onKey = e => { if (/^(Escape|s|S)$/.test(e.key)) { e.preventDefault(); api.skip(); } else if ((e.key === ' ' || e.key === 'ArrowRight' || e.key === 'Enter') && time < tl.end) { if (e.target && e.target.tagName === 'BUTTON' && e.key !== 'ArrowRight') return; e.preventDefault(); api.nextChapter(); } }, onTap = () => { if (time < tl.end) api.nextChapter(); }, onSize = () => { engine.resize(); if (!playing) render(); };
    const api = {
      timeline: tl, viewModel: vm, scene, engine, camera: cam, tier: tierName, facts, chars, pods, plan, marks: mark, ui,
      get time() { return time; }, get playing() { return playing; },
      play() { if (playing || disposed) return; playing = true; last = performance.now(); engine.runRenderLoop(loop); }, pause() { playing = false; engine.stopRenderLoop(loop); },
      seek(t) { time = Math.max(0, t); render(); }, skip() { if (time < tl.end) { time = tl.settled; cue('skip'); render(); } },     // direkt in den Endscreen
      nextChapter() { const c = T.nextChapter(tl, time); if (c) { time = c.id === 'end' ? tl.end : c.at; cue(c.id); render(); } },
      stats() { const a = scene.getActiveMeshes(); let tri = 0; for (let i = 0; i < a.length; i++) { const m = a.data[i]; tri += m.getTotalIndices() / 3 * (m.hasThinInstances ? m.thinInstanceCount : 1); } return { activeMeshes: a.length, triangles: Math.round(tri), meshes: scene.meshes.length, materials: scene.materials.length, textures: scene.textures.length, lights: scene.lights.length }; },
      dispose() { if (disposed) return; api.pause(); disposed = true; G.removeEventListener('keydown', onKey); G.removeEventListener('resize', onSize); ui.dispose(); scene.dispose(); engine.dispose(); canvas.remove(); host.classList.remove('vc-host'); },
    };
    G.addEventListener('keydown', onKey); G.addEventListener('resize', onSize); canvas.addEventListener('pointerup', onTap);
    frame(); await scene.whenReadyAsync(); mark.ready = performance.now() - t00; render(); return api;
  }
  G.VictoryCeremony = { create, TIER, version: '1.0.0' };
})(typeof self !== 'undefined' ? self : this);
