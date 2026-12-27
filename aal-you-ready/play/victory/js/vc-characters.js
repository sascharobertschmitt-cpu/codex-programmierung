/* AFTERHOURS Siegerzeremonie — Figuren auf dem gemeinsamen Skelett (69 Knochen, Hips … RightToe_End).
 * Vertrag für Character Studio / Animation Studio: siehe INTEGRATION.md, "characterProvider". */
(function (G) {
  'use strict';
  const B = G.BABYLON, Q = B.Quaternion, V3 = B.Vector3, PI = Math.PI, V = (x, y, z) => new V3(x, y, z);
  const FPS = 60;

  /* ---- Testfiguren: 4 vorhandene synthetische GLBs, 8 Erscheinungen. KEINE finale Referenzqualität. ----
   * tint: Materialname (Regex) -> Farbe; ink = entsättigte Grundfarbe ersetzt die Textur */
  const LOOKS = {
    nova: { file: 'diva_f', tint: { 'Tank top': '#3a3d42', Hair: '#2a1712' } }, rico: { file: 'raver_m', tint: { 'Techwear jacket': '#6d5a41' } },
    mimi: { file: 'lean_f', tint: { 'Lace top': '#8d8577', Hair: '#a5531f' } }, bruno: { file: 'brute_m', tint: { 'Oversized tee|Tee rib': '#5a5d62' } },
    zed: { file: 'raver_m', tint: { 'Techwear jacket': '#9aa0a6', Hair: '#7a5a34', Beard: '#6b4a2a' } }, lotta: { file: 'diva_f', tint: { 'Tank top': '#a9502c', Hair: '#c9a063' } },
    kuro: { file: 'brute_m', tint: { 'Oversized tee|Tee rib': '#4b5640', 'Baggy jeans|Jeans legs': '#565a63', Beard: '#4a3524' } }, pepe: { file: 'lean_f', tint: { 'Lace top': '#474c55', Hair: '#2b211c' } },
  };
  const NPC = [['#565a60', '#1d1815'], ['#6d5a41', '#4a3222'], ['#8d8f90', '#2a211c'], ['#4b5640', '#7a5632'], ['#7c4632', '#171412'], ['#3b4450', '#b08a55'], ['#9c8f7c', '#33261d']];

  const TEX = ['albedoTexture', 'bumpTexture', 'metallicTexture', 'opacityTexture', 'emissiveTexture', 'ambientTexture', 'reflectanceTexture'];
  const cache = new WeakMap();
  function container(scene, url) { let m = cache.get(scene); if (!m) cache.set(scene, m = {}); return m[url] || (m[url] = B.SceneLoader.LoadAssetContainerAsync(url.replace(/[^/]*$/, ''), url.replace(/.*\//, ''), scene).then(c => { if (/mobile/.test(url)) c.meshes.forEach(m => { if (m.material && /^Beard$/.test(m.material.name)) thin(m, .45); }); return c; })); }
  /** Barthaare sind tausende einzelne Büschel: für die mobilen Stufen bleibt ein gleichmäßig verteilter Teil davon */
  function thin(mesh, keep) {
    const ix = mesh.getIndices(), n = mesh.getTotalVertices(), up = new Int32Array(n).map((_, i) => i), find = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
    for (let i = 0; i < ix.length; i += 3) { const a = find(ix[i]); up[find(ix[i + 1])] = a; up[find(ix[i + 2])] = a; }
    const id = new Map(), out = []; for (let i = 0; i < ix.length; i += 3) { const a = find(ix[i]); if (!id.has(a)) id.set(a, id.size); if ((id.get(a) * .618034) % 1 < keep) out.push(ix[i], ix[i + 1], ix[i + 2]); }
    mesh.metadata = Object.assign({}, mesh.metadata, { vcTufts: id.size }); mesh.setIndices(out);
  }

  /** Neutrale Tönung: Textur bleibt als Detail, Farbe kommt aus tint (Textur entsättigt über eigene Kopie wäre teurer) */
  function paint(mat, hex) { mat.albedoColor = B.Color3.FromHexString(hex).toLinearSpace(); }
  function dress(meshes, tint, accent) {
    meshes.forEach(m => {
      const mt = m.material; if (!mt) return; const n = mt.name.replace(/^Clone of |_vc$/g, '');
      m.vcPart = n; mt.maxSimultaneousLights = 3;
      if (/^Skin$/.test(n)) { mt.zOffset = 3; mt.zOffsetUnits = 6; mt.roughness = .52; }        // Haut hinter Kleidung: verhindert Durchstechen
      if (/^Shoes$/.test(n)) { mt.zOffset = 1.5; mt.zOffsetUnits = 3; }
      if (/Skin details/.test(n)) { mt.zOffset = -1; mt.zOffsetUnits = -2; }
      if (/^Neon/.test(n)) { mt.emissiveColor = B.Color3.FromHexString(accent).toLinearSpace(); mt.albedoColor = B.Color3.Black(); mt.vcNeon = true; }   // Leuchtringe = Spielerfarbe, nie fest Pink/Türkis
      if (/^Tongue$/.test(n)) m.setEnabled(false);
      for (const k in tint) if (new RegExp('^(' + k + ')$').test(n)) { if (/Tank|Lace|Hair|tee|Tee rib|jacket/.test(n) && mt.albedoTexture && !mt.vcGrey) { mt.albedoTexture = grey(mt.albedoTexture); mt.vcGrey = true; } paint(mt, tint[k]); }
    });
  }
  /* Farbige Basistexturen (grünes Top, rosa Spitze) in Graustufen: CPU-Kopie einmal je Textur */
  const greys = new WeakMap();
  function grey(tex) {
    const it = tex.getInternalTexture(); if (greys.has(it)) return greys.get(it);
    const s = tex.getBaseSize(), scene = tex.getScene(), out = new B.DynamicTexture(tex.name + '_g', { width: s.width, height: s.height }, scene, true); out.hasAlpha = tex.hasAlpha; out.vcReady = tex.readPixels().then(px => {
      const c = out.getContext(), im = c.createImageData(s.width, s.height), n = s.width * s.height; let sum = 0, cnt = 0;
      for (let i = 0; i < n; i++) if (px[i * 4 + 3] > 40) { sum += Math.max(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]); cnt++; } const g = 205 / Math.max(1, sum / Math.max(1, cnt));
      for (let i = 0; i < n; i++) { const v = Math.min(255, Math.max(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]) * Math.min(g, 6)); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = px[i * 4 + 3]; }
      c.putImageData(im, 0, 0); out.update(false);
    }); greys.set(it, out); return out;
  }

  /** Standard-Provider: {root, nodes, clips, meshes}. Ein Character Studio liefert dieselbe Struktur. */
  function testProvider(paths) {
    return {
      placeholder: true,
      async load({ scene, player, lod }) {
        const look = LOOKS[player.avatarId] || LOOKS.rico, c = await container(scene, paths.avatars + look.file + '.' + lod + '.glb');
        return Object.assign(await instantiate(c, player.id, look.tint, player.color), { light: { lean_f: .52, diva_f: 1.3, brute_m: .85, raver_m: 1.1 }[look.file] });      // Belichtungsausgleich nach Hautton
      },
    };
  }
  async function instantiate(c, id, tint, accent) {
    const tx = new Set(); c.meshes.forEach(m => m.material && TEX.forEach(t => { if (m.material[t]) tx.add(m.material[t]); })); await new Promise(r => B.BaseTexture.WhenAllReady([...tx], r));   // Größe erst nach dem Dekodieren bekannt
    const inst = c.instantiateModelsToScene(n => n, false, { doNotInstantiate: true }), root = inst.rootNodes[0], nodes = {}, clips = {};
    root.getDescendants().forEach(n => { nodes[n.name] = n; }); inst.animationGroups.forEach(g => { g.stop(); clips[g.name] = g; });
    const meshes = root.getChildMeshes(), own = new Map();
    // Materialien je Figur eigen (Licht, Tönung), Texturen geteilt: Material.clone würde sonst jede Textur erneut laden
    meshes.forEach(m => { const o = m.material; if (!o) return; if (!own.has(o)) { const k = o.clone(o.name); TEX.forEach(t => { if (k[t] && k[t] !== o[t]) { const d = k[t]; k[t] = o[t]; d.dispose(); } }); own.set(o, k); } m.material = own.get(o); });
    dress(meshes, tint, accent);
    await Promise.all(meshes.map(m => m.material && m.material.albedoTexture && m.material.albedoTexture.vcReady).filter(Boolean));
    return { root, nodes, clips, meshes, skeletons: inst.skeletons };
  }

  /* ---- Rig: Pose als reine Funktion der Zeit ---- */
  const BONES = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'Jaw', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'];
  class Rig {
    constructor(src) {
      this.src = src; this.nodes = src.nodes; const miss = BONES.filter(b => !src.nodes[b]); if (miss.length) throw new Error('Figur ohne gemeinsames Skelett, fehlend: ' + miss.join(', '));
      const hips = src.nodes.Hips; this.list = []; const walk = n => { if (n.getClassName() !== 'TransformNode') return; if (!n.rotationQuaternion) n.rotationQuaternion = Q.FromEulerVector(n.rotation); this.list.push(n); n.getChildren().forEach(walk); }; walk(hips);
      this.idx = {}; this.list.forEach((n, i) => { this.idx[n.name] = i; }); this.par = this.list.map(n => this.idx[n.parent.name] === undefined || n === hips ? -1 : this.idx[n.parent.name]);
      this.rq = this.list.map(n => n.rotationQuaternion.clone()); this.rp = this.list.map(n => n.position.clone());
      this.q = this.rq.map(q => q.clone()); this.g = this.rq.map(q => q.clone()); this.p = this.rp.map(p => p.clone()); this.hip = this.rp[0].clone();
      // Eltern über Hips (Armature) als starre Vortransformation
      this.pre = Q.Identity(); this.preS = 1; this.preP = V3.Zero(); for (let n = hips.parent; n && n !== src.root; n = n.parent) { const nq = n.rotationQuaternion || Q.FromEulerVector(n.rotation); this.pre = nq.multiply(this.pre); this.preP = rot(nq, this.preP).scale(n.scaling.x).add(n.position); this.preS *= n.scaling.x; }
      this.tr = {}; for (const k in src.clips) { const t = { len: 0, r: [], hp: null }; for (const a of src.clips[k].targetedAnimations) { const i = this.idx[a.target.name], pr = a.animation.targetProperty; if (i === undefined) continue; if (pr === 'rotationQuaternion') t.r[i] = keys(a.animation); if (pr === 'position' && i === 0) t.hp = keys(a.animation); t.len = Math.max(t.len, a.animation.getHighestFrame()); } this.tr[k] = t; }
      this.fk(); this.bind = ['LeftFoot', 'LeftToeBase', 'RightFoot', 'RightToeBase'].map(n => [this.idx[n], this.p[this.idx[n]].y]);
      this.w = [Q.Identity(), Q.Identity()];
    }
    fk() { for (let i = 0; i < this.list.length; i++) { const pa = this.par[i]; if (pa < 0) { this.pre.multiplyToRef(this.q[i], this.g[i]); this.p[i].copyFrom(rot(this.pre, this.hip).scaleInPlace(this.preS).addInPlace(this.preP)); } else { this.g[pa].multiplyToRef(this.q[i], this.g[i]); const o = rot(this.g[pa], this.rp[i]); this.p[i].copyFrom(o.scaleInPlace(this.preS).addInPlace(this.p[pa])); } } }
    sample(clip, sec, into) { const t = this.tr[clip] || this.tr.Idle, f = (sec * FPS % t.len + t.len) % t.len; for (let i = 0; i < this.list.length; i++) into.q[i].copyFrom(t.r[i] ? evalQ(t.r[i], f, into.tmp) : this.rq[i]); into.h.copyFrom(t.hp ? evalV(t.hp, f, into.tv) : this.rp[0]); }
    /** Weltrichtung eines Knochens setzen (Figurraum: +z Blickrichtung, +x linke Seite der Figur) */
    aim(name, child, dir, w) {
      const i = this.idx[name], c = this.idx[child], d = this.p[c].subtract(this.p[i]).normalize(), t = dir.clone().normalize(), q = arc(d, t), pa = this.par[i], gn = q.multiply(this.g[i]), loc = Q.Inverse(this.g[pa]).multiply(gn); Q.SlerpToRef(this.q[i], loc, w, this.q[i]); this.q[i].normalize(); this.fk();
    }
    turn(name, axis, ang) { const i = this.idx[name], q = Q.RotationAxis(axis, ang), pa = this.par[i], gn = q.multiply(this.g[i]); this.q[i].copyFrom(Q.Inverse(pa < 0 ? this.pre : this.g[pa]).multiply(gn)); }
    /** st: {a:{clip,sec}, b:{clip,sec}, k, arms:[{fn,t,w}], jaw, look, nod, ground} */
    pose(st) {
      const A = this.A || (this.A = buf(this)), Bf = this.B || (this.B = buf(this)); this.sample(st.a.clip, st.a.sec, A); if (st.b && st.k > 0) this.sample(st.b.clip, st.b.sec, Bf);
      const k = st.b ? st.k || 0 : 0; for (let i = 0; i < this.list.length; i++) k > 0 ? Q.SlerpToRef(A.q[i], Bf.q[i], k, this.q[i]) : this.q[i].copyFrom(A.q[i]); V3.LerpToRef(A.h, k > 0 ? Bf.h : A.h, k, this.hip);
      this.fk();
      if (st.lean) { this.turn('Spine', V(1, 0, 0), st.lean); this.fk(); }
      if (st.look) { this.turn('Neck', V(0, 1, 0), st.look * .5); this.fk(); this.turn('Head', V(0, 1, 0), st.look * .5); this.fk(); }
      if (st.nod) { this.turn('Head', V(1, 0, 0), st.nod); this.fk(); }
      (st.arms || []).forEach(o => { if (o.w > .001) { const d = STYLES[o.fn](o.t); for (const s of ['L', 'R']) { if (!d[s]) continue; const n = s === 'L' ? 'Left' : 'Right', m = s === 'L' ? 1 : -1, u = d[s]; this.aim(n + 'Arm', n + 'ForeArm', V(u[0][0] * m, u[0][1], u[0][2]), o.w); this.aim(n + 'ForeArm', n + 'Hand', V(u[1][0] * m, u[1][1], u[1][2]), o.w); const h = u[2] || u[1]; if (this.idx[n + 'HandMiddle1'] !== undefined) this.aim(n + 'Hand', n + 'HandMiddle1', V(h[0] * m, h[1], h[2]), o.w * .8); } } });
      if (st.jaw) this.turn('Jaw', V(1, 0, 0), st.jaw);
      // Bodenkontakt: tiefste Sohle exakt auf y=0 (außer st.lift, z. B. Sprung)
      let min = 1e9; for (const [i, y] of this.bind) min = Math.min(min, this.p[i].y - y); const dy = (st.lift || 0) - min; this.hip.addInPlace(rot(Q.Inverse(this.pre), V(0, dy, 0)).scaleInPlace(1 / this.preS));
      for (let i = 0; i < this.list.length; i++) this.list[i].rotationQuaternion.copyFrom(this.q[i]); this.list[0].position.copyFrom(this.hip);
    }
  }
  function buf(r) { return { q: r.rq.map(q => q.clone()), h: V3.Zero(), tmp: new Q(), tv: V3.Zero() }; }
  function rot(q, v) { const r = new V3(); v.rotateByQuaternionToRef(q, r); return r; }
  function arc(a, b) { const c = V3.Cross(a, b), d = V3.Dot(a, b); if (d < -.9999) return Q.RotationAxis(V(0, 0, 1), PI); return new Q(c.x, c.y, c.z, 1 + d).normalize(); }
  function keys(an) { const k = an.getKeys(); return { f: k.map(x => x.frame), v: k.map(x => x.value) }; }
  function seg(k, f) { let lo = 0, hi = k.f.length - 1; if (f <= k.f[0]) return [0, 0, 0]; if (f >= k.f[hi]) return [hi, hi, 0]; while (hi - lo > 1) { const m = lo + hi >> 1; k.f[m] <= f ? lo = m : hi = m; } return [lo, hi, (f - k.f[lo]) / (k.f[hi] - k.f[lo])]; }
  function evalQ(k, f, o) { const [a, b, w] = seg(k, f); Q.SlerpToRef(k.v[a], k.v[b], w, o); return o; }
  function evalV(k, f, o) { const [a, b, w] = seg(k, f); V3.LerpToRef(k.v[a], k.v[b], w, o); return o; }

  /* Jubelstile: Zielrichtungen für Ober-/Unterarm (x nach außen, y hoch, z nach vorn). Periode 2 s => nahtlos wiederholbar */
  const S = (t, f, p) => Math.sin((t * f + (p || 0)) * PI), P = (t, f) => .5 + .5 * Math.cos(t * f * PI);
  const STYLES = {
    pump: t => { const k = P(t, 2); return { R: [[.35, .35 + .6 * k, .35], [.02, 1, .28 - .15 * k]], L: [[.55, -.75, .1], [.1, -.35, .8]] }; },
    vup: t => { const k = P(t, 2); return { L: [[.62, .62 + .25 * k, .12], [.28, 1, .05]], R: [[.62, .62 + .25 * k, .12], [.28, 1, .05]] }; },
    bounce: t => { const k = P(t, 2); return { R: [[.5, .55, .5], [.12, .75 + .3 * k, .75 - .75 * k]], L: [[.55, -.7, .25], [-.1, .55, .7]] }; },   // Handfläche wippt auf dem Beat
    wide: t => { const k = P(t, 1), a = [[.8, -.28 + .14 * k, .2], [.62, .5 + .2 * k, .5], [.75, .55, .1]]; return { L: a, R: a }; },
    point: t => { const k = P(t, 1); return { R: [[.4, .2 + .2 * k, .9], [.3 - .4 * k, .3 + .2 * k, 1]], L: [[.5, -.8, -.05], [-.35, -.1, .75]] }; },
    double: t => { const a = P(t, 2), b = 1 - a; return { L: [[.42, .3 + .6 * a, .35], [.05, 1, .2]], R: [[.42, .3 + .6 * b, .35], [.05, 1, .2]] }; },
    clap: t => { const k = Math.pow(P(t, 4), 2); return { L: [[.42 - .12 * k, -.72, .55], [-.18 - .42 * k, .52, .8]], R: [[.42 - .12 * k, -.72, .55], [-.18 - .42 * k, .52, .8]] }; },
    salute: t => { const k = P(t, 1); return { R: [[.7, .35 + .1 * k, .35], [-.42 + .5 * k, .85, .1]], L: [[.4, -.9, 0], [.1, -.7, .5]] }; },
    rail: () => ({ L: [[.35, -.75, .4], [-.05, .02, .9]], R: [[.35, -.75, .4], [-.05, .02, .9]] }),
  };
  /* Individuelle Zuordnung: Sieger-Jubel, Reaktion bei Vorstellung, Grundtanz */
  const PERSONA = {
    nova: ['vup', 'salute'], rico: ['bounce', 'point'], mimi: ['double', 'vup'], bruno: ['pump', 'wide'], zed: ['wide', 'salute'], lotta: ['point', 'pump'], kuro: ['double', 'salute'], pepe: ['pump', 'point'],
  };

  G.VCChars = { LOOKS, NPC, testProvider, instantiate, container, Rig, STYLES, PERSONA, BONES };
})(typeof self !== 'undefined' ? self : this);
