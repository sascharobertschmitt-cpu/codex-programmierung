#!/usr/bin/env node
// AFTERHOURS avatar post-processing (offline). Input: Ara 3D Gen GLBs (game rig, Mixamo bone names).
// Steps: keep a clip whitelist, retarget CC0 Quaternius UAL "Dance_Loop" onto the Ara rig (world-space delta),
// drop face morph targets, shrink textures (WebP), prune/dedup. Output: play/assets/avatars/*.glb + report JSON.
// Usage: node build_avatars.mjs <inDir> <ualGltf> <outDir>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, resample, weld, simplify } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { readdirSync, writeFileSync, mkdirSync, statSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const [inDir, ualPath, outDir] = process.argv.slice(2);
if (!inDir || !ualPath || !outDir) { console.error('usage: build_avatars.mjs <inDir> <ualGltf> <outDir>'); process.exit(2); }
mkdirSync(outDir, { recursive: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

// ---- quaternion helpers (x,y,z,w) ----
const qmul = (a, b) => [a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1], a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0], a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3], a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const qinv = a => [-a[0], -a[1], -a[2], a[3]];
const qnorm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
const qrot = (q, v) => { const p = qmul(qmul(q, [v[0], v[1], v[2], 0]), qinv(q)); return [p[0], p[1], p[2]]; };
function slerp(a, b, t) {
  let d = a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3]; if (d < 0) { b = b.map(x => -x); d = -d; }
  if (d > 0.9995) return qnorm(a.map((x, i) => x + (b[i] - x) * t));
  const th = Math.acos(d), s = Math.sin(th), wa = Math.sin((1 - t) * th) / s, wb = Math.sin(t * th) / s;
  return a.map((x, i) => x * wa + b[i] * wb);
}
const lerp3 = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);

const MAP = { 'DEF-hips': 'Hips', 'DEF-spine.001': 'Spine', 'DEF-spine.002': 'Spine1', 'DEF-spine.003': 'Spine2', 'DEF-neck': 'Neck', 'DEF-head': 'Head',
  'DEF-shoulder.L': 'LeftShoulder', 'DEF-upper_arm.L': 'LeftArm', 'DEF-forearm.L': 'LeftForeArm', 'DEF-hand.L': 'LeftHand',
  'DEF-shoulder.R': 'RightShoulder', 'DEF-upper_arm.R': 'RightArm', 'DEF-forearm.R': 'RightForeArm', 'DEF-hand.R': 'RightHand',
  'DEF-thigh.L': 'LeftUpLeg', 'DEF-shin.L': 'LeftLeg', 'DEF-foot.L': 'LeftFoot', 'DEF-toe.L': 'LeftToeBase',
  'DEF-thigh.R': 'RightUpLeg', 'DEF-shin.R': 'RightLeg', 'DEF-foot.R': 'RightFoot', 'DEF-toe.R': 'RightToeBase' };

// Limb bones use direction (swing) retargeting: the source's animated bone direction is applied absolutely, so differing
// rest poses (UAL T-pose vs Ara A-pose) do not make arms cross the chest. Twist is intentionally not transferred.
const DIRCHILD = { 'DEF-upper_arm.L': 'DEF-forearm.L', 'DEF-forearm.L': 'DEF-hand.L', 'DEF-thigh.L': 'DEF-shin.L', 'DEF-shin.L': 'DEF-foot.L', 'DEF-foot.L': 'DEF-toe.L',
  'DEF-upper_arm.R': 'DEF-forearm.R', 'DEF-forearm.R': 'DEF-hand.R', 'DEF-thigh.R': 'DEF-shin.R', 'DEF-shin.R': 'DEF-foot.R', 'DEF-foot.R': 'DEF-toe.R' };
