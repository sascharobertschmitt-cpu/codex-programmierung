"""Parametric architecture modules for the AFTERHOURS kit (extends the Quaternius-based kit; reusable for any lot).
build_all(spec, out_dir) -> (modules, materials). `spec` is the `generated` list from modules.manifest.json:
  {"name": "Gen_Front_Hall3", "gen": "facade", "params": {...}}
Generators: facade (brick wall with arch/rect/round openings, steel glazing, stone surrounds, pilasters, corbel cornice or stepped gable),
roof_gable (standing-seam metal gable roof with gutters, ridge cap, skylights). All geometry is real (no texture-only windows), UVs are world
projected so modules tile seamlessly. Front looks -Z, depth +Z, y up, x centred."""
import math
import pathlib
import numpy as np
from genlib import Mesh, V, brick, sandstone, roof_seam, paving, interior_card, to_img

MAT = {'brick': 'GEN_Brick', 'stone': 'GEN_Stone', 'roof': 'GEN_RoofSeam', 'steel': 'GEN_Steel', 'glass': 'GEN_Glass', 'paving': 'GEN_Paving',
       'violet': 'GEN_EmiViolet', 'amber': 'GEN_EmiAmber', 'dark_violet': 'GEN_EmiDark_violet', 'dark_amber': 'GEN_EmiDark_amber'}
UVS = {MAT['brick']: 0.5, MAT['stone']: 0.5, MAT['paving']: 0.5, MAT['roof']: 1.0}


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
        uv = ((s * .5, z0 * .5), (s * .5, z1 * .5), ((s + l) * .5, z1 * .5), ((s + l) * .5, z0 * .5)) if uvmode == 'brick' else None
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
            M.quad(MAT['stone'], pts(t0, ri, -p), pts(t1, ri, -p), pts(t1, ro, -p), pts(t0, ro, -p), V(0, 0, -1))
            M.quad(MAT['stone'], pts(t0, ro, -p), pts(t1, ro, -p), pts(t1, ro, 0), pts(t0, ro, 0), V(math.cos((t0 + t1) / 2), math.sin((t0 + t1) / 2), 0))
            M.quad(MAT['stone'], pts(t0, ri, -p), pts(t0, ro, -p), pts(t0, ro, 0), pts(t0, ri, 0), V(math.sin(t0), -math.cos(t0), 0))
            M.quad(MAT['stone'], pts(t1, ri, -p), pts(t1, ro, -p), pts(t1, ro, 0), pts(t1, ri, 0), V(-math.sin(t1), math.cos(t1), 0))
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
            M.quad(MAT['stone'], pts(t0, ri, -p), pts(t1, ri, -p), pts(t1, ro, -p), pts(t0, ro, -p), V(0, 0, -1))
            M.quad(MAT['stone'], pts(t0, ro, -p), pts(t1, ro, -p), pts(t1, ro, 0), pts(t0, ro, 0), V(math.cos(tm), math.sin(tm), 0))
            M.quad(MAT['stone'], pts(t0, ri, -p), pts(t0, ro, -p), pts(t0, ro, 0), pts(t0, ri, 0), V(-math.sin(t0), math.cos(t0), 0) * (1 if a0 > a1 else -1))
            M.quad(MAT['stone'], pts(t1, ri, -p), pts(t1, ro, -p), pts(t1, ro, 0), pts(t1, ri, 0), V(math.sin(t1), -math.cos(t1), 0) * (1 if a0 > a1 else -1))
            M.quad(MAT['stone'], pts(t0, ri, -p), pts(t1, ri, -p), pts(t1, ri, 0), pts(t0, ri, 0), V(-math.cos(tm), -math.sin(tm), 0))
        # impost blocks where the arch springs from the jambs
        for sgn in (-1, 1):
            xx = op.cx + sgn * op.c
            vbox(M, 'stone', xx + sgn * 0.09, op.sp - 0.26, op.sp + 0.02, 0.34, -0.10, 0.0, 0.025)
    else:
        sweep(M, 'stone', (op.cx - op.c - 0.14, op.sp), (op.cx + op.c + 0.14, op.sp), [(0, 0.0), (0, -0.09), (0.30, -0.09), (0.34, -0.05), (0.34, 0.0)])
    # sill
    sweep(M, 'stone', (op.cx - op.c - 0.12, op.y0 - 0.14), (op.cx + op.c + 0.12, op.y0 - 0.14), [(0, 0.0), (0, -0.17), (0.11, -0.17), (0.14, -0.14), (0.14, 0.0)])


