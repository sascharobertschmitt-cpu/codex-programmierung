/* AFTERHOURS lab — performance switches (lab only, no game-state impact). ?opt=freeze enables; OPT.set(name,bool) toggles at runtime.
   freeze: world matrices of meshes under the static "world" root that do not move are frozen (skips per-frame matrix/bounding recompute). */
(function (G) {
  'use strict';
  const B = G.BABYLON, P = G.PHASES, O = G.OPT = { on: new Set(), frozen: [], info: {} };
  const q = new URLSearchParams(location.search), want = (q.get('opt') || '').split(',').filter(Boolean);
  function worldRoot(m) { let r = m; while (r.parent) r = r.parent; return r; }
  function freezeStatic() {
    const sc = G.APP.scene, cand = sc.meshes.filter(m => !m.skeleton && !m.isFrozen && worldRoot(m).name === 'world' && !(m.getClassName && m.getClassName() === 'InstancedMesh' && false));
    const animated = new Set(); sc.animatables.forEach(a => { const t = a.target; if (t) animated.add(t); });
    sc.animationGroups.forEach(g => g.targetedAnimations.forEach(ta => animated.add(ta.target)));
    const s0 = new Map(); cand.forEach(m => s0.set(m, m.computeWorldMatrix(true).m.slice()));
    return new Promise(res => setTimeout(() => {
      let n = 0, skipped = 0;
      for (const m of cand) { const a = s0.get(m), b = m.computeWorldMatrix(true).m; let same = !animated.has(m); for (let i = 0; same && i < 16; i++) if (Math.abs(a[i] - b[i]) > 1e-6) same = false; if (!same) { skipped++; continue; } m.freezeWorldMatrix(); m.doNotSyncBoundingInfo = true; O.frozen.push(m); n++; }
      O.info.freeze = { frozen: n, movingSkipped: skipped }; res(O.info.freeze);
    }, 1200));
  }
  function unfreeze() { for (const m of O.frozen) { m.unfreezeWorldMatrix(); m.doNotSyncBoundingInfo = false; } O.frozen = []; }
  /* shadowcull: unlit/transparent/additive meshes (light cones, glow cards, pools) and flat decals are removed from the moon shadow caster list.
     They cannot visibly shadow anything; avatars, buildings, props, trees, fences all stay. Reversible. */
  O.culled = [];
  function shadowCull(on) {
    const sc = G.APP.scene, l = sc.lights.find(x => x.name === 'moon'), sg = l && l.getShadowGenerator(); if (!sg) return { culled: 0 };
    const rl = sg.getShadowMap().renderList;
    if (on) {
      for (const m of rl.slice()) { const mat = m.material, bb = m.getBoundingInfo().boundingBox.extendSizeWorld, tr = mat && (mat.alpha < 1 || mat.alphaMode === 1 || mat.transparencyMode > 0 || mat.disableLighting), flat = bb.y * 2 < .08 && Math.max(bb.x, bb.z) * 2 > .5;
        if (!m.skeleton && (tr || flat)) { rl.splice(rl.indexOf(m), 1); O.culled.push(m); } }
    } else { for (const m of O.culled) if (rl.indexOf(m) < 0) rl.push(m); O.culled = []; }
    return { culled: O.culled.length, remaining: rl.length };
  }
  O.set = async function (name, on) {
    if (name === 'shadowcull') { if (on && !O.on.has(name)) { O.on.add(name); O.info.shadowcull = shadowCull(true); } else if (!on && O.on.has(name)) { O.on.delete(name); O.info.shadowcull = shadowCull(false); } return O.info; }
    if (name === 'freeze') { if (on && !O.on.has(name)) { O.on.add(name); await freezeStatic(); } else if (!on && O.on.has(name)) { O.on.delete(name); unfreeze(); } }
    return O.info;
  };
  const iv = setInterval(() => { if (P && P.done) { clearInterval(iv); want.forEach(n => O.set(n, true)); } }, 200);
})(window);
