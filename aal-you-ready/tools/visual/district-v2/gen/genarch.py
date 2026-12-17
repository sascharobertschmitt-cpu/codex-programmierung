"""Second generator set (reusable beyond the Kesselhaus): canopy, chimney, lamps, fences/gates, plot props, bistro furniture, planters with
foliage cards, ivy strips, ground tiles, light decals, sign frame. All geometry is original and deterministic. Same conventions as gen_modules:
front looks -Z, depth +Z, y up, x centred. Imported lazily by gen_modules.build_all."""
import math
import numpy as np
from genlib import Mesh, V
import gen_modules as G
from gen_modules import MAT, UVS, sweep, vbox, obox


def lathe(M, m, prof, seg=16, cx=0.0, cz=0.0, uvs=0.5, a0=0.0, a1=2 * math.pi):
    """solid of revolution around the vertical axis through (cx, cz); prof = [(r, y), ...] listed bottom to top; outward normals from the profile"""
    for i in range(len(prof) - 1):
        (r0, y0), (r1, y1) = prof[i], prof[i + 1]
        dr, dy = r1 - r0, y1 - y0
        if abs(dr) < 1e-9 and abs(dy) < 1e-9:
            continue
        for k in range(seg):
            t0 = a0 + (a1 - a0) * k / seg
            t1 = a0 + (a1 - a0) * (k + 1) / seg
            tm = (t0 + t1) / 2
            P = lambda r, y, t: V(cx + r * math.cos(t), y, cz + r * math.sin(t))
            n = V(dy * math.cos(tm), -dr, dy * math.sin(tm))
            rm = (r0 + r1) / 2
            u0, u1 = t0 * max(rm, 0.05) * uvs, t1 * max(rm, 0.05) * uvs
            v0, v1 = -y0 * uvs, -y1 * uvs
            M.quad(m, P(r0, y0, t0), P(r0, y0, t1), P(r1, y1, t1), P(r1, y1, t0), n, ((u0, v0), (u1, v0), (u1, v1), (u0, v1)))


def post(M, m, x, z, y0, y1, r=0.05, seg=8):
    lathe(M, m, [(r, y0), (r, y1)], seg, x, z)


def rod(M, m, p0, p1, r=0.02, seg=6):
    """cylinder between two 3D points"""
    p0, p1 = V(*p0), V(*p1)
    u = p1 - p0
    L = np.linalg.norm(u)
    if L < 1e-6:
        return
    u /= L
    a = V(0, 1, 0) if abs(u[1]) < 0.9 else V(1, 0, 0)
    e1 = np.cross(u, a)
    e1 /= np.linalg.norm(e1)
    e2 = np.cross(u, e1)
    for k in range(seg):
        t0, t1 = 2 * math.pi * k / seg, 2 * math.pi * (k + 1) / seg
        c0, c1 = e1 * math.cos(t0) + e2 * math.sin(t0), e1 * math.cos(t1) + e2 * math.sin(t1)
        M.quad(m, p0 + c0 * r, p0 + c1 * r, p1 + c1 * r, p1 + c0 * r, (c0 + c1))


# ------------------------------------------------------------------------------------------------ canopy (pent roof on steel posts, string lights)
def canopy(P):
    """P: W (width), D (projection, toward -z), y (underside at the wall), drop (fall over D), posts (x list), bulbs (count)"""
    M = Mesh(UVS)
    W, D, y, drop = P['W'], P['D'], P['y'], P.get('drop', 0.5)
    t = 0.16
    xl, xr = -W / 2, W / 2
    S, R = MAT['steel'], MAT['roof']
    yf = y - drop
    # roof plane (standing seam, seams run down the slope)
    n = V(0, 1, -drop / D)
    M.quad(R, V(xl, y + t, 0), V(xr, y + t, 0), V(xr, yf + t, -D), V(xl, yf + t, -D), n, ((0, 0), (W, 0), (W, math.hypot(D, drop)), (0, math.hypot(D, drop))))
    # steel fascia (front + sides) and underside
    M.quad(S, V(xl, yf - 0.02, -D), V(xr, yf - 0.02, -D), V(xr, yf + t, -D), V(xl, yf + t, -D), V(0, 0, -1))
    for sx in (-1, 1):
        M.quad(S, V(sx * W / 2, y - 0.02, 0), V(sx * W / 2, y + t, 0), V(sx * W / 2, yf + t, -D), V(sx * W / 2, yf - 0.02, -D), V(sx, 0, 0))
    M.quad(S, V(xl, y - 0.02, 0), V(xr, y - 0.02, 0), V(xr, yf - 0.02, -D), V(xl, yf - 0.02, -D), V(0, -1, 0))
    M.quad(S, V(xl, y + t, 0), V(xr, y + t, 0), V(xr, y - 0.02, 0), V(xl, y - 0.02, 0), V(0, 0, 1))
    # slim posts at the front corners + knee braces (flat bars) toward the underside
    for px in P.get('posts', [xl + 0.25, xr - 0.25]):
        post(M, S, px, -D + 0.2, 0.0, yf - 0.02, 0.055)
        lathe(M, S, [(0.11, 0.0), (0.11, 0.05), (0.06, 0.07)], 8, px, -D + 0.2)
        M.box(S, px - 0.05, px + 0.05, yf - 0.34, yf - 0.02, -D + 0.1, -D + 0.3)
    # string lights along the front fascia: catenary swags with warm bulbs
    nb = P.get('bulbs', 14)
    xs = np.linspace(xl + 0.25, xr - 0.25, nb)
    for i, x in enumerate(xs):
        sag = 0.14 * math.sin(math.pi * ((i % 4) + 0.5) / 4)
        yb = yf - 0.02 - 0.08 - sag
        M.box(MAT['steel'], x - 0.004, x + 0.004, yb + 0.02, yf - 0.02, -D - 0.03, -D - 0.022)
        lathe(M, 'GEN_Bulb', [(0.0, yb - 0.05), (0.045, yb - 0.02), (0.05, yb + 0.02), (0.0, yb + 0.05)], 6, x, -D - 0.06)
    return M


