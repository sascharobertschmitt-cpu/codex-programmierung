"""Parametric architecture modules for the AFTERHOURS kit (extends the Quaternius-based kit; reusable for any lot).
build_all(spec, out_dir) -> (modules, materials). `spec` is the `generated` list from modules.manifest.json:
  {"name": "Gen_Front_Hall3", "gen": "facade", "params": {...}}
Generators: facade (brick wall with arch/rect/round openings, steel glazing, stone surrounds, pilasters, corbel cornice or stepped gable),
roof_gable (standing-seam metal gable roof with gutters, ridge cap, skylights). All geometry is real (no texture-only windows), UVs are world
projected so modules tile seamlessly. Front looks -Z, depth +Z, y up, x centred."""
import math
import pathlib
import numpy as np
from genlib import Mesh, V, brick, sandstone, roof_seam, to_img
import gentex

TRIM = 'stone'   # material of the trim elements of facade() (surrounds, belts, coping, plinth); facade(P) sets it from P['trim'] for the duration of the call
MAT = {'brick': 'GEN_Brick', 'stone': 'GEN_Stone', 'roof': 'GEN_RoofSeam', 'steel': 'GEN_Steel', 'glass': 'GEN_Glass', 'paving': 'GEN_Slabs',
       'asphalt': 'GEN_Asphalt', 'concrete': 'GEN_Concrete', 'corr': 'GEN_Corrugated', 'interior': 'GEN_Interior', 'crowd': 'GEN_Crowd',
       'panel': 'GEN_Panel', 'warm_glow': 'GEN_GlowWarm', 'violet_glow': 'GEN_GlowViolet', 'foliage': 'GEN_Foliage', 'wood': 'GEN_Wood', 'sign': 'GEN_SignGold'}
UVS = {MAT['brick']: 0.5, MAT['stone']: 0.5, MAT['paving']: 1 / 3., MAT['roof']: 1.0, MAT['asphalt']: 1 / 3., MAT['concrete']: 0.5, MAT['corr']: 1.0, MAT['panel']: 0.5}


# ------------------------------------------------------------------------------------------------ helpers
def sweep(M, m, p0, p1, ring, closed=True):
    """extrude a (s,z) profile along the XY-plane line p0->p1. s = left-of-direction in plane, z = depth. Outward normals from ring centroid."""
    p0 = np.asarray(p0, float)
    p1 = np.asarray(p1, float)
    u = p1 - p0
    L = np.linalg.norm(u)
    if L < 1e-6:
        return
    u /= L
    S = V(-u[1], u[0])
    cs = sum(r[0] for r in ring) / len(ring)
    cz = sum(r[1] for r in ring) / len(ring)
    n = len(ring)
    for k in range(n if closed else n - 1):
        (s0, z0), (s1, z1) = ring[k], ring[(k + 1) % n]
        A = V(*(p0 + S * s0), z0)
        B = V(*(p1 + S * s0), z0)
        C = V(*(p1 + S * s1), z1)
        D = V(*(p0 + S * s1), z1)
        ms, mz = (s0 + s1) / 2 - cs, (z0 + z1) / 2 - cz
        M.quad(MATK[m], A, B, C, D, V(S[0] * ms, S[1] * ms, mz))


MATK = MAT


def vbox(M, m, cx, y0, y1, w, zf, zb, ch=0.02):
    """vertical chamfered-front box (pilaster parts): centred on cx, width w, front at zf (<0), back at zb"""
    ring = [(-w / 2, zb), (-w / 2, zf + ch), (-w / 2 + ch, zf), (w / 2 - ch, zf), (w / 2, zf + ch), (w / 2, zb)]
    sweep(M, m, (cx, y0), (cx, y1), ring)


def obox(M, mat, o, ex, ey, ez, lx, ly, lz):
    """box from corner o along orthonormal axes ex,ey,ez with lengths lx,ly,lz (any orientation)"""
    o, ex, ey, ez = map(lambda a: np.asarray(a, float), (o, ex, ey, ez))
    P = lambda i, j, k: o + ex * lx * i + ey * ly * j + ez * lz * k
    for (a, b, c, d, n) in [((0, 0, 0), (0, 1, 0), (1, 1, 0), (1, 0, 0), -ez), ((0, 0, 1), (0, 1, 1), (1, 1, 1), (1, 0, 1), ez),
                            ((0, 0, 0), (0, 1, 0), (0, 1, 1), (0, 0, 1), -ex), ((1, 0, 0), (1, 1, 0), (1, 1, 1), (1, 0, 1), ex),
                            ((0, 1, 0), (1, 1, 0), (1, 1, 1), (0, 1, 1), ey), ((0, 0, 0), (1, 0, 0), (1, 0, 1), (0, 0, 1), -ey)]:
        M.quad(mat, P(*a), P(*b), P(*c), P(*d), n)


