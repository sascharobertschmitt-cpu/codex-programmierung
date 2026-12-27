/* AFTERHOURS Siegerzeremonie — Publikum: dieselben Modelle wie die Figuren (echte Gesichter), Animation in Texturen gebacken,
 * Thin Instances. Kosten: Draw Calls je Modellmaterial, unabhängig von der Personenzahl. */
(function (G) {
  'use strict';
  const B = G.BABYLON, C = G.VCChars, T = G.VCTimeline, PI = Math.PI;
  const IDLE = 75, TR = 12, LOOP = 60, LEN = IDLE + TR + LOOP;         // 30 Bilder/s
  const FILES = ['raver_m', 'diva_f', 'brute_m', 'lean_f'], CHEER = [['pump', 'vup'], ['vup', 'clap'], ['pump', 'clap'], ['double', 'vup']];
  function spots(n, seed) { // Reihen hinter dem Absperrgitter, Mitte vorn am dichtesten
    const r = G.VCMaterials.rng(seed), out = []; let row = 0; while (out.length < n) { const cnt = 11 + row, z = -5.65 - row * .8 - row * row * .13; for (let i = 0; i < cnt && out.length < n; i++) { const x = (i - (cnt - 1) / 2) * .98 + (r() - .5) * .42; out.push({ x, z: z - r() * .35, yaw: -Math.atan2(x, 9) * .6 + (r() - .5) * .22, s: .95 + r() * .1, d: r(), f: r(), tint: Math.floor(r() * C.NPC.length) }); } row++; } return out;
  }
  async function create(scene, paths, tier, count) {
    const all = spots(count, 21), groups = [];
    const rr = G.VCMaterials.rng(4);     // Nachbarn nie dieselbe Figur in derselben Variante, Statur 'brute' selten
    all.forEach((s, i) => { let best = null; for (let k = 0; k < 14; k++) { const m = [0, 1, 3, 0, 1, 3, 2][Math.floor(rr() * 7)], v = rr() < .5 ? 0 : 1; let d = 9; for (let j = 0; j < i; j++) if (all[j].model === m) d = Math.min(d, Math.hypot(all[j].x - s.x, all[j].z - s.z) + (all[j].v === v ? 0 : .5)); if (!best || d > best.d) best = { d, m, v }; } s.model = best.m; s.v = best.v; });
    for (let mi = 0; mi < 4; mi++) {            // je Modell ein Satz Draw Calls; beide Jubelvarianten liegen hintereinander in derselben Textur
      const list = all.filter(s => s.model === mi).sort((a, b) => a.v - b.v || b.z - a.z), beards = tier === 'high' ? Math.min(3, list.filter(s => s.v === 0).length) : 0;    // Bart nur bei wenigen vorne if (!list.length) continue;
      const ct = await C.container(scene, paths.avatars + FILES[mi] + '.' + (tier === 'high' ? 'mobile' : 'mobile.lite') + '.glb'), tint = {}; ['Tank top', 'Lace top', 'Oversized tee|Tee rib', 'Techwear jacket'].forEach(k => { tint[k] = '#ffffff'; }); tint.Hair = '#ffffff';
      const src = await C.instantiate(ct, 'npc', tint, '#241d14'), rig = new C.Rig(src), mesh0 = src.meshes.find(m => m.skeleton), sk = mesh0.skeleton; let data = null;
      for (let v = 0; v < 2; v++) for (let f = 0; f < LEN; f++) {
        const k = f < IDLE ? 0 : f < IDLE + TR ? T.ease.inOut((f - IDLE + 1) / TR) : 1, sec = (f < IDLE ? f : 0) / 30, ls = (f < IDLE + TR ? 0 : f - IDLE - TR) / 30;
        rig.pose({ a: { clip: 'Idle', sec }, b: { clip: 'Dance', sec: ls }, k: k * .55, arms: [{ fn: CHEER[mi][v], t: ls, w: k }], nod: -.12 - .1 * k, jaw: .28 * k });
        src.nodes.Hips.computeWorldMatrix(true); src.nodes.Hips.getDescendants().forEach(n => n.computeWorldMatrix && n.computeWorldMatrix(true)); sk.prepare(true);
        const m = sk.getTransformMatrices(mesh0); if (!data) data = new Float32Array(m.length * LEN * 2); data.set(m, (v * LEN + f) * m.length);
      }
      const tex = new B.VertexAnimationBaker(scene, sk).textureFromBakedVertexData(data), man = new B.BakedVertexAnimationManager(scene); man.texture = tex;
      const n = list.length, mats = new Float32Array(n * 16), set = new Float32Array(n * 4), cloth = new Float32Array(n * 4), pants = new Float32Array(n * 4), hair = new Float32Array(n * 4);
      const world = src.root.computeWorldMatrix(true).clone(), inv = B.Matrix.Invert(world);
      list.forEach((s, i) => { const D = B.Matrix.Compose(new B.Vector3(s.s, s.s, s.s), B.Quaternion.RotationYawPitchRoll(s.yaw, 0, 0), new B.Vector3(s.x, 0, s.z)); world.multiply(D).multiply(inv).copyToArray(mats, i * 16); const a = B.Color3.FromHexString(C.NPC[s.tint][0]).toLinearSpace(), h = B.Color3.FromHexString(C.NPC[s.tint][1]).toLinearSpace(); cloth.set([a.r, a.g, a.b, 1], i * 4); const pk = [[1, 1, 1], [.4, .42, .46], [.75, .62, .5], [.22, .23, .26]][s.tint % 4]; pants.set([...pk, 1], i * 4); hair.set([h.r, h.g, h.b, 1], i * 4); });
      const ms = src.meshes.filter(m => m.getTotalVertices() > 0);
      ms.forEach(m => {
        if (/^Beard$/.test(m.vcPart) && !beards) { m.setEnabled(false); return; }
        if (/Teeth|Tongue|Eyelashes|topstitch|Gold chains|Pearls|Straps|^Neon/.test(m.vcPart) && !(tier === 'high' && /Eyelashes/.test(m.vcPart))) { m.setEnabled(false); return; }
        m.bakedVertexAnimationManager = man; m.alwaysSelectAsActiveMesh = true; m.isPickable = false; m.thinInstanceSetBuffer('matrix', mats, 16, true); m.thinInstanceSetBuffer('bakedVertexAnimationSettingsInstanced', set, 4, false);
        if (/Tank|Lace|tee|Tee|jacket/.test(m.vcPart)) m.thinInstanceSetBuffer('color', cloth, 4, true); else if (/jeans|Jeans/.test(m.vcPart)) m.thinInstanceSetBuffer('color', pants, 4, true); else if (/^Hair$/.test(m.vcPart)) m.thinInstanceSetBuffer('color', hair, 4, true);
        m.material.environmentIntensity = .55; if (/^Beard$/.test(m.vcPart)) m.thinInstanceCount = beards;
      });
      groups.push({ list, set, ms: ms.filter(m => m.isEnabled()), man });
    }
    /** excite: [{at, dur}] Zeitfenster mit Jubel */
    function update(t, excite) {
      for (const g of groups) { g.man.time = 0; g.list.forEach((s, i) => {
        let on = null; for (const e of excite) { const a = e.at + s.d * e.spread, b = e.at + e.dur + s.f * .9; if (t >= a && t < b && s.f <= e.share) on = [a, b]; }
        const t30 = t * 30; let fr = (t30 + s.f * IDLE) % IDLE; if (on) { const q = (t - on[0]) * 30, z = (on[1] - t) * 30; fr = q < TR ? IDLE + q : z < TR ? IDLE + z : IDLE + TR + ((t - on[0]) * 30 - TR + Math.floor(s.d * 6)) % LOOP; }
        fr = Math.max(0, Math.min(LEN - 1, Math.floor(fr))) + s.v * LEN; g.set[i * 4] = fr; g.set[i * 4 + 1] = fr; g.set[i * 4 + 2] = 0; g.set[i * 4 + 3] = 0; });
        g.ms.forEach(m => m.thinInstanceBufferUpdated('bakedVertexAnimationSettingsInstanced')); }
    }
    return { update, groups, count, setLight(k) { groups.forEach(g => g.ms.forEach(m => { m.material.directIntensity = k; m.material.environmentIntensity = .2 + .45 * k; })); } };
  }
  G.VCCrowd = { create };
})(typeof self !== 'undefined' ? self : this);
