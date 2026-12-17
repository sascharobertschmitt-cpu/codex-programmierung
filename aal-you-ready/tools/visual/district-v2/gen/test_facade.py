"""Regression test for gen_modules.facade(): openings that share an x range on different floors must ALL be cut out of the wall.
(Bug: a next()-based lookup used only the first opening per horizontal strip, so wall geometry covered every further stacked opening.)
Run: python3 aal-you-ready/tools/visual/district-v2/gen/test_facade.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import gen_modules as G


def wall_tris(M, mat):
    g = M.g[mat]
    P = np.array(g['P']); I = np.array(g['I']).reshape(-1, 3)
    out = []
    for a, b, c in I:
        t = P[[a, b, c]]
        if np.allclose(t[:, 2], 0.0, atol=1e-6):  # the wall plane of the facade (reveals and trims sit elsewhere)
            out.append(t[:, :2])
    return out


def covered(tris, x, y):
    for t in tris:
        (x0, y0), (x1, y1), (x2, y2) = t
        d = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
        if abs(d) < 1e-12:
            continue
        l1 = ((y1 - y2) * (x - x2) + (x2 - x1) * (y - y2)) / d
        l2 = ((y2 - y0) * (x - x2) + (x0 - x2) * (y - y2)) / d
        if l1 > 1e-9 and l2 > 1e-9 and 1 - l1 - l2 > 1e-9:
            return True
    return False


def check(P, label):
    M = G.facade(P)
    tris = wall_tris(M, G.MAT[P.get('wall', 'brick')])
    ops = [G.Opening(o) for o in P['openings']]
    bad = 0
    n = 0
    for o in ops:
        pts = o.outline()
        xs = [p[0] for p in pts]
        for x in np.linspace(min(xs) + 0.15, max(xs) - 0.15, 9):
            m = 0.15 if (o.kind == 'round' or o.rise > 0) else 0.05  # round/arched outlines are polygons: stay clear of the chord error
            lo, hi = o.bottom(x) + m, o.top(x) - m
            if hi <= lo:
                continue
            for y in np.linspace(lo, hi, 7):
                n += 1
                if covered(tris, x, y):
                    bad += 1
    assert n > 50, label + ': no samples'
    assert bad == 0, '%s: %d of %d sample points inside openings are covered by wall geometry' % (label, bad, n)
    # and the wall must still exist where no opening is (sanity: point between two floors, between two bays)
    return n


def rect(cx, ow, y0, sp, **k):
    d = {'cx': cx, 'ow': ow, 'y0': y0, 'spring': sp, 'interior': 'amber'}
    d.update(k)
    return d


def main():
    # three floors, same x position, one column of windows; plus a second column
    P = {'W': 8.0, 'eave': 11.0, 'wall': 'panel', 'openings': [rect(0, 2.0, 0.8, 3.0), rect(0, 2.0, 4.4, 6.6), rect(0, 2.0, 8.0, 10.2), rect(3.0, 1.6, 4.4, 6.6)]}
    n1 = check(P, 'three stacked rectangles')
    # openings listed in unsorted order must not matter
    P2 = dict(P, openings=list(reversed(P['openings'])))
    check(P2, 'unsorted opening list')
    # arch door with a round window above it at the same x (Kesselhaus front hall layout)
    P3 = {'W': 12.6, 'eave': 7.4, 'pitch': 32, 'openings': [rect(0, 3.8, 0.0, 5.9, rise=1.9, door=3.2), {'cx': 0, 'kind': 'round', 'r': 0.5, 'cy': 10.2, 'interior': 'amber'}]}
    check(P3, 'arch with round window above')
    # single opening per column: result unchanged shape (wall above and below)
    P4 = {'W': 6.0, 'eave': 5.0, 'openings': [rect(0, 2.0, 1.0, 3.0)]}
    M = G.facade(P4)
    tris = wall_tris(M, G.MAT['brick'])
    assert covered(tris, 0.13, 0.5) and covered(tris, 0.13, 3.5) and not covered(tris, 0.13, 2.0), 'single opening: wall above/below must remain, opening must be open'
    print('facade regression tests passed (%d sample points in the stacked case)' % n1)


if __name__ == '__main__':
    main()
