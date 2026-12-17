"""Fourth generator set (rollout of the remaining six lots): shipping container, roller gate, fabric awning, railing, sawtooth roof, glazed roof
lantern, mansard roof with dormer, pergola, chain-link fence, loading dock with stairs, small props. Same conventions as gen_modules
(front looks -Z, depth +Z, y up, x centred). All geometry original and deterministic; no external assets."""
import math
import numpy as np
from genlib import Mesh, V
import gen_modules as G
from gen_modules import MAT, UVS, obox, skylight
from genarch import lathe, post, rod

# flat paint colours (materials without textures, shared by all lots)
PAINT = {'red': [0.30, 0.045, 0.03], 'yellow': [0.55, 0.32, 0.03], 'blue': [0.045, 0.095, 0.22], 'green': [0.035, 0.11, 0.065],
         'white': [0.55, 0.53, 0.48], 'canvas': [0.09, 0.13, 0.08], 'slate': [0.055, 0.06, 0.075]}
for _k in PAINT:
    MAT[_k] = 'GEN_Paint_' + _k


_SW = 32   # swatch size in px


def paint_materials(out):
    """all paint colours live in ONE palette texture and ONE material (GEN_Paint): a lot using several colours still costs a single draw call"""
    import pathlib
    from PIL import Image
    img = Image.new('RGB', (_SW * len(PAINT), _SW))
    for i, v in enumerate(PAINT.values()):
        rgb = tuple(int(round(255 * c ** (1 / 2.2))) for c in v)   # palette stores sRGB, PAINT is linear
        img.paste(rgb, (i * _SW, 0, (i + 1) * _SW, _SW))
    img.save(pathlib.Path(out) / 'textures' / 'GEN_Paint.png', optimize=True)
    return {'GEN_Paint': {'albedo': 'GEN_Paint.png', 'base': [1.0, 1.0, 1.0, 1.0], 'metal': 0.15, 'rough': 0.6, 'blend': False}}


def merge_paint(mesh_parts):
    """fold the per-colour groups of one module into a single GEN_Paint group whose UVs point at the colour swatch"""
    names = list(PAINT)
    keep, P_, N_, U_, I_, n = [], [], [], [], [], 0
    for m, P, N, U, I in mesh_parts:
        if not m.startswith('GEN_Paint_'):
            keep.append((m, P, N, U, I))
            continue
        u = np.zeros_like(U)
        u[:, 0] = (names.index(m[len('GEN_Paint_'):]) + 0.5) / len(names)
        u[:, 1] = 0.5
        P_.append(P); N_.append(N); U_.append(u); I_.append(I + n)
        n += len(P)
    if P_:
        keep.append(('GEN_Paint', np.concatenate(P_), np.concatenate(N_), np.concatenate(U_), np.concatenate(I_)))
    return keep


def _interior(kind):
    return (G.gentex.atlas_uv(kind, 0, 0), G.gentex.atlas_uv(kind, 0, 1), G.gentex.atlas_uv(kind, 1, 1), G.gentex.atlas_uv(kind, 1, 0))


def lit_window(M, x0, x1, y0, y1, z, kind='amber', nx=4, ny=2):
    """lit window on a front plane z (normal -Z): interior card + steel frame and mullions"""
    M.quad(MAT['interior'], V(x0, y0, z), V(x0, y1, z), V(x1, y1, z), V(x1, y0, z), V(0, 0, -1), _interior(kind))
    S = MAT['steel']
    for i in range(nx + 1):
        x = x0 + (x1 - x0) * i / nx
        M.box(S, x - 0.035, x + 0.035, y0, y1, z - 0.06, z, 'flr')
    for j in range(ny + 1):
        y = y0 + (y1 - y0) * j / ny
        M.box(S, x0 - 0.035, x1 + 0.035, y - 0.035, y + 0.035, z - 0.065, z, 'ftb')


def container(P):
    """ISO shipping container: L along x, H, D; corrugated sides as real ribs; optional lit window on the front. P: L,H,D,color,window"""
    M = Mesh(UVS)
    L, H, D = P.get('L', 4.0), P.get('H', 2.3), P.get('D', 2.2)
    C, S = MAT[P.get('color', 'yellow')], MAT['steel']
    M.box(C, -L / 2, L / 2, 0.1, H - 0.08, 0.05, D - 0.05, 'fklr')
    M.box(C, -L / 2, L / 2, H - 0.08, H, 0.0, D, 'fkltr')
    M.box(S, -L / 2, L / 2, 0.0, 0.1, 0.0, D, 'fklr')
    nx = int(L / 0.28)
    for i in range(nx):  # corrugation ribs front/back
        x = -L / 2 + (i + 0.5) * L / nx
        M.box(C, x - 0.055, x + 0.055, 0.12, H - 0.1, 0.0, 0.05, 'flr')
    nz = int(D / 0.28)
    for i in range(nz):
        z = (i + 0.5) * D / nz
        for sx in (-1, 1):
            x = sx * (L / 2 + 0.025)
            M.box(C, x - 0.025, x + 0.025, 0.12, H - 0.1, z - 0.055, z + 0.055, 'fklr')
    for sx in (-1, 1):
        for z in (0.04, D - 0.04):
            M.box(S, sx * L / 2 - 0.07, sx * L / 2 + 0.07, 0.0, H + 0.02, z - 0.07, z + 0.07, 'fkltr')
    for i in range(int(L / 0.45)):  # roof ribs
        x = -L / 2 + 0.25 + i * 0.45
        M.box(C, x - 0.05, x + 0.05, H, H + 0.025, 0.08, D - 0.08, 'fkltr')
    if P.get('window'):
        ww = L * 0.62
        lit_window(M, -ww / 2, ww / 2, 0.85, H - 0.45, -0.02, P.get('kind', 'amber'), 4, 1)
    return M


