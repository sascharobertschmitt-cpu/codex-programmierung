"""Additional procedural PBR textures for the AFTERHOURS generator kit (numpy + Pillow): ground (slabs, wet asphalt, concrete), corrugated
sheet, interior atlas (lit windows seen through glass), crowd-silhouette atlas (alpha cut), soft glow decals, foliage leaves.
Every image is original work generated from a fixed seed (deterministic)."""
import math
import numpy as np
from genlib import masonry, fbm, smooth, to_normal, pack_orm, pnoise


# ----------------------------------------------------------------------------------------------- ground
def slabs(size, seed):
    """large warm natural-stone sidewalk slabs, tile 3 m (R1: big irregular sandy-grey plates, dark joints, damp patches)"""
    pal = [((150, 130, 108), 3), ((138, 120, 102), 3), ((160, 138, 112), 2), ((122, 108, 96), 2), ((144, 126, 114), 1)]
    a, n, o = masonry(size, 3, 2, 0.022, 0.03, pal, (58, 50, 44), seed, bevel=0.6, wear=0.26, rough_b=0.5, rough_m=0.9, stain=0.2, speck=0.1, jitter=0.05, macro=0.07, mortar_dirt=0.25)
    rng = np.random.default_rng(seed + 7)
    wet = smooth(fbm(size, 3, rng, 4, 0.55), 0.5, 0.75)  # damp patches: darker and glossier
    a = a * (1 - 0.28 * wet[..., None])
    o[..., 1] = np.clip(o[..., 1] - 0.32 * wet, 0.15, 1)
    return a, n, o


def asphalt(size, seed):
    """wet dark asphalt, tile 3 m: fine aggregate, patches, hairline cracks, glossy puddle zones"""
    rng = np.random.default_rng(seed)
    fine = fbm(size, 64, rng, 2, 0.6)
    mid = fbm(size, 8, rng, 3, 0.5)
    patch = smooth(fbm(size, 3, rng, 3, 0.5), 0.45, 0.7)
    base = np.array([46, 50, 60], float) / 255
    col = base[None, None] * (0.8 + 0.5 * fine[..., None]) * (0.85 + 0.3 * mid[..., None]) * (1 - 0.18 * patch[..., None])
    crack = smooth(0.02 - np.abs(fbm(size, 6, rng, 3, 0.5) - 0.5), 0, 0.02)
    col = col * (1 - 0.5 * crack[..., None])
    pud = smooth(fbm(size, 2, rng, 3, 0.55), 0.55, 0.68)
    col = col * (1 - 0.25 * pud[..., None])
    h = fine * 0.5 + mid * 0.3 - crack * 0.6
    rough = np.clip(0.62 - 0.38 * pud - 0.12 * mid + 0.1 * fine, 0.12, 0.9)
    return np.clip(col, 0, 1), to_normal(h, 3.0), pack_orm(np.ones_like(h), rough, np.zeros_like(h))


def concrete(size, seed):
    """weathered cast concrete (plinth, curb, plot slab), tile 2 m: formwork seams, pores, stains"""
    rng = np.random.default_rng(seed)
    fine = fbm(size, 48, rng, 3, 0.55)
    mid = fbm(size, 5, rng, 4, 0.5)
    y = (np.mgrid[0:size, 0:size][0] + 0.5) / size
    seam = smooth(0.004 - np.abs(((y * 4) % 1.0) - 0.0 if False else np.minimum((y * 4) % 1.0, 1 - (y * 4) % 1.0)), 0, 0.004)
    base = np.array([128, 120, 108], float) / 255
    col = base[None, None] * (0.82 + 0.3 * fine[..., None]) * (0.8 + 0.4 * mid[..., None])
    st = fbm(size, 3, rng, 3, 0.55, ratio=(1, 8))
    col = col * (1 - 0.3 * smooth(st, 0.5, 0.8)[..., None]) * (1 - 0.35 * seam[..., None])
    pore = smooth(fbm(size, 90, rng, 1, 1.0), 0.78, 0.9)
    col = col * (1 - 0.35 * pore[..., None])
    h = fine * 0.4 + mid * 0.2 - pore * 0.4 - seam * 0.5
    return np.clip(col, 0, 1), to_normal(h, 3.5), pack_orm(1 - 0.4 * pore, np.clip(0.88 - 0.1 * mid, 0, 1), np.zeros_like(h))


