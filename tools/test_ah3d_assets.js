// Node tests: asset-slot manifest validation. Run: node tools/test_ah3d_assets.js
const assert = require('assert'); const A = require('../aal-you-ready/play/labs/js/ah3d-assets.js'); const fs = require('fs'); let n = 0;
const t = (name, fn) => { try { fn(); n++; console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
const ok = s => ({ schemaVersion: 1, slots: s });
t('shipped manifest is valid and empty (all procedural)', () => { const m = JSON.parse(fs.readFileSync(__dirname + '/../aal-you-ready/play/assets/manifest.json', 'utf8')); assert.deepStrictEqual(A.validateManifest(m), []); assert.strictEqual(Object.keys(m.slots).length, 0); });
t('fixture manifest valid', () => assert.deepStrictEqual(A.validateManifest(JSON.parse(fs.readFileSync(__dirname + '/../aal-you-ready/play/labs/fixtures/manifest.test.json', 'utf8'))), []));
t('rejects unknown slot, path traversal, absolute/remote urls, non-glb', () => { for (const u of ['../x.glb', '/etc/x.glb', 'https://e.com/x.glb', 'x.png', 'a b.glb']) assert(A.validateManifest(ok({ 'parcel.bar': { url: u } })).length, u); assert(A.validateManifest(ok({ 'nope.slot': { url: 'a.glb' } })).length); });
t('rejects bad scale/offset/bounds/schema', () => { assert(A.validateManifest(ok({ 'parcel.bar': { url: 'a.glb', scale: 0 } })).length); assert(A.validateManifest(ok({ 'parcel.bar': { url: 'a.glb', offset: [1, 2] } })).length); assert(A.validateManifest(ok({ 'parcel.bar': { url: 'a.glb', bounds: { w: 1, d: 0, h: 1 } } })).length); assert(A.validateManifest({ schemaVersion: 2, slots: {} }).length); assert(A.validateManifest(null).length); });
t('accepts valid slot with transform + bounds', () => assert.deepStrictEqual(A.validateManifest(ok({ 'parcel.club': { url: 'world/club.glb', scale: 1, offset: [0, 0, 0], rot: [0, 0, 0], bounds: { w: 11, d: 14, h: 13 }, license: 'CC0' } })), []));
console.log(n + ' tests passed');
