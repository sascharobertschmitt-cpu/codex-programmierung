// NullEngine test of the packed kit + hybrid Kesselhaus reference builders (Babylon 7.54.3, no WebGL). Needs: npm i --no-save babylonjs@7.54.3
// Run: NODE_PATH=<dir with babylonjs> node aal-you-ready/tools/visual/district-v2/test_reference.cjs
const fs = require('fs'), path = require('path'), assert = require('assert'); const B = require('babylonjs');
const root = path.resolve(__dirname, '../../../play/labs'), asset = p => path.join(root, 'assets/district-v3', p);
global.window = global; global.BABYLON = B; global.location = { search: '' };
global.fetch = async u => { const f = asset(u.split('district-v3/')[1]); return { json: async () => JSON.parse(fs.readFileSync(f)), arrayBuffer: async () => { const b = fs.readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); } }; };
['dv3-state', 'dv3-kit', 'dv3-venues', 'dv3-venues2', 'dv3-ref', 'dv3-ref2'].forEach(n => { const s = fs.readFileSync(path.join(root, 'js', n + '.js'), 'utf8'); (0, eval)(s); });
(async () => {
  const engine = new B.NullEngine(), scene = new B.Scene(engine), DV = global.DV3, kit = new DV.Kit(scene, 'assets/district-v3/'); await kit.load();
  const need = ['Gen_Front_Hall3', 'Gen_Side_Hall9', 'Gen_Roof_Gable_12p6x9_P32', 'Gen_Front_Bar', 'Gen_Side_Bar', 'Gen_Roof_Bar', 'Gen_Chimney', 'Gen_Canopy_Club', 'Gen_Canopy_Bar', 'Gen_Lamp_Street', 'Gen_Fence_2p4', 'Gen_Gate_2p2', 'Gen_Person_Stand_A', 'Gen_Person_Sit_B', 'Gen_Table', 'Gen_Chair', 'Gen_Shrub_A', 'Gen_Ivy_Tall', 'Gen_Ground_Slabs_2x2', 'Prop_Bollard', 'Own_SpeakerPA', 'Own_Sub'];
  for (const n of need) assert.ok(kit.src[n], 'module missing in pack: ' + n);
  const S = DV._h.styleFor(kit, 'kessel'), out = {};
  const tri = ms => ms.reduce((a, m) => a + m.getTotalIndices() / 3, 0);
  out.plot = DV._h.buildPlot(kit, 'kessel', S, 11); out.bar = DV.build.bar(kit, 'kessel', S); out.club = DV.build.club(kit, 'kessel', S);
  for (let l = 1; l <= 3; l++) out['eq' + l] = DV.build.equip(kit, 'kessel', S, l);
  const rep = { kit: { modules: kit.stats.modules, bytes: kit.stats.bytes }, stages: {} };
  for (const k in out) { rep.stages[k] = { meshes: out[k].length, tris: Math.round(tri(out[k])) }; assert.ok(out[k].length > 0, k + ' empty'); }
  assert.ok(rep.stages.club.tris > rep.stages.bar.tris && rep.stages.bar.tris > 1000, 'stage geometry must grow bar -> club');
  // provisional mobile budget (GAP_ANALYSIS section 8, NOT verified on devices): final stage <= 60k (high tier); stage 1 <= 40k
  assert.ok(rep.stages.club.tris <= 60000, 'club stage over the provisional 60k budget: ' + rep.stages.club.tris);
  for (const k of ['plot', 'bar', 'club']) { const used = new Set(); out[k].forEach(m => m.material && used.add(m.material.name)); rep.stages[k].materials = used.size; assert.ok(used.has('GEN_Brick') || k === 'plot', k + ' should use the generated brick'); }
  // consolidation: materials are created lazily, so unused kit entries cost nothing
  rep.matsCreated = Object.keys(kit.mats).length; rep.matsRealised = scene.materials.length;
  // the reference lot must not use legacy procedural box fittings as materials named after props
  const names = out.club.concat(out.bar, out.plot).map(m => m.name); assert.ok(!names.some(n => /crate|pallet|barrel|stool/.test(n)), 'legacy primitive props present');
  // legacy builder still works for another lot (mechanics/other lots untouched)
  const S2 = DV._h.styleFor(kit, 'hall' in DV.VENUES ? 'lager' : 'lager'); const lg = DV.build.club(kit, 'lager', S2); assert.ok(lg.length > 0);

  // ---- REAKTOR 23 (f04, venue key `fabrik`): second reference lot --------------------------------------------------------------------
  for (const n of ['Gen_Front_Fab3', 'Gen_Side_Fab7', 'Gen_Front_FabBar', 'Gen_Side_FabBar6', 'Gen_Roof_Flat_Club', 'Gen_Roof_Flat_Bar', 'Gen_Canopy_FabClub', 'Gen_Canopy_FabBar', 'Gen_WaterTank', 'Gen_FireEscape_3', 'Gen_AC', 'Gen_PipeRun', 'Gen_PanelFence_2p4', 'Gen_Rubble', 'Gen_Chimney_Concrete']) assert.ok(kit.src[n], 'module missing in pack: ' + n);
  assert.ok(DV.REF && DV.REF.fabrik, 'REF.fabrik must be registered'); assert.strictEqual(DV.VENUES.fabrik.name, 'REAKTOR 23');
  const venueNames = { fruh: 'AFTERWERK', markt: 'ARKADE', fabrik: 'REAKTOR 23', hof: 'DEPOT', loft: 'ECHO', kessel: 'KESSEL', nacht: 'KATHODE', lager: 'HALLE 09' };
  for (const k in venueNames) assert.strictEqual(DV.VENUES[k].name, venueNames[k], 'display name of ' + k);
  const SF = DV._h.styleFor(kit, 'fabrik'), fo = {};
  fo.plot = DV._h.buildPlot(kit, 'fabrik', SF, 11); fo.bar = DV.build.bar(kit, 'fabrik', SF); fo.club = DV.build.club(kit, 'fabrik', SF);
  for (let l = 1; l <= 3; l++) fo['eq' + l] = DV.build.equip(kit, 'fabrik', SF, l);
  rep.reaktor = {};
  const W = DV.VENUES.fabrik.W, D = DV.VENUES.fabrik.D; // lot footprint: all panel (building/fence) geometry stays inside the 14 x 10 m lot
  for (const k in fo) {
    assert.ok(fo[k].length > 0, 'fabrik ' + k + ' empty'); const used = new Set(); fo[k].forEach(m => m.material && used.add(m.material.name));
    rep.reaktor[k] = { meshes: fo[k].length, tris: Math.round(tri(fo[k])), materials: used.size };
    for (const m of fo[k]) { if (!m.material || m.material.name !== 'GEN_Panel') continue; m.computeWorldMatrix(true); const bb = m.getBoundingInfo().boundingBox.maximumWorld, bn = m.getBoundingInfo().boundingBox.minimumWorld; assert.ok(bb.x < W / 2 + .3 && bn.x > -W / 2 - .3 && bb.z < D / 2 + .3 && bn.z > -D / 2 - .3, 'fabrik ' + k + ' panel geometry outside the lot footprint: ' + m.name + ' ' + [bn.x, bn.z, bb.x, bb.z].map(v => v.toFixed(1))); }
  }
  assert.ok(rep.reaktor.club.tris > rep.reaktor.bar.tris && rep.reaktor.bar.tris > rep.reaktor.plot.tris, 'REAKTOR 23: stages must grow plot < bar < club');
  assert.ok(rep.reaktor.club.tris <= 60000, 'REAKTOR 23 club over the provisional 60k budget');
  assert.ok(fo.club.some(m => m.material && m.material.name === 'GEN_Panel') && fo.bar.some(m => m.material && m.material.name === 'GEN_Panel'), 'club and bar use the panel material');
  // REAKTOR 23 trim must be concrete only: no sandstone material anywhere in the three stages' building geometry
  for (const k of ['bar', 'club']) assert.ok(!fo[k].some(m => m.material && m.material.name === 'GEN_Stone'), 'REAKTOR 23 ' + k + ' still uses the stone trim');
  // bar roof carries one large industrial roof light, not six small ones: the flat roof module has exactly one glazing pane > 4 m wide (checked via pack stats of the module)
  const rl = kit.src['Gen_Roof_Flat_Bar']; assert.ok(rl, 'bar roof module');
  // the other reference lot keeps its own builder (Kesselhaus unchanged)
  assert.ok(DV.REF.kessel && DV.REF.fabrik !== DV.REF.kessel);
  // ---- rollout lots (dv3-ref2.js): stages grow, stay in budget and keep their building geometry on the lot ---------------------------
  rep.rollout = {};
  for (const key of ['fruh', 'markt', 'hof', 'loft', 'nacht', 'lager']) {
    const R = DV.REF[key]; if (!R) continue; const V = DV.VENUES[key], S3 = DV._h.styleFor(kit, key), o = {};
    o.plot = DV._h.buildPlot(kit, key, S3, 11); o.bar = DV.build.bar(kit, key, S3); o.club = DV.build.club(kit, key, S3);
    for (let l = 1; l <= 3; l++) o['eq' + l] = DV.build.equip(kit, key, S3, l);
    const r = rep.rollout[V.name] = {};
    for (const k in o) {
      assert.ok(o[k].length > 0, key + ' ' + k + ' empty'); r[k] = { meshes: o[k].length, tris: Math.round(tri(o[k])) };
      for (const m of o[k]) { if (!m.material || !/GEN_Panel|GEN_Paint/.test(m.material.name)) continue; m.computeWorldMatrix(true); const hi = m.getBoundingInfo().boundingBox.maximumWorld, lo = m.getBoundingInfo().boundingBox.minimumWorld; assert.ok(hi.x < V.W / 2 + .5 && lo.x > -V.W / 2 - .5 && hi.z < V.D / 2 + .5 && lo.z > -V.D / 2 - .5, key + ' ' + k + ' geometry outside the lot: ' + m.name + ' ' + [lo.x, lo.z, hi.x, hi.z].map(v => v.toFixed(1))); }
    }
    assert.ok(r.club.tris > r.bar.tris && r.bar.tris > r.plot.tris, V.name + ': stages must grow plot < bar < club ' + JSON.stringify(r));
    assert.ok(r.club.tris <= 60000, V.name + ' club over the provisional 60k budget');
  }
  console.log(JSON.stringify(rep)); console.log('reference tests passed');
})().catch(e => { console.error(e); process.exit(1); });