def glazing(M, op, zf, T, zc, sty):
    """steel frame + glass + interior box for a lit window"""
    w1, w2, d = 0.095, 0.042, 0.085
    c, cx = op.c, op.cx
    if op.kind == 'round':
        M.arc_bar(MAT['steel'], op.cx, op.cy, op.r - 0.05, 0, 2 * math.pi, 0.09, d, zf, 24)
        M.bar(MAT['steel'], (op.cx - op.r + 0.04, op.cy), (op.cx + op.r - 0.04, op.cy), w2, d, zf)
        M.bar(MAT['steel'], (op.cx, op.cy - op.r + 0.04), (op.cx, op.cy + op.r - 0.04), w2, d, zf)
        M.arc_bar(MAT['steel'], op.cx, op.cy, op.r * 0.55, 0, 2 * math.pi, w2, d, zf, 16)
    else:
        y0, sp = op.y0, op.sp
        M.bar(MAT['steel'], (cx - c + 0.047, y0), (cx - c + 0.047, sp), w1, d + 0.02, zf - 0.01)
        M.bar(MAT['steel'], (cx + c - 0.047, y0), (cx + c - 0.047, sp), w1, d + 0.02, zf - 0.01)
        M.bar(MAT['steel'], (cx - c, y0 + 0.047), (cx + c, y0 + 0.047), w1, d + 0.02, zf - 0.01)
        fanned = op.rise >= 0.55 * c and op.rise > 0.7
        if op.rise > 0:
            a0 = math.atan2(sp - op.ccy, -c)
            a1 = math.atan2(sp - op.ccy, c)
            M.arc_bar(MAT['steel'], cx, op.ccy, op.R - 0.047, a0, a1, w1, d + 0.02, zf - 0.01, op.n)
        else:
            M.bar(MAT['steel'], (cx - c, sp - 0.047), (cx + c, sp - 0.047), w1, d + 0.02, zf - 0.01)
        ncell = max(2, int(round(op.ow / 0.6)))
        for k in range(1, ncell):
            x = cx - c + op.ow * k / ncell
            ytop = sp if (op.rise > 0 and fanned) else (op.top(x) - 0.03 if op.rise > 0 else sp - 0.03)
            M.bar(MAT['steel'], (x, y0 + 0.04), (x, ytop), w2, d, zf)
        nh = max(1, int(round((sp - y0) / 0.78)))
        for j in range(1, nh + 1):
            y = y0 + (sp - y0) * j / nh
            if j == nh and op.rise == 0:
                continue
            M.bar(MAT['steel'], (cx - c + 0.03, y), (cx + c - 0.03, y), w2, d, zf)
        if op.rise > 0 and fanned:
            nr = max(3, int(round((a0 - a1) / math.radians(15))))
            for k in range(1, nr):
                t = a0 + (a1 - a0) * k / nr
                M.bar(MAT['steel'], (cx + 0.16 * math.cos(t), op.ccy + 0.16 * math.sin(t)), (cx + (op.R - 0.047) * math.cos(t), op.ccy + (op.R - 0.047) * math.sin(t)), w2, d, zf)
            for fr in (0.5, 0.76):
                M.arc_bar(MAT['steel'], cx, op.ccy, op.R * fr, a0, a1, w2, d, zf, op.n)
    poly = op.outline()
    # glass pane and interior box
    zg = zf + 0.10
    fan(M, MAT['glass'], poly, zg, V(0, 0, -1))
    bx0 = min(p[0] for p in poly)
    bx1 = max(p[0] for p in poly)
    by0 = min(p[1] for p in poly)
    by1 = max(p[1] for p in poly)
    uv = lambda x, y: ((x - bx0) / (bx1 - bx0), (by1 - y) / (by1 - by0))
    reveal(M, op, T, zc, MAT['dark_' + op.interior], uvmode=None)
    fan(M, MAT[op.interior], poly, zc, V(0, 0, -1), uv)


# ------------------------------------------------------------------------------------------------ facade
def corbel_line(M, p0, p1, courses=3, h=0.085, prot0=0.16, step=0.05, coping_w=0.20, coping_back=0.6):
    """stepped brick corbel under a stone coping along the line p0->p1 (top edge of the wall). s>0 is above the line."""
    for k in range(courses):
        pr = prot0 - step * k
        sweep(M, 'brick', p0, p1, [(-(k + 1) * h, 0.0), (-(k + 1) * h, -pr), (-k * h, -pr), (-k * h, 0.0)])
    sweep(M, 'stone', p0, p1, [(0.0, coping_back), (0.0, -coping_w), (0.075, -coping_w + 0.03), (0.095, -coping_w + 0.075), (0.095, coping_back)])


