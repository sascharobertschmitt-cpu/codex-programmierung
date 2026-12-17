// NullEngine test of the packed kit + hybrid Kesselhaus reference builders (Babylon 7.54.3, no WebGL). Needs: npm i --no-save babylonjs@7.54.3
// Run: NODE_PATH=<dir with babylonjs> node aal-you-ready/tools/visual/district-v2/test_reference.cjs
const fs = require('fs'), path = require('path'), assert = require('assert'); const B = require('babylonjs');
const root = path.resolve(__dirname, '../../../play/labs'), asset = p => path.join(root, 'assets/district-v3', p);
global.window = global; global.BABYLON = B; global.location = { search: '' };
global.fetch = async u => { const f = asset(u.split('district-v3/')[1]); return { json: async () => JSON.parse(fs.readFileSync(f)), arrayBuffer: async () => { const b = fs.readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); } }; };
['dv3-state', 'dv3-kit', 'dv3-venues', 'dv3-venues2', 'dv3-ref'].forEach(n => { const s = fs.readFileSync(path.join(root, 'js', n + '.js'), 'utf8'); (0, eval)(s); });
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
  console.log(JSON.stringify(rep)); console.log('reference tests passed');
})().catch(e => { console.error(e); process.exit(1); });
