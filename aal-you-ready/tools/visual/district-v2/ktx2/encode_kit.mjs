// KTX2 preparation (NOT wired into the game). Encodes the kit textures with ktx2-encoder (MIT, Basis Universal wasm, runs in Node).
// Rule: normal + ORM maps -> UASTC (precision), colour maps -> ETC1S (smaller). Output dir is NOT committed.
// Setup (outside repo):  npm i ktx2-encoder sharp   then   node encode_kit.mjs <textures-dir> <out-dir>
import { encodeToKTX2 } from 'ktx2-encoder'; import sharp from 'sharp'; import fs from 'fs'; import path from 'path';
const [src, out] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const dec = async b => { const { data, info } = await sharp(b).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { data: new Uint8Array(data), width: info.width, height: info.height }; };
const rows = []; let srcB = 0, outB = 0, ramRGBA = 0, ramBC = 0; const t0 = Date.now();
for (const f of fs.readdirSync(src).filter(f => /\.(jpe?g|png)$/i.test(f)).sort()) {
  const b = fs.readFileSync(path.join(src, f)), m = await sharp(b).metadata(), uastc = /normal|_orm|ORM/i.test(f);
  const k = await encodeToKTX2(new Uint8Array(b), { isUASTC: uastc, generateMipmap: true, imageDecoder: dec, qualityLevel: 128 });
  fs.writeFileSync(path.join(out, f.replace(/\.\w+$/, '.ktx2')), k); srcB += b.length; outB += k.length;
  ramRGBA += m.width * m.height * 4 * 1.333; ramBC += m.width * m.height * 1 * 1.333; // RGBA8+mips vs ASTC4x4/BC7 (8 bpp) + mips
  rows.push([f, m.width + 'x' + m.height, uastc ? 'uastc' : 'etc1s', b.length, k.length]);
}
console.log(JSON.stringify({ files: rows.length, sourceMB: +(srcB / 1048576).toFixed(2), ktx2MB: +(outB / 1048576).toFixed(2), gpuRGBA_MB: +(ramRGBA / 1048576).toFixed(1), gpuASTC4x4_MB: +(ramBC / 1048576).toFixed(1), seconds: (Date.now() - t0) / 1000 }));