def roller_gate(P):
    """roller door in a steel frame on the plane z=0. P: w, h, open (0..1 fraction rolled up), color ('steel' or paint), number (digits as painted
    strokes), lights (row of small lit slots), behind ('violet'|'amber' interior card visible in the open part)"""
    M = Mesh(UVS)
    w, h, op = P['w'], P['h'], P.get('open', 0.0)
    S = MAT['steel']
    C = MAT[P.get('color', 'steel')]
    yb = h * op
    n = max(1, int((h - yb) / 0.16))
    for i in range(n):
        y0 = yb + (h - yb) * i / n
        y1 = yb + (h - yb) * (i + 1) / n
        ym = (y0 + y1) / 2
        M.quad(C, V(-w / 2, y0, -0.02), V(-w / 2, ym, -0.07), V(w / 2, ym, -0.07), V(w / 2, y0, -0.02), V(0, -0.5, -1))
        M.quad(C, V(-w / 2, ym, -0.07), V(-w / 2, y1, -0.02), V(w / 2, y1, -0.02), V(w / 2, ym, -0.07), V(0, 0.5, -1))
    for sx in (-1, 1):
        M.box(S, sx * w / 2 - 0.08, sx * w / 2 + 0.08, 0.0, h, -0.14, 0.02, 'fklr')
    M.box(S, -w / 2 - 0.14, w / 2 + 0.14, h, h + 0.34, -0.24, 0.02, 'fkltrb')
    if op > 0.2 and P.get('behind'):
        M.quad(MAT['interior'], V(-w / 2, 0, 0.55), V(-w / 2, yb, 0.55), V(w / 2, yb, 0.55), V(w / 2, 0, 0.55), V(0, 0, -1), _interior(P['behind']))
        for sx in (-1, 1):
            x = sx * w / 2
            M.quad(MAT['interior'], V(x, 0, 0), V(x, yb, 0), V(x, yb, 0.55), V(x, 0, 0.55), V(-sx, 0, 0), _interior(P['behind']))
        if P.get('crowd'):
            wc = min(w * 0.92, 3.6)
            hc = min(wc * 0.75, yb * 0.95)
            M.quad(MAT['crowd'], V(-wc / 2, 0, 0.25), V(-wc / 2, hc, 0.25), V(wc / 2, hc, 0.25), V(wc / 2, 0, 0.25), V(0, 0, -1), ((0, 1), (0, 0), (.5, 0), (.5, 1)))
    for k in range(P.get('slots', 0)):
        x = (k - (P['slots'] - 1) / 2) * (w * 0.8 / P['slots'])
        M.box(MAT['warm_glow'] if False else 'GEN_Bulb', x - w * 0.3 / P['slots'], x + w * 0.3 / P['slots'], h * 0.62, h * 0.70, -0.085, -0.07, 'f')
    if P.get('number'):
        digits(M, P['number'], 0.0, h * 0.14, -0.085, P.get('nh', 0.95), MAT['white'])
    return M


_SEG = {'0': 'abcdef', '1': 'bc', '3': 'abgcd', '5': 'afgcd', '9': 'abfgcd', 'F': 'aefg'}


def digits(M, text, cx, y0, z, h, mat):
    """painted stencil digits from seven-segment strokes (geometry, no font asset)"""
    w, t, gap = h * 0.55, h * 0.14, h * 0.2
    total = len(text) * w + (len(text) - 1) * gap
    for i, ch in enumerate(text):
        x = cx - total / 2 + i * (w + gap)
        seg = {'a': (x, x + w, y0 + h - t, y0 + h), 'd': (x, x + w, y0, y0 + t), 'g': (x, x + w, y0 + h / 2 - t / 2, y0 + h / 2 + t / 2),
               'f': (x, x + t, y0 + h / 2, y0 + h), 'e': (x, x + t, y0, y0 + h / 2), 'b': (x + w - t, x + w, y0 + h / 2, y0 + h), 'c': (x + w - t, x + w, y0, y0 + h / 2)}
        for s in _SEG[ch]:
            a, b, c, d = seg[s]
            M.box(mat, a, b, c, d, z - 0.01, z, 'f')


