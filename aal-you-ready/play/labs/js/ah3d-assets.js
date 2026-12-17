/* AFTERHOURS 3D — modular asset slots.
 * Every replaceable world element is a named SLOT. The procedural builder is the guaranteed fallback; a GLB listed in
 * assets/manifest.json replaces it WITHOUT touching rules, anchors, colliders or state. Contract: labs/ASSET_SLOTS.md. */
(function (G) {
  'use strict';
  const B = G.BABYLON, A = G.AH3D;
  const SLOT_IDS = ['parcel.plot', 'parcel.bar', 'parcel.club', 'parcel.club.equip1', 'parcel.club.equip2', 'parcel.club.equip3', 'prop.streetlight', 'prop.speaker_pa212', 'prop.speaker_sub118', 'prop.sofa', 'building.frontage.north', 'building.frontage.south'];
  // pure validation (also unit-tested in Node via tools/test_ah3d_assets.js)
  function validateManifest(m) {
    const errs = []; if (!m || typeof m !== 'object') return ['manifest must be an object']; if (m.schemaVersion !== 1) errs.push('schemaVersion must be 1');
    const slots = m.slots || {}; for (const id of Object.keys(slots)) {
      const s = slots[id]; if (!SLOT_IDS.includes(id)) errs.push('unknown slot ' + id);
      if (!s || typeof s.url !== 'string' || !/^[\w.-][\w./-]*\.glb$/.test(s.url) || s.url.includes('..')) errs.push(id + ': url must be a relative .glb path without ..');
      if (s && s.scale != null && !(s.scale > 0 && s.scale < 100)) errs.push(id + ': scale out of range');
      for (const k of ['offset', 'rot']) if (s && s[k] != null && !(Array.isArray(s[k]) && s[k].length === 3 && s[k].every(Number.isFinite))) errs.push(id + ': ' + k + ' must be [x,y,z]');
      if (s && s.bounds != null && !(['w', 'd', 'h'].every(k => s.bounds[k] > 0))) errs.push(id + ': bounds needs w,d,h > 0');
      if (s && s.license != null && typeof s.license !== 'string') errs.push(id + ': license must be a string');
    } return errs;
  }
  // Load one GLB into slot-local space: origin = slot anchor, +Y up, metres, front faces -Z. Returns {meshes, stats} or null.
  async function loadGlb(scene, baseUrl, slot, anchorPos, tag) {
    const res = await B.SceneLoader.ImportMeshAsync('', baseUrl, slot.url, scene);
    const root = new B.TransformNode('slot_' + tag, scene); root.position.copyFrom(anchorPos); res.meshes[0].parent = root;
    root.scaling.setAll(slot.scale || 1); if (slot.offset) root.position.addInPlace(new B.Vector3(...slot.offset)); if (slot.rot) root.rotation.set(...slot.rot);
    root.computeWorldMatrix(true); const bb = root.getHierarchyBoundingVectors(true), size = bb.max.subtract(bb.min);
    const warn = []; if (slot.bounds) { const t = 1.25; if (size.x > slot.bounds.w * t || size.z > slot.bounds.d * t || size.y > slot.bounds.h * t) warn.push('model exceeds slot bounds ' + size.x.toFixed(1) + 'x' + size.y.toFixed(1) + 'x' + size.z.toFixed(1)); }
    const meshes = res.meshes.filter(m => m.getTotalVertices && m.getTotalVertices() > 0); meshes.forEach(m => { m.isPickable = false; m.freezeWorldMatrix(); });
    res.animationGroups.forEach(g => g.stop());
    let tris = 0; meshes.forEach(m => tris += m.getTotalIndices() / 3);
    return { meshes, root, nodes: res.transformNodes, stats: { tris: Math.round(tris), size: [size.x, size.y, size.z].map(v => +v.toFixed(2)), warn } };
  }
  async function apply(world, manifest, baseUrl) {
    const report = { applied: [], fallback: [], errors: validateManifest(manifest) }; if (report.errors.length) return report;
    const P = world.parcels, map = { 'parcel.plot': [0, 'stage'], 'parcel.bar': [1, 'stage'], 'parcel.club': [2, 'stage'] };
    for (const [id, slot] of Object.entries(manifest.slots || {})) {
      try {
        if (map[id]) { for (const p of P) { const anchor = new B.Vector3(p.ox, 0.2, p.oz); const r = await loadGlb(world.scene, baseUrl, slot, anchor, id + '_' + p.id); p.replaceStage(map[id][0], r.meshes, r.root); report.applied.push({ slot: id, parcel: p.id, ...r.stats }); } }
        else if (/^parcel\.club\.equip(\d)$/.test(id)) { const lvl = +RegExp.$1; for (const p of P) { const r = await loadGlb(world.scene, baseUrl, slot, new B.Vector3(p.ox, 0.2, p.oz), id + '_' + p.id); p.replaceEquip(lvl, r.meshes, r.root); report.applied.push({ slot: id, parcel: p.id, ...r.stats }); } }
        else report.fallback.push({ slot: id, reason: 'slot has no live binding yet (procedural kept)' });
      } catch (e) { report.fallback.push({ slot: id, reason: String(e && e.message || e).slice(0, 120) }); }
    }
    return report;
  }
  async function fetchManifest(url) { try { const r = await fetch(url, { cache: 'no-cache' }); if (!r.ok) return null; return await r.json(); } catch (e) { return null; } }
  const api = { SLOT_IDS, validateManifest, apply, fetchManifest, loadGlb };
  if (typeof module === 'object' && module.exports) module.exports = api; else G.AH3D.Assets = api;
})(typeof window !== 'undefined' ? window : globalThis);