function qBetween(a, b) {
  const na = Math.hypot(...a), nb = Math.hypot(...b); a = a.map(x => x / na); b = b.map(x => x / nb);
  const d = a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  if (d < -0.999999) { const ax = Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]; const c = [a[1]*ax[2]-a[2]*ax[1], a[2]*ax[0]-a[0]*ax[2], a[0]*ax[1]-a[1]*ax[0]]; return qnorm([...c, 0]); }
  return qnorm([a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0], 1 + d]);
}
function worldRest(node) { // world rotation + position of a node in rest pose
  const chain = []; for (let n = node; n; n = n.getParentNode?.() ?? null) chain.unshift(n);
  let q = [0, 0, 0, 1], p = [0, 0, 0];
  for (const n of chain) { const s = n.getScale(); const t = n.getTranslation(); const tp = qrot(q, [t[0]*s[0]*0+t[0], t[1], t[2]]); p = [p[0]+tp[0], p[1]+tp[1], p[2]+tp[2]]; q = qmul(q, n.getRotation()); }
  return { q, p };
}
function sampler(anim) { // node -> {rot(t), pos(t)} from an animation
  const out = new Map();
  for (const ch of anim.listChannels()) {
    const n = ch.getTargetNode(), path = ch.getTargetPath(), s = ch.getSampler();
    const times = s.getInput().getArray(), vals = s.getOutput().getArray(), interp = s.getInterpolation();
    const w = path === 'rotation' ? 4 : 3;
    const get = t => {
      let i = 0; if (t <= times[0]) i = 0; else if (t >= times[times.length-1]) i = times.length - 1; else { while (times[i+1] < t) i++; }
      const a = Array.from(vals.slice(i*w, i*w+w)); if (interp === 'STEP' || i >= times.length-1) return a;
      const b = Array.from(vals.slice((i+1)*w, (i+1)*w+w)); const f = (t - times[i]) / (times[i+1] - times[i]);
      return path === 'rotation' ? slerp(a, b, f) : lerp3(a, b, f);
    };
    const e = out.get(n) ?? {}; e[path] = get; out.set(n, e);
  }
  return out;
}
function worldAnim(node, smp, t, cache) { // world rotation + position at time t
  if (cache.has(node)) return cache.get(node);
  const parent = node.getParentNode?.() ?? null;
  const pw = parent ? worldAnim(parent, smp, t, cache) : { q: [0, 0, 0, 1], p: [0, 0, 0] };
  const e = smp.get(node) ?? {};
  const lq = e.rotation ? e.rotation(t) : node.getRotation(), lt = e.translation ? e.translation(t) : node.getTranslation();
  const tp = qrot(pw.q, lt);
  const w = { q: qmul(pw.q, lq), p: [pw.p[0]+tp[0], pw.p[1]+tp[1], pw.p[2]+tp[2]] };
  cache.set(node, w); return w;
}

const ualDoc = await io.read(ualPath);
const ualByName = new Map(ualDoc.getRoot().listNodes().map(n => [n.getName(), n]));
// Clips: Ara's own procedural emotes (MIT) are kept; ALL locomotion/action clips come from CC0 Quaternius UAL, so the
// CMU-mocap-derived Ara clips (separate terms) are dropped. Output clip names are stable game identifiers.
const KEEP = ['Cheer', 'Wave', 'Laugh'];
const UAL_CLIPS = { Idle: 'Idle_Loop', Walk: 'Walk_Loop', Run: 'Jog_Fwd_Loop', Dance: 'Dance_Loop', Punch: 'Punch_Jab', Hit_reaction: 'Hit_Chest', Sit_idle: 'Sitting_Idle_Loop', Talk: 'Idle_Talking_Loop', Interact: 'Interact' };

