"""Third generator set (REAKTOR 23 and later industrial lots): flat roof with parapet and roof lights, water tank on a steel frame, steel fire escape,
rooftop AC unit, bracketed pipe run, precast-panel fence, rubble. Same conventions as gen_modules (front looks -Z, depth +Z, y up, x centred).
All geometry original and deterministic; no external assets."""
import math
import numpy as np
from genlib import Mesh, V
import gen_modules as G
from gen_modules import MAT, UVS, sweep, vbox, obox, skylight
from genarch import lathe, post, rod


def roof_flat(P):
    """flat roof: membrane slab with holes for roof lights, concrete parapet with coping, scuppers. P: W, D, eave (y of the wall top), z0, parapet, lights [{x,z,a,b}]"""
    M = Mesh(UVS)
    W, D, y, z0 = P['W'], P['D'], P['eave'], P.get('z0', 0.0)
    ph = P.get('parapet', 0.5)
    pm = P.get('wall', 'panel')
    lights = P.get('lights', [])
    xs = sorted({-W / 2, W / 2} | {l['x'] + d * l['a'] / 2 for l in lights for d in (-1, 1)})
    zs = sorted({z0, D} | {l['z'] + d * l['b'] / 2 for l in lights for d in (-1, 1)})
    yy = y + 0.04
    for xa, xb in zip(xs[:-1], xs[1:]):
        for za, zb in zip(zs[:-1], zs[1:]):
            xm, zm = (xa + xb) / 2, (za + zb) / 2
            if any(abs(xm - l['x']) < l['a'] / 2 and abs(zm - l['z']) < l['b'] / 2 for l in lights):
                continue
            M.quad(MAT['asphalt'], V(xa, yy, za), V(xb, yy, za), V(xb, yy, zb), V(xa, yy, zb), V(0, 1, 0), ((xa, za), (xb, za), (xb, zb), (xa, zb)))
    t = 0.3
    # parapet walls (inner face, outer face on the sides/back; the front is the facade's own cornice) and coping
    for sgn in (-1, 1):
        x = sgn * W / 2
        M.box(MAT[pm], min(x, x - sgn * t), max(x, x - sgn * t), y, y + ph, z0, D, 'lrt')
        M.box(MAT['stone'], x - 0.22 if sgn > 0 else x - 0.04, x + 0.04 if sgn > 0 else x + 0.22, y + ph, y + ph + 0.07, z0, D, 'ltr')
    M.box(MAT[pm], -W / 2, W / 2, y, y + ph, D - t, D, 'fkt')
    M.box(MAT['stone'], -W / 2 - 0.04, W / 2 + 0.04, y + ph, y + ph + 0.07, D - 0.22, D + 0.04, 'fkltr')
    M.box(MAT[pm], -W / 2, W / 2, y, y + ph * 0.8, z0, z0 + 0.12, 'kt')  # low front kerb behind the facade cornice
    # roof lights: curb + glazing bars + glass + warm lit shaft below
    for l in lights:
        skylight(M, V(l['x'] - l['a'] / 2, yy, l['z'] - l['b'] / 2), V(1, 0, 0), V(0, 1, 0), V(0, 0, 1), l['a'], l['b'], curb=l.get('curb', 0.18), depth=l.get('depth', 0.9))
    # scuppers / downpipe stubs on the back edge
    for x in P.get('scuppers', [-W / 2 + 0.6, W / 2 - 0.6]):
        M.box(MAT['steel'], x - 0.1, x + 0.1, y + 0.02, y + 0.16, D - t - 0.05, D - 0.02, 'fkltr')
    return M