def awning(P):
    """sloped fabric awning on the wall plane z=0 with scalloped front valance and two thin stays. P: w, d, y, drop, color"""
    M = Mesh(UVS)
    w, d, y, drop = P['w'], P.get('d', 1.1), P['y'], P.get('drop', 0.45)
    C, S = MAT[P.get('color', 'canvas')], MAT['steel']
    M.quad(C, V(-w / 2, y, 0), V(w / 2, y, 0), V(w / 2, y - drop, -d), V(-w / 2, y - drop, -d), V(0, 1, -drop / d))
    M.quad(C, V(-w / 2, y - 0.03, 0), V(w / 2, y - 0.03, 0), V(w / 2, y - drop - 0.03, -d), V(-w / 2, y - drop - 0.03, -d), V(0, -1, 0))
    n = max(3, int(w / 0.34))
    for i in range(n):
        xa, xb = -w / 2 + w * i / n, -w / 2 + w * (i + 1) / n
        M.quad(C, V(xa, y - drop, -d), V(xb, y - drop, -d), V(xb, y - drop - 0.16, -d), V(xa, y - drop - 0.16, -d), V(0, 0, -1))
        M.tri(C, V(xa, y - drop - 0.16, -d), V((xa + xb) / 2, y - drop - 0.23, -d), V(xb, y - drop - 0.16, -d), V(0, 0, -1))
    for sx in (-1, 1):
        x = sx * (w / 2 - 0.05)
        M.quad(C, V(x, y, 0), V(x, y - drop, -d), V(x, y - drop - 0.14, -d), V(x, y - drop, 0), V(sx, 0, 0))
        rod(M, S, (x, y - drop - 0.55, 0), (x, y - drop - 0.05, -d + 0.06), 0.022, 5)
    return M


def railing(P):
    """steel railing run along x, length L, height h"""
    M = Mesh(UVS)
    L, h = P['L'], P.get('h', 0.95)
    S = MAT[P.get('color', 'steel')]
    M.box(S, -L / 2, L / 2, h - 0.05, h, -0.035, 0.035, 'fktblr')
    M.box(S, -L / 2, L / 2, h * 0.14, h * 0.14 + 0.03, -0.02, 0.02, 'fktblr')
    n = max(2, int(L / 0.2))
    for i in range(n + 1):
        x = -L / 2 + L * i / n
        r = 0.035 if i % 8 == 0 or i == n else 0.012
        M.box(S, x - r, x + r, 0.0, h - 0.04, -r, r, 'fklr')
    return M


def sawtooth_roof(P):
    """sawtooth (shed) roof: `teeth` shed bays side by side along x. Each bay has a sloped standing-seam plane with a lit roof light and a steep
    glazed face; the front and back gables are closed with seam metal, so the zig-zag reads from the street. P: W, D, eave, rise, teeth, z0"""
    M = Mesh(UVS)
    W, D, y, rise, nt, z0 = P['W'], P['D'], P['eave'], P.get('rise', 1.8), P.get('teeth', 4), P.get('z0', 0.0)
    R, S = MAT['roof'], MAT['steel']
    bw = W / nt
    ridge = P.get('ridge', 0.62)     # ridge position within the bay
    for k in range(nt):
        xa = -W / 2 + k * bw
        xr = xa + bw * ridge
        xb = xa + bw
        a, r, b = V(xa, y + 0.05, z0), V(xr, y + rise, z0), V(xb, y + 0.05, z0)
        dz = V(0, 0, D - z0)
        sl = math.hypot(xr - xa, rise)
        u = V((xr - xa) / sl, rise / sl, 0)
        n = V(-u[1], u[0], 0)
        M.quad(R, a, r, r + dz, a + dz, n, ((z0, 0), (z0, sl), (D, sl), (D, 0)))
        sl2 = math.hypot(xb - xr, rise)
        v = V((xb - xr) / sl2, -rise / sl2, 0)
        n2 = V(-v[1], v[0], 0)
        M.quad(R, r, b, b + dz, r + dz, n2, ((z0, 0), (z0, sl2), (D, sl2), (D, 0)))
        # lit roof light lying on the long slope (frame + glowing pane), visible from above
        g0 = a + u * (sl * 0.2) + V(0, 0, (D - z0) * 0.1) + n * 0.03
        gb, ga = sl * 0.62, (D - z0) * 0.8
        M.quad(MAT['interior'], g0, g0 + u * gb, g0 + u * gb + V(0, 0, ga), g0 + V(0, 0, ga), n, _interior('amber'))
        ng = max(3, int(ga / 0.6))
        for i in range(ng + 1):
            obox(M, S, g0 + V(0, 0, ga * i / ng - 0.025), u, n, V(0, 0, 1), gb, 0.06, 0.05)
        for i in range(3):
            obox(M, S, g0 + u * (gb * i / 2 - 0.025), u, n, V(0, 0, 1), 0.05, 0.06, ga)
        for z, nz in ((z0, -1), (D, 1)):  # gable triangles
            M.tri(R, V(xa, y, z), V(xr, y + rise, z), V(xb, y, z), V(0, 0, nz), ((xa, 0), (xr, rise), (xb, 0)))
            for p, q in ((V(xa, y + 0.05, z), V(xr, y + rise, z)), (V(xr, y + rise, z), V(xb, y + 0.05, z))):
                M.bar(S, (p[0], p[1]), (q[0], q[1]), 0.1, 0.08, z - 0.06 if nz < 0 else z - 0.02)
    return M


