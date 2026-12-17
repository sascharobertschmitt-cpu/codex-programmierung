"""Stylised guests ("Statisten") for the street scene, generator v2. Original, deterministic, no photographic likeness and no personal data.
One shared palette material (GEN_Folk: 8x8 swatch atlas, constant UV per part) replaces the former per-colour materials, so a whole crowd is ONE draw group.
Proportions: ~1.74 m, head 1/7 of height, broad shoulders tapering to the hip, smooth-shaded limbs, outfits (jacket / hoodie / coat / dress), hair styles,
accessories and nine poses (stand, pocket, cross, talk, phone, cheer, lean, sit, sit_cup, sit_lean). Faces look toward -z like every other module."""
import math
import numpy as np
from genlib import Mesh, V

# ---- palette: name -> sRGB; the atlas is an 8x8 grid of 32 px cells, a part samples its cell centre
PAL = [
    ('skin1', (240, 202, 172)), ('skin2', (222, 172, 134)), ('skin3', (172, 120, 88)), ('skin4', (112, 74, 54)),
    ('hair_black', (24, 22, 24)), ('hair_brown', (72, 46, 32)), ('hair_blond', (200, 164, 96)), ('hair_red', (140, 54, 36)),
    ('hair_grey', (150, 150, 156)), ('hair_pink', (214, 86, 150)), ('hair_teal', (40, 170, 160)), ('hair_white', (225, 225, 225)),
    ('denim', (48, 70, 110)), ('black', (28, 29, 34)), ('charcoal', (56, 59, 66)), ('olive', (74, 84, 54)),
    ('mustard', (198, 152, 50)), ('burgundy', (112, 30, 44)), ('red', (172, 44, 44)), ('cream', (216, 202, 174)),
    ('white', (228, 228, 232)), ('navy', (30, 40, 74)), ('teal', (42, 124, 122)), ('violet', (104, 62, 154)),
    ('orange', (204, 100, 44)), ('khaki', (152, 134, 100)), ('leather', (36, 26, 24)), ('sage', (112, 132, 106)),
    ('rose', (192, 112, 132)), ('pine', (32, 72, 58)), ('sole', (210, 210, 212)), ('shoe_black', (22, 22, 24)),
    ('shoe_brown', (92, 60, 40)), ('cup', (236, 232, 222)), ('amber', (232, 172, 72)), ('steel', (122, 126, 134)),
    ('lens', (24, 26, 34)),
]
IDX = {n: i for i, (n, _) in enumerate(PAL)}


def palette_image():
    from PIL import Image
    img = np.zeros((256, 256, 3), np.uint8)
    for i, (_, c) in enumerate(PAL):
        r, k = divmod(i, 8)
        img[r * 32:(r + 1) * 32, k * 32:(k + 1) * 32] = c
    return Image.fromarray(img, 'RGB')


def _uv(name):
    i = IDX[name]
    r, k = divmod(i, 8)
    u, v = (k + 0.5) / 8, (r + 0.5) / 8
    return ((u, v),) * 4


MATN = 'GEN_Folk'


def _ring(c, r, sx, sz, y, t):
    return V(c[0] + r * sx * math.cos(t), y, c[2] + r * sz * math.sin(t))


def elathe(M, col, prof, seg=12, c=(0, 0, 0), sx=1.0, sz=1.0):
    """smooth-shaded elliptical solid of revolution; prof = [(r, y)] bottom to top"""
    uv = _uv(col)
    for i in range(len(prof) - 1):
        (r0, y0), (r1, y1) = prof[i], prof[i + 1]
        for k in range(seg):
            t0, t1 = 2 * math.pi * k / seg, 2 * math.pi * (k + 1) / seg
            a, b, d, e = _ring(c, r0, sx, sz, y0, t0), _ring(c, r0, sx, sz, y0, t1), _ring(c, r1, sx, sz, y1, t1), _ring(c, r1, sx, sz, y1, t0)
            dr, dy = r1 - r0, y1 - y0
            nrm = lambda t: V(dy * math.cos(t) / sx, -dr, dy * math.sin(t) / sz)
            n0, n1 = nrm(t0), nrm(t1)
            M.quad(MATN, a, b, d, e, (n0 + n1), uv, (n0, n1, n1, n0))