# ------------------------------------------------------------------------------------------------ chimney
def chimney(P):
    """tapered round brick stack with a corbelled crown. h = total height, r0 = base radius, r1 = radius under the crown"""
    M = Mesh(UVS)
    h, r0, r1 = P['h'], P['r0'], P['r1']
    seg = P.get('seg', 20)
    B, St = MAT['brick'], MAT[P.get('trim', 'stone')]
    base_h = P.get('base_h', 1.4)
    # square base shoulder (brick) rising out of the roof into the round shaft
    M.box(B, -r0 * 1.15, r0 * 1.15, 0, base_h, -r0 * 1.15, r0 * 1.15, 'fkltr')
    M.box(St, -r0 * 1.2, r0 * 1.2, base_h, base_h + 0.16, -r0 * 1.2, r0 * 1.2, 'fkltr')
    y = base_h + 0.16
    top = h - 1.5
    prof = [(r0, y), (r0 * 0.99, y + 0.1)]
    for i in range(1, 8):
        t = i / 7
        prof.append((r0 + (r1 - r0) * t, y + (top - y) * t))
    lathe(M, B, prof, seg, uvs=0.5)
    # two decorative bands (stone) and the corbel crown
    for yb in (y + (top - y) * 0.32, y + (top - y) * 0.62):
        rr = r0 + (r1 - r0) * ((yb - y) / (top - y))
        lathe(M, St, [(rr, yb), (rr + 0.04, yb + 0.015), (rr + 0.04, yb + 0.085), (rr, yb + 0.1)], seg, uvs=0.5)
    c = [(r1, top), (r1 + 0.10, top + 0.02), (r1 + 0.10, top + 0.16), (r1 + 0.20, top + 0.18), (r1 + 0.20, top + 0.34), (r1 + 0.30, top + 0.36), (r1 + 0.30, top + 0.56),
         (r1 + 0.18, top + 0.60), (r1 + 0.18, top + 1.1), (r1 + 0.28, top + 1.14), (r1 + 0.28, top + 1.32)]
    lathe(M, B, c, seg, uvs=0.5)
    lathe(M, St, [(r1 + 0.28, top + 1.32), (r1 + 0.34, top + 1.34), (r1 + 0.34, top + 1.5), (r1 + 0.1, top + 1.5)], seg, uvs=0.5)  # coping ring
    # soot-dark flue opening
    lathe(M, 'GEN_Rubber', [(r1 + 0.1, top + 1.5), (r1 - 0.12, top + 1.46), (r1 - 0.14, top + 1.0)], seg)
    return M


# ------------------------------------------------------------------------------------------------ lamps
def lamp_street(P):
    """slim steel lamp post with a curved arm and a lantern head whose glass underside glows"""
    M = Mesh(UVS)
    H = P.get('h', 4.8)
    S = MAT['steel']
    lathe(M, S, [(0.15, 0.0), (0.15, 0.12), (0.09, 0.22), (0.07, 0.5), (0.055, H)], 10)
    arm = P.get('arm', 0.95)
    pts = [(0, H - 0.1), (0, H + 0.12), (0.12 * arm, H + 0.26), (0.5 * arm, H + 0.32), (arm, H + 0.28)]
    for a, b in zip(pts[:-1], pts[1:]):
        rod(M, S, (0, a[1], a[0]), (0, b[1], b[0]), 0.035, 6)
    # lantern head: shallow shade + warm underside
    hz = arm
    lathe(M, S, [(0.30, H + 0.18), (0.26, H + 0.26), (0.10, H + 0.33), (0.04, H + 0.38)], 10, 0, hz)
    lathe(M, 'GEN_Bulb', [(0.0, H + 0.19), (0.26, H + 0.19)], 10, 0, hz)
    M.quad('GEN_Bulb', V(-0.25, H + 0.18, hz - 0.25), V(0.25, H + 0.18, hz - 0.25), V(0.25, H + 0.18, hz + 0.25), V(-0.25, H + 0.18, hz + 0.25), V(0, -1, 0))
    return M