def lantern(P):
    """raised glazed roof lantern (monitor): glazed walls with mullions, lit inside, small glazed gable roof. P: L (along x), D, h, rise"""
    M = Mesh(UVS)
    L, D, h, rise = P['L'], P['D'], P.get('h', 1.0), P.get('rise', 0.8)
    S, R = MAT['steel'], MAT['roof']
    M.box(R, -L / 2 - 0.06, L / 2 + 0.06, 0.0, 0.22, -D / 2 - 0.06, D / 2 + 0.06, 'fklr')
    lit_window(M, -L / 2, L / 2, 0.22, h, -D / 2, 'warm', max(4, int(L / 0.45)), 1)
    for sx in (-1, 1):  # short sides
        x = sx * L / 2
        M.quad(MAT['interior'], V(x, 0.22, -D / 2), V(x, h, -D / 2), V(x, h, D / 2), V(x, 0.22, D / 2), V(sx, 0, 0), _interior('warm'))
        M.tri(MAT['interior'], V(x, h, -D / 2), V(x, h + rise, 0), V(x, h, D / 2), V(sx, 0, 0), ((.5, .1), (.5, .1), (.5, .1)))
        for i in range(5):
            z = -D / 2 + D * i / 4
            top = h + rise * (1 - abs(z) / (D / 2))
            M.box(S, x - 0.04, x + 0.04, 0.22, top, z - 0.035, z + 0.035, 'fklr')
        M.box(S, x - 0.05, x + 0.05, h - 0.04, h + 0.04, -D / 2, D / 2, 'fkltr')
    for sz in (-1, 1):
        sl = math.hypot(D / 2 + 0.1, rise)
        u = V(0, rise / sl, -sz * (D / 2 + 0.1) / sl)
        o = V(-L / 2 - 0.1, h, sz * (D / 2 + 0.1))
        n = V(0, (D / 2) / sl, sz * rise / sl)
        ex = V(L + 0.2, 0, 0)
        M.quad(MAT['interior'], o, o + u * sl, o + u * sl + ex, o + ex, n, _interior('amber'))
        ng = max(4, int(L / 0.55))
        for i in range(ng + 1):
            obox(M, S, o + V((L + 0.2) * i / ng - 0.025, 0, 0) + n * 0.01, V(1, 0, 0), n, u, 0.05, 0.05, sl)
        obox(M, S, o + n * 0.01, V(1, 0, 0), n, u, L + 0.2, 0.06, 0.07)
    M.box(S, -L / 2 - 0.14, L / 2 + 0.14, h + rise - 0.02, h + rise + 0.09, -0.07, 0.07, 'fkltr')
    return M


def mansard(P):
    """mansard roof: steep slate lower slopes on all four sides, flat seamed cap with rim, one arched dormer on the front. P: W, D, h, inset, dormer"""
    M = Mesh(UVS)
    W, D, h, ins = P['W'], P['D'], P.get('h', 2.6), P.get('inset', 0.7)
    R, S, C = MAT['roof'], MAT['steel'], MAT['slate']
    b = [V(-W / 2, 0, 0), V(W / 2, 0, 0), V(W / 2, 0, D), V(-W / 2, 0, D)]
    t = [V(-W / 2 + ins, h, ins), V(W / 2 - ins, h, ins), V(W / 2 - ins, h, D - ins), V(-W / 2 + ins, h, D - ins)]
    nrm = [V(0, ins, -h), V(h, ins, 0), V(0, ins, h), V(-h, ins, 0)]
    for i in range(4):
        j = (i + 1) % 4
        L = np.linalg.norm(b[j] - b[i])
        M.quad(C, b[i], t[i], t[j], b[j], nrm[i] / np.linalg.norm(nrm[i]))
        for k in range(1, int(L / 0.5)):  # standing seams
            f = k / int(L / 0.5)
            p0 = b[i] + (b[j] - b[i]) * f
            p1 = t[i] + (t[j] - t[i]) * f
            rod(M, S, tuple(p0), tuple(p1), 0.018, 4)
        rod(M, S, tuple(b[i]), tuple(t[i]), 0.06, 6)
    M.quad(R, t[0], t[1], t[2], t[3], V(0, 1, 0), ((t[0][0], t[0][2]), (t[1][0], t[1][2]), (t[2][0], t[2][2]), (t[3][0], t[3][2])))
    for i in range(4):
        rod(M, S, tuple(t[i] + V(0, 0.05, 0)), tuple(t[(i + 1) % 4] + V(0, 0.05, 0)), 0.07, 6)
    M.box(R, -W / 2 - 0.1, W / 2 + 0.1, -0.12, 0.02, -0.1, D + 0.1, 'fklrb')
    if P.get('dormer', True):
        dw, dh = P.get('dw', 1.3), P.get('dh', 1.35)
        zf = -0.04
        y0 = 0.35
        M.box(S, -dw / 2 - 0.1, -dw / 2, y0, y0 + dh, zf, ins, 'flr')
        M.box(S, dw / 2, dw / 2 + 0.1, y0, y0 + dh, zf, ins, 'flr')
        M.box(S, -dw / 2 - 0.1, dw / 2 + 0.1, y0 - 0.1, y0, zf - 0.06, ins, 'fktblr')
        lit_window(M, -dw / 2, dw / 2, y0, y0 + dh, zf + 0.04, 'amber', 2, 2)
        n = 10
        r = dw / 2
        for i in range(n):
            a0, a1 = math.pi * i / n, math.pi * (i + 1) / n
            p = lambda a, rr, z: V(rr * math.cos(a), y0 + dh + rr * math.sin(a) * 0.75, z)
            M.tri(MAT['interior'], V(0, y0 + dh, zf + 0.04), p(a0, r, zf + 0.04), p(a1, r, zf + 0.04), V(0, 0, -1), ((.4, .12), (.4, .12), (.4, .12)))
            M.quad(S, p(a0, r, zf), p(a1, r, zf), p(a1, r + 0.14, zf), p(a0, r + 0.14, zf), V(0, 0, -1))
            M.quad(C, p(a0, r + 0.14, zf), p(a1, r + 0.14, zf), p(a1, r + 0.14, ins + 0.3), p(a0, r + 0.14, ins + 0.3), V(math.cos((a0 + a1) / 2), math.sin((a0 + a1) / 2), 0))
    return M


