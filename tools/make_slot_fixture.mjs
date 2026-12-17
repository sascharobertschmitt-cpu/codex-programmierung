// Generates a tiny placeholder GLB (grey box + emissive stripe) used ONLY to test the asset-slot swap. Run from tools/avatar (deps).
import { Document, NodeIO } from '@gltf-transform/core'; import { writeFileSync } from 'node:fs';
const doc = new Document(); const buf = doc.createBuffer(); const scene = doc.createScene();
function box(w, h, d, y, mat) { const hw = w / 2, hd = d / 2, P = [], I = [], N = []; const f = (n, v) => { const b = P.length / 3; v.forEach(p => P.push(...p)); for (let i = 0; i < 4; i++) N.push(...n); I.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  f([0, 0, -1], [[-hw, y, -hd], [-hw, y + h, -hd], [hw, y + h, -hd], [hw, y, -hd]]); f([0, 0, 1], [[hw, y, hd], [hw, y + h, hd], [-hw, y + h, hd], [-hw, y, hd]]); f([-1, 0, 0], [[-hw, y, hd], [-hw, y + h, hd], [-hw, y + h, -hd], [-hw, y, -hd]]); f([1, 0, 0], [[hw, y, -hd], [hw, y + h, -hd], [hw, y + h, hd], [hw, y, hd]]); f([0, 1, 0], [[-hw, y + h, -hd], [-hw, y + h, hd], [hw, y + h, hd], [hw, y + h, -hd]]);
  const pr = doc.createPrimitive().setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(P)).setBuffer(buf)).setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(N)).setBuffer(buf)).setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(I)).setBuffer(buf)).setMaterial(mat); return pr; }
const body = doc.createMaterial('SLOTTEST_body').setBaseColorFactor([0.35, 0.36, 0.4, 1]).setRoughnessFactor(0.7).setMetallicFactor(0.1);
const neon = doc.createMaterial('EMIT_stripe').setBaseColorFactor([0, 0, 0, 1]).setEmissiveFactor([0, 0.9, 1]);
// slot-local space: origin = parcel front-centre on the ground, footprint 10 x 12, front faces -Z (towards the street)
const mesh = doc.createMesh('slotTestBuilding').addPrimitive(box(10, 9, 12, 0, body)).addPrimitive(box(8, 0.3, 0.2, 5, neon));
const node = doc.createNode('slotTest').setMesh(mesh).setTranslation([0, 0, 7]); scene.addChild(node);
const io = new NodeIO(); writeFileSync(process.argv[2], Buffer.from(await io.writeBinary(doc)));