def lamp_wall(P):
    """gooseneck wall light (R1): wall plate, curved arm, conical shade over a bulb; projects toward -z"""
    M = Mesh(UVS)
    S = MAT['steel']
    M.box(S, -0.07, 0.07, -0.07, 0.07, -0.03, 0.0, 'fltrb')
    pts = [(0, 0.0, -0.03), (0, 0.04, -0.22), (0, 0.2, -0.38), (0, 0.3, -0.52)]
    for a, b in zip(pts[:-1], pts[1:]):
        rod(M, S, a[:3], b[:3], 0.018, 6)
    lathe(M, S, [(0.17, 0.12), (0.15, 0.18), (0.06, 0.30), (0.02, 0.33)], 10, 0, -0.58)
    lathe(M, 'GEN_Bulb', [(0.0, 0.12), (0.12, 0.12)], 8, 0, -0.58)
    M.quad('GEN_Bulb', V(-0.1, 0.13, -0.68), V(0.1, 0.13, -0.68), V(0.1, 0.13, -0.48), V(-0.1, 0.13, -0.48), V(0, -1, 0))
    return M


# ------------------------------------------------------------------------------------------------ fence & plot props
def fence_panel(P):
    """3 m corrugated rusty steel panel on steel posts with a top rail; panel is 3 m wide so it tiles; height h"""
    M = Mesh(UVS)
    w, h = P.get('w', 3.0), P.get('h', 2.1)
    S, C = MAT['steel'], MAT['corr']
    # corrugated sheet: sinusoidal profile as quads (8 waves/m would be too heavy; 5 segments per wave across 3 m -> modest)
    nw = int(w / 0.25)
    amp = 0.035
    for i in range(nw):
        for k in range(4):
            xa = -w / 2 + (i + k / 4) * w / nw
            xb = -w / 2 + (i + (k + 1) / 4) * w / nw
            za = amp * math.sin(2 * math.pi * (i + k / 4))
            zb = amp * math.sin(2 * math.pi * (i + (k + 1) / 4))
            M.quad(C, V(xa, 0.12, za), V(xa, h, za), V(xb, h, zb), V(xb, 0.12, zb), V(0, 0, -1), ((xa, -0.12), (xa, -h), (xb, -h), (xb, -0.12)))
            M.quad(C, V(xa, 0.12, za + 0.01), V(xb, 0.12, zb + 0.01), V(xb, h, zb + 0.01), V(xa, h, za + 0.01), V(0, 0, 1), ((xa, -0.12), (xb, -0.12), (xb, -h), (xa, -h)))
    # steel I-posts at both ends (shared with the neighbour), top rail and base channel
    for px in (-w / 2, w / 2):
        M.box(S, px - 0.06, px + 0.06, 0.0, h + 0.12, -0.12, 0.12, 'fkltr')
        M.box(S, px - 0.1, px + 0.1, h + 0.12, h + 0.15, -0.14, 0.14, 'fkltr')
    M.box(S, -w / 2, w / 2, h - 0.01, h + 0.05, -0.06, 0.06, 'fktb')
    M.box(S, -w / 2, w / 2, 0.0, 0.12, -0.05, 0.05, 'fk')
    return M


def gate_leaf(P):
    """swing gate leaf (hinge at x = 0, leaf extends toward +x): corrugated sheet in a steel frame with a diagonal brace"""
    M = Mesh(UVS)
    w, h = P.get('w', 2.0), P.get('h', 2.1)
    S, C = MAT['steel'], MAT['corr']
    M.quad(C, V(0.06, 0.15, -0.06), V(0.06, h - 0.06, -0.06), V(w, h - 0.06, -0.06), V(w, 0.15, -0.06), V(0, 0, -1), ((0, -0.15), (0, -h), (w, -h), (w, -0.15)))
    M.quad(C, V(0.06, 0.15, 0.06), V(w, 0.15, 0.06), V(w, h - 0.06, 0.06), V(0.06, h - 0.06, 0.06), V(0, 0, 1), ((0, -0.15), (w, -0.15), (w, -h), (0, -h)))
    M.box(S, 0.0, 0.1, 0.1, h, -0.09, 0.09, 'fkltrb')
    M.box(S, w - 0.1, w, 0.1, h, -0.09, 0.09, 'fkltrb')
    M.box(S, 0.0, w, 0.1, 0.2, -0.09, 0.09, 'fkltrb')
    M.box(S, 0.0, w, h - 0.1, h, -0.09, 0.09, 'fkltrb')
    rod(M, S, (0.1, 0.2, -0.1), (w - 0.1, h - 0.1, -0.1), 0.03, 6)
    for yy in (0.4, h - 0.4):
        lathe(M, S, [(0.07, yy - 0.08), (0.07, yy + 0.08)], 8, 0.0, 0.0)
    return M