def water_tank(P):
    """rooftop water tank: stave barrel with steel hoops, conical lid, steel leg frame with cross bracing, small ladder. P: r (barrel radius), h (barrel height), leg (frame height)"""
    M = Mesh(UVS)
    r, h, leg = P.get('r', 1.05), P.get('h', 2.0), P.get('leg', 2.2)
    S, Wd = MAT['steel'], MAT['wood']
    seg = P.get('seg', 20)
    yb = leg
    # barrel: slight belly profile
    prof = [(r * 0.96, yb)] + [(r * (0.96 + 0.06 * math.sin(math.pi * i / 6)), yb + h * i / 6) for i in range(1, 6)] + [(r * 0.96, yb + h)]
    lathe(M, Wd, prof, seg, uvs=0.9)
    lathe(M, S, [(r * 0.96, yb), (0.0, yb)], seg)  # underside
    for f in (0.08, 0.34, 0.66, 0.92):  # hoops
        k = f * 6
        rr = r * (0.96 + 0.06 * math.sin(math.pi * k / 6)) + 0.03
        lathe(M, S, [(rr, yb + h * f - 0.04), (rr + 0.02, yb + h * f - 0.03), (rr + 0.02, yb + h * f + 0.03), (rr, yb + h * f + 0.04)], seg)
    # conical lid + finial
    lathe(M, S, [(r * 1.05, yb + h), (r * 0.5, yb + h + 0.45), (0.06, yb + h + 0.78), (0.0, yb + h + 0.86)], seg)
    # frame: four legs, two cross-brace levels, platform
    for sx in (-1, 1):
        for sz in (-1, 1):
            post(M, S, sx * r * 0.78, sz * r * 0.78, 0.0, yb, 0.06, 8)
    for yy in (leg * 0.35, leg * 0.7):
        for sx in (-1, 1):
            rod(M, S, (sx * r * 0.78, yy - 0.3, -r * 0.78), (sx * r * 0.78, yy + 0.3, r * 0.78), 0.022)
            rod(M, S, (sx * r * 0.78, yy - 0.3, r * 0.78), (sx * r * 0.78, yy + 0.3, -r * 0.78), 0.022)
        for sz in (-1, 1):
            rod(M, S, (-r * 0.78, yy - 0.3, sz * r * 0.78), (r * 0.78, yy + 0.3, sz * r * 0.78), 0.022)
    M.box(S, -r * 0.86, r * 0.86, yb - 0.1, yb, -r * 0.86, r * 0.86, 'fkltrb')
    # ladder on the front-left leg
    lx = -r * 0.78 - 0.18
    for z in (-0.17, 0.17):
        rod(M, S, (lx, 0.0, z), (lx, yb + h * 0.8, z), 0.022)
    for i in range(int((yb + h * 0.8) / 0.32)):
        rod(M, S, (lx, 0.25 + i * 0.32, -0.17), (lx, 0.25 + i * 0.32, 0.17), 0.016, 5)
    return M


def fire_escape(P):
    """steel fire escape on a wall at z=0 (platforms project toward -z): P: floors (platform heights list), w (platform depth), run (stair run along x), x0.
    Zig-zag flights with treads, side stringers, railings and a drop ladder at the bottom."""
    M = Mesh(UVS)
    S = MAT['steel']
    lv = [0.0] + list(P['floors'])
    w = P.get('w', 1.1)
    run = P.get('run', 3.0)
    pl = P.get('plat', 1.1)
    sw = 0.8
    hr = 0.95
    def platform(x0, x1, y):
        M.box(S, x0, x1, y - 0.07, y, -w, 0.0, 'fkltrb')
        for x in (x0, x1):
            for z in (-w + 0.03, -0.03):
                post(M, S, x, z, y, y + hr, 0.02, 5)
        M.bar(S, (x0, y + hr), (x1, y + hr), 0.05, 0.05, -w)
        M.bar(S, (x0, y + hr * 0.5), (x1, y + hr * 0.5), 0.03, 0.03, -w + 0.01)
        M.bar(S, (x0, y + hr), (x1, y + hr), 0.05, 0.05, -0.05)
        M.bar(S, (x0, y + hr), (x0, y), 0.04, 0.04, -w)
        M.bar(S, (x1, y + hr), (x1, y), 0.04, 0.04, -w)
    for k in range(1, len(lv)):
        ya, yb = lv[k - 1], lv[k]
        right = (k % 2 == 1)
        xa = 0.0 if right else run
        xb = run if right else 0.0
        # platform at the upper end
        px0, px1 = (run, run + pl) if right else (-pl, 0.0)
        platform(px0, px1, yb)
        # flight: stringers + treads along z in [-w, -w+sw]
        nt = max(8, int((yb - ya) / 0.2))
        for z in (-w + 0.04, -w + sw - 0.04):
            rod(M, S, (xa, ya, z), (xb, yb, z), 0.03, 5)
            rod(M, S, (xa, ya + hr, z), (xb, yb + hr, z), 0.022, 5)
        for i in range(nt):
            t = (i + 0.5) / nt
            x = xa + (xb - xa) * t
            y = ya + (yb - ya) * t
            M.box(S, x - 0.11, x + 0.11, y - 0.025, y, -w + 0.02, -w + sw - 0.02, 'fktr')
        for i in range(0, nt + 1, 3):
            t = i / nt
            post(M, S, xa + (xb - xa) * t, -w + 0.04, ya + (yb - ya) * t, ya + (yb - ya) * t + hr, 0.015, 4)
    # drop ladder from the lowest flight
    return M