def corrugated(size, seed):
    """rusty galvanised corrugated sheet, tile 1 m (8 waves across): zinc grey with orange rust streaks"""
    rng = np.random.default_rng(seed)
    X = (np.mgrid[0:size, 0:size][1] + 0.5) / size
    wave = np.sin(X * 2 * np.pi * 8) * 0.5 + 0.5
    n1 = fbm(size, 6, rng, 4, 0.55, ratio=(1, 6))
    rust = smooth(fbm(size, 4, rng, 4, 0.55, ratio=(1, 12)), 0.48, 0.78) * (0.5 + 0.5 * wave)
    zinc = np.array([128, 134, 136], float) / 255
    rst = np.array([150, 74, 36], float) / 255
    col = zinc[None, None] * (0.78 + 0.34 * n1[..., None]) * (0.86 + 0.24 * wave[..., None])
    col = col * (1 - rust[..., None]) + rst[None, None] * (0.7 + 0.5 * n1[..., None]) * rust[..., None]
    h = wave + (n1 - 0.5) * 0.1
    rough = np.clip(0.45 + 0.4 * rust + (n1 - 0.5) * 0.15, 0.2, 0.95)
    return np.clip(col, 0, 1), to_normal(h, 7.0), pack_orm(1 - 0.35 * (1 - wave), rough, np.clip(0.30 - 0.3 * rust, 0, 1))


# ----------------------------------------------------------------------------------------------- interiors (lit windows)
KINDS = ['violet', 'magenta', 'blue', 'amber', 'warm', 'foyer', 'attic', 'cyan']
PAL = {  # top / mid / low gradient + light-beam colours + rim light colour. Intensity differs per kind on purpose (differentiated interior light)
    'violet': ((10, 4, 26), (58, 14, 110), (130, 44, 176), [(196, 100, 255), (255, 90, 210), (130, 170, 255)], (214, 140, 255)),
    'magenta': ((20, 4, 20), (96, 14, 80), (190, 48, 128), [(255, 90, 190), (255, 140, 90), (190, 90, 255)], (255, 150, 200)),
    'blue': ((4, 8, 26), (14, 34, 100), (40, 90, 170), [(90, 170, 255), (140, 120, 255), (70, 220, 230)], (150, 200, 255)),
    'amber': ((26, 12, 6), (116, 56, 18), (214, 128, 48), [(255, 196, 96), (255, 150, 60)], (255, 206, 130)),
    'warm': ((20, 12, 8), (74, 42, 22), (136, 84, 42), [(255, 186, 110)], (255, 200, 140)),
    'foyer': ((34, 18, 10), (150, 78, 30), (236, 150, 66), [(255, 214, 140), (255, 170, 80)], (255, 220, 160)),
    'attic': ((22, 12, 6), (96, 52, 22), (200, 124, 52), [(255, 200, 110)], (255, 210, 140)),
    'cyan': ((4, 12, 16), (10, 46, 58), (32, 100, 110), [(100, 210, 222), (140, 190, 220)], (140, 214, 224))}  # dim teal accent for the industrial lots