def cable_drum(P):
    M = Mesh(UVS)
    r, w = P.get('r', 0.6), P.get('w', 0.7)
    S, Wd = MAT['steel'], MAT['wood']
    for yy in (0.0, w - 0.06):
        lathe(M, Wd, [(0.0, yy), (r, yy), (r, yy + 0.06), (0.0, yy + 0.06)], 20)
    lathe(M, MAT['steel'], [(0.14, 0.06), (0.14, w - 0.06)], 10)
    lathe(M, MAT['concrete'], [(r * 0.62, 0.06), (r * 0.62, w - 0.06)], 18, uvs=0.5)   # wound cable (reads as dark coil)
    return M


def pipe_stack(P):
    M = Mesh(UVS)
    n, L, r = P.get('rows', 3), P.get('L', 2.6), P.get('r', 0.2)
    S = MAT['steel']
    k = 0
    for row in range(n):
        for i in range(n - row):
            x = (i - (n - row - 1) / 2) * r * 2.05
            y = r + row * r * 1.78
            # horizontal cylinder along z
            rod(M, S, (x, y, -L / 2), (x, y, L / 2), r, 12)
            k += 1
    for z in (-L * 0.3, L * 0.3):
        M.box('GEN_ConeOrange', -n * r - 0.02, n * r + 0.02, r * 0.9, r * 0.9 + 0.05, z - 0.03, z + 0.03, 'ft')  # orange strap
    return M


def rebar_footing(P):
    """concrete footing block with a wooden form frame and rebar stubs"""
    M = Mesh(UVS)
    w, d, h = P.get('w', 1.2), P.get('d', 1.2), P.get('h', 0.45)
    M.box(MAT['concrete'], -w / 2, w / 2, 0, h, -d / 2, d / 2, 'fkltrb')
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = sx * w * 0.28, sz * d * 0.28
            rod(M, 'GEN_ConeOrange', (x, h - 0.02, z), (x + sx * 0.03, h + 0.55, z + sz * 0.03), 0.014, 5)
    return M


def traffic_cone(P):
    M = Mesh(UVS)
    M.box('GEN_Rubber', -0.2, 0.2, 0, 0.035, -0.2, 0.2, 'fkltrb')
    lathe(M, 'GEN_ConeOrange', [(0.13, 0.035), (0.045, 0.62)], 12)
    lathe(M, 'GEN_ConeWhite', [(0.098, 0.26), (0.078, 0.38)], 12)
    lathe(M, 'GEN_ConeOrange', [(0.045, 0.62), (0.03, 0.64)], 12)
    return M


# ------------------------------------------------------------------------------------------------ furniture
def bistro_table(P):
    M = Mesh(UVS)
    r, h = P.get('r', 0.42), P.get('h', 0.74)
    S, Wd = MAT['steel'], MAT['wood']
    lathe(M, S, [(0.2, 0.0), (0.2, 0.02), (0.05, 0.05), (0.035, h - 0.04)], 12)
    lathe(M, Wd, [(0.0, h), (r, h), (r, h - 0.035), (r - 0.02, h - 0.045), (0.0, h - 0.045)], 20)
    lathe(M, Wd, [(r, h - 0.035), (r, h)], 20)
    # table-top gloss: warm glass candle
    lathe(M, 'GEN_Bulb', [(0.0, h + 0.0), (0.035, h + 0.0), (0.03, h + 0.07), (0.0, h + 0.075)], 8)
    return M


def bistro_chair(P):
    M = Mesh(UVS)
    S, Wd = MAT['steel'], MAT['wood']
    sh = 0.46
    lathe(M, Wd, [(0.0, sh), (0.21, sh), (0.21, sh - 0.035), (0.0, sh - 0.035)], 14)
    for sx in (-1, 1):
        for sz in (-1, 1):
            rod(M, S, (sx * 0.15, 0.0, sz * 0.15), (sx * 0.17, sh - 0.03, sz * 0.17), 0.012, 5)
    # backrest: hoop of the bentwood chair on two stiles
    for sx in (-1, 1):
        rod(M, Wd, (sx * 0.17, sh - 0.03, 0.17), (sx * 0.17, sh + 0.42, 0.2), 0.014, 5)
    n = 8
    for i in range(n):
        rod(M, Wd, (-0.17 + 0.34 * i / n, sh + 0.42 + 0.06 * math.sin(math.pi * i / n), 0.2),
            (-0.17 + 0.34 * (i + 1) / n, sh + 0.42 + 0.06 * math.sin(math.pi * (i + 1) / n), 0.2), 0.013, 5)
    return M


