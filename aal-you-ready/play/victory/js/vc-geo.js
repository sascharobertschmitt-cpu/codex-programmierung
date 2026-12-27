/* AFTERHOURS Siegerzeremonie — Geometrie-Baukasten: gefaste Körper, Drehteile, Rohre, Prismen.
 * Alles landet je Material in EINEM Mesh (wenige Draw Calls). UV: Box-Projektion in Metern. */
(function (G) {
  'use strict';
  const B = G.BABYLON, V = (x, y, z) => new B.Vector3(x, y, z);
  class Geo {
    constructor() { this.b = {}; this.m = null; }
    bucket(n) { return this.b[n] || (this.b[n] = { p: [], n: [], u: [], i: [], c: [] }); }
    /** Alle folgenden Körper mit Matrix m verschieben/drehen */
    at(m, f) { const o = this.m; this.m = o ? m.multiply(o) : m; f(); this.m = o; return this; }
    vert(k, p, n, uv) {
      if (this.m) { p = B.Vector3.TransformCoordinates(p, this.m); n = B.Vector3.TransformNormal(n, this.m).normalize(); }
      if (!uv) { const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z); uv = ay >= ax && ay >= az ? [p.x, p.z] : ax > az ? [p.z, p.y] : [p.x, p.y]; }
      k.p.push(p.x, p.y, p.z); k.n.push(n.x, n.y, n.z); k.u.push(uv[0], uv[1]); return k.p.length / 3 - 1;
    }
    tri(k, a, b, c) {     // Umlaufsinn aus der Normalen ableiten
      const P = k.p, N = k.n, g = (i, j) => P[i * 3 + j], ux = g(b, 0) - g(a, 0), uy = g(b, 1) - g(a, 1), uz = g(b, 2) - g(a, 2), vx = g(c, 0) - g(a, 0), vy = g(c, 1) - g(a, 1), vz = g(c, 2) - g(a, 2);
      const d = (uy * vz - uz * vy) * (N[a * 3] + N[b * 3] + N[c * 3]) + (uz * vx - ux * vz) * (N[a * 3 + 1] + N[b * 3 + 1] + N[c * 3 + 1]) + (ux * vy - uy * vx) * (N[a * 3 + 2] + N[b * 3 + 2] + N[c * 3 + 2]);
      d < 0 ? k.i.push(a, b, c) : k.i.push(a, c, b);
    }
    face(mat, pts, n, uvs) { const k = this.bucket(mat), v = pts.map((p, i) => this.vert(k, p, n, uvs && uvs[i])); for (let i = 1; i < v.length - 1; i++) this.tri(k, v[0], v[i], v[i + 1]); }
    /** Gefaster Quader, f = Fasenbreite. 0 = scharf */
    box(mat, x, y, z, w, h, d, f, ry) {
      if (ry) { this.at(B.Matrix.RotationY(ry).multiply(B.Matrix.Translation(x, y, z)), () => this.box(mat, 0, 0, 0, w, h, d, f)); return this; }
      f = Math.min(f === undefined ? .012 : f, w / 2.01, h / 2.01, d / 2.01);
      const H = [w / 2, h / 2, d / 2], c = [x, y, z], S = [-1, 1];
      const pt = (s, ax) => V(...[0, 1, 2].map(i => c[i] + s[i] * (H[i] - (i === ax ? 0 : f))));      // Eckpunkt auf Fläche der Achse ax
      const nv = a => V(a[0], a[1], a[2]).normalize();
      for (let ax = 0; ax < 3; ax++) for (const s of S) { const o = [0, 1, 2].filter(i => i !== ax), q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(e => { const t = [0, 0, 0]; t[ax] = s; t[o[0]] = e[0]; t[o[1]] = e[1]; return pt(t, ax); }), n = [0, 0, 0]; n[ax] = s; this.face(mat, q, nv(n)); }
      if (f > 0) {
        for (let e = 0; e < 3; e++) { const [a, b] = [0, 1, 2].filter(i => i !== e); for (const sa of S) for (const sb of S) { const n = [0, 0, 0]; n[a] = sa; n[b] = sb; const mk = (se, ax) => { const t = [0, 0, 0]; t[e] = se; t[a] = sa; t[b] = sb; return pt(t, ax); }; this.face(mat, [mk(-1, a), mk(1, a), mk(1, b), mk(-1, b)], nv(n)); } }
        for (const a of S) for (const b of S) for (const d2 of S) { const t = [a, b, d2]; this.face(mat, [pt(t, 0), pt(t, 1), pt(t, 2)], nv(t)); }
      }
      return this;
    }
    /** Drehkörper aus Profil [[r,y],...]; harte Kanten je Segment. a0..a1 Winkelbereich */
    lathe(mat, x, y, z, prof, seg, a0, a1) {
      const k = this.bucket(mat); seg = seg || 32; a0 = a0 || 0; a1 = a1 === undefined ? Math.PI * 2 : a1;
      for (let j = 0; j < prof.length - 1; j++) {
        const [r0, y0] = prof[j], [r1, y1] = prof[j + 1], dr = r1 - r0, dy = y1 - y0, l = Math.hypot(dr, dy) || 1, nr = dy / l, ny = -dr / l; let prev = null;
        for (let s = 0; s <= seg; s++) {
          const a = a0 + (a1 - a0) * s / seg, C = Math.cos(a), S = Math.sin(a), n = V(C * nr, ny, S * nr);
          const flat = Math.abs(ny) > .9, uv = r => flat ? [x + C * r, z + S * r] : [a * Math.max(r0, r1), 0];
          const u0 = uv(r0), u1 = uv(r1); if (!flat) { u0[1] = y + y0; u1[1] = y + y1; }
          const cur = [this.vert(k, V(x + C * r0, y + y0, z + S * r0), n, u0), this.vert(k, V(x + C * r1, y + y1, z + S * r1), n, u1)];
          if (prev) { if (r0 > 1e-6) this.tri(k, prev[0], cur[0], cur[1]); if (r1 > 1e-6) this.tri(k, prev[0], cur[1], prev[1]); } prev = cur;
        }
      } return this;
    }
    tube(mat, a, b, r, seg) {
      const k = this.bucket(mat), d = b.subtract(a), L = d.length(); d.scaleInPlace(1 / L); seg = seg || 8;
      const u = B.Vector3.Cross(d, Math.abs(d.y) > .9 ? V(1, 0, 0) : V(0, 1, 0)).normalize(), w = B.Vector3.Cross(d, u); let prev = null;
      for (let s = 0; s <= seg; s++) { const t = s / seg * Math.PI * 2, n = u.scale(Math.cos(t)).add(w.scale(Math.sin(t))), o = n.scale(r), cur = [this.vert(k, a.add(o), n, [t * r, 0]), this.vert(k, b.add(o), n, [t * r, L])]; if (prev) { this.tri(k, prev[0], cur[0], cur[1]); this.tri(k, prev[0], cur[1], prev[1]); } prev = cur; }
      return this;
    }
    path(mat, pts, r, seg) { for (let i = 0; i < pts.length - 1; i++) this.tube(mat, pts[i], pts[i + 1], r, seg); return this; }
    /** Konvexes Prisma: poly [[x,z],...] im Umlauf, optional Fase oben */
    prism(top, side, poly, y0, y1, f) {
      f = f || 0; const n = poly.length, cx = poly.reduce((s, p) => s + p[0], 0) / n, cz = poly.reduce((s, p) => s + p[1], 0) / n;
      const ins = poly.map(p => { const l = Math.hypot(p[0] - cx, p[1] - cz); return [p[0] - (p[0] - cx) / l * f, p[1] - (p[1] - cz) / l * f]; });
      if (top) this.face(top, ins.map(p => V(p[0], y1, p[1])), V(0, 1, 0));
      if (side) for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n], nx = b[1] - a[1], nz = a[0] - b[0], s = nx * ((a[0] + b[0]) / 2 - cx) + nz * ((a[1] + b[1]) / 2 - cz) < 0 ? -1 : 1, N = V(nx * s, 0, nz * s).normalize();
        this.face(side, [V(a[0], y0, a[1]), V(b[0], y0, b[1]), V(b[0], y1 - f, b[1]), V(a[0], y1 - f, a[1])], N);
        if (f) { const c = ins[i], d = ins[(i + 1) % n]; this.face(side, [V(a[0], y1 - f, a[1]), V(b[0], y1 - f, b[1]), V(d[0], y1, d[1]), V(c[0], y1, c[1])], N.add(V(0, 1, 0)).normalize()); } }
      return this;
    }
    /** Kastentraverse von a nach b: 4 Gurte, Diagonalen, Rahmen */
    truss(mat, a, b, size, bay) {
      const d = b.subtract(a), L = d.length(); d.scaleInPlace(1 / L); const up = Math.abs(d.y) > .9 ? V(0, 0, 1) : V(0, 1, 0), s = B.Vector3.Cross(up, d).normalize(), t = B.Vector3.Cross(d, s), h = size / 2, n = Math.max(1, Math.round(L / (bay || size)));
      const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(q => s.scale(q[0] * h).add(t.scale(q[1] * h))), P = (i, c) => a.add(d.scale(L * i / n)).add(C[c % 4]);
      for (let c = 0; c < 4; c++) this.tube(mat, P(0, c), P(n, c), size * .075, 7);
      for (let i = 0; i <= n; i++) for (let c = 0; c < 4; c++) { if (i === 0 || i === n) this.tube(mat, P(i, c), P(i, c + 1), size * .05, 5); if (i < n) this.tube(mat, P(i, c + (i % 2)), P(i + 1, c + 1 - (i % 2)), size * .038, 5); }
      return this;
    }
    build(scene, mats, prefix) {
      const out = {};
      for (const n in this.b) { const k = this.b[n], m = new B.Mesh((prefix || 'vc') + '_' + n, scene), v = new B.VertexData(); v.positions = k.p; v.normals = k.n; v.uvs = k.u; v.indices = k.i; v.applyToMesh(m); if (!mats[n]) throw new Error('Material fehlt: ' + n); m.material = mats[n]; m.isPickable = false; out[n] = m; }
      return out;
    }
  }
  G.VCGeo = Geo;
})(typeof self !== 'undefined' ? self : this);