def pilaster(M, cx, ytop, w=0.8, base_h=0.75, cap_h=0.62):
    vbox(M, 'stone', cx, 0.0, base_h * 0.82, w + 0.18, -0.30, 0.2, 0.03)
    vbox(M, 'stone', cx, base_h * 0.82, base_h, w + 0.09, -0.27, 0.2, 0.025)
    vbox(M, 'brick', cx, base_h, ytop - cap_h, w, -0.22, 0.2, 0.025)
    vbox(M, 'stone', cx, ytop - cap_h, ytop - cap_h * 0.62, w + 0.08, -0.25, 0.2, 0.02)
    vbox(M, 'stone', cx, ytop - cap_h * 0.62, ytop - cap_h * 0.30, w + 0.17, -0.30, 0.2, 0.02)
    vbox(M, 'stone', cx, ytop - cap_h * 0.30, ytop, w + 0.26, -0.35, 0.2, 0.025)


def facade(P):
    M = Mesh(UVS)
    W = P['W']
    eave = P['eave']
    tp = math.tan(math.radians(P['pitch'])) if P.get('pitch') else 0.0
    T = P.get('reveal', 0.42)
    zc = T + P.get('interior_depth', 0.7)
    ops = [Opening(o) for o in P['openings']]
    top = lambda x: eave + (W / 2 - abs(x)) * tp
    xs = {-W / 2, W / 2}
    if tp:
        xs.add(0.0)
    for o in ops:
        xs.update(o.xs())
    xs = sorted(xs)
    B = MAT['brick']
    for x0, x1 in zip(xs[:-1], xs[1:]):
        xm = (x0 + x1) / 2
        hit = next((o for o in ops if o.contains(xm)), None)
        if hit is None:
            segs = [((0.0, top(x0)), (0.0, top(x1)))]
        else:
            segs = [((0.0, hit.bottom(x0)), (0.0, hit.bottom(x1))), ((hit.top(x0), top(x0)), (hit.top(x1), top(x1)))]
        for (a0, b0), (a1, b1) in segs:
            if (b0 - a0) < 1e-4 and (b1 - a1) < 1e-4:
                continue
            M.quad(B, V(x0, a0, 0), V(x0, b0, 0), V(x1, b1, 0), V(x1, a1, 0), V(0, 0, -1))
    # plinth course (skip where openings reach the floor)
    cut = sorted([(o.cx - o.c - 0.15, o.cx + o.c + 0.15) for o in ops if o.kind != 'round' and o.y0 < 0.7])
    x = -W / 2
    for a, b in cut + [(W / 2, W / 2)]:
        if a - x > 0.3:
            sweep(M, 'stone', (x, 0), (a, 0), [(0, 0.0), (0, -0.08), (0.56, -0.08), (0.62, -0.03), (0.62, 0.0)])
        x = max(x, b)
    for o in ops:
        reveal(M, o, 0.0, T, B)
        stone_surround(M, o)
        glazing(M, o, T * 0.5, T, zc, P.get('frame'))
    # pilasters follow the roof line
    for px in P.get('pilasters', []):
        pilaster(M, px, top(px) - 0.18, P.get('pilaster_w', 0.8))
    # cornice / rake
    if tp:
        corbel_line(M, (-W / 2 - 0.02, top(-W / 2) + 0.0), (0.0, top(0.0)))
        corbel_line(M, (0.0, top(0.0)), (W / 2 + 0.02, top(W / 2)))
        vbox(M, 'stone', 0.0, top(0.0) - 0.05, top(0.0) + 0.42, 0.34, -0.12, 0.4, 0.04)
    else:
        corbel_line(M, (-W / 2 - 0.02, eave), (W / 2 + 0.02, eave))
        if P.get('belt'):
            sweep(M, 'stone', (-W / 2, P['belt']), (W / 2, P['belt']), [(-0.06, 0.0), (-0.06, -0.10), (0.06, -0.10), (0.09, -0.07), (0.09, 0.0)])
    return M