def planter(P):
    """tapered concrete planter box with soil; foliage is a separate module"""
    M = Mesh(UVS)
    w, d, h = P.get('w', 0.9), P.get('d', 0.9), P.get('h', 0.7)
    C = MAT['concrete']
    M.box(C, -w / 2, w / 2, 0.0, h, -d / 2, d / 2, 'fkltrb')
    M.box(C, -w / 2 - 0.04, w / 2 + 0.04, h, h + 0.05, -d / 2 - 0.04, d / 2 + 0.04, 'fkltrb')
    M.quad('GEN_Soil', V(-w / 2 + 0.05, h + 0.04, -d / 2 + 0.05), V(w / 2 - 0.05, h + 0.04, -d / 2 + 0.05), V(w / 2 - 0.05, h + 0.04, d / 2 - 0.05), V(-w / 2 + 0.05, h + 0.04, d / 2 - 0.05), V(0, 1, 0))
    return M


def shrub(P):
    """dome of alpha-cut leaf cards (bush) with a few grass blades; r = radius, h = height. Normals point outward from the dome for soft lighting."""
    M = Mesh(UVS)
    r, h = P.get('r', 0.5), P.get('h', 0.8)
    rng = np.random.default_rng(P.get('seed', 4))
    F = MAT['foliage']
    for i in range(P.get('n', 46)):
        a = rng.uniform(0, 2 * math.pi)
        rr = r * math.sqrt(rng.uniform(0.05, 1.0))
        t = rr / r
        cy = h * (0.35 + 0.65 * math.sqrt(max(1 - t * t, 0))) + rng.uniform(-0.05, 0.05)
        c = V(rr * math.cos(a), cy, rr * math.sin(a))
        s = rng.uniform(0.2, 0.34) * (1 + h * 0.3)
        out = V(math.cos(a) * t, 0.8, math.sin(a) * t)
        out /= np.linalg.norm(out)
        ax = np.cross(out, V(0, 1, 0))
        if np.linalg.norm(ax) < 1e-3:
            ax = V(1, 0, 0)
        ax /= np.linalg.norm(ax)
        ay = np.cross(ax, out)
        ang = rng.uniform(0, 2 * math.pi)
        ex = ax * math.cos(ang) + ay * math.sin(ang)
        ey = -ax * math.sin(ang) + ay * math.cos(ang)
        k = int(rng.integers(0, 2))
        u0, v0 = (0.0 if k == 0 else 0.5), 0.0
        # leaf card, base at c, pointing along ey
        A, B_, C_, D_ = c - ex * s * 0.5, c + ex * s * 0.5, c + ex * s * 0.5 + ey * s, c - ex * s * 0.5 + ey * s
        M.quad(F, A, B_, C_, D_, out, ((u0, v0 + .5), (u0 + .5, v0 + .5), (u0 + .5, v0), (u0, v0)), (out, out, out, out))
    for i in range(P.get('blades', 8)):
        a = rng.uniform(0, 2 * math.pi)
        rr = r * rng.uniform(0.0, 0.9)
        x, z = rr * math.cos(a), rr * math.sin(a)
        s = rng.uniform(0.3, 0.5)
        for yaw in (0, math.pi / 2):
            ex = V(math.cos(yaw), 0, math.sin(yaw))
            M.quad(F, V(x, h * 0.3, z) - ex * s * 0.5, V(x, h * 0.3, z) + ex * s * 0.5, V(x, h * 0.3 + s * 1.3, z) + ex * s * 0.5, V(x, h * 0.3 + s * 1.3, z) - ex * s * 0.5, V(0, 0, 1) if yaw == 0 else V(1, 0, 0),
                   ((0, 1), (.5, 1), (.5, .5), (0, .5)), (V(0, 1, 0),) * 4)
    return M


def ivy(P):
    """ivy strip on a wall (front looks -z): leaf cards in vine clusters, w wide x h high, thicker toward the bottom; reusable on any facade"""
    M = Mesh(UVS)
    w, h = P['w'], P['h']
    rng = np.random.default_rng(P.get('seed', 8))
    F = MAT['foliage']
    n = int(w * h * 22)
    for i in range(n):
        yv = h * rng.beta(1.0, 1.8)
        spread = w * (0.5 - 0.3 * yv / h)
        x = rng.normal(0, spread * 0.42)
        x = max(-w / 2, min(w / 2, x))
        z = -rng.uniform(0.03, 0.12)
        s = rng.uniform(0.15, 0.26)
        ang = rng.uniform(0, 2 * math.pi)
        ex = V(math.cos(ang), math.sin(ang), 0)
        ey = V(-math.sin(ang), math.cos(ang), 0)
        c = V(x, yv, z)
        A, B_, C_, D_ = c - ex * s / 2 - ey * s / 2, c + ex * s / 2 - ey * s / 2, c + ex * s / 2 + ey * s / 2, c - ex * s / 2 + ey * s / 2
        M.quad(F, A, B_, C_, D_, V(0, 0.2, -1), ((.5, 1), (1, 1), (1, .5), (.5, .5)), (V(0, 0.15, -1),) * 4)
    return M


# ------------------------------------------------------------------------------------------------ ground, decals, sign frame
def ground_tile(P):
    """2 x 2 m paving quad (world-projected UVs so neighbours tile seamlessly); mat in {paving, asphalt, concrete}"""
    M = Mesh(UVS)
    m = MAT[P.get('mat', 'paving')]
    M.quad(m, V(-1, 0, -1), V(-1, 0, 1), V(1, 0, 1), V(1, 0, -1), V(0, 1, 0))
    return M