def deco_crest(P):
    """art-deco fan ornament: stepped stone fins, tallest in the middle. P: w, h"""
    M = Mesh(UVS)
    w, h = P.get('w', 2.4), P.get('h', 1.4)
    C = MAT['stone']
    n = 7
    for i in range(n):
        k = i - n // 2
        x = k * w / n
        hh = h * (1 - abs(k) * 0.2)
        M.box(C, x - w / n * 0.36, x + w / n * 0.36, 0.0, hh, -0.2 + abs(k) * 0.03, 0.12, 'fklrt')
        M.box(C, x - w / n * 0.2, x + w / n * 0.2, hh, hh + 0.14, -0.16 + abs(k) * 0.03, 0.08, 'fklrt')
    M.box(C, -w / 2 - 0.2, w / 2 + 0.2, -0.16, 0.06, -0.24, 0.14, 'fklrtb')
    return M


def pergola(P):
    """timber/steel roof pergola with lattice and two bulb swags. P: W, D, h, color"""
    M = Mesh(UVS)
    W, D, h = P['W'], P['D'], P.get('h', 2.4)
    C = MAT[P.get('color', 'green')]
    for x in (-W / 2, W / 2):
        for z in (-D / 2, D / 2):
            M.box(C, x - 0.08, x + 0.08, 0.0, h, z - 0.08, z + 0.08, 'fklr')
    for z in (-D / 2, D / 2):
        M.box(C, -W / 2 - 0.2, W / 2 + 0.2, h, h + 0.18, z - 0.07, z + 0.07, 'fklrtb')
    n = int(W / 0.4)
    for i in range(n + 1):
        x = -W / 2 + W * i / n
        M.box(MAT['wood'], x - 0.04, x + 0.04, h + 0.18, h + 0.28, -D / 2 - 0.2, D / 2 + 0.2, 'fklrtb')
    for z in (-D / 2, 0.0):
        for i in range(14):
            t = (i + 0.5) / 14
            x = -W / 2 + W * t
            yb = h - 0.1 - 0.22 * math.sin(math.pi * t)
            lathe(M, 'GEN_Bulb', [(0.0, yb - 0.05), (0.05, yb), (0.0, yb + 0.05)], 6, x, z)
    return M


def string_lights(P):
    """two poles and a sagging cable with bulbs. P: L, h, n"""
    M = Mesh(UVS)
    L, h, n = P['L'], P.get('h', 2.0), P.get('n', 14)
    S = MAT['steel']
    for x in (-L / 2, L / 2):
        post(M, S, x, 0.0, 0.0, h, 0.03, 5)
    prev = (-L / 2, h, 0.0)
    for i in range(1, n + 1):
        t = i / n
        p = (-L / 2 + L * t, h - 0.35 * math.sin(math.pi * t), 0.0)
        rod(M, S, prev, p, 0.008, 3)
        lathe(M, 'GEN_Bulb', [(0.0, p[1] - 0.12), (0.05, p[1] - 0.06), (0.0, p[1])], 6, p[0], 0.0)
        prev = p
    return M


def chain_fence(P):
    """chain-link panel: tube frame and crossed diagonal wires (real geometry, no texture). P: w, h, band (blue/white hazard band for gates)"""
    M = Mesh(UVS)
    w, h = P.get('w', 2.4), P.get('h', 2.0)
    S = MAT['steel']
    W_ = MAT['white']
    for x in (-w / 2, w / 2):
        post(M, S, x, 0.0, 0.0, h + 0.1, 0.045, 6)
    for y in (0.12, h):
        rod(M, S, (-w / 2, y, 0), (w / 2, y, 0), 0.028, 5)
    step = 0.3
    y0, y1 = 0.12, h
    c = -w / 2 - (y1 - y0)
    while c < w / 2:
        for sgn in (1, -1):
            xa, xb = c, c + (y1 - y0)
            ya, yb = y0, y1
            lo, hi = max(xa, -w / 2), min(xb, w / 2)
            if hi > lo:
                pa = (lo, y0 + (lo - xa), 0)
                pb = (hi, y0 + (hi - xa), 0)
                if sgn < 0:
                    pa, pb = (pa[0], y0 + y1 - pa[1], 0), (pb[0], y0 + y1 - pb[1], 0)
                M.bar(W_, (pa[0], pa[1]), (pb[0], pb[1]), 0.012, 0.008, -0.004 * sgn)
        c += step
    if P.get('band'):
        M.box(MAT['blue'], -w / 2, w / 2, 0.14, 0.62, -0.03, -0.01, 'f')
        for i in range(int(w / 0.4)):
            x = -w / 2 + 0.12 + i * 0.4
            M.quad(MAT['white'], V(x, 0.18, -0.035), V(x + 0.18, 0.56, -0.035), V(x + 0.34, 0.56, -0.035), V(x + 0.16, 0.18, -0.035), V(0, 0, -1))
    return M