def interior_card(w, h, kind, seed):
    from PIL import Image, ImageDraw, ImageFilter
    rng = np.random.default_rng(seed)
    top, mid, low, beams, rim = PAL[kind]
    ys = np.linspace(0, 1, h)[:, None]
    g = np.zeros((h, w, 3))
    for k in range(3):
        g[:, :, k] = np.where(ys < 0.55, top[k] + (mid[k] - top[k]) * (ys / 0.55), mid[k] + (low[k] - mid[k]) * ((ys - 0.55) / 0.45))
    img = Image.fromarray(g.astype(np.uint8), 'RGB').convert('RGBA')
    lay = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    dr = ImageDraw.Draw(lay)
    if kind in ('violet', 'magenta', 'blue'):
        for i in range(6):  # moving-head beams from truss
            ox = rng.uniform(0.1, 0.9) * w
            tx = rng.uniform(-0.1, 1.1) * w
            wd = rng.uniform(0.03, 0.08) * w
            dr.polygon([(ox - 3, 0), (ox + 3, 0), (tx + wd, h * 0.95), (tx - wd, h * 0.95)], fill=beams[i % len(beams)] + (int(rng.uniform(40, 90)),))
    lay = lay.filter(ImageFilter.GaussianBlur(w * 0.012))
    img = Image.alpha_composite(img, lay)
    hz = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    dh = ImageDraw.Draw(hz)
    for i in range(9):
        cx, cy = rng.uniform(0, w), rng.uniform(h * 0.25, h * 0.85)
        r = rng.uniform(0.1, 0.25) * w
        dh.ellipse([cx - r, cy - r * 0.6, cx + r, cy + r * 0.6], fill=beams[i % len(beams)] + (int(rng.uniform(22, 55)),))
    hz = hz.filter(ImageFilter.GaussianBlur(w * 0.06))
    img = Image.alpha_composite(img, hz)
    st = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    ds = ImageDraw.Draw(st)
    if kind in ('violet', 'magenta', 'blue'):
        ds.rectangle([w * 0.28, h * 0.60, w * 0.72, h * 0.67], fill=(12, 4, 22, 255))  # booth
        ds.rectangle([w * 0.40, h * 0.52, w * 0.60, h * 0.60], fill=(10, 4, 18, 255))
        ds.rectangle([w * 0.05, h * 0.08, w * 0.95, h * 0.10], fill=(8, 3, 14, 255))  # truss
        for i in range(7):
            x = w * (0.10 + 0.13 * i)
            ds.ellipse([x - 5, h * 0.10, x + 5, h * 0.135], fill=beams[i % len(beams)] + (255,))
    elif kind in ('amber', 'warm'):
        for i in range(4):  # back-bar shelves with bottles
            y = h * (0.22 + 0.13 * i)
            ds.rectangle([w * 0.08, y, w * 0.92, y + 3], fill=(40, 18, 6, 255))
            for j in range(13):
                bx = w * (0.1 + 0.062 * j) + rng.uniform(-2, 2)
                ds.rectangle([bx, y - rng.uniform(10, 22), bx + 7, y], fill=(30 + int(rng.uniform(0, 80)), 14, 6, 255))
    elif kind == 'foyer':
        ds.rectangle([w * 0.08, h * 0.55, w * 0.50, h * 0.66], fill=(40, 20, 10, 255))  # coat counter
        for j in range(9):
            x = w * (0.56 + 0.04 * j)
            ds.rectangle([x, h * 0.22, x + 3, h * 0.55], fill=(38, 20, 10, 255))
    else:  # attic: rafters and purlins
        for j in range(7):
            x = w * (0.08 + 0.14 * j)
            ds.polygon([(x - 4, 0), (x + 4, 0), (x + 4 + w * 0.05, h), (x - 4 + w * 0.05, h)], fill=(30, 14, 6, 255))
        for y in (0.3, 0.62):
            ds.rectangle([0, h * y, w, h * y + 5], fill=(34, 16, 8, 255))
    img = Image.alpha_composite(img, st)
    if kind in ('violet', 'magenta', 'blue', 'amber'):  # far crowd (small, behind): the near crowd is a separate alpha layer in front
        cr = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        dc = ImageDraw.Draw(cr)
        for ri in range(2):
            fy = 0.62 + 0.08 * ri
            sc = 0.55 + 0.15 * ri
            n = int(w / (w * 0.10 * sc))
            for k in range(n):
                x, y = (k + 0.5 + rng.uniform(-0.3, 0.3)) / n * w, (fy + rng.uniform(-0.01, 0.01)) * h
                hr = w * 0.026 * sc
                top_ = y - hr * 6
                for off, c in ((-2, rim + (150,)), (0, (6, 3, 12, 255))):
                    dc.ellipse([x - hr, top_ + off, x + hr, top_ + 2 * hr + off], fill=c)
                    dc.polygon([(x - hr * 2.2, top_ + 2.7 * hr + off), (x + hr * 2.2, top_ + 2.7 * hr + off), (x + hr * 1.8, y + hr * 2.5 + off), (x - hr * 1.8, y + hr * 2.5 + off)], fill=c)
        img = Image.alpha_composite(img, cr)
    img = img.filter(ImageFilter.GaussianBlur(0.9)).convert('RGB')
    return np.asarray(img, float) / 255.0