def curb(P):
    """2 m kerb stone with a rounded top edge"""
    M = Mesh(UVS)
    C = MAT['concrete']
    ring = [(0.0, 0.0), (0.0, 0.2), (0.03, 0.23), (0.19, 0.23), (0.22, 0.2), (0.22, 0.0)]
    # profile in (z, y): front toward -z
    M.box(C, -1.0, 1.0, 0.0, 0.2, -0.11, 0.11, 'fkltrb')
    M.box(C, -1.0, 1.0, 0.2, 0.23, -0.08, 0.08, 'fkltrb')
    return M


def decal(P):
    """flat additive glow decal quad lying on the ground (kind 'pool') or hanging as a wall light cone (kind 'cone', front toward -z)"""
    M = Mesh(UVS)
    kind, w, h = P.get('kind', 'pool'), P.get('w', 4.0), P.get('h', 4.0)
    m = MAT['warm_glow'] if kind == 'pool' else 'GEN_GlowWarmCone'
    if P.get('violet'):
        m = MAT['violet_glow']
    if kind == 'wash':  # standing card (0..h up), hot at the bottom: warm up-light on a chimney / wall
        M.quad('GEN_GlowWarmWash', V(-w / 2, 0, 0), V(-w / 2, h, 0), V(w / 2, h, 0), V(w / 2, 0, 0), V(0, 0, -1), ((0, 1), (0, 0), (1, 0), (1, 1)))
    elif kind == 'pool':
        M.quad(m, V(-w / 2, 0, -h / 2), V(-w / 2, 0, h / 2), V(w / 2, 0, h / 2), V(w / 2, 0, -h / 2), V(0, 1, 0), ((0, 1), (0, 0), (1, 0), (1, 1)))
    else:
        M.quad(m, V(-w / 2, -h, 0), V(-w / 2, 0, 0), V(w / 2, 0, 0), V(w / 2, -h, 0), V(0, 0, -1), ((0, 1), (0, 0), (1, 0), (1, 1)))
    return M


def sign_frame(P):
    """dark steel frame + gilt moulding for a hanging/wall sign plate of w x h (plate itself is drawn by the game's sign texture)"""
    M = Mesh(UVS)
    w, h = P['w'], P['h']
    S, Gd = MAT['steel'], MAT['sign']
    t, o = 0.11, 0.07
    M.box(S, -w / 2 - t, w / 2 + t, -h / 2 - t, -h / 2, -o, 0.0, 'fktblr')
    M.box(S, -w / 2 - t, w / 2 + t, h / 2, h / 2 + t, -o, 0.0, 'fktblr')
    M.box(S, -w / 2 - t, -w / 2, -h / 2, h / 2, -o, 0.0, 'fktblr')
    M.box(S, w / 2, w / 2 + t, -h / 2, h / 2, -o, 0.0, 'fktblr')
    M.box(Gd, -w / 2 - 0.02, w / 2 + 0.02, -h / 2 - 0.02, -h / 2 + 0.03, -o - 0.015, -o, 'f')
    M.box(Gd, -w / 2 - 0.02, w / 2 + 0.02, h / 2 - 0.03, h / 2 + 0.02, -o - 0.015, -o, 'f')
    M.box(Gd, -w / 2 - 0.02, -w / 2 + 0.03, -h / 2, h / 2, -o - 0.015, -o, 'f')
    M.box(Gd, w / 2 - 0.03, w / 2 + 0.02, -h / 2, h / 2, -o - 0.015, -o, 'f')
    return M


def roof_vent(P):
    """roof ventilator: square steel plinth, louvred box and a pyramidal hood (reads as a technical roof top, not a plain box)"""
    M = Mesh(UVS)
    w = P.get('w', 0.9)
    h = P.get('h', 0.9)
    S, B = MAT['steel'], MAT['brick']
    M.box(B, -w / 2, w / 2, 0.0, 0.3, -w / 2, w / 2, 'fkltr')
    M.box(S, -w / 2 - 0.04, w / 2 + 0.04, 0.3, 0.36, -w / 2 - 0.04, w / 2 + 0.04, 'fkltrb')
    for i in range(5):  # louvre slats
        y = 0.42 + i * (h - 0.5) / 5
        M.box(S, -w / 2 + 0.05, w / 2 - 0.05, y, y + 0.045, -w / 2 + 0.02, -w / 2 + 0.1, 'fktb')
        M.box(S, -w / 2 + 0.05, w / 2 - 0.05, y, y + 0.045, w / 2 - 0.1, w / 2 - 0.02, 'kt')
    M.box(S, -w / 2 + 0.04, w / 2 - 0.04, 0.36, h - 0.06, -w / 2 + 0.04, w / 2 - 0.04, 'fkltr')
    ap = V(0, h + w * 0.28, 0)
    c = [V(-w / 2 - 0.06, h - 0.06, -w / 2 - 0.06), V(w / 2 + 0.06, h - 0.06, -w / 2 - 0.06), V(w / 2 + 0.06, h - 0.06, w / 2 + 0.06), V(-w / 2 - 0.06, h - 0.06, w / 2 + 0.06)]
    for i in range(4):
        a_, b_ = c[i], c[(i + 1) % 4]
        M.tri(S, a_, b_, ap, (a_ + b_) / 2 - V(0, 0, 0) + V(0, 0.2, 0))
    return M