# ------------------------------------------------------------------------------------------------ openings
class Opening:
    def __init__(self, d):
        self.cx = d['cx']
        self.ow = d.get('ow', 1.0)
        self.y0 = d.get('y0', 0.0)
        self.sp = d.get('spring', 2.0)
        self.rise = d.get('rise', 0.0)
        self.kind = d.get('kind', 'arch' if self.rise > 0 else 'rect')
        self.interior = d.get('interior', 'violet')
        self.r = d.get('r', 0.5)
        self.cy = d.get('cy', 0.0)
        self.door = d.get('door', 0.0)          # height of the door zone (glass double door + transom) at the bottom of the opening, 0 = none
        self.foyer = d.get('foyer', 'foyer')    # interior kind seen through the door zone
        self.crowd = d.get('crowd')             # None | 'club' | 'bar' : alpha-cut silhouettes in a layer in front of the back wall
        self.crowd_y = d.get('crowd_y')
        self.hole = d.get('hole', False)        # wall cut only (a roller gate module fills it)
        self.lit = d.get('lit', False)          # warm-lit window: no dimming glass pane, card shows the bright lower part of the interior
        c = self.ow / 2
        self.c = c
        self.n = max(10, int(round(c * 9))) if self.rise > 0 else 1
        if self.rise > 0:
            self.R = (c * c + self.rise * self.rise) / (2 * self.rise)
            self.ccy = self.sp + self.rise - self.R

    def xs(self):
        if self.kind == 'round':
            n = 16
            return [self.cx - self.r + 2 * self.r * i / n for i in range(n + 1)]
        if self.rise > 0:
            return [self.cx - self.c + 2 * self.c * i / self.n for i in range(self.n + 1)]
        return [self.cx - self.c, self.cx + self.c]

    def top(self, x):
        l = x - self.cx
        if self.kind == 'round':
            return self.cy + math.sqrt(max(self.r ** 2 - l * l, 0))
        if self.rise > 0:
            return self.ccy + math.sqrt(max(self.R ** 2 - l * l, 0))
        return self.sp

    def bottom(self, x):
        if self.kind == 'round':
            l = x - self.cx
            return self.cy - math.sqrt(max(self.r ** 2 - l * l, 0))
        return self.y0

    def contains(self, x):
        return (self.cx - (self.r if self.kind == 'round' else self.c)) < x < (self.cx + (self.r if self.kind == 'round' else self.c))

    def outline(self):
        """closed convex polygon [(x,y)...] of the opening"""
        if self.kind == 'round':
            return [(self.cx + self.r * math.cos(2 * math.pi * i / 24), self.cy + self.r * math.sin(2 * math.pi * i / 24)) for i in range(24)]
        pts = [(self.cx - self.c, self.y0)]
        pts += [(x, self.top(x)) for x in self.xs()]
        pts += [(self.cx + self.c, self.y0)]
        return pts

    def center(self):
        o = self.outline()
        return (sum(p[0] for p in o) / len(o), sum(p[1] for p in o) / len(o))


def fan(M, mat, poly, z, nz, uv=None):
    cx = sum(p[0] for p in poly) / len(poly)
    cy = sum(p[1] for p in poly) / len(poly)
    for i in range(len(poly)):
        a, b = poly[i], poly[(i + 1) % len(poly)]
        tri = [V(cx, cy, z), V(a[0], a[1], z), V(b[0], b[1], z)]
        if uv:
            M.tri(mat, *tri, nz, (uv(cx, cy), uv(*a), uv(*b)))
        else:
            M.tri(mat, *tri, nz)