def loading_dock(P):
    """raised loading dock: concrete slab (L along x, D, h), hazard stripes on the front edge, stairs on one end, railing. P: L, D, h, stairs ('left'|'right'|None), rail"""
    M = Mesh(UVS)
    L, D, h = P['L'], P['D'], P.get('h', 0.7)
    C, S = MAT['concrete'], MAT['steel']
    M.box(C, -L / 2, L / 2, 0.0, h, 0.0, D, 'fklrt')
    n = int(L / 0.36)
    for i in range(n):
        x = -L / 2 + L * i / n
        M.quad(MAT['yellow' if i % 2 == 0 else 'slate'], V(x, h - 0.24, -0.012), V(x + 0.1, h - 0.02, -0.012), V(x + 0.1 + L / n, h - 0.02, -0.012), V(x + L / n, h - 0.24, -0.012), V(0, 0, -1))
    st = P.get('stairs')
    if st:
        sx = -1 if st == 'left' else 1
        sw = 1.0
        for i in range(4):
            yy = h * (4 - i) / 5
            x0 = sx * (L / 2 + i * 0.26)
            x1 = sx * (L / 2 + (i + 1) * 0.26)
            M.box(C, min(x0, x1), max(x0, x1), 0.0, yy, 0.0, sw, 'fklrt')
        rod(M, MAT['yellow'], (sx * L / 2, h + 0.9, 0.03), (sx * (L / 2 + 1.05), 0.9, 0.03), 0.028, 5)
        for f in (0.0, 1.0):
            post(M, MAT['yellow'], sx * (L / 2 + f * 1.05), 0.03, h * (1 - f), h * (1 - f) + 0.9, 0.028, 5)
    if P.get('rail'):
        for y in (h + 0.9, h + 0.5):
            rod(M, MAT['yellow'], (-L / 2, y, 0.06), (L / 2, y, 0.06), 0.028, 5)
        for i in range(int(L / 1.1) + 1):
            post(M, MAT['yellow'], -L / 2 + L * i / int(L / 1.1), 0.06, h, h + 0.9, 0.03, 5)
    return M


def frame_stall(P):
    """remains of a market stall: rusty steel portal frames with rafters, optional tarp over one half. P: w, d, h, tarp"""
    M = Mesh(UVS)
    w, d, h = P.get('w', 3.2), P.get('d', 2.2), P.get('h', 2.0)
    S = MAT['corr']
    for x in (-w / 2, 0.0, w / 2):
        for z in (0.0, d):
            post(M, S, x, z, 0.0, h, 0.045, 5)
        rod(M, S, (x, h, 0.0), (x, h + 0.5, d / 2), 0.04, 5)
        rod(M, S, (x, h + 0.5, d / 2), (x, h, d), 0.04, 5)
    for z, y in ((0.0, h), (d / 2, h + 0.5), (d, h)):
        rod(M, S, (-w / 2, y, z), (w / 2, y, z), 0.035, 5)
    if P.get('tarp'):
        C = MAT[P.get('color', 'canvas')]
        M.quad(C, V(0.0, h + 0.02, 0.0), V(0.0, h + 0.52, d / 2), V(w / 2 + 0.1, h + 0.52, d / 2), V(w / 2 + 0.1, h + 0.02, 0.0), V(0, 1, -0.45))
        M.quad(C, V(0.0, h + 0.52, d / 2), V(0.0, h + 0.02, d), V(w / 2 + 0.1, h + 0.02, d), V(w / 2 + 0.1, h + 0.52, d / 2), V(0, 1, 0.45))
    return M


def cap(P):
    """stone pier cap: plinth block, overhanging slab, small top"""
    M = Mesh(UVS)
    w, d, h = P.get('w', 0.7), P.get('d', 0.7), P.get('h', 0.4)
    C = MAT['concrete']
    M.box(C, -w * 0.4, w * 0.4, 0.0, h * 0.55, -d * 0.4, d * 0.4, 'fklr')
    M.box(C, -w / 2, w / 2, h * 0.55, h * 0.82, -d / 2, d / 2, 'fklrtb')
    M.box(C, -w * 0.32, w * 0.32, h * 0.82, h, -d * 0.32, d * 0.32, 'fklrt')
    return M