def prod(M, col, p0, p1, r0, r1=None, seg=8):
    """smooth tapered limb between two points"""
    r1 = r0 if r1 is None else r1
    p0, p1 = V(*p0), V(*p1)
    u = p1 - p0
    L = np.linalg.norm(u)
    if L < 1e-6:
        return
    u = u / L
    a = V(0, 1, 0) if abs(u[1]) < 0.9 else V(1, 0, 0)
    e1 = np.cross(u, a)
    e1 /= np.linalg.norm(e1)
    e2 = np.cross(u, e1)
    uv = _uv(col)
    for k in range(seg):
        t0, t1 = 2 * math.pi * k / seg, 2 * math.pi * (k + 1) / seg
        c0, c1 = e1 * math.cos(t0) + e2 * math.sin(t0), e1 * math.cos(t1) + e2 * math.sin(t1)
        M.quad(MATN, p0 + c0 * r0, p0 + c1 * r0, p1 + c1 * r1, p1 + c0 * r1, c0 + c1, uv, (c0, c1, c1, c0))


def pbox(M, col, x0, x1, y0, y1, z0, z1):
    uv = _uv(col)
    f = [(V(x0, y0, z0), V(x0, y1, z0), V(x1, y1, z0), V(x1, y0, z0), V(0, 0, -1)), (V(x0, y0, z1), V(x0, y1, z1), V(x1, y1, z1), V(x1, y0, z1), V(0, 0, 1)),
         (V(x0, y0, z0), V(x0, y1, z0), V(x0, y1, z1), V(x0, y0, z1), V(-1, 0, 0)), (V(x1, y0, z0), V(x1, y1, z0), V(x1, y1, z1), V(x1, y0, z1), V(1, 0, 0)),
         (V(x0, y1, z0), V(x1, y1, z0), V(x1, y1, z1), V(x0, y1, z1), V(0, 1, 0)), (V(x0, y0, z0), V(x1, y0, z0), V(x1, y0, z1), V(x0, y0, z1), V(0, -1, 0))]
    for a, b, c, d, n in f:
        M.quad(MATN, a, b, c, d, n, uv)


def blob(M, col, c, r, sx=1.0, sy=1.0, sz=1.0, seg=8):
    pts = [(0.0, -1.0), (0.87, -0.5), (1.0, 0.0), (0.87, 0.5), (0.0, 1.0)]
    elathe(M, col, [(p[0] * r, c[1] + p[1] * r * sy) for p in pts], seg, (c[0], 0, c[2]), sx, sz)


def _merge(M, U, R, t):
    """append mesh U (rotated by R about the origin, then translated by t) to M"""
    for m, g in U.g.items():
        d = M._grp(m)
        base = len(d['P'])
        for p in g['P']:
            d['P'].append(tuple(R @ np.asarray(p) + t))
        for n in g['N']:
            d['N'].append(tuple(R @ np.asarray(n)))
        d['U'] += g['U']
        d['I'] += [base + i for i in g['I']]


