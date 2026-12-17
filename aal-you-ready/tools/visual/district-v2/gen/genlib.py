"""Deterministic generator library for AFTERHOURS kit modules (numpy + Pillow only, no Blender).
Mesh builder (flat/smooth faces, planar world UV projection), swept bars with chamfer, and procedural PBR textures
(brick, sandstone, standing-seam roof metal, paving, emissive interior cards). Everything here is original work; no external assets.
Coordinates are written directly in Babylon's left-handed frame, like the packed kit: a module's FRONT looks toward -Z,
its depth extends toward +Z, y is up. A triangle (a,b,c) faces outward when cross(b-a,c-a) points outward."""
import math
import numpy as np

V = lambda *a: np.array(a, dtype=np.float64)


# ----------------------------------------------------------------------------------------------- mesh builder
class Mesh:
    # uv scale per material (1/metres per texture tile); v is negated for vertical faces so image-up == world-up
    def __init__(self, uvscale=None):
        self.g = {}
        self.uvscale = uvscale or {}

    def _grp(self, m):
        return self.g.setdefault(m, {'P': [], 'N': [], 'U': [], 'I': []})

    def _proj(self, m, p, n):
        s = self.uvscale.get(m, 0.5)
        an = np.abs(n)
        if an[2] >= an[0] and an[2] >= an[1]:
            return (p[0] * s, -p[1] * s)
        if an[0] >= an[1]:
            return (p[2] * s, -p[1] * s)
        return (p[0] * s, p[2] * s)

    def tri(self, m, a, b, c, n=None, uv=None, ns=None):
        a, b, c = map(np.asarray, (a, b, c))
        g = np.cross(b - a, c - a)
        ln = np.linalg.norm(g)
        if ln < 1e-12:
            return
        if n is not None and np.dot(g, n) < 0:
            b, c = c, b
            g = -g
            if uv is not None:
                uv = (uv[0], uv[2], uv[1])
            if ns is not None:
                ns = (ns[0], ns[2], ns[1])
        fn = g / ln
        grp = self._grp(m)
        base = len(grp['P'])
        for k, p in enumerate((a, b, c)):
            grp['P'].append(tuple(p))
            grp['N'].append(tuple(ns[k]) if ns is not None else tuple(fn))
            grp['U'].append(tuple(uv[k]) if uv is not None else self._proj(m, p, fn))
        grp['I'] += [base, base + 1, base + 2]

    def quad(self, m, a, b, c, d, n=None, uv=None, ns=None):
        u = uv or (None,) * 4
        if uv is None:
            self.tri(m, a, b, c, n)
            self.tri(m, a, c, d, n)
            return
        s = ns or (None,) * 4
        self.tri(m, a, b, c, n, (u[0], u[1], u[2]), None if ns is None else (s[0], s[1], s[2]))
        self.tri(m, a, c, d, n, (u[0], u[2], u[3]), None if ns is None else (s[0], s[2], s[3]))

    def box(self, m, x0, x1, y0, y1, z0, z1, faces='fbltrk'):
        """axis-aligned box. faces: f=front(-z) k=back(+z) l=left(-x) r=right(+x) t=top b=bottom"""
        if 'f' in faces:
            self.quad(m, V(x0, y0, z0), V(x0, y1, z0), V(x1, y1, z0), V(x1, y0, z0), V(0, 0, -1))
        if 'k' in faces:
            self.quad(m, V(x0, y0, z1), V(x0, y1, z1), V(x1, y1, z1), V(x1, y0, z1), V(0, 0, 1))
        if 'l' in faces:
            self.quad(m, V(x0, y0, z0), V(x0, y1, z0), V(x0, y1, z1), V(x0, y0, z1), V(-1, 0, 0))
        if 'r' in faces:
            self.quad(m, V(x1, y0, z0), V(x1, y1, z0), V(x1, y1, z1), V(x1, y0, z1), V(1, 0, 0))
        if 't' in faces:
            self.quad(m, V(x0, y1, z0), V(x1, y1, z0), V(x1, y1, z1), V(x0, y1, z1), V(0, 1, 0))
        if 'b' in faces:
            self.quad(m, V(x0, y0, z0), V(x1, y0, z0), V(x1, y0, z1), V(x0, y0, z1), V(0, -1, 0))

    def bar(self, m, p0, p1, w, d, zf, ch=0.012):
        """steel bar in an XY plane: from p0 to p1 (x,y), width w across, depth d along +z starting at zf (front face at zf),
        chamfered front edges. No end caps (ends are meant to disappear in other bars)."""
        p0 = np.asarray(p0, float)
        p1 = np.asarray(p1, float)
        u = p1 - p0
        L = np.linalg.norm(u)
        if L < 1e-6:
            return
        u /= L
        s = V(-u[1], u[0])
        ring = [(-w / 2, zf + d), (-w / 2, zf + ch), (-w / 2 + ch, zf), (w / 2 - ch, zf), (w / 2, zf + ch), (w / 2, zf + d)]
        for k in range(len(ring) - 1):
            (s0, z0), (s1, z1) = ring[k], ring[k + 1]
            A = V(*(p0 + s * s0), z0)
            B_ = V(*(p1 + s * s0), z0)
            C = V(*(p1 + s * s1), z1)
            D = V(*(p0 + s * s1), z1)
            mid = (A + C) / 2
            ctr = V(*((p0 + p1) / 2), zf + d / 2)
            self.quad(m, A, B_, C, D, mid - ctr)

    def arc_bar(self, m, cx, cy, r, a0, a1, w, d, zf, n, ch=0.012):
        """bar along a circle arc (angles in radians, measured from +x counter-clockwise in the XY plane)"""
        for i in range(n):
            t0 = a0 + (a1 - a0) * i / n
            t1 = a0 + (a1 - a0) * (i + 1) / n
            self.bar(m, (cx + r * math.cos(t0), cy + r * math.sin(t0)), (cx + r * math.cos(t1), cy + r * math.sin(t1)), w, d, zf, ch)

    def stats(self):
        return sum(len(g['I']) // 3 for g in self.g.values())

    def export(self):
        out = []
        for m, g in self.g.items():
            out.append((m, np.array(g['P'], 'f4'), np.array(g['N'], 'f4'), np.array(g['U'], 'f4'), np.array(g['I'], 'i8')))
        return out


# ----------------------------------------------------------------------------------------------- noise
def pnoise(size_h, size_w, ch, cw, rng):
    """periodic value noise in [0,1] with ch x cw lattice cells (tileable)"""
    g = rng.random((ch, cw))
    ys = np.arange(size_h) / size_h * ch
    xs = np.arange(size_w) / size_w * cw
    y0 = np.floor(ys).astype(int)
    x0 = np.floor(xs).astype(int)
    fy = ys - y0
    fx = xs - x0
    fy = fy * fy * (3 - 2 * fy)
    fx = fx * fx * (3 - 2 * fx)
    y1 = (y0 + 1) % ch
    x1 = (x0 + 1) % cw
    y0 %= ch
    x0 %= cw
    a = g[np.ix_(y0, x0)]
    b = g[np.ix_(y0, x1)]
    c = g[np.ix_(y1, x0)]
    d = g[np.ix_(y1, x1)]
    fyc = fy[:, None]
    fxc = fx[None, :]
    return (a * (1 - fxc) + b * fxc) * (1 - fyc) + (c * (1 - fxc) + d * fxc) * fyc


def fbm(size, cells, rng, octaves=4, gain=0.5, ratio=(1, 1)):
    t = np.zeros((size, size))
    amp = 1.0
    tot = 0
    for o in range(octaves):
        c = cells * (2 ** o)
        t += amp * pnoise(size, size, max(1, c * ratio[0]), max(1, c * ratio[1]), rng)
        tot += amp
        amp *= gain
    return t / tot


def smooth(x, e0, e1):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def to_normal(h, strength):
    """height field (rows down, cols right) -> tangent-space normal map in glTF/OpenGL convention (+Y up)"""
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5
    n = np.stack([-gx * strength, gy * strength, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return n * 0.5 + 0.5


def pack_orm(ao, rough, metal):
    return np.stack([ao, rough, metal], -1)


def to_img(a):
    from PIL import Image
    return Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGB')


# ----------------------------------------------------------------------------------------------- masonry textures
def masonry(size, rows, cols, mortar_x, mortar_y, palette, mortar_rgb, seed, bevel=0.35, stagger=True, wear=0.10, rough_b=0.82, rough_m=0.94,
            stain=0.10, speck=0.06, jitter=0.10, macro=0.0, soot=0.0, efflor=0.0, mortar_dirt=0.0):
    """tileable masonry. rows x cols units per tile; mortar widths are fractions of the unit; palette = list of (rgb, weight).
    Returns (albedo, normal, orm) float arrays."""
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:size, 0:size]
    X = (xx + 0.5) / size
    Y = (yy + 0.5) / size
    r = np.floor(Y * rows).astype(int)
    ty = Y * rows - r
    bx = X * cols + (0.5 * (r % 2) if stagger else 0)
    c = np.floor(bx).astype(int)
    tx = bx - c
    ex = np.minimum(tx, 1 - tx)
    ey = np.minimum(ty, 1 - ty)
    dx = ex - mortar_x / 2
    dy = ey - mortar_y / 2
    d = np.minimum(dx * (1.0 / cols) * 1.0, dy * (1.0 / rows) * 1.0)  # in tile fractions (approx metres/2)
    # per-unit colour
    wsum = sum(w for _, w in palette)
    cum = np.cumsum([w / wsum for _, w in palette])
    rr = (r % rows).astype(int)
    cc = (c % cols).astype(int)
    key = (rr * 73856093 ^ cc * 19349663) & 0xFFFF
    h1 = (key * 2654435761 % 4294967296) / 4294967296.0
    h2 = ((key * 40503 + 977) * 2654435761 % 4294967296) / 4294967296.0
    pal = np.array([p for p, _ in palette], float) / 255.0
    idx = np.searchsorted(cum, h1)
    idx = np.clip(idx, 0, len(pal) - 1)
    col = pal[idx] * (1 + (h2[..., None] - 0.5) * 2 * jitter)
    # fine texture inside the unit
    n1 = fbm(size, 24, rng, 3, 0.55)
    n2 = fbm(size, 6, rng, 3, 0.5)
    col = col * (1 + (n1[..., None] - 0.5) * 2 * speck) * (1 + (n2[..., None] - 0.5) * 2 * wear)
    if macro:  # large-scale colour drift (weathering, different brick batches): lightness plus a warm/cool hue swing
        m1 = fbm(size, 3, rng, 3, 0.55)
        m2 = fbm(size, 2, rng, 2, 0.5)
        col = col * (1 + (m1[..., None] - 0.5) * 2 * macro)
        col = col * np.stack([1 + (m2 - 0.5) * macro * 0.9, np.ones_like(m2), 1 - (m2 - 0.5) * macro * 0.9], -1)
    if soot:  # vertical run-off streaks (rain water carrying dirt)
        sk = fbm(size, 4, rng, 3, 0.6, ratio=(1, 5))
        col = col * (1 - soot * smooth(sk, 0.45, 0.85)[..., None])
    inside = d > 0
    bev = smooth(d, 0.0, bevel * 0.012)
    h = np.where(inside, 0.25 + 0.75 * bev ** 0.7, 0.0) + (n1 - 0.5) * 0.06 * inside
    mort = np.array(mortar_rgb, float) / 255.0 * (1 + (n1[..., None] - 0.5) * 0.35)
    if mortar_dirt:
        mort = mort * (1 - mortar_dirt * fbm(size, 4, rng, 3, 0.5)[..., None])
    alb = np.where(inside[..., None], col, mort)
    # edge darkening of brick against the joint, stains
    alb = alb * (1 - 0.18 * (1 - bev)[..., None] * inside[..., None])
    st = fbm(size, 3, rng, 4, 0.55)
    alb = alb * (1 - stain * smooth(st, 0.55, 0.85)[..., None])
    if efflor:  # pale salt bloom on a few patches
        ef = smooth(fbm(size, 4, rng, 4, 0.55), 0.66, 0.82) * smooth(n1, 0.4, 0.7)
        alb = alb + (np.array([0.62, 0.6, 0.56]) - alb) * (efflor * ef)[..., None] * inside[..., None]
    ao = np.where(inside, 0.72 + 0.28 * bev, 0.5 + 0.2 * n1)
    rough = np.where(inside, rough_b + (n2 - 0.5) * 0.12, rough_m)
    return np.clip(alb, 0, 1), to_normal(h, 5.5), pack_orm(ao, np.clip(rough, 0, 1), np.zeros_like(ao))


def roof_seam(size, seed, pans=2, base=(46, 52, 66)):
    """standing seam sheet metal, tile = 1 m x 1 m, `pans` pans across (u). Seams run along v."""
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:size, 0:size]
    X = (xx + 0.5) / size
    Y = (yy + 0.5) / size
    pu = X * pans
    pid = np.floor(pu).astype(int)
    fu = pu - pid
    # distance from seam centre (seam at fu=0) in metres: 1 tile = 1 m
    ds = np.minimum(fu, 1 - fu) / pans
    rib_w = 0.024
    rib = smooth(rib_w - ds, 0.0, rib_w)  # 1 on the rib crest
    rib_edge = smooth(rib_w * 2.2 - ds, 0.0, rib_w * 2.2)
    streak = fbm(size, 4, rng, 3, 0.6, ratio=(1, 40))
    patch = fbm(size, 3, rng, 4, 0.5)
    tone = 1 + (np.array([h for h in rng.random(pans)])[pid % pans] - 0.5) * 0.10
    col = np.array(base, float)[None, None, :] / 255.0 * tone[..., None]
    col = col * (1 + (streak[..., None] - 0.5) * 0.35) * (1 + (patch[..., None] - 0.5) * 0.25)
    col = col * (1 + 0.75 * rib[..., None]) * (1 - 0.45 * (rib_edge - rib)[..., None])
    # cross joint every metre (lock seam) as a faint line
    jl = smooth(0.012 - np.minimum(Y, 1 - Y), 0, 0.012)
    col = col * (1 - 0.18 * jl[..., None])
    h = rib * 1.0 + rib_edge * 0.3 + (patch - 0.5) * 0.08 + (streak - 0.5) * 0.02
    ao = 1 - 0.35 * (rib_edge - rib)
    rough = np.clip(0.40 + (streak - 0.5) * 0.22 + (patch - 0.5) * 0.1, 0.2, 0.9)
    return np.clip(col, 0, 1), to_normal(h, 9.0), pack_orm(ao, rough, np.full_like(ao, 0.8))


def paving(size, seed):
    """warm irregular paving slabs, tile = 2 m x 2 m"""
    pal = [((96, 82, 72), 3), ((84, 72, 64), 3), ((108, 90, 74), 2), ((70, 62, 58), 2)]
    a, n, o = masonry(size, 6, 3, 0.05, 0.035, pal, (70, 62, 56), seed, bevel=0.6, wear=0.22, rough_b=0.55, rough_m=0.9, stain=0.18, speck=0.10, jitter=0.12)
    return a, n, o


def sandstone(size, seed):
    pal = [((176, 150, 116), 3), ((164, 138, 106), 3), ((186, 160, 124), 2), ((146, 124, 98), 1)]
    return masonry(size, 8, 4, 0.02, 0.05, pal, (150, 135, 115), seed, bevel=0.5, wear=0.14, rough_b=0.75, rough_m=0.9, stain=0.18, speck=0.08, jitter=0.07)


def brick(size, seed):
    """dark, weathered clinker: reddish-brown to near-black burnt bricks, brick-to-brick variance, batch drift, soot streaks, salt bloom"""
    pal = [((128, 54, 38), 5), ((108, 46, 34), 5), ((144, 64, 42), 3), ((90, 40, 32), 4), ((70, 34, 30), 3), ((140, 72, 48), 1), ((104, 70, 54), 2), ((58, 30, 28), 1)]
    return masonry(size, 20, 6, 0.045, 0.15, pal, (138, 128, 114), seed, bevel=0.8, wear=0.20, stain=0.26, speck=0.11, jitter=0.20, macro=0.32, soot=0.22, efflor=0.30, mortar_dirt=0.30)


# ----------------------------------------------------------------------------------------------- emissive interior cards
def interior_card(w, h, kind, seed):
    """night-club / bar interior seen through glass: an emissive card (RGB image). kind: 'violet' | 'amber'"""
    from PIL import Image, ImageDraw, ImageFilter
    rng = np.random.default_rng(seed)
    pal = {'violet': {'top': (10, 4, 24), 'mid': (52, 12, 96), 'low': (110, 36, 150), 'beams': [(190, 90, 255), (255, 80, 200), (120, 160, 255)], 'rim': (200, 120, 255)},
           'amber': {'top': (24, 12, 6), 'mid': (110, 52, 16), 'low': (200, 120, 44), 'beams': [(255, 190, 90), (255, 150, 60)], 'rim': (255, 200, 120)}}[kind]
    ys = np.linspace(0, 1, h)[:, None]
    g = np.zeros((h, w, 3))
    for k in range(3):
        top, mid, low = pal['top'][k], pal['mid'][k], pal['low'][k]
        g[:, :, k] = np.where(ys < 0.55, top + (mid - top) * (ys / 0.55), mid + (low - mid) * ((ys - 0.55) / 0.45))
    img = Image.fromarray(g.astype(np.uint8), 'RGB').convert('RGBA')
    # light beams
    lay = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    dr = ImageDraw.Draw(lay)
    for i in range(7):
        ox = rng.uniform(0.1, 0.9) * w
        tx = rng.uniform(-0.1, 1.1) * w
        wd = rng.uniform(0.03, 0.09) * w
        c = pal['beams'][i % len(pal['beams'])]
        dr.polygon([(ox - 3, 0), (ox + 3, 0), (tx + wd, h * 0.95), (tx - wd, h * 0.95)], fill=c + (int(rng.uniform(40, 95)),))
    lay = lay.filter(ImageFilter.GaussianBlur(w * 0.012))
    img = Image.alpha_composite(img, lay)
    # haze blobs
    hz = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    dh = ImageDraw.Draw(hz)
    for i in range(10):
        cx, cy = rng.uniform(0, w), rng.uniform(h * 0.25, h * 0.85)
        r = rng.uniform(0.1, 0.25) * w
        c = pal['beams'][i % len(pal['beams'])]
        dh.ellipse([cx - r, cy - r * 0.6, cx + r, cy + r * 0.6], fill=c + (int(rng.uniform(25, 60)),))
    hz = hz.filter(ImageFilter.GaussianBlur(w * 0.06))
    img = Image.alpha_composite(img, hz)
    # structure: dj booth / bar back + hanging fixtures
    st = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    ds = ImageDraw.Draw(st)
    if kind == 'violet':
        ds.rectangle([w * 0.30, h * 0.58, w * 0.70, h * 0.66], fill=(14, 5, 26, 255))
        for i in range(6):
            x = w * (0.18 + 0.13 * i)
            ds.rectangle([x - 2, 0, x + 2, h * 0.16], fill=(8, 3, 16, 255))
            ds.ellipse([x - 6, h * 0.15, x + 6, h * 0.19], fill=pal['beams'][i % 3] + (255,))
    else:
        for i in range(5):
            y = h * (0.25 + 0.12 * i)
            ds.rectangle([w * 0.08, y, w * 0.92, y + 3], fill=(40, 18, 6, 255))
            for j in range(14):
                bx = w * (0.1 + 0.058 * j) + rng.uniform(-2, 2)
                ds.rectangle([bx, y - rng.uniform(10, 22), bx + 7, y], fill=(30 + int(rng.uniform(0, 70)), 14, 6, 255))
    img = Image.alpha_composite(img, st)
    # crowd silhouettes with rim light: jittered rows (far rows smaller), trapezoid torsos, some raised arms
    cr = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    dc = ImageDraw.Draw(cr)
    rim = pal['rim']
    figs = []
    rows = 4 if kind == 'violet' else 3
    for ri in range(rows):
        fy = (0.66 + 0.11 * ri) if kind == 'violet' else (0.70 + 0.12 * ri)
        sc = 0.72 + 0.20 * ri
        n = int(w / (w * 0.115 * sc) )
        for k in range(n):
            figs.append(((k + 0.5 + rng.uniform(-0.35, 0.35)) / n, fy + rng.uniform(-0.015, 0.015), sc * rng.uniform(0.92, 1.08)))
    for fx, fy, sc in figs:
        x, y = fx * w, fy * h
        hr = w * 0.026 * sc
        top = y - hr * 6.2
        pose = rng.random()
        for off, col in ((-2, rim + (190,)), (0, (7, 3, 14, 255))):
            dc.ellipse([x - hr, top + off, x + hr, top + 2 * hr + off], fill=col)
            sw = hr * 2.2
            dc.polygon([(x - sw, top + 2.7 * hr + off), (x + sw, top + 2.7 * hr + off), (x + sw * 0.8, y + hr * 2.5 + off), (x - sw * 0.8, y + hr * 2.5 + off)], fill=col)
            if pose < 0.35:
                dc.line([(x + sw * 0.8, top + 3.2 * hr + off), (x + sw * 1.5, top - hr * 1.6 + off)], fill=col, width=max(2, int(hr * 0.7)))
                if pose < 0.18:
                    dc.line([(x - sw * 0.8, top + 3.2 * hr + off), (x - sw * 1.5, top - hr * 1.2 + off)], fill=col, width=max(2, int(hr * 0.7)))
    img = Image.alpha_composite(img, cr)
    img = img.filter(ImageFilter.GaussianBlur(0.8)).convert('RGB')
    return np.asarray(img, float) / 255.0