function retarget(doc, srcAnimName, newName) {
  const src = ualDoc.getRoot().listAnimations().find(a => a.getName() === srcAnimName);
  if (!src) throw Error('missing UAL clip ' + srcAnimName);
  const smp = sampler(src);
  const dur = Math.max(...src.listChannels().map(c => c.getSampler().getInput().getArray().at(-1)));
  const fps = 30, n = Math.round(dur * fps) + 1;
  const tn = new Map(doc.getRoot().listNodes().map(x => [x.getName(), x]));
  const restS = {}, restT = {};
  for (const [s, t] of Object.entries(MAP)) { restS[s] = worldRest(ualByName.get(s)); restT[t] = worldRest(tn.get(t)); }
  const hipsRestS = restS['DEF-hips'].p[1], hipsRestT = restT['Hips'].p[1];
  const scale = hipsRestT / hipsRestS;
  const times = Float32Array.from({ length: n }, (_, i) => Math.min(i / fps, dur));
  const tracks = {}; for (const t of Object.values(MAP)) tracks[t] = [];
  const hipPos = [];
  const order = Object.entries(MAP); // parents precede children in MAP
  for (let i = 0; i < n; i++) {
    const cache = new Map(), wt = {};
    for (const [s, t] of order) {
      const wa = worldAnim(ualByName.get(s), smp, times[i], cache);
      let delta = qmul(wa.q, qinv(restS[s].q));
      if (DIRCHILD[s]) {
        const cs = ualByName.get(DIRCHILD[s]), ct = MAP[DIRCHILD[s]], wc = worldAnim(cs, smp, times[i], cache);
        const dirS = [wc.p[0]-wa.p[0], wc.p[1]-wa.p[1], wc.p[2]-wa.p[2]], dirT = [restT[ct].p[0]-restT[t].p[0], restT[ct].p[1]-restT[t].p[1], restT[ct].p[2]-restT[t].p[2]];
        delta = qBetween(dirT, dirS);
      }
      wt[t] = qnorm(qmul(delta, restT[t].q));
      const tnode = tn.get(t), par = tnode.getParentNode?.();
      const parentWorldQ = par && wt[par.getName()] ? wt[par.getName()] : (par ? restT[par.getName()]?.q ?? worldRest(par).q : [0, 0, 0, 1]);
      tracks[t].push(...qnorm(qmul(qinv(parentWorldQ), wt[t])));
      if (s === 'DEF-hips') { const dp = [wa.p[0]-restS[s].p[0], wa.p[1]-restS[s].p[1], wa.p[2]-restS[s].p[2]]; hipPos.push([restT.Hips.p[0]+dp[0]*scale, restT.Hips.p[1]+dp[1]*scale, restT.Hips.p[2]+dp[2]*scale]); }
    }
  }
  const anim = doc.createAnimation(newName);
  const buf = doc.getRoot().listBuffers()[0];
  const timeAcc = doc.createAccessor().setType('SCALAR').setArray(times).setBuffer(buf);
  for (const [t, arr] of Object.entries(tracks)) {
    const samp = doc.createAnimationSampler().setInput(timeAcc).setOutput(doc.createAccessor().setType('VEC4').setArray(Float32Array.from(arr)).setBuffer(buf)).setInterpolation('LINEAR');
    anim.addSampler(samp).addChannel(doc.createAnimationChannel().setTargetNode(tn.get(t)).setTargetPath('rotation').setSampler(samp));
  }
  const hp = doc.createAnimationSampler().setInput(timeAcc).setOutput(doc.createAccessor().setType('VEC3').setArray(Float32Array.from(hipPos.flat())).setBuffer(buf)).setInterpolation('LINEAR');
  anim.addSampler(hp).addChannel(doc.createAnimationChannel().setTargetNode(tn.get('Hips')).setTargetPath('translation').setSampler(hp));
  return { duration: dur, frames: n };
}