def band(P):
    """painted steel/concrete band along a wall, centred on x, back face on z=0. P: L, h, d, color"""
    M = Mesh(UVS)
    L, h, d = P['L'], P.get('h', 0.24), P.get('d', 0.1)
    M.box(MAT[P.get('color', 'blue')], -L / 2, L / 2, 0.0, h, -d, 0.0, 'fklrtb')
    return M


def crate(P):
    """slatted wooden pallet stack or crate. P: w, d, h, slats, color"""
    M = Mesh(UVS)
    w, d, h, n = P.get('w', 0.9), P.get('d', 0.9), P.get('h', 0.7), P.get('slats', 4)
    C = MAT[P.get('color', 'wood')]
    for i in range(n):
        y = h * i / n
        M.box(C, -w / 2, w / 2, y + 0.04, y + h / n - 0.02, -d / 2, d / 2, 'fklrtb')
    for x in (-w / 2 + 0.05, 0.0, w / 2 - 0.05):
        M.box(C, x - 0.05, x + 0.05, 0.0, h, -d / 2 - 0.015, -d / 2, 'fklr')
    for z in (-d / 2 + 0.05, d / 2 - 0.05):
        M.box(C, w / 2, w / 2 + 0.015, 0.0, h, z - 0.05, z + 0.05, 'fklr')
    return M


def barrel(P):
    M = Mesh(UVS)
    r, h = P.get('r', 0.34), P.get('h', 0.95)
    C = MAT[P.get('color', 'wood')]
    lathe(M, C, [(r * 0.88, 0.0), (r, h * 0.3), (r, h * 0.7), (r * 0.88, h), (0.0, h - 0.03)], 14)
    for y in (h * 0.08, h * 0.33, h * 0.66, h * 0.9):
        lathe(M, MAT['steel'], [(r + 0.012, y), (r + 0.012, y + 0.05)], 14)
    return M


def tote(P):
    """IBC tank in a cage on a pallet"""
    M = Mesh(UVS)
    S = MAT['steel']
    M.box(MAT['wood'], -0.55, 0.55, 0.0, 0.14, -0.55, 0.55, 'fklrtb')
    M.box(MAT['white'], -0.48, 0.48, 0.16, 1.05, -0.48, 0.48, 'fklrt')
    for i in range(5):
        a = -0.51 + i * 0.255
        for z in (-0.51, 0.51):
            M.box(S, a - 0.012, a + 0.012, 0.14, 1.08, z - 0.012, z + 0.012, 'fklr')
            M.box(S, z - 0.012, z + 0.012, 0.14, 1.08, a - 0.012, a + 0.012, 'fklr')
    for y in (0.45, 0.78, 1.08):
        for z in (-0.51, 0.51):
            M.box(S, -0.52, 0.52, y - 0.012, y + 0.012, z - 0.012, z + 0.012, 'fktb')
            M.box(S, z - 0.012, z + 0.012, y - 0.012, y + 0.012, -0.52, 0.52, 'lrtb')
    lathe(M, MAT['red'], [(0.12, 1.05), (0.12, 1.12), (0.0, 1.12)], 10)
    return M


def tarp_pile(P):
    """covered stack: irregular tent of canvas over a low box"""
    M = Mesh(UVS)
    w, d, h = P.get('w', 1.5), P.get('d', 1.1), P.get('h', 0.95)
    C = MAT['canvas']
    base = [V(-w / 2 - 0.1, 0, -d / 2 - 0.1), V(w / 2 + 0.1, 0, -d / 2 - 0.06), V(w / 2 + 0.06, 0, d / 2 + 0.12), V(-w / 2 - 0.14, 0, d / 2 + 0.06)]
    top = [V(-w / 2 + 0.12, h, -d / 2 + 0.14), V(w / 2 - 0.2, h * 0.82, -d / 2 + 0.1), V(w / 2 - 0.12, h * 0.95, d / 2 - 0.14), V(-w / 2 + 0.2, h * 0.86, d / 2 - 0.1)]
    for i in range(4):
        j = (i + 1) % 4
        mid = (base[i] + base[j]) / 2
        M.quad(C, base[i], top[i], top[j], base[j], V(mid[0], 0.5, mid[2]))
    M.quad(C, top[0], top[1], top[2], top[3], V(0, 1, 0))
    return M


def barrier(P):
    """precast concrete road barrier"""
    M = Mesh(UVS)
    L = P.get('L', 1.8)
    C = MAT['concrete']
    pts = [(-0.3, 0.0), (-0.28, 0.16), (-0.12, 0.34), (-0.1, 0.82), (0.1, 0.82), (0.12, 0.34), (0.28, 0.16), (0.3, 0.0)]
    for (za, ya), (zb, yb) in zip(pts[:-1], pts[1:]):
        M.quad(C, V(-L / 2, ya, za), V(-L / 2, yb, zb), V(L / 2, yb, zb), V(L / 2, ya, za), V(0, (za + zb) * -0 + (zb - za), -(yb - ya)))
    for sx in (-1, 1):
        for (za, ya), (zb, yb) in zip(pts[:-1], pts[1:]):
            M.tri(C, V(sx * L / 2, 0, 0), V(sx * L / 2, ya, za), V(sx * L / 2, yb, zb), V(sx, 0, 0))
    return M