# ------------------------------------------------------------------------------------------------ roof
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
        # outward (up) normal of the slope: left slope rises toward +x => normal (-sin, cos); right slope => (+sin, cos)
        n_up = V(-sn if sgn < 0 else sn, cs, 0)
        a = V(xe, ye, z0)
        b = V(xr, yr, z0)
        c = V(xr, yr, D)
        d = V(xe, ye, D)
        M.quad(R, a, b, c, d, n_up, ((z0, 0.0), (z0, L), (D, L), (D, 0.0)))
        # thickness: eave edge, front edge
        a2, b2, c2, d2 = (a - n_up * t_, b - n_up * t_, c - n_up * t_, d - n_up * t_)
        M.quad(MAT['steel'], a2, a, d, d2, V(sgn, -0.0, 0) + V(0, -0.3, 0))
        M.quad(MAT['steel'], a2, b2, b, a, V(0, 0, -1))
        M.quad(MAT['steel'], d2, c2, c, d, V(0, 0, 1))
        # fascia + half-round gutter along the eave (z axis)
        fh = 0.15
        M.quad(MAT['steel'], V(xe, ye - fh, z0), V(xe, ye, z0), V(xe, ye, D), V(xe, ye - fh, D), V(sgn, 0, 0))
        gr, gn = 0.085, 8
        gx = xe + sgn * (0.02 + gr)
        for i in range(gn):
            t0 = math.pi * i / gn
            t1 = math.pi * (i + 1) / gn
            p = lambda t, z: V(gx + sgn * gr * math.cos(t), ye - fh * 0.6 - gr * math.sin(t), z)
            M.quad(MAT['steel'], p(t0, z0), p(t1, z0), p(t1, D), p(t0, D), V(sgn * math.cos((t0 + t1) / 2), -math.sin((t0 + t1) / 2), 0) * -1)
        # skylights
        for sk in P.get('skylights', []):
            if sk['side'] != sgn:
                continue
            sz, ss, sa, sb = sk['z'], sk['s'], sk['a'], sk['b']  # centre z, distance up-slope from eave, size along z, size up-slope
            tdir = V((xr - xe) / L, (yr - ye) / L, 0)
            org = V(xe, ye, 0) + tdir * ss
            ez = V(0, 0, 1)
            ey = n_up
            ex = tdir
            curb, fw = 0.11, 0.10
            base = org + ex * (-sb / 2) + ez * (sz - sa / 2)
            obox(M, MAT['steel'], base, ex, ey, ez, sb, curb, fw)
            obox(M, MAT['steel'], base + ez * (sa - fw), ex, ey, ez, sb, curb, fw)
            obox(M, MAT['steel'], base, ex, ey, ez, fw, curb, sa)
            obox(M, MAT['steel'], base + ex * (sb - fw), ex, ey, ez, fw, curb, sa)
            nzs = max(2, int(round(sa / 0.62)))
            nxs = max(2, int(round(sb / 0.62)))
            for k in range(1, nzs):
                obox(M, MAT['steel'], base + ez * (sa * k / nzs - 0.02) + ey * 0.04, ex, ey, ez, sb, 0.065, 0.04)
            for k in range(1, nxs):
                obox(M, MAT['steel'], base + ex * (sb * k / nxs - 0.02) + ey * 0.04, ex, ey, ez, 0.04, 0.065, sa)
            gb = base + ey * 0.07
            gA, gB, gC, gD = gb, gb + ex * sb, gb + ex * sb + ez * sa, gb + ez * sa
            M.quad(MAT['dark_amber'], gA, gB, gC, gD, ey)
    # ridge cap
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
    tex = pathlib.Path(out) / 'textures'
    tex.mkdir(parents=True, exist_ok=True)
    mats = {}
    for key, fn, seed in (('Brick', brick, 11), ('Stone', sandstone, 23), ('RoofSeam', roof_seam, 31), ('Paving', paving, 41)):
        a, n, o = fn(size, seed)
        for suf, arr in (('BaseColor', a), ('Normal', n), ('ORM', o)):
            to_img(arr).save(tex / f'GEN_{key}_{suf}.jpg', quality=88, optimize=True)
        mats['GEN_' + key] = {'albedo': f'GEN_{key}_BaseColor.jpg', 'orm': f'GEN_{key}_ORM.jpg', 'normal': f'GEN_{key}_Normal.jpg', 'base': None, 'metal': None, 'rough': None, 'blend': False}
    mats['GEN_RoofSeam']['metal'] = 0.55
    for kind, name in (('violet', 'GEN_EmiViolet'), ('amber', 'GEN_EmiAmber')):
        to_img(interior_card(384, 768 if kind == 'violet' else 512, kind, 5 if kind == 'violet' else 6)).save(tex / f'{name}.jpg', quality=88, optimize=True)
        mats[name] = {'emissive': True, 'albedo': f'{name}.jpg', 'k': 0.8, 'blend': False}
    mats['GEN_EmiDark_violet'] = {'emissive': True, 'base': [0.20, 0.07, 0.36, 1.0], 'blend': False}
    mats['GEN_EmiDark_amber'] = {'emissive': True, 'base': [0.55, 0.26, 0.08, 1.0], 'blend': False}
    mats['GEN_Steel'] = {'base': [0.050, 0.054, 0.064, 1.0], 'metal': 0.85, 'rough': 0.42, 'blend': False}
    mats['GEN_Glass'] = {'base': [0.55, 0.68, 0.9, 0.06], 'metal': 0.0, 'rough': 0.06, 'blend': True}
    return mats


GENS = {'facade': facade, 'roof_gable': roof_gable}


def build_all(spec, out):
    mats = write_textures(out)
    mods = {}
    for s in spec:
        M = GENS[s['gen']](s['params'])
        mods[s['name']] = M.export()
        print(f"  {s['name']}: {M.stats()} tris")
    return mods, mats