const report = [];
for (const f of readdirSync(inDir).filter(x => x.endsWith('.glb'))) {
  const doc = await io.read(join(inDir, f)); const root = doc.getRoot();
  const before = statSync(join(inDir, f)).size;
  for (const a of root.listAnimations()) if (!KEEP.includes(a.getName())) { for (const c of a.listChannels()) c.dispose(); for (const sm of a.listSamplers()) sm.dispose(); a.dispose(); }
  const retargeted = {}; for (const [name, srcName] of Object.entries(UAL_CLIPS)) retargeted[name] = retarget(doc, srcName, name);
  for (const a of root.listAnimations()) a.setName(a.getName().replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, ''));
  for (const m of root.listMeshes()) { m.setWeights([]); for (const p of m.listPrimitives()) for (const t of p.listTargets()) { p.removeTarget(t); t.dispose(); } }
  // Ara writes one full-size vertex copy per material primitive (garments are displaced copies).
  // Compact each primitive to the vertices its triangles actually use.
  let compactedFrom = 0, compactedTo = 0;
  for (const m of root.listMeshes()) for (const p of m.listPrimitives()) {
    const idx = p.getIndices(); if (!idx) continue;
    const ia = idx.getArray(), used = new Map(); const list = [];
    for (const v of ia) if (!used.has(v)) { used.set(v, list.length); list.push(v); }
    compactedFrom += p.getAttribute('POSITION').getCount(); compactedTo += list.length;
    for (const sem of p.listSemantics()) {
      const acc = p.getAttribute(sem), n = acc.getElementSize(), src = acc.getArray();
      const dst = new src.constructor(list.length * n);
      list.forEach((v, i) => { for (let k = 0; k < n; k++) dst[i*n+k] = src[v*n+k]; });
      const na = doc.createAccessor().setType(acc.getType()).setArray(dst).setNormalized(acc.getNormalized()).setBuffer(root.listBuffers()[0]);
      p.setAttribute(sem, na);
    }
    const ni = new Uint32Array(ia.length); for (let i = 0; i < ia.length; i++) ni[i] = used.get(ia[i]);
    p.setIndices(doc.createAccessor().setType('SCALAR').setArray(list.length < 65536 ? Uint16Array.from(ni) : ni).setBuffer(root.listBuffers()[0]));
  }
  const shared = compactedFrom + '->' + compactedTo + ' verts';
  // textures: skin 1024, others 512, WebP
  const skinTex = new Set(); for (const m of root.listMaterials()) if (/^skin/i.test(m.getName())) { const t = m.getBaseColorTexture(); if (t) skinTex.add(t); }
  for (const t of root.listTextures()) {
    const lim = skinTex.has(t) ? 1024 : 512;
    const buf = await sharp(Buffer.from(t.getImage())).resize(lim, lim, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
    t.setImage(buf).setMimeType('image/webp');
  }
  doc.createExtension(ALL_EXTENSIONS.find(e => e.EXTENSION_NAME === 'EXT_texture_webp')).setRequired(true);
  await doc.transform(resample({ tolerance: 0.0008 }), dedup(), prune());
  for (const a of root.listAccessors()) if (a.listParents().every(x => x.propertyType === 'Root')) a.dispose();
  let tris = 0; for (const m of root.listMeshes()) for (const p of m.listPrimitives()) tris += (p.getIndices()?.getCount() ?? 0) / 3;
  const outName = f.replace('.glb', '.avatar.glb'), outPath = join(outDir, outName);
  await io.write(outPath, doc);
  const bytes = statSync(outPath).size;
  // mobile LOD: per-primitive simplification of the already optimised avatar (shares skeleton/clips)
  await MeshoptSimplifier.ready;
  const mdoc = await io.read(outPath);
  await mdoc.transform(weld({ tolerance: 0.0001 }), simplify({ simplifier: MeshoptSimplifier, ratio: Math.min(0.42, 27000 / tris), error: 0.006, lockBorder: true }), prune());
  for (const a of mdoc.getRoot().listAccessors()) if (a.listParents().every(x => x.propertyType === 'Root')) a.dispose();
  let mtris = 0; for (const m of mdoc.getRoot().listMeshes()) for (const p of m.listPrimitives()) mtris += (p.getIndices()?.getCount() ?? 0) / 3;
  const mobilePath = outPath.replace('.avatar.glb', '.mobile.glb'); await io.write(mobilePath, mdoc); const mobileBytes = statSync(mobilePath).size;
  report.push({ file: outName, source: f, bytesBefore: before, bytes, tris, mobile: { file: outName.replace('.avatar.', '.mobile.'), bytes: mobileBytes, tris: mtris }, materials: root.listMaterials().length, textures: root.listTextures().length,
    clips: root.listAnimations().map(a => a.getName()), retargetedFromUAL: retargeted, vertexCompaction: shared, sha256: createHash('sha256').update(readFileSync(outPath)).digest('hex') });
  console.log(outName, (bytes/1024).toFixed(0)+' KB', tris+' tris', '| mobile', (mobileBytes/1024).toFixed(0)+' KB', mtris+' tris', root.listAnimations().length+' clips');
}
writeFileSync(join(outDir, 'avatars.report.json'), JSON.stringify({ generated: 'tools/avatar/build_avatars.mjs', avatars: report }, null, 2));