def _rx(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def person(P):
    pose = P.get('pose', 'stand')
    outfit = P.get('outfit', 'jacket')
    top, pants = P.get('top', 'charcoal'), P.get('pants', 'black')
    skin, hair, hs = P.get('skin', 'skin2'), P.get('hair', 'hair_black'), P.get('hairstyle', 'short')
    shoe, acc = P.get('shoes', 'shoe_black'), P.get('acc', 'none')
    s, w = P.get('s', 1.0), P.get('w', 1.0)
    M = Mesh({})
    sit = pose.startswith('sit')
    HIP = 0.5 if sit else 0.93

    # ---------------- legs (world frame; feet on y=0 or on the seat plane)
    ank = 0.07
    if sit:
        for sx in (-1, 1):
            hp, kn, an = (sx * 0.095, HIP, 0.0), (sx * 0.105, HIP + 0.03, -0.43), (sx * 0.105, ank, -0.45)
            prod(M, pants, hp, kn, 0.082, 0.064); prod(M, pants, kn, an, 0.062, 0.045)
            pbox(M, shoe, an[0] - 0.05, an[0] + 0.05, 0.0, 0.075, -0.64, -0.40); pbox(M, 'sole', an[0] - 0.052, an[0] + 0.052, 0.0, 0.02, -0.65, -0.39)
    else:
        spread = 0.2 if pose == 'cheer' else 0.0
        for sx in (-1, 1):
            step = 0.0
            if pose == 'lean' and sx == 1:
                step = -0.22
            hp = (sx * 0.095, HIP, 0.0)
            kn = (sx * (0.1 + spread * 0.5), 0.50, step * 0.4)
            an = (sx * (0.105 + spread), ank, step)
            prod(M, pants, hp, kn, 0.082, 0.066); prod(M, pants, kn, an, 0.064, 0.046)
            pbox(M, shoe, an[0] - 0.05, an[0] + 0.05, 0.0, 0.08, an[2] - 0.20, an[2] + 0.07); pbox(M, 'sole', an[0] - 0.052, an[0] + 0.052, 0.0, 0.02, an[2] - 0.21, an[2] + 0.075)

    # ---------------- upper body in a local frame (hip at origin), later rotated and moved
    U = Mesh({})
    chest = 'jacket' if outfit in ('jacket', 'coat') else top
    body = top
    # torso (elliptical, wider at the shoulders, flat front/back)
    hem = {'jacket': (0.17, -0.05), 'hoodie': (0.165, -0.04), 'coat': (0.25, -0.34), 'dress': (0.19, -0.03)}[outfit]
    prof = [(hem[0], hem[1]), (0.145, 0.04), (0.15, 0.2), (0.17 * w, 0.37), (0.165 * w, 0.46), (0.11, 0.52), (0.05, 0.54)]
    elathe(U, body, prof, 14, (0, 0, 0), 1.12, 0.78)
    if outfit == 'dress':
        elathe(U, body, [(0.34, -0.40), (0.26, -0.22), (0.19, -0.05)], 14, (0, 0, 0), 1.0, 1.0)
    if outfit == 'hoodie':
        elathe(U, body, [(0.11, 0.5), (0.13, 0.54), (0.1, 0.6)], 10, (0, 0, 0.1), 1.0, 1.0)   # hood bunched behind the neck
    if outfit == 'coat':
        pbox(U, 'steel', -0.012, 0.012, 0.05, 0.42, -0.135, -0.125)                          # front seam / buttons
    # neck, head
    prod(U, skin, (0, 0.5, 0), (0, 0.6, 0.0), 0.042)
    hc = (0.0, 0.72, -0.005)
    elathe(U, skin, [(0.0, hc[1] - 0.12), (0.06, hc[1] - 0.105), (0.095, hc[1] - 0.04), (0.108, hc[1] + 0.02), (0.1, hc[1] + 0.075), (0.065, hc[1] + 0.115), (0.0, hc[1] + 0.128)], 12, (0, 0, hc[2]), 0.93, 1.0)
    # tiny face cues: nose bridge and a brow band keep the head from reading as an egg
    pbox(U, skin, -0.014, 0.014, hc[1] - 0.045, hc[1] - 0.005, hc[2] - 0.115, hc[2] - 0.095)
    pbox(U, 'lens' if acc == 'glasses' else hair, -0.07, 0.07, hc[1] + 0.012, hc[1] + 0.03, hc[2] - 0.1, hc[2] - 0.092)
    # hair styles
    top_y = hc[1]
    if hs == 'beanie':
        elathe(U, hair, [(0.112, top_y + 0.012), (0.114, top_y + 0.07), (0.09, top_y + 0.125), (0.0, top_y + 0.15)], 12, (0, 0, hc[2]), 0.95, 1.0)
        elathe(U, 'amber', [(0.116, top_y + 0.0), (0.118, top_y + 0.03)], 12, (0, 0, hc[2]), 0.95, 1.0)
    else:
        elathe(U, hair, [(0.108, top_y + 0.0), (0.112, top_y + 0.06), (0.09, top_y + 0.115), (0.0, top_y + 0.14)], 12, (0, 0, hc[2]), 0.95, 1.02)
        if hs == 'long':
            elathe(U, hair, [(0.0, 0.46), (0.085, 0.5), (0.115, 0.6), (0.112, top_y + 0.01)], 10, (0, 0, hc[2] + 0.05), 0.95, 0.8)
        elif hs == 'bun':
            blob(U, hair, (0.0, top_y + 0.15, hc[2] + 0.03), 0.055, seg=8)
        elif hs == 'bob':
            elathe(U, hair, [(0.0, top_y - 0.08), (0.12, top_y - 0.07), (0.118, top_y + 0.04)], 10, (0, 0, hc[2] + 0.01), 0.97, 1.0)
        elif hs == 'mohawk':
            pbox(U, hair, -0.018, 0.018, top_y + 0.1, top_y + 0.2, hc[2] - 0.06, hc[2] + 0.07)
    if acc == 'scarf':
        elathe(U, 'burgundy' if body != 'burgundy' else 'cream', [(0.085, 0.46), (0.09, 0.53), (0.075, 0.57)], 10, (0, 0, -0.01), 1.1, 1.0)
        pbox(U, 'burgundy' if body != 'burgundy' else 'cream', 0.03, 0.08, 0.26, 0.5, -0.125, -0.1)
    # arms
    def arm(sx, el, hd, cup=False, phone=False):
        sh = (sx * 0.205 * w, 0.43, 0.0)
        sleeve = body if outfit != 'dress' else skin
        prod(U, sleeve, sh, el, 0.056, 0.048)
        prod(U, sleeve, el, hd, 0.047, 0.04)
        blob(U, skin, hd, 0.04, 1.0, 0.9, 1.0, 6)
        if cup:
            elathe(U, 'cup', [(0.026, hd[1] - 0.02), (0.034, hd[1] + 0.1)], 8, (hd[0], 0, hd[2] - 0.035))
            elathe(U, 'amber', [(0.033, hd[1] + 0.09), (0.033, hd[1] + 0.1)], 8, (hd[0], 0, hd[2] - 0.035))
        if phone:
            pbox(U, 'lens', hd[0] - 0.012, hd[0] + 0.012, hd[1] - 0.05, hd[1] + 0.07, hd[2] - 0.03, hd[2] + 0.0)
    elbow = {
        'stand': (((-0.25, 0.2, 0.0), (-0.235, -0.03, -0.01)), ((0.25, 0.2, 0.0), (0.235, -0.03, -0.01))),
        'pocket': (((-0.24, 0.2, -0.02), (-0.17, -0.02, -0.1)), ((0.24, 0.2, -0.02), (0.17, -0.02, -0.1))),
        'cross': (((-0.22, 0.18, -0.12), (0.08, 0.3, -0.17)), ((0.22, 0.18, -0.12), (-0.08, 0.24, -0.2))),
        'lean': (((-0.24, 0.2, -0.02), (-0.2, -0.02, -0.06)), ((0.26, 0.22, -0.1), (0.1, 0.3, -0.2))),
        'talk': (((-0.24, 0.2, -0.06), (-0.1, 0.3, -0.26)), ((0.33, 0.3, -0.12), (0.3, 0.5, -0.3))),
        'phone': (((-0.24, 0.2, -0.02), (-0.17, -0.02, -0.1)), ((0.27, 0.38, -0.06), (0.15, 0.62, -0.05))),
        'cheer': (((-0.37, 0.58, -0.02), (-0.34, 0.9, -0.04)), ((0.37, 0.58, -0.02), (0.34, 0.9, -0.04))),
        'sit': (((-0.25, 0.15, -0.1), (-0.12, -0.02, -0.3)), ((0.25, 0.15, -0.1), (0.12, -0.02, -0.3))),
        'sit_cup': (((-0.25, 0.15, -0.1), (-0.12, -0.02, -0.3)), ((0.25, 0.28, -0.12), (0.13, 0.32, -0.27))),
        'sit_lean': (((-0.25, 0.1, -0.12), (-0.1, -0.1, -0.34)), ((0.25, 0.1, -0.12), (0.1, -0.1, -0.34))),
    }[pose]
    arm(-1, *elbow[0])
    arm(1, *elbow[1], cup=pose in ('talk', 'sit_cup'), phone=pose == 'phone')
    if acc == 'bag':
        pbox(U, 'leather', -0.12, 0.12, 0.12, 0.42, 0.1, 0.24)
        pbox(U, 'steel', -0.09, 0.09, 0.4, 0.43, 0.095, 0.12)
    if acc == 'crossbody':
        prod(U, 'leather', (-0.17, 0.46, -0.02), (0.15, 0.04, -0.03), 0.014)
        pbox(U, 'leather', 0.1, 0.24, -0.02, 0.14, -0.1, 0.0)

    # rotation about the x axis through the hip: +angle tips the head toward +z (leaning back), -angle toward -z (leaning forward)
    R = _rx({'lean': math.radians(9), 'sit_lean': math.radians(-18)}.get(pose, 0.0))
    _merge(M, U, R, np.array([0.0, HIP, 0.0]))
    # scale uniformly (height / personality), keep the soles on the ground
    if s != 1.0:
        for g in M.g.values():
            g['P'] = [(p[0] * s, p[1] * s, p[2] * s) for p in g['P']]
    return M