def tyres(P):
    M = Mesh(UVS)
    for x, z, n in ((0.0, 0.0, 3), (0.62, 0.1, 2)):
        for i in range(n):
            y = i * 0.2
            lathe(M, 'GEN_Rubber', [(0.14, y), (0.3, y + 0.02), (0.31, y + 0.16), (0.14, y + 0.18)], 14, x, z)
    return M


def wheel_stop(P):
    M = Mesh(UVS)
    M.box(MAT['yellow'], -0.8, 0.8, 0.0, 0.12, -0.11, 0.11, 'fklrt')
    return M


def paint_marks(P):
    """flat painted ground marks: parking bay lines (xs, z0, z1) and optional stencil text"""
    M = Mesh(UVS)
    W_ = MAT['white']
    z0, z1 = P.get('z0', -1.0), P.get('z1', 1.4)
    for x in P.get('xs', []):
        M.box(W_, x - 0.06, x + 0.06, 0.0, 0.012, z0, z1, 't')
    if P.get('text'):
        # lay the upright stencil flat: x stays, y -> z
        h = P.get('th', 1.1)
        w, th, gap = h * 0.55, h * 0.14, h * 0.2
        total = len(P['text']) * w + (len(P['text']) - 1) * gap
        for i, ch in enumerate(P['text']):
            x = -total / 2 + i * (w + gap)
            zb = P.get('tz', -2.4)
            seg = {'a': (x, x + w, h - th, h), 'd': (x, x + w, 0, th), 'g': (x, x + w, h / 2 - th / 2, h / 2 + th / 2), 'f': (x, x + th, h / 2, h),
                   'e': (x, x + th, 0, h / 2), 'b': (x + w - th, x + w, h / 2, h), 'c': (x + w - th, x + w, 0, h / 2)}
            for s in _SEG[ch]:
                a, b, c, d = seg[s]
                M.box(W_, a, b, 0.0, 0.012, zb + c, zb + d, 't')
    return M


def cabinet(P):
    M = Mesh(UVS)
    C = MAT[P.get('color', 'blue')]
    M.box(C, -0.6, 0.6, 0.0, 1.5, -0.4, 0.4, 'fklrt')
    M.box(MAT['slate'], -0.68, 0.68, 1.5, 1.6, -0.48, 0.48, 'fklrtb')
    for x in (-0.3, 0.3):
        M.box(MAT['steel'], x - 0.25, x + 0.25, 0.12, 1.38, -0.42, -0.4, 'f')
    return M


def antenna(P):
    """roof antenna mast with red beacon and a small dish"""
    M = Mesh(UVS)
    S = MAT['steel']
    post(M, S, 0.0, 0.0, 0.0, 2.4, 0.035, 6)
    for y in (1.3, 1.8):
        rod(M, S, (-0.3, y, 0), (0.3, y, 0), 0.015, 4)
        for x in (-0.3, 0.3):
            post(M, MAT['white'], x, 0.0, y - 0.2, y + 0.2, 0.035, 5)
    lathe(M, MAT['red'], [(0.0, 2.4), (0.07, 2.46), (0.0, 2.54)], 8)
    post(M, S, -0.8, 0.0, 0.0, 0.6, 0.03, 5)
    for i in range(14):
        a0, a1 = 2 * math.pi * i / 14, 2 * math.pi * (i + 1) / 14
        p = lambda a, r, z: V(-0.8 + r * math.cos(a), 0.85 + r * math.sin(a), z)
        M.tri(MAT['white'], V(-0.8, 0.85, 0.0), p(a0, 0.4, -0.16), p(a1, 0.4, -0.16), V(0, 0, -1))
    return M


GENS = {'container': container, 'roller_gate': roller_gate, 'awning': awning, 'railing': railing, 'sawtooth_roof': sawtooth_roof, 'lantern': lantern,
        'mansard': mansard, 'deco_crest': deco_crest, 'pergola': pergola, 'string_lights': string_lights, 'chain_fence': chain_fence,
        'loading_dock': loading_dock, 'cap': cap, 'band': band, 'frame_stall': frame_stall, 'crate': crate, 'barrel': barrel, 'tote': tote, 'tarp_pile': tarp_pile,
        'barrier': barrier, 'tyres': tyres, 'wheel_stop': wheel_stop, 'paint_marks': paint_marks, 'cabinet': cabinet, 'antenna': antenna}


def ladder(P):
    """wall ladder with hoops, height h, projects from the wall plane z=0 toward -z"""
    M = Mesh(UVS)
    h, S = P.get('h', 7.0), MAT['steel']
    for x in (-0.28, 0.28):
        rod(M, S, (x, 0.2, -0.16), (x, h + 0.8, -0.16), 0.03, 5)
    for i in range(int((h + 0.4) / 0.32)):
        rod(M, S, (-0.28, 0.4 + i * 0.32, -0.16), (0.28, 0.4 + i * 0.32, -0.16), 0.018, 4)
    for i in range(1, int(h / 2.2) + 1):
        for x in (-0.28, 0.28):
            rod(M, S, (x, i * 2.2, -0.16), (x, i * 2.2, 0.0), 0.02, 4)
    return M


GENS['ladder'] = ladder