def puddle(P):
    """flat irregular puddle (reflective blend material), r = radius"""
    M = Mesh(UVS)
    r = P.get('r', 0.8)
    rng = np.random.default_rng(P.get('seed', 2))
    n = 18
    pts = [V(r * (1 + rng.uniform(-0.28, 0.2)) * math.cos(2 * math.pi * i / n) * 1.3, 0.012, r * (1 + rng.uniform(-0.28, 0.2)) * math.sin(2 * math.pi * i / n) * 0.8) for i in range(n)]
    for i in range(n):
        M.tri('GEN_Puddle', V(0, 0.012, 0), pts[i], pts[(i + 1) % n], V(0, 1, 0))
    return M


from genpeople import person  # noqa: E402  (v2 generator lives in genpeople.py)


def tree(P):
    """street tree: tapered trunk, a few branches and a crown of leaf-card clusters with outward (soft) normals. h = total height, rc = crown radius, ht = clear trunk height.
    No two seeds look alike; the crown stays above head height so it never hides the pavement."""
    M = Mesh(UVS)
    h, rc, ht = P.get('h', 5.2), P.get('rc', 1.5), P.get('ht', 2.2)
    rng = np.random.default_rng(P.get('seed', 21))
    W, F = MAT['wood'], MAT['foliage']
    lean = (rng.uniform(-.12, .12), rng.uniform(-.12, .12))
    top = V(lean[0] * ht, ht, lean[1] * ht)
    prof = [(0.17, 0.0), (0.13, 0.25), (0.095, ht * 0.6), (0.075, ht)]
    for i in range(len(prof) - 1):
        (r0, y0), (r1, y1) = prof[i], prof[i + 1]
        k0, k1 = y0 / ht, y1 / ht
        rod(M, W, (lean[0] * y0 * k0, y0, lean[1] * y0 * k0), (lean[0] * y1 * k1, y1, lean[1] * y1 * k1), (r0 + r1) / 2, 8)
    cy = ht + (h - ht) * 0.5
    centres = []
    for i in range(P.get('clusters', 7)):
        a = 2 * math.pi * i / P.get('clusters', 7) + rng.uniform(-.4, .4)
        rr = rc * rng.uniform(0.35, 0.75) if i else 0.0
        c = V(top[0] + rr * math.cos(a), cy + rng.uniform(-0.45, 0.55) * (h - ht) * 0.5, top[2] + rr * math.sin(a))
        centres.append(c)
        rod(M, W, top, c, 0.045, 6)
    for c in centres:
        for j in range(P.get('cards', 36)):
            d = V(*rng.normal(0, 1, 3))
            d[1] = abs(d[1]) * 0.8 + 0.05
            d /= np.linalg.norm(d)
            q = c + d * rc * rng.uniform(0.3, 0.6) * V(1.0, 0.85, 1.0)
            out = q - V(top[0], cy - 0.3, top[2])
            out /= np.linalg.norm(out)
            ax = np.cross(out, V(0, 1, 0))
            if np.linalg.norm(ax) < 1e-3:
                ax = V(1, 0, 0)
            ax /= np.linalg.norm(ax)
            ay = np.cross(ax, out)
            ang = rng.uniform(0, 2 * math.pi)
            ex, ey = ax * math.cos(ang) + ay * math.sin(ang), -ax * math.sin(ang) + ay * math.cos(ang)
            sz = rng.uniform(0.5, 0.78)
            u0 = 0.0 if rng.integers(0, 2) == 0 else 0.5
            A, B_, C_, D_ = q - ex * sz * .5 - ey * sz * .5, q + ex * sz * .5 - ey * sz * .5, q + ex * sz * .5 + ey * sz * .5, q - ex * sz * .5 + ey * sz * .5
            M.quad(F, A, B_, C_, D_, out, ((u0, .5), (u0 + .5, .5), (u0 + .5, 0), (u0, 0)), (out, out, out, out))
    return M