def ac_unit(P):
    """rooftop air-conditioning condenser: casing on rails, louvred side, round fan grille on top"""
    M = Mesh(UVS)
    w, d, h = P.get('w', 1.3), P.get('d', 0.9), P.get('h', 0.9)
    S, C = MAT['steel'], MAT['concrete']
    for x in (-w / 2 + 0.12, w / 2 - 0.12):
        M.box(S, x - 0.05, x + 0.05, 0.0, 0.16, -d / 2, d / 2, 'fkltr')
    M.box(S, -w / 2, w / 2, 0.16, 0.16 + h, -d / 2, d / 2, 'fkltr')
    M.box(S, -w / 2 - 0.02, w / 2 + 0.02, 0.16 + h, 0.2 + h, -d / 2 - 0.02, d / 2 + 0.02, 'fkltrb')
    for i in range(6):  # louvres on the front
        y = 0.3 + i * (h - 0.3) / 6
        M.box(S, -w / 2 + 0.1, w / 2 - 0.1, y, y + 0.03, -d / 2 - 0.035, -d / 2, 'fkltb')
    rr = min(w, d) * 0.4
    top = 0.2 + h
    lathe(M, MAT['asphalt'], [(rr, top), (rr, top + 0.01), (0.0, top - 0.04)], 14)
    lathe(M, S, [(rr + 0.03, top), (rr + 0.03, top + 0.07), (rr, top + 0.07), (rr, top)], 14)
    for k in range(3):
        a = k * math.pi / 3
        rod(M, S, (math.cos(a) * rr, top + 0.05, math.sin(a) * rr), (-math.cos(a) * rr, top + 0.05, -math.sin(a) * rr), 0.012, 4)
    for rg in (rr * 0.33, rr * 0.66):
        lathe(M, S, [(rg, top + 0.03), (rg, top + 0.065)], 12)
    # refrigerant lines
    rod(M, S, (w / 2 - 0.2, 0.3, d / 2), (w / 2 - 0.2, 0.3, d / 2 + 0.5), 0.025)
    return M


def pipe_run(P):
    """horizontal pair of pipes with brackets, optionally turning down at the end (reads as ventilation/steam lines along a facade or roof). P: L"""
    M = Mesh(UVS)
    L = P.get('L', 4.0)
    S = MAT['steel']
    for yy, r in ((0.0, 0.07), (0.2, 0.05)):
        rod(M, S, (-L / 2, yy, 0.0), (L / 2, yy, 0.0), r, 8)
    for x in np.linspace(-L / 2 + 0.3, L / 2 - 0.3, int(L // 1.3) + 1):
        M.box(S, x - 0.02, x + 0.02, -0.12, 0.3, -0.03, 0.03, 'fkltr')
        M.box(S, x - 0.02, x + 0.02, -0.12, -0.08, 0.0, 0.2, 'fkltr')
    rod(M, S, (L / 2, 0.0, 0.0), (L / 2, -0.9, 0.0), 0.07, 8)
    return M


def panel_fence(P):
    """precast concrete panel fence 2.4 m x 2.4 m: stacked horizontal planks between steel I-posts with a cap rail and a diagonal rust stain via material"""
    M = Mesh(UVS)
    W, H = P.get('W', 2.4), P.get('H', 2.4)
    S, C = MAT['steel'], MAT['panel']
    for x in (-W / 2, W / 2):
        M.box(S, x - 0.07, x + 0.07, 0.0, H + 0.12, -0.09, 0.09, 'fkltr')
    n = 5
    ph = (H - 0.15) / n
    for i in range(n):
        y0 = 0.15 + i * ph
        M.box(C, -W / 2 + 0.07, W / 2 - 0.07, y0 + 0.012, y0 + ph - 0.012, -0.06, 0.06, 'fkltr')
    M.box(S, -W / 2, W / 2, H, H + 0.1, -0.1, 0.1, 'fkltr')
    return M


def rubble(P):
    """small heap of broken concrete: deterministic tilted slabs"""
    M = Mesh(UVS)
    rng = np.random.default_rng(P.get('seed', 3))
    C = MAT['concrete']
    for i in range(P.get('n', 7)):
        a = rng.uniform(0, 2 * math.pi)
        rr = rng.uniform(0.0, 0.45)
        sx, sy, sz = rng.uniform(0.18, 0.5), rng.uniform(0.1, 0.22), rng.uniform(0.18, 0.45)
        ang = rng.uniform(-0.5, 0.5)
        ex = V(math.cos(ang), 0, math.sin(ang))
        ez = V(-math.sin(ang), 0, math.cos(ang))
        o = V(math.cos(a) * rr, 0.02 + 0.06 * (i % 3), math.sin(a) * rr) - ex * sx / 2 - ez * sz / 2
        obox(M, C, o, ex, V(0, 1, 0), ez, sx, sy, sz)
    return M


GENS = {'roof_flat': roof_flat, 'water_tank': water_tank, 'fire_escape': fire_escape, 'ac_unit': ac_unit, 'pipe_run': pipe_run, 'panel_fence': panel_fence, 'rubble': rubble}
