#!/usr/bin/env python3
"""Reproducible: writes play/assets/avatars/<name>.mobile.lite.glb from <name>.mobile.glb with smaller part textures.
Originals stay untouched (revert = drop ?lod=mobile.lite). Rules (by material slot, never the 1024 skin maps, hair, normals of clothes):
  eyes/eyebrows/eyelashes/teeth/tongue/shoe base colour, skin metallic-roughness -> 256 px
  near-flat colour maps (encoded size <= 5 KB, i.e. plain fabric/strap colour)      -> 128 px
Usage: python3 shrink_avatar_textures.py [avatar_dir]"""
import struct, json, io, sys, os
from PIL import Image
D = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', '..', '..', '..', 'play', 'assets', 'avatars')
SMALL = ('Eyes', 'Eyebrows', 'Eyelashes', 'Teeth', 'Tongue', 'Shoes')
def src(t): return t.get('source', next(iter(t.get('extensions', {}).values()), {}).get('source'))
def slots(j):
    u = {}
    for m in j['materials']:
        for k, t in list(m.get('pbrMetallicRoughness', {}).items()) + [(k, m[k]) for k in ('normalTexture', 'emissiveTexture', 'occlusionTexture') if k in m]:
            if isinstance(t, dict) and 'index' in t: u.setdefault(src(j['textures'][t['index']]), []).append((m['name'], k))
    return u
def build(n):
    d = open(os.path.join(D, n + '.mobile.glb'), 'rb').read()
    jl, _ = struct.unpack('<II', d[12:20]); j = json.loads(d[20:20 + jl]); off = 20 + jl + 8; binb = d[off:]
    us = slots(j); newimg = {}
    for i, im in enumerate(j['images']):
        bv = j['bufferViews'][im['bufferView']]; b = binb[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']]
        I = Image.open(io.BytesIO(b)); tgt = None; use = us.get(i, [])
        isbase = all(k == 'baseColorTexture' for _, k in use); mr = all(k == 'metallicRoughnessTexture' for _, k in use)
        if use and I.size[0] >= 256 and I.size[1] >= 256:
            if isbase and len(b) <= 5000 and not any(m.startswith('Skin') for m, _ in use): tgt = 128
            elif (isbase and any(m in SMALL for m, _ in use)) or (mr and all(m == 'Skin' for m, _ in use)): tgt = 256
        if tgt:
            s = tgt / max(I.size); sz = (max(1, round(I.size[0] * s)), max(1, round(I.size[1] * s)))
            o = io.BytesIO(); I.convert('RGBA' if 'A' in I.getbands() else 'RGB').resize(sz, Image.LANCZOS).save(o, 'WEBP', quality=90, method=6); newimg[i] = o.getvalue()
    # re-layout the BIN chunk
    chunks = []; pos = 0; imgbv = {im['bufferView']: i for i, im in enumerate(j['images'])}
    for k, bv in enumerate(j['bufferViews']):
        raw = binb[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']]
        if k in imgbv and imgbv[k] in newimg: raw = newimg[imgbv[k]]
        bv['byteOffset'] = pos; bv['byteLength'] = len(raw); chunks.append(raw); pad = (-len(raw)) % 4; chunks.append(b'\0' * pad); pos += len(raw) + pad
    nb = b''.join(chunks); j['buffers'][0]['byteLength'] = len(nb)
    js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * ((-len(js)) % 4)
    out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(nb)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(nb), 0x004E4942) + nb
    open(os.path.join(D, n + '.mobile.lite.glb'), 'wb').write(out)
    print(n, 'bytes', len(d), '->', len(out), 'resized', {i: Image.open(io.BytesIO(v)).size for i, v in newimg.items()})
for n in ('raver_m', 'diva_f', 'lean_f', 'brute_m'): build(n)