def tuft(P):
    """grass / weed tuft for pavement joints and plot edges: crossed blade cards, r = radius, n = clumps"""
    M = Mesh(UVS)
    rng = np.random.default_rng(P.get('seed', 31))
    F = MAT['foliage']
    r = P.get('r', 0.25)
    for i in range(P.get('n', 5)):
        a, rr = rng.uniform(0, 2 * math.pi), r * math.sqrt(rng.uniform(0, 1))
        x, z, s = rr * math.cos(a), rr * math.sin(a), rng.uniform(0.18, 0.34)
        yaw = rng.uniform(0, math.pi)
        for dy in (0, math.pi / 2):
            ex = V(math.cos(yaw + dy), 0, math.sin(yaw + dy))
            lean = V(math.sin(yaw) * .08, 0, -math.cos(yaw) * .08)
            M.quad(F, V(x, 0, z) - ex * s * .5, V(x, 0, z) + ex * s * .5, V(x, s * 1.4, z) + ex * s * .5 + lean, V(x, s * 1.4, z) - ex * s * .5 + lean, V(0, 0, 1),
                   ((0, 1), (.5, 1), (.5, .5), (0, .5)), (V(0, 1, 0),) * 4)
    return M


def tree_pit(P):
    """square tree pit: dark steel frame, soil and a loose grate, flush with the pavement; w = side"""
    M = Mesh(UVS)
    w = P.get('w', 1.1)
    S = MAT['steel']
    M.box(S, -w / 2, w / 2, 0.0, 0.035, -w / 2, -w / 2 + 0.07, 'fktlr')
    M.box(S, -w / 2, w / 2, 0.0, 0.035, w / 2 - 0.07, w / 2, 'fktlr')
    M.box(S, -w / 2, -w / 2 + 0.07, 0.0, 0.035, -w / 2, w / 2, 'fktbr')
    M.box(S, w / 2 - 0.07, w / 2, 0.0, 0.035, -w / 2, w / 2, 'fktbl')
    M.quad('GEN_Soil', V(-w / 2 + .07, 0.02, -w / 2 + .07), V(w / 2 - .07, 0.02, -w / 2 + .07), V(w / 2 - .07, 0.02, w / 2 - .07), V(-w / 2 + .07, 0.02, w / 2 - .07), V(0, 1, 0))
    for k in (-1, 0, 1):
        M.box(S, -w / 2 + .1, w / 2 - .1, 0.02, 0.045, k * w * .22 - .02, k * w * .22 + .02, 'fktlr')
    return M


def carpet(P):
    """entrance runner (dark red cloth with brass edge strips, 2.5 cm thick) lying on the ground: w across (x), l along z (starts at z=0, extends toward -z)"""
    M = Mesh(UVS)
    w, l = P.get('w', 1.7), P.get('l', 3.4)
    C, B_ = 'GEN_Cloth', MAT['sign']
    M.box(C, -w / 2, w / 2, 0.0, 0.025, -l, 0.0, 'ftkblr')
    for sx in (-1, 1):
        M.box(B_, sx * (w / 2 - 0.03) - 0.02, sx * (w / 2 - 0.03) + 0.02, 0.0, 0.03, -l, 0.0, 'tlr')
    M.box(B_, -w / 2, w / 2, 0.0, 0.03, -0.04, 0.0, 'ft')
    M.box(B_, -w / 2, w / 2, 0.0, 0.03, -l, -l + 0.04, 'ft')
    return M


def stanchion(P):
    """brass queue post: weighted round base, slim post, ball top and a rope ring"""
    M = Mesh(UVS)
    B_ = MAT['sign']
    h = P.get('h', 0.95)
    lathe(M, B_, [(0.0, 0.0), (0.17, 0.0), (0.17, 0.025), (0.12, 0.05), (0.035, 0.07)], 14)
    lathe(M, B_, [(0.03, 0.07), (0.03, h - 0.05)], 8)
    lathe(M, B_, [(0.0, h - 0.07), (0.05, h - 0.05), (0.055, h - 0.01), (0.04, h + 0.03), (0.0, h + 0.05)], 10)
    return M


def rope(P):
    """velvet rope with a gentle sag between two stanchions len apart along +x (post tops at x=0 and x=len)"""
    M = Mesh(UVS)
    L, y, sag = P.get('len', 1.2), P.get('y', 0.86), P.get('sag', 0.11)
    n = 10
    pts = [(L * i / n, y - sag * 4 * (i / n) * (1 - i / n), 0.0) for i in range(n + 1)]
    for i in range(n):
        rod(M, 'GEN_Cloth', pts[i], pts[i + 1], 0.018, 6)
    return M


GENS = {'person': person, 'roof_vent': roof_vent, 'puddle': puddle, 'canopy': canopy, 'chimney': chimney, 'lamp_street': lamp_street, 'lamp_wall': lamp_wall, 'fence_panel': fence_panel, 'gate_leaf': gate_leaf,
        'cable_drum': cable_drum, 'pipe_stack': pipe_stack, 'rebar_footing': rebar_footing, 'traffic_cone': traffic_cone, 'bistro_table': bistro_table,
        'bistro_chair': bistro_chair, 'planter': planter, 'shrub': shrub, 'ivy': ivy, 'ground_tile': ground_tile, 'curb': curb, 'decal': decal, 'sign_frame': sign_frame, 'tree': tree, 'tuft': tuft, 'tree_pit': tree_pit, 'carpet': carpet, 'stanchion': stanchion, 'rope': rope}