def reveal(M, op, z0, z1, mat, uvmode='brick'):
    """tube surface around the opening outline between depths z0 and z1, normals pointing to the opening centre"""
    poly = op.outline()
    cx, cy = op.center()
    s = 0.0
    for i in range(len(poly)):
        a, b = poly[i], poly[(i + 1) % len(poly)]
        l = math.hypot(b[0] - a[0], b[1] - a[1])
        mid = V((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0)
        hint = V(cx - mid[0], cy - mid[1], 0)
        if uvmode == 'brick':
            uv = ((s * .5, z0 * .5), (s * .5, z1 * .5), ((s + l) * .5, z1 * .5), ((s + l) * .5, z0 * .5))
        elif uvmode:  # interior kind: gradient swatch, dark at the glass, brighter deep inside
            uv = (gentex.atlas_uv(uvmode, .5, 0, True), gentex.atlas_uv(uvmode, .5, 1, True), gentex.atlas_uv(uvmode, .5, 1, True), gentex.atlas_uv(uvmode, .5, 0, True))
        else:
            uv = None
        M.quad(mat, V(a[0], a[1], z0), V(a[0], a[1], z1), V(b[0], b[1], z1), V(b[0], b[1], z0), hint, uv)
        s += l


def stone_surround(M, op):
    if op.kind == 'round':
        nb = 14
        for i in range(nb):
            t0 = 2 * math.pi * (i + 0.04) / nb
            t1 = 2 * math.pi * (i + 0.96) / nb
            ri, ro, p = op.r, op.r + 0.24, 0.07
            pts = lambda t, r, z: V(op.cx + r * math.cos(t), op.cy + r * math.sin(t), z)
            M.quad(MAT[TRIM], pts(t0, ri, -p), pts(t1, ri, -p), pts(t1, ro, -p), pts(t0, ro, -p), V(0, 0, -1))
            M.quad(MAT[TRIM], pts(t0, ro, -p), pts(t1, ro, -p), pts(t1, ro, 0), pts(t0, ro, 0), V(math.cos((t0 + t1) / 2), math.sin((t0 + t1) / 2), 0))
            M.quad(MAT[TRIM], pts(t0, ri, -p), pts(t0, ro, -p), pts(t0, ro, 0), pts(t0, ri, 0), V(math.sin(t0), -math.cos(t0), 0))
            M.quad(MAT[TRIM], pts(t1, ri, -p), pts(t1, ro, -p), pts(t1, ro, 0), pts(t1, ri, 0), V(-math.sin(t1), math.cos(t1), 0))
        return
    if op.rise > 0:
        a0 = math.atan2(op.sp - op.ccy, -op.c)
        a1 = math.atan2(op.sp - op.ccy, op.c)
        arc = (a0 - a1) * op.R
        nb = max(9, int(arc / 0.30) | 1)
        for i in range(nb):
            t0 = a0 + (a1 - a0) * (i + 0.03) / nb
            t1 = a0 + (a1 - a0) * (i + 0.97) / nb
            key = (i == nb // 2)
            tr = 0.40 if key else 0.34
            p = 0.095 if key else (0.07 if i % 2 == 0 else 0.05)
            ri, ro = op.R, op.R + tr
            pts = lambda t, r, z: V(op.cx + r * math.cos(t), op.ccy + r * math.sin(t), z)
            tm = (t0 + t1) / 2
            M.quad(MAT[TRIM], pts(t0, ri, -p), pts(t1, ri, -p), pts(t1, ro, -p), pts(t0, ro, -p), V(0, 0, -1))
            M.quad(MAT[TRIM], pts(t0, ro, -p), pts(t1, ro, -p), pts(t1, ro, 0), pts(t0, ro, 0), V(math.cos(tm), math.sin(tm), 0))
            M.quad(MAT[TRIM], pts(t0, ri, -p), pts(t0, ro, -p), pts(t0, ro, 0), pts(t0, ri, 0), V(-math.sin(t0), math.cos(t0), 0) * (1 if a0 > a1 else -1))
            M.quad(MAT[TRIM], pts(t1, ri, -p), pts(t1, ro, -p), pts(t1, ro, 0), pts(t1, ri, 0), V(math.sin(t1), -math.cos(t1), 0) * (1 if a0 > a1 else -1))
            M.quad(MAT[TRIM], pts(t0, ri, -p), pts(t1, ri, -p), pts(t1, ri, 0), pts(t0, ri, 0), V(-math.cos(tm), -math.sin(tm), 0))
        # impost blocks where the arch springs from the jambs
        for sgn in (-1, 1):
            xx = op.cx + sgn * op.c
            vbox(M, TRIM, xx + sgn * 0.09, op.sp - 0.26, op.sp + 0.02, 0.34, -0.10, 0.0, 0.025)
    else:
        sweep(M, TRIM, (op.cx - op.c - 0.14, op.sp), (op.cx + op.c + 0.14, op.sp), [(0, 0.0), (0, -0.09), (0.30, -0.09), (0.34, -0.05), (0.34, 0.0)])
    # sill
    sweep(M, TRIM, (op.cx - op.c - 0.12, op.y0 - 0.14), (op.cx + op.c + 0.12, op.y0 - 0.14), [(0, 0.0), (0, -0.17), (0.11, -0.17), (0.14, -0.14), (0.14, 0.0)])


def clip_poly(poly, y, below):
    out = []
    n = len(poly)
    for i in range(n):
        a, b = poly[i], poly[(i + 1) % n]
        ia = (a[1] <= y) if below else (a[1] >= y)
        ib = (b[1] <= y) if below else (b[1] >= y)
        if ia:
            out.append(a)
        if ia != ib:
            t = (y - a[1]) / (b[1] - a[1])
            out.append((a[0] + t * (b[0] - a[0]), y))
    return out


def glazing(M, op, zf, T, zc, sty):
    """steel frame, glass, and a LAYERED interior: back wall card (atlas), side reveal swatches, optional crowd layer in front of the back wall,
    optional glass door zone with a differently lit foyer behind it"""
    w1, w2, d = 0.095, 0.042, 0.085
    c, cx = op.c, op.cx
    S = MAT[sty or 'steel']
    if op.kind == 'round':
        M.arc_bar(S, op.cx, op.cy, op.r - 0.05, 0, 2 * math.pi, 0.09, d, zf, 24)
        M.bar(S, (op.cx - op.r + 0.04, op.cy), (op.cx + op.r - 0.04, op.cy), w2, d, zf)
        M.bar(S, (op.cx, op.cy - op.r + 0.04), (op.cx, op.cy + op.r - 0.04), w2, d, zf)
        M.arc_bar(S, op.cx, op.cy, op.r * 0.55, 0, 2 * math.pi, w2, d, zf, 16)
    else:
        y0, sp = op.y0, op.sp
        yg = y0 + op.door  # bottom of the grid glazing (above the door zone)
        M.bar(S, (cx - c + 0.047, y0), (cx - c + 0.047, sp), w1, d + 0.02, zf - 0.01)
        M.bar(S, (cx + c - 0.047, y0), (cx + c - 0.047, sp), w1, d + 0.02, zf - 0.01)
        M.bar(S, (cx - c, y0 + 0.047), (cx + c, y0 + 0.047), w1, d + 0.02, zf - 0.01)
        fanned = op.rise >= 0.55 * c and op.rise > 0.7
        if op.rise > 0:
            a0 = math.atan2(sp - op.ccy, -c)
            a1 = math.atan2(sp - op.ccy, c)
            M.arc_bar(S, cx, op.ccy, op.R - 0.047, a0, a1, w1, d + 0.02, zf - 0.01, op.n)
        else:
            M.bar(S, (cx - c, sp - 0.047), (cx + c, sp - 0.047), w1, d + 0.02, zf - 0.01)
        ncell = max(2, int(round(op.ow / 0.6)))
        for k in range(1, ncell):
            x = cx - c + op.ow * k / ncell
            ytop = sp if (op.rise > 0 and fanned) else (op.top(x) - 0.03 if op.rise > 0 else sp - 0.03)
            M.bar(S, (x, yg + 0.04), (x, ytop), w2, d, zf)
        nh = max(1, int(round((sp - yg) / 0.78)))
        for j in range(1, nh + 1):
            y = yg + (sp - yg) * j / nh
            if j == nh and op.rise == 0:
                continue
            M.bar(S, (cx - c + 0.03, y), (cx + c - 0.03, y), w2, d, zf)
        if op.door:  # glass double door: kick plates, stiles, push bars, thick transom rail
            M.bar(S, (cx - c + 0.03, yg), (cx + c - 0.03, yg), 0.13, d + 0.03, zf - 0.015)
            for xx in (cx - 0.045, cx + 0.045):
                M.bar(S, (xx, y0 + 0.05), (xx, yg), 0.07, d + 0.02, zf - 0.01)
            for xx in (cx - c * 0.5, cx + c * 0.5):
                M.bar(S, (xx, y0 + 0.05), (xx, yg), 0.05, d, zf)
            M.bar(S, (cx - c + 0.05, y0 + 0.42), (cx + c - 0.05, y0 + 0.42), 0.08, d, zf)
            M.box(S, cx - c + 0.06, cx - 0.06, y0 + 0.06, y0 + 0.42, zf + 0.02, zf + 0.06, 'f')  # kick plates
            M.box(S, cx + 0.06, cx + c - 0.06, y0 + 0.06, y0 + 0.42, zf + 0.02, zf + 0.06, 'f')
            for xx in (cx - 0.16, cx + 0.16):
                M.bar(S, (xx, y0 + 0.95), (xx, y0 + 1.75), 0.03, 0.07, zf - 0.07)
        if op.rise > 0 and fanned:
            nr = max(3, int(round((a0 - a1) / math.radians(15))))
            for k in range(1, nr):
                t = a0 + (a1 - a0) * k / nr
                M.bar(S, (cx + 0.16 * math.cos(t), op.ccy + 0.16 * math.sin(t)), (cx + (op.R - 0.047) * math.cos(t), op.ccy + (op.R - 0.047) * math.sin(t)), w2, d, zf)
            for fr in (0.5, 0.76):
                M.arc_bar(S, cx, op.ccy, op.R * fr, a0, a1, w2, d, zf, op.n)
    poly = op.outline()
    zg = zf + 0.10
    if not op.lit:
        fan(M, MAT['glass'], poly, zg, V(0, 0, -1))
    bx0, bx1 = min(p[0] for p in poly), max(p[0] for p in poly)
    by0, by1 = min(p[1] for p in poly), max(p[1] for p in poly)
    kind = op.interior
    def card(pl, kd, z):
        if len(pl) >= 3:
            v0 = 0.45 if op.lit else 0.0
            fan(M, MAT['interior'], pl, z, V(0, 0, -1), lambda x, y: gentex.atlas_uv(kd, (x - bx0) / (bx1 - bx0), v0 + (1 - v0) * (by1 - y) / (by1 - by0)))
    reveal(M, op, T, zc, MAT['interior'], uvmode=kind)
    if op.door and op.kind != 'round':
        yd = op.y0 + op.door
        card(clip_poly(poly, yd, False), kind, zc)
        card(clip_poly(poly, yd, True), op.foyer, zc - 0.25)   # the foyer is shallower than the hall behind it
        # foyer side walls closing the door zone
        for sx in (-1, 1):
            xx = cx + sx * c
            M.quad(MAT['interior'], V(xx, op.y0, T), V(xx, yd, T), V(xx, yd, zc - 0.25), V(xx, op.y0, zc - 0.25), V(-sx, 0, 0), tuple(gentex.atlas_uv(op.foyer, .5, v, True) for v in (0, 0, 1, 1)))
    else:
        card(poly, kind, zc)
    if op.crowd and op.kind != 'round':  # near crowd layer: alpha-cut silhouettes standing between glass and back wall (parallax at 45 deg)
        wC = min(op.ow * 0.9, 3.6)
        hC = wC * 0.75
        yC = op.crowd_y if op.crowd_y is not None else op.y0 + op.door + 0.1
        u0 = 0.0 if op.crowd == 'club' else 0.5
        zz = max(zc - 0.55, zf + 0.16)   # shallow (lit) windows: the crowd stays behind the wall plane
        M.quad(MAT['crowd'], V(cx - wC / 2, yC, zz), V(cx - wC / 2, yC + hC, zz), V(cx + wC / 2, yC + hC, zz), V(cx + wC / 2, yC, zz), V(0, 0, -1),
               ((u0, 1), (u0, 0), (u0 + .5, 0), (u0 + .5, 1)))


# ------------------------------------------------------------------------------------------------ facade
def corbel_line(M, p0, p1, courses=3, h=0.085, prot0=0.16, step=0.05, coping_w=0.20, coping_back=0.6, mat='brick'):
    """stepped brick corbel under a stone coping along the line p0->p1 (top edge of the wall). s>0 is above the line."""
    for k in range(courses):
        pr = prot0 - step * k
        sweep(M, mat, p0, p1, [(-(k + 1) * h, 0.0), (-(k + 1) * h, -pr), (-k * h, -pr), (-k * h, 0.0)])
    sweep(M, TRIM, p0, p1, [(0.0, coping_back), (0.0, -coping_w), (0.075, -coping_w + 0.03), (0.095, -coping_w + 0.075), (0.095, coping_back)])


def pilaster(M, cx, ytop, w=0.8, base_h=0.75, cap_h=0.62, mat='brick'):
    vbox(M, TRIM, cx, 0.0, base_h * 0.82, w + 0.18, -0.30, 0.2, 0.03)
    vbox(M, TRIM, cx, base_h * 0.82, base_h, w + 0.09, -0.27, 0.2, 0.025)
    vbox(M, mat, cx, base_h, ytop - cap_h, w, -0.22, 0.2, 0.025)
    vbox(M, TRIM, cx, ytop - cap_h, ytop - cap_h * 0.62, w + 0.08, -0.25, 0.2, 0.02)
    vbox(M, TRIM, cx, ytop - cap_h * 0.62, ytop - cap_h * 0.30, w + 0.17, -0.30, 0.2, 0.02)
    vbox(M, TRIM, cx, ytop - cap_h * 0.30, ytop, w + 0.26, -0.35, 0.2, 0.025)


def facade(P):
    """brick facade module. top edge = `profile` [(x, y), ...] (gable, flat or pediment) or the legacy W/eave/pitch pair.
    P['wall'] = wall material key, P['trim'] = material key of the trim (default 'stone'; 'panel' gives a uniform concrete frame)."""
    global TRIM
    prev, TRIM = TRIM, P.get('trim', 'stone')
    try:
        return _facade(P)
    finally:
        TRIM = prev


def _facade(P):
    M = Mesh(UVS)
    W = P['W']
    eave = P['eave']
    if P.get('profile'):
        prof = [tuple(p) for p in P['profile']]
    elif P.get('pitch'):
        tp0 = math.tan(math.radians(P['pitch']))
        prof = [(-W / 2, eave), (0.0, eave + W / 2 * tp0), (W / 2, eave)]
    elif P.get('pediment'):
        pw, pr = P['pediment']
        prof = [(-W / 2, eave), (-pw / 2, eave), (0.0, eave + pr), (pw / 2, eave), (W / 2, eave)]
    else:
        prof = [(-W / 2, eave), (W / 2, eave)]
    def top(x):
        for (xa, ya), (xb, yb) in zip(prof[:-1], prof[1:]):
            if xa - 1e-9 <= x <= xb + 1e-9:
                return ya + (yb - ya) * (x - xa) / max(xb - xa, 1e-9)
        return prof[-1][1]
    T = P.get('reveal', 0.42)
    zc = T + P.get('interior_depth', 0.7)
    ops = [Opening(o) for o in P['openings']]
    xs = {-W / 2, W / 2} | {p[0] for p in prof}
    for o in ops:
        xs.update(o.xs())
    xs = sorted(xs)
    B = MAT[P.get('wall', 'brick')]
    for x0, x1 in zip(xs[:-1], xs[1:]):
        xm = (x0 + x1) / 2
        # every opening that spans this x range cuts the wall (stacked windows on several floors at the same x); wall pieces fill the gaps in between
        hits = sorted((o for o in ops if o.contains(xm)), key=lambda o: o.bottom(xm))
        if P.get('first_opening_only'):
            # KESSEL only: its approved look was built with the older single-cut behaviour (upper windows stay covered by wall). Do not use for new modules.
            hits = [o for o in ops if o.contains(xm)][:1]
        segs, lo0, lo1 = [], 0.0, 0.0
        for o in hits:
            segs.append(((lo0, o.bottom(x0)), (lo1, o.bottom(x1))))
            lo0, lo1 = max(lo0, o.top(x0)), max(lo1, o.top(x1))
        segs.append(((lo0, top(x0)), (lo1, top(x1))))
        for (a0, b0), (a1, b1) in segs:
            if (b0 - a0) < 1e-4 and (b1 - a1) < 1e-4:
                continue
            M.quad(B, V(x0, a0, 0), V(x0, b0, 0), V(x1, b1, 0), V(x1, a1, 0), V(0, 0, -1))
    cut = sorted([(o.cx - o.c - 0.15, o.cx + o.c + 0.15) for o in ops if o.kind != 'round' and o.y0 < 0.7])
    x = -W / 2
    for a, b in cut + [(W / 2, W / 2)]:
        if a - x > 0.3:
            sweep(M, TRIM, (x, 0), (a, 0), [(0, 0.0), (0, -0.08), (0.56, -0.08), (0.62, -0.03), (0.62, 0.0)])
        x = max(x, b)
    for o in ops:
        reveal(M, o, 0.0, T, B)
        stone_surround(M, o)
        if not o.hole:
            glazing(M, o, T * 0.5, T, zc, P.get('frame'))
    for px in P.get('pilasters', []):
        pilaster(M, px, top(px) - 0.18, P.get('pilaster_w', 0.8), mat=P.get('wall', 'brick'))
    pw_ = P.get('pier_w', 0.6)
    for px in P.get('piers', []):  # plain structural piers of the wall material, proud of the facade, on a stone footing
        vbox(M, P.get('wall', 'brick'), px, 0.0, top(px), pw_, -0.17, 0.2, 0.02)
        vbox(M, TRIM, px, 0.0, 0.45, pw_ + 0.1, -0.21, 0.2, 0.03)
    # cornice / rake along every profile segment (stepped brick corbel under a stone coping)
    cb = dict(P.get('corbel', {}))
    if 'wall' in P:
        cb.setdefault('mat', P['wall'])
    for (xa, ya), (xb, yb) in zip(prof[:-1], prof[1:]):
        ea = -0.02 if xa == prof[0][0] else 0.0
        eb = 0.02 if xb == prof[-1][0] else 0.0
        corbel_line(M, (xa + ea, ya), (xb + eb, yb), **cb)
    if P.get('finial', len(prof) == 3 and P.get('pitch')):
        ym = max(p[1] for p in prof)
        vbox(M, TRIM, 0.0, ym - 0.05, ym + 0.42, 0.34, -0.12, 0.4, 0.04)
    for by in ([P['belt']] if P.get('belt') else []) + list(P.get('belts', [])):
        sweep(M, TRIM, (-W / 2, by), (W / 2, by), [(-0.06, 0.0), (-0.06, -0.10), (0.06, -0.10), (0.09, -0.07), (0.09, 0.0)])
    return M


def skylight(M, org, ex, ey, ez, sb, sa, curb=0.14, depth=0.95):
    """realistic roof light: opening in the roof plane (cut by the caller), a lit attic shaft below, a flashed curb, aluminium-framed glazing bars and a
    glass pane. org = corner on the roof plane; ex = up-slope, ey = slope normal (up), ez = along the ridge; sb/sa = size up-slope / along ridge."""
    S = MAT['steel']
    dn = -ey
    # shaft walls (lit attic), seen through the glass from above at ~45 deg
    for (p, q, n) in ((org, org + ez * sa, ex), (org + ex * sb, org + ex * sb + ez * sa, -ex), (org, org + ex * sb, ez), (org + ez * sa, org + ez * sa + ex * sb, -ez)):
        uvs = tuple(gentex.atlas_uv('attic', .5, v, True) for v in (0, 0, 1, 1))
        M.quad(MAT['interior'], p, q, q + dn * depth, p + dn * depth, n, uvs)
    # back card: attic floor/ceiling with rafters, seen straight down
    c0 = org + dn * depth
    M.quad(MAT['interior'], c0, c0 + ex * sb, c0 + ex * sb + ez * sa, c0 + ez * sa, ey,
           (gentex.atlas_uv('attic', 0, 0), gentex.atlas_uv('attic', 1, 0), gentex.atlas_uv('attic', 1, 1), gentex.atlas_uv('attic', 0, 1)))
    # curb (raised frame, sloped top) and flashing apron below the lower edge
    fw = 0.09
    obox(M, S, org + ex * -fw - ez * fw, ex, ey, ez, fw, curb, sa + 2 * fw)
    obox(M, S, org + ex * sb - ez * fw, ex, ey, ez, fw, curb + 0.04, sa + 2 * fw)
    obox(M, S, org - ez * fw, ex, ey, ez, sb, curb, fw)
    obox(M, S, org + ez * sa, ex, ey, ez, sb, curb, fw)
    # lower apron: thin plate lying on the roof in front of the curb
    obox(M, S, org - ex * 0.42 - ez * (fw + 0.04), ex, ey, ez, 0.42, 0.012, sa + 2 * fw + 0.08)
    # glazing: pane + thin chamfered glazing bars (aluminium look)
    gy = curb - 0.02
    g0 = org + ey * gy
    M.quad(MAT['glass'], g0, g0 + ex * sb, g0 + ex * sb + ez * sa, g0 + ez * sa, ey)
    nzs = max(2, int(round(sa / 0.7)))
    nxs = max(2, int(round(sb / 0.7)))
    for k in range(0, nzs + 1):
        obox(M, S, g0 + ez * (sa * k / nzs - 0.018 if 0 < k < nzs else (0 if k == 0 else sa - 0.036)) , ex, ey, ez, sb, 0.045, 0.036)
    for k in range(0, nxs + 1):
        obox(M, S, g0 + ex * (sb * k / nxs - 0.018 if 0 < k < nxs else (0 if k == 0 else sb - 0.036)), ex, ey, ez, 0.036, 0.045, sa)


def roof_gable(P):
    M = Mesh(UVS)
    W, D, pitch = P['W'], P['D'], math.radians(P['pitch'])
    eave = P['eave']
    ov = P.get('overhang', 0.45)
    z0 = P.get('z0', 0.55)
    tp = math.tan(pitch)
    cs, sn = math.cos(pitch), math.sin(pitch)
    t_ = 0.05
    R = MAT['roof']
    for sgn in (-1, 1):
        xe = sgn * (W / 2 + ov)
        ye = eave - ov * tp + 0.02
        xr = 0.0
        yr = eave + (W / 2) * tp + 0.02
        L = math.hypot(xr - xe, yr - ye)
        n_up = V(-sn if sgn < 0 else sn, cs, 0)
        tdir = V((xr - xe) / L, (yr - ye) / L, 0)
        sks = [sk for sk in P.get('skylights', []) if sk['side'] == sgn]
        # roof plane as a grid of cells with the skylight openings left out (a real hole, not a decal)
        zs = sorted({z0, D} | {sk['z'] + d * sk['a'] / 2 for sk in sks for d in (-1, 1)})
        ss = sorted({0.0, L} | {sk['s'] + d * sk['b'] / 2 for sk in sks for d in (-1, 1)})
        for za, zb in zip(zs[:-1], zs[1:]):
            for sa_, sb_ in zip(ss[:-1], ss[1:]):
                zm, sm = (za + zb) / 2, (sa_ + sb_) / 2
                if any(abs(zm - sk['z']) < sk['a'] / 2 and abs(sm - sk['s']) < sk['b'] / 2 for sk in sks):
                    continue
                P_ = lambda s_, z_: V(xe, ye, 0) + tdir * s_ + V(0, 0, z_)
                M.quad(R, P_(sa_, za), P_(sb_, za), P_(sb_, zb), P_(sa_, zb), n_up, ((za, sa_), (za, sb_), (zb, sb_), (zb, sa_)))
        a = V(xe, ye, z0); b = V(xr, yr, z0); c = V(xr, yr, D); d = V(xe, ye, D)
        a2, b2, c2, d2 = (a - n_up * t_, b - n_up * t_, c - n_up * t_, d - n_up * t_)
        M.quad(MAT['steel'], a2, a, d, d2, V(sgn, -0.0, 0) + V(0, -0.3, 0))
        M.quad(MAT['steel'], a2, b2, b, a, V(0, 0, -1))
        M.quad(MAT['steel'], d2, c2, c, d, V(0, 0, 1))
        fh = 0.15
        M.quad(MAT['steel'], V(xe, ye - fh, z0), V(xe, ye, z0), V(xe, ye, D), V(xe, ye - fh, D), V(sgn, 0, 0))
        gr, gn = 0.085, 8
        gx = xe + sgn * (0.02 + gr)
        for i in range(gn):
            t0 = math.pi * i / gn
            t1 = math.pi * (i + 1) / gn
            p = lambda t, z: V(gx + sgn * gr * math.cos(t), ye - fh * 0.6 - gr * math.sin(t), z)
            M.quad(MAT['steel'], p(t0, z0), p(t1, z0), p(t1, D), p(t0, D), V(sgn * math.cos((t0 + t1) / 2), -math.sin((t0 + t1) / 2), 0) * -1)
        for sk in sks:
            org = V(xe, ye, 0) + tdir * (sk['s'] - sk['b'] / 2) + V(0, 0, sk['z'] - sk['a'] / 2)
            skylight(M, org, tdir, n_up, V(0, 0, 1), sk['b'], sk['a'])
    for sgn in (-1, 1):
        a = V(sgn * 0.26, (eave + (W / 2) * tp) - 0.26 * tp + 0.095, z0)
        b = V(0, eave + (W / 2) * tp + 0.16, z0)
        a2 = a + V(0, 0, D - z0)
        b2 = b + V(0, 0, D - z0)
        M.quad(MAT['steel'], a, b, b2, a2, V(sgn * sn, cs, 0))
        M.quad(MAT['steel'], a, a2, a2 - V(0, 0.03, 0), a - V(0, 0.03, 0), V(sgn, 0, 0))
    return M


# ------------------------------------------------------------------------------------------------ textures + emit
def write_textures(out, size=512):
    """all generated textures + material descriptors (kit.json format). Consolidated: one interior atlas, one crowd atlas, one foliage atlas,
    two additive glow materials share one glow texture each."""
    tex = pathlib.Path(out) / 'textures'
    tex.mkdir(parents=True, exist_ok=True)
    mats = {}
    for key, fn, seed, sz in (('Brick', brick, 11, size), ('Stone', sandstone, 23, size), ('RoofSeam', roof_seam, 31, size), ('Slabs', gentex.slabs, 41, size),
                              ('Asphalt', gentex.asphalt, 47, size), ('Concrete', gentex.concrete, 53, size), ('Corrugated', gentex.corrugated, 59, size), ('Panel', gentex.panel, 61, size)):
        a, n, o = fn(sz, seed)
        for suf, arr in (('BaseColor', a), ('Normal', n), ('ORM', o)):
            to_img(arr).save(tex / f'GEN_{key}_{suf}.jpg', quality=88, optimize=True)
        mats['GEN_' + key] = {'albedo': f'GEN_{key}_BaseColor.jpg', 'orm': f'GEN_{key}_ORM.jpg', 'normal': f'GEN_{key}_Normal.jpg', 'base': None, 'metal': None, 'rough': None, 'blend': False}
    mats['GEN_RoofSeam']['metal'] = 0.55
    mats['GEN_Asphalt'].update({'metal': 0.0, 'env': 0.9})
    mats['GEN_Slabs'].update({'metal': 0.0, 'env': 0.5})
    gentex.interior_atlas().save(tex / 'GEN_Interior.jpg', quality=90, optimize=True)
    mats['GEN_Interior'] = {'emissive': True, 'albedo': 'GEN_Interior.jpg', 'k': 0.75, 'blend': False}
    gentex.crowd_atlas().save(tex / 'GEN_Crowd.png', optimize=True)
    mats['GEN_Crowd'] = {'emissive': True, 'alphatest': True, 'albedo': 'GEN_Crowd.png', 'k': 0.8, 'blend': False}
    gentex.glow_pool().save(tex / 'GEN_GlowPool.png', optimize=True)
    gentex.glow_cone().save(tex / 'GEN_GlowCone.png', optimize=True)
    gentex.glow_wash().save(tex / 'GEN_GlowWash.png', optimize=True)
    import genpeople
    genpeople.palette_image().save(tex / 'GEN_Folk.png', optimize=True)
    mats['GEN_GlowWarm'] = {'emissive': True, 'additive': True, 'albedo': 'GEN_GlowPool.png', 'base': [1.0, 0.62, 0.30, 1.0], 'k': 0.34, 'blend': False}
    mats['GEN_GlowWarmWash'] = {'emissive': True, 'additive': True, 'albedo': 'GEN_GlowWash.png', 'base': [1.0, 0.52, 0.2, 1.0], 'k': 0.75, 'blend': False}
    mats['GEN_GlowWarmCone'] = {'emissive': True, 'additive': True, 'albedo': 'GEN_GlowCone.png', 'base': [1.0, 0.66, 0.34, 1.0], 'k': 0.42, 'blend': False}
    mats['GEN_GlowViolet'] = {'emissive': True, 'additive': True, 'albedo': 'GEN_GlowPool.png', 'base': [0.62, 0.28, 1.0, 1.0], 'k': 0.30, 'blend': False}
    gentex.foliage().save(tex / 'GEN_Foliage.png', optimize=True)
    mats['GEN_Foliage'] = {'alphatest': True, 'albedo': 'GEN_Foliage.png', 'base': [1.0, 1.0, 1.0, 1.0], 'metal': 0.0, 'rough': 0.8, 'blend': False}
    mats['GEN_Steel'] = {'base': [0.050, 0.054, 0.064, 1.0], 'metal': 0.85, 'rough': 0.42, 'blend': False, 'env': 0.6}
    mats['GEN_Glass'] = {'base': [0.55, 0.68, 0.9, 0.10], 'metal': 0.0, 'rough': 0.05, 'blend': True, 'env': 0.9}
    mats['GEN_Wood'] = {'base': [0.16, 0.085, 0.045, 1.0], 'metal': 0.0, 'rough': 0.62, 'blend': False}
    mats['GEN_Bulb'] = {'emissive': True, 'base': [1.0, 0.78, 0.46, 1.0], 'k': 1.5, 'blend': False}
    mats['GEN_SignGold'] = {'base': [0.55, 0.40, 0.14, 1.0], 'metal': 0.9, 'rough': 0.35, 'blend': False}
    mats['GEN_ConeOrange'] = {'base': [0.85, 0.28, 0.06, 1.0], 'metal': 0.0, 'rough': 0.6, 'blend': False}
    mats['GEN_ConeWhite'] = {'base': [0.78, 0.78, 0.74, 1.0], 'metal': 0.0, 'rough': 0.6, 'blend': False}
    mats['GEN_Rubber'] = {'base': [0.04, 0.04, 0.045, 1.0], 'metal': 0.0, 'rough': 0.8, 'blend': False}
    mats['GEN_Soil'] = {'base': [0.07, 0.05, 0.04, 1.0], 'metal': 0.0, 'rough': 0.95, 'blend': False}
    mats['GEN_Puddle'] = {'base': [0.03, 0.045, 0.08, 0.82], 'metal': 0.0, 'rough': 0.04, 'blend': True, 'env': 1.0}
    for nm, col in (('GEN_Skin', [0.42, 0.27, 0.2]), ('GEN_HairDark', [0.03, 0.025, 0.025]), ('GEN_HairLight', [0.32, 0.22, 0.1]), ('GEN_Pants', [0.05, 0.055, 0.08]),
                    ('GEN_JacketA', [0.10, 0.11, 0.16]), ('GEN_JacketB', [0.36, 0.08, 0.08]), ('GEN_JacketC', [0.14, 0.22, 0.2]), ('GEN_JacketD', [0.55, 0.42, 0.22])):
        mats[nm] = {'base': col + [1.0], 'metal': 0.0, 'rough': 0.85, 'blend': False}
    mats['GEN_Folk'] = {'albedo': 'GEN_Folk.png', 'base': [1.0, 1.0, 1.0, 1.0], 'metal': 0.0, 'rough': 0.85, 'blend': False}
    mats['GEN_Cloth'] = {'base': [0.20, 0.025, 0.04, 1.0], 'metal': 0.0, 'rough': 0.9, 'blend': False}
    return mats


GENS = {'facade': facade, 'roof_gable': roof_gable}


def build_all(spec, out):
    import genarch, genarch2, genarch3
    GENS.update(genarch.GENS)
    GENS.update(genarch2.GENS)
    GENS.update(genarch3.GENS)
    mats = write_textures(out)
    mats.update(genarch3.paint_materials(out))
    mods = {}
    for s in spec:
        M = GENS[s['gen']](s['params'])
        mods[s['name']] = genarch3.merge_paint(M.export())
        print(f"  {s['name']}: {M.stats()} tris")
    return mods, mats