def interior_atlas(seed=5):
    """1024x1024: 4x2 cards of 256x448 (the 8 kinds) + a bottom band of 8 side-wall gradient swatches (128x128) so reveal walls match their card"""
    from PIL import Image
    A = Image.new('RGB', (1024, 1024), (0, 0, 0))
    for i, k in enumerate(KINDS):
        im = Image.fromarray((interior_card(256, 448, k, seed + i) * 255 + .5).astype(np.uint8), 'RGB')
        A.paste(im, ((i % 4) * 256, (i // 4) * 448))
        top, mid, low = PAL[k][:3]
        sw = np.zeros((128, 128, 3))
        for c in range(3):
            sw[:, :, c] = (top[c] * 0.35 + (mid[c] * 0.55 - top[c] * 0.35) * np.linspace(0, 1, 128)[:, None])
        A.paste(Image.fromarray(sw.astype(np.uint8), 'RGB'), (i * 128, 896))
    return A


def atlas_uv(kind, u, v, side=False):
    """uv inside the interior atlas for the unit-square coordinate (u, v) (v down) of a card, or of its side swatch"""
    i = KINDS.index(kind)
    if side:
        return ((i * 128 + u * 128) / 1024.0, (896 + v * 128) / 1024.0)
    return (((i % 4) * 256 + u * 256) / 1024.0, ((i // 4) * 448 + v * 448) / 1024.0)


# ----------------------------------------------------------------------------------------------- crowd (alpha-cut, emissive lit by rim light)
def crowd_atlas(seed=9):
    """RGBA 1024x384: [club crowd | bar guests]. Rim-lit dark silhouettes standing on the floor; alpha is 0/255 (alpha-test, no sorting)."""
    from PIL import Image, ImageDraw
    rng = np.random.default_rng(seed)
    A = Image.new('RGBA', (1024, 384), (0, 0, 0, 0))
    for cell, rim, rows in ((0, (210, 130, 255), 4), (1, (255, 190, 110), 2)):
        im = Image.new('RGBA', (512, 384), (0, 0, 0, 0))
        d = ImageDraw.Draw(im)
        for ri in range(rows):
            by = 384 - 8 - ri * (60 if rows == 4 else 70)
            sc = 1.0 - 0.14 * ri
            n = int(512 / (62 * sc)) if cell == 0 else 4
            for k in range(n):
                x = (k + 0.5 + rng.uniform(-0.3, 0.3)) / n * 512
                hr = 12 * sc
                top = by - hr * 7.2
                pose = rng.random()
                for off, c in ((-2, rim + (255,)), (0, (9, 5, 16, 255))):
                    d.ellipse([x - hr, top + off, x + hr, top + 2 * hr + off], fill=c)
                    sw = hr * 2.3
                    d.polygon([(x - sw, top + 2.6 * hr + off), (x + sw, top + 2.6 * hr + off), (x + sw * 0.78, by - hr * 2.4 + off), (x - sw * 0.78, by - hr * 2.4 + off)], fill=c)
                    d.rectangle([x - sw * 0.62, by - hr * 2.4 + off, x - sw * 0.06, by + off], fill=c)
                    d.rectangle([x + sw * 0.06, by - hr * 2.4 + off, x + sw * 0.62, by + off], fill=c)
                    if cell == 0 and pose < 0.35:
                        d.line([(x + sw * 0.9, top + 3.1 * hr + off), (x + sw * 1.6, top - hr * 1.5 + off)], fill=c, width=int(hr * 0.75))
                        if pose < 0.16:
                            d.line([(x - sw * 0.9, top + 3.1 * hr + off), (x - sw * 1.6, top - hr * 1.2 + off)], fill=c, width=int(hr * 0.75))
        if cell == 1:  # bar: tables in front of the guests
            for tx in (150, 370):
                d.rectangle([tx - 70, 330, tx + 70, 342], fill=(30, 14, 6, 255))
                d.line([(tx - 70, 330), (tx + 70, 330)], fill=(255, 190, 110, 255), width=2)
        A.paste(im, (cell * 512, 0))
    arr = np.array(A)
    arr[..., 3] = np.where(arr[..., 3] > 127, 255, 0)
    return Image.fromarray(arr, 'RGBA')


# ----------------------------------------------------------------------------------------------- glow decals and foliage
def glow_pool(size=128):
    """soft radial pool (rgb white, alpha falloff) for lamp/floodlight pools on the ground"""
    from PIL import Image
    yy, xx = np.mgrid[0:size, 0:size]
    r = np.hypot((xx + .5 - size / 2) / (size / 2), (yy + .5 - size / 2) / (size / 2))
    a = np.clip(1 - r, 0, 1) ** 2.2
    img = np.zeros((size, size, 4), np.uint8)
    img[..., :3] = 255
    img[..., 3] = (a * 255).astype(np.uint8)
    return Image.fromarray(img, 'RGBA')


def glow_cone(w=128, h=256):
    """wall light cone of a downward lamp: narrow at the top (lamp), widening, soft edges and falloff (u across, v down)"""
    from PIL import Image
    yy, xx = np.mgrid[0:h, 0:w]
    v = (yy + .5) / h
    u = ((xx + .5) / w - .5) * 2
    half = 0.14 + 0.86 * v ** 0.8
    edge = np.clip(1 - np.abs(u) / half, 0, 1) ** 1.3
    a = edge * (1 - v) ** 1.25 * 0.95 + np.exp(-((u / 0.2) ** 2) - (v / 0.05) ** 2) * 0.6
    img = np.zeros((h, w, 4), np.uint8)
    img[..., :3] = 255
    img[..., 3] = (np.clip(a, 0, 1) * 255).astype(np.uint8)
    return Image.fromarray(img, 'RGBA')


def glow_wash(w=64, h=256):
    """vertical up-light wash on a tall object (chimney): hot at the bottom (v=1), soft falloff upwards, soft vertical edges (u across)"""
    from PIL import Image
    yy, xx = np.mgrid[0:h, 0:w]
    v = (yy + .5) / h
    u = ((xx + .5) / w - .5) * 2
    a = np.clip(v, 0, 1) ** 2.2 * np.exp(-(np.abs(u) / 0.78) ** 4)
    img = np.zeros((h, w, 4), np.uint8)
    img[..., :3] = 255
    img[..., 3] = (np.clip(a, 0, 1) * 255).astype(np.uint8)
    return Image.fromarray(img, 'RGBA')


def foliage(size=512, seed=3):
    """RGBA leaf atlas 2x2 (alpha-cut): [broad leaf | small leaf | grass blades | ivy leaf]. Dark green with a lighter warm edge so it reads under the night light."""
    from PIL import Image, ImageDraw
    rng = np.random.default_rng(seed)
    A = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    c = size // 2
    def leaf(d, ox, oy, L, W, col, edge):
        pts = []
        for i in range(0, 21):
            t = i / 20
            wd = W * math.sin(math.pi * t) ** 0.9 * (1 - 0.25 * t)
            pts.append((ox + c * 0.5 - wd, oy + c * 0.9 - t * L))
        for i in range(20, -1, -1):
            t = i / 20
            wd = W * math.sin(math.pi * t) ** 0.9 * (1 - 0.25 * t)
            pts.append((ox + c * 0.5 + wd, oy + c * 0.9 - t * L))
        d.polygon(pts, fill=edge)
        sh = [(ox + c * 0.5 + (p[0] - ox - c * 0.5) * 0.82, p[1]) for p in pts]
        d.polygon(sh, fill=col)
        d.line([(ox + c * 0.5, oy + c * 0.9), (ox + c * 0.5, oy + c * 0.9 - L * 0.95)], fill=edge, width=3)
    im = ImageDraw.Draw(A)
    leaf(im, 0, 0, c * 0.8, c * 0.26, (34, 78, 40, 255), (84, 126, 58, 255))
    leaf(im, c, 0, c * 0.6, c * 0.16, (40, 90, 44, 255), (96, 140, 62, 255))
    for k in range(14):  # grass blades
        x = c + 20 + k * (c - 40) / 14 + rng.uniform(-6, 6)
        h = c * rng.uniform(0.45, 0.85)
        im.polygon([(x - 5, c * 2 - 6), (x + 5, c * 2 - 6), (x + rng.uniform(-24, 24), c * 2 - 6 - h)], fill=(58 + int(rng.uniform(0, 34)), 104 + int(rng.uniform(0, 30)), 44, 255))
    # ivy: heart-shaped leaf
    ox, oy = c, c
    for i in range(0, 41):
        t = i / 40 * 2 * math.pi
        pass
    pts = [(ox + c * .5 + c * 0.36 * math.sin(t) ** 3 * 0.9, oy + c * .5 - c * 0.30 * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 16) for t in np.linspace(0, 2 * math.pi, 60)]
    im.polygon(pts, fill=(88, 130, 60, 255))
    im.polygon([(ox + c * .5 + (p[0] - ox - c * .5) * .8, oy + c * .5 + (p[1] - oy - c * .5) * .8) for p in pts], fill=(30, 70, 36, 255))
    arr = np.array(A)
    arr[..., 3] = np.where(arr[..., 3] > 127, 255, 0)
    return Image.fromarray(arr, 'RGBA')


def panel(size, seed):
    """weathered precast concrete wall panels, tile 2 m = 2 x 2 panels of 1 m: light grey-beige, fine pores, soft mottling, recessed joints with a
    faint rust run below the horizontal ones, no strong vertical streaks (reads as concrete, not wood). Reusable industrial wall."""
    rng = np.random.default_rng(seed)
    fine = fbm(size, 64, rng, 3, 0.55)
    mid = fbm(size, 4, rng, 4, 0.5)
    pore = smooth(fbm(size, 110, rng, 1, 1.0), 0.8, 0.92)
    Y, X = np.mgrid[0:size, 0:size]
    x, y = (X + 0.5) / size, (Y + 0.5) / size
    fx = np.minimum((x * 2) % 1.0, 1 - (x * 2) % 1.0)
    fy = np.minimum((y * 2) % 1.0, 1 - (y * 2) % 1.0)
    jx = smooth(0.006 - fx, 0, 0.006)
    jy = smooth(0.006 - fy, 0, 0.006)
    joint = np.maximum(jx, jy)
    rng2 = np.random.default_rng(seed + 7)
    yy = (y * 2) % 1.0
    run = smooth(fbm(size, 9, rng2, 3, 0.55, ratio=(1, 6)), 0.55, 0.85) * smooth(yy, 0.0, 0.1) * (1 - smooth(yy, 0.1, 0.35))
    base = np.array([180, 164, 140], float) / 255
    col = base[None, None] * (0.86 + 0.22 * fine[..., None]) * (0.84 + 0.3 * mid[..., None])
    col = col * (1 - 0.28 * pore[..., None]) * (1 - 0.5 * joint[..., None]) * (1 - 0.10 * run[..., None])
    col = col + np.array([0.05, 0.02, 0.0])[None, None] * run[..., None]
    h = fine * 0.35 + mid * 0.15 - pore * 0.35 - joint * 0.6
    return np.clip(col, 0, 1), to_normal(h, 3.0), pack_orm(1 - 0.35 * pore, np.clip(0.86 - 0.08 * mid, 0, 1), np.zeros_like(h))
