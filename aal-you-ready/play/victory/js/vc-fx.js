/* AFTERHOURS Siegerzeremonie — Moving Heads, Lichtkegel, Folienkonfetti, Kaltfunken. Alles analytisch in t. */
(function (G) {
  'use strict';
  const B = G.BABYLON, V = (x, y, z) => new B.Vector3(x, y, z), M4 = B.Matrix, PI = Math.PI;
  function shaders() {
    const S = B.Effect.ShadersStore; if (S.vcBeamVertexShader) return;
    S.vcBeamVertexShader = `precision highp float;attribute vec3 position;attribute vec3 normal;attribute vec2 uv;
#include<instancesDeclaration>
attribute vec4 beam;uniform mat4 viewProjection;uniform vec3 eye;varying vec2 vU;varying vec4 vC;varying float vF;varying vec3 vW;
void main(){
#include<instancesVertex>
vec4 w=finalWorld*vec4(position,1.);vec3 n=normalize(mat3(finalWorld)*normal);vec3 v=normalize(eye-w.xyz);vF=abs(dot(n,v));vU=uv;vC=beam;vW=w.xyz;gl_Position=viewProjection*w;}`;
    S.vcBeamFragmentShader = `precision highp float;varying vec2 vU;varying vec4 vC;varying float vF;varying vec3 vW;uniform float time;uniform float gain;
float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}float no(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){float u=vU.y;float a=pow(vF,2.8)*pow(1.-u,1.5)*smoothstep(0.,.02,u);float q=.62+.55*no(vW*.7+vec3(time*.22,-time*.05,time*.1));gl_FragColor=vec4(vC.rgb*vC.a*a*q*gain,1.);}`;
    S.vcSparkVertexShader = `precision highp float;attribute vec3 position;attribute vec2 uv;
#include<instancesDeclaration>
attribute vec4 beam;uniform mat4 viewProjection;varying vec2 vU;varying vec4 vC;void main(){
#include<instancesVertex>
vU=uv;vC=beam;gl_Position=viewProjection*finalWorld*vec4(position,1.);}`;
    S.vcSparkFragmentShader = `precision highp float;varying vec2 vU;varying vec4 vC;uniform float gain;void main(){vec2 p=vU*2.-1.;float a=pow(max(0.,1.-abs(p.x)),2.)*(1.-p.y*p.y);gl_FragColor=vec4(vC.rgb*vC.a*a*gain,1.);}`;
  }
  function addShader(scene, name, unis) { const m = new B.ShaderMaterial(name, scene, { vertex: name, fragment: name }, { attributes: ['position', 'normal', 'uv', 'beam'], uniforms: ['world', 'viewProjection'].concat(unis), needAlphaBlending: true }); m.alphaMode = B.Engine.ALPHA_ADD; m.backFaceCulling = false; m.disableDepthWrite = true; return m; }

  function heads(scene, mats, list, gain) {
    shaders(); const n = list.length, g1 = new G.VCGeo(), g2 = new G.VCGeo();
    // Bügel mit Basis (y nach unten = hängend) und Kopf (Strahl in +y)
    g1.box('steel', 0, .2, 0, .34, .14, .3, .03); g1.lathe('brushed', 0, .1, 0, [[.11, 0], [.11, .04]], 18); for (const s of [-1, 1]) g1.box('steel', s * .19, -.04, 0, .05, .34, .14, .015); g1.box('steel', 0, .1, 0, .42, .05, .16, .015);
    g2.lathe('steel', 0, 0, 0, [[0, -.2], [.09, -.19], [.13, -.12], [.13, .1], [.15, .13], [.15, .2], [.13, .205]], 20); g2.lathe('brass', 0, 0, 0, [[.152, .15], [.156, .155], [.156, .165], [.152, .17]], 20); for (let i = 0; i < 6; i++) g2.lathe('steel', 0, -.1 + i * .03, 0, [[.13, 0], [.142, 0], [.142, .012], [.13, .012]], 20); g2.lathe('lens', 0, 0, 0, [[.13, .19], [0, .2]], 20);
    const lens = new B.PBRMaterial('vc_lens', scene); lens.unlit = true; lens.albedoColor = new B.Color3(1, 1, 1); const mm = Object.assign({ lens }, mats), y = g1.build(scene, mm, 'yoke'), h = g2.build(scene, mm, 'head');
    const cone = new G.VCGeo(); cone.lathe('beam', 0, 0, 0, [[.1, .2], [1, 1]], 28); const kb = cone.b.beam; for (let i = 0; i < kb.u.length / 2; i++) { kb.u[i * 2 + 1] = kb.p[i * 3 + 1] > .5 ? 1 : 0; kb.p[i * 3 + 1] = kb.p[i * 3 + 1] > .5 ? 1 : 0; const l = Math.hypot(kb.p[i * 3], kb.p[i * 3 + 2]); kb.n[i * 3] = kb.p[i * 3] / l; kb.n[i * 3 + 1] = 0; kb.n[i * 3 + 2] = kb.p[i * 3 + 2] / l; }   // radiale Normalen: weiche Kegelkante trotz Skalierung
    const bm = addShader(scene, 'vcBeam', ['eye', 'time', 'gain']), beam = cone.build(scene, { beam: bm }, 'fx').beam;
    const A = new Float32Array(n * 16), H = new Float32Array(n * 16), BM = new Float32Array(n * 16), col = new Float32Array(n * 4), lc = new Float32Array(n * 4);
    const ym = Object.values(y), hm = Object.values(h);
    const set = (m, d) => { m.thinInstanceSetBuffer('matrix', d, 16, false); m.alwaysSelectAsActiveMesh = true; }; ym.forEach(m => set(m, A)); hm.forEach(m => set(m, H)); set(beam, BM); beam.thinInstanceRegisterAttribute ? beam.thinInstanceSetBuffer('beam', col, 4, false) : 0; h.lens.thinInstanceSetBuffer('color', lc, 4, false);
    /** states[i]: {dir:Vector3, color:[r,g,b], k:0..1, len, wide} */
    function update(t, states, eye) {
      states.forEach((s, i) => {
        const d = s.dir.normalizeToNew(), p = list[i].p, flip = list[i].up < 0, yaw = Math.atan2(d.x, d.z);
        M4.Compose(V(1, flip ? -1 : 1, 1), B.Quaternion.RotationYawPitchRoll(yaw, 0, 0), p).copyToArray(A, i * 16);
        const q = new B.Quaternion(); B.Quaternion.FromUnitVectorsToRef(V(0, 1, 0), d, q); M4.Compose(V(1, 1, 1), q, p).copyToArray(H, i * 16);
        const w = s.wide || .9; M4.Compose(V(w, s.len || 9, w), q, p.add(d.scale(.2))).copyToArray(BM, i * 16);
        col.set([s.color[0], s.color[1], s.color[2], s.k], i * 4); const l = .03 + 2.4 * s.k; lc.set([s.color[0] * l, s.color[1] * l, s.color[2] * l, 1], i * 4);
      });
      ym.concat(hm).forEach(m => m.thinInstanceBufferUpdated('matrix')); beam.thinInstanceBufferUpdated('matrix'); beam.thinInstanceBufferUpdated('beam'); h.lens.thinInstanceBufferUpdated('color');
      bm.setVector3('eye', eye); bm.setFloat('time', t); bm.setFloat('gain', gain);
    }
    // Kegel haben innen Durchmesser .1 am Kopf: Skalierung in x/z betrifft das Ende
    return { update, beam };
  }

  /* Folienkonfetti: Messing, Silber, Schwarz und ein kleiner Anteil Siegerfarbe. Flugbahn mit Luftwiderstand geschlossen gelöst,
   * Landehöhe folgt Bühne/Podest/Boden, danach liegt das Blatt still. */
  function confetti(scene, o) {
    const r = G.VCMaterials.rng(77), n = o.count, m = B.MeshBuilder.CreatePlane('vc_confetti', { width: .075, height: .042, sideOrientation: B.Mesh.DOUBLESIDE }, scene), mat = new B.PBRMaterial('vc_foil', scene);
    mat.metallic = .9; mat.roughness = .24; mat.backFaceCulling = false; mat.twoSidedLighting = true; mat.maxSimultaneousLights = 3; m.material = mat; m.isPickable = false; m.alwaysSelectAsActiveMesh = true;
    const buf = new Float32Array(n * 16), col = new Float32Array(n * 4), ps = [], pal = [[1, .66, .26], [1, .66, .26], [.86, .86, .88], [.86, .86, .88], [.07, .07, .08], o.color];
    const pos = (p, t) => { const k = p.k, e = 1 - Math.exp(-k * t); return [p.o[0] + p.v[0] * e / k + Math.sin(t * p.sw + p.ph) * .16 * Math.min(1, t), p.o[1] + (p.v[1] + 9.81 / k) * e / k - 9.81 / k * t, p.o[2] + p.v[2] * e / k + Math.cos(t * p.sw * .8 + p.ph) * .14 * Math.min(1, t)]; };
    for (let i = 0; i < n; i++) {
      const wave = i % 5 === 4 ? 2 : i % 5 === 3 ? 1 : 0, s = i % 2 ? 1 : -1, back = i % 4 < 2, p = { at: [0, 1.5, 0][wave] + r() * (wave === 2 ? 5 : .14), k: 2.2 + r() * 2.6, ph: r() * 6.28, sw: 2 + r() * 3, ax: V(r() - .5, r() - .5, r() - .5).normalize(), sp: 4 + r() * 9 };
      if (wave === 2) { p.o = [(r() - .5) * 11, 9.2 + r(), -2 + r() * 5]; p.v = [(r() - .5) * 2, -.5, (r() - .5) * 2]; }
      else { p.o = [s * (back ? 6.9 : 4.4), 1.35, back ? 1.6 : -2.2]; const sp = 15 + r() * 21; const a = (.42 + r() * .5) * (back ? 1 : .55); p.v = [-s * Math.sin(a) * sp * .75 + (r() - .5) * 5, Math.cos(a) * sp, (r() - .6) * 8]; }
      p.c = r() < .1 ? pal[5] : pal[Math.floor(r() * 5)];
      let a = 0, b = 30; for (let j = 0; j < 26; j++) { const c = (a + b) / 2, q = pos(p, c); q[1] > o.floorAt(q[0], q[2]) + .008 || c < .5 ? a = c : b = c; } p.land = b; p.lp = pos(p, b); p.lp[1] = o.floorAt(p.lp[0], p.lp[2]) + .009; p.ly = r() * 6.28; ps.push(p); col.set([p.c[0], p.c[1], p.c[2], 1], i * 4);
    }
    m.thinInstanceSetBuffer('matrix', buf, 16, false); m.thinInstanceSetBuffer('color', col, 4, true); const q = new B.Quaternion(), one = V(1, 1, 1), zero = V(0, 0, 0);
    return { mesh: m, mat, update(t0, eye) {
      m.setEnabled(t0 > 0); if (t0 <= 0) return;
      ps.forEach((p, i) => { const t = t0 - p.at; if (t < 0) { M4.Compose(zero, q, one).copyToArray(buf, i * 16); return; } if (t >= p.land) { B.Quaternion.RotationYawPitchRollToRef(p.ly, PI / 2, 0, q); M4.Compose(one, q, V(p.lp[0], p.lp[1], p.lp[2])).copyToArray(buf, i * 16); return; } const c = pos(p, t), dx = c[0] - eye.x, dy = c[1] - eye.y, dz = c[2] - eye.z; if (dx * dx + dy * dy + dz * dz < 2.6) { M4.Compose(zero, q, one).copyToArray(buf, i * 16); return; } B.Quaternion.RotationAxisToRef(p.ax, p.ph + p.sp * t, q); M4.Compose(one, q, V(c[0], c[1], c[2])).copyToArray(buf, i * 16); });
      m.thinInstanceBufferUpdated('matrix');
    } };
  }

  /* Kaltfunken-Fontänen: gestreckte Billboards entlang der Flugrichtung */
  function sparks(scene, xs, z, y, per, gain) {
    shaders(); const n = xs.length * per, m = B.MeshBuilder.CreatePlane('vc_sparks', { size: 1 }, scene), mat = addShader(scene, 'vcSpark', ['gain']); m.material = mat; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; const r = G.VCMaterials.rng(5), buf = new Float32Array(n * 16), col = new Float32Array(n * 4), ps = [];
    for (let i = 0; i < n; i++) ps.push({ x: xs[i % xs.length], ph: r(), life: .55 + r() * .4, vy: 6.2 + r() * 2.6, a: r() * 6.28, sp: Math.pow(r(), .7) * .95, w: .008 + r() * .01 });
    m.thinInstanceSetBuffer('matrix', buf, 16, false); m.thinInstanceSetBuffer('beam', col, 4, false);
    return { mesh: m, update(t, k, eye) {
      m.setEnabled(k > .01); if (k <= .01) return; mat.setFloat('gain', gain);
      ps.forEach((p, i) => { const u = ((t / p.life + p.ph) % 1), s = u * p.life, vx = Math.cos(p.a) * p.sp, vz = Math.sin(p.a) * p.sp, h = Math.sqrt(k), P = V(p.x + vx * s, y + p.vy * h * s - 4.9 * s * s, z + vz * s), d = V(vx, p.vy * h - 9.8 * s, vz), sp = d.length(); d.scaleInPlace(1 / sp); const toE = eye.subtract(P).normalize(), sd = B.Vector3.Cross(d, toE).normalize(), f = B.Vector3.Cross(sd, d), L = sp * .03, w = p.w;
        buf.set([sd.x * w, sd.y * w, sd.z * w, 0, d.x * L, d.y * L, d.z * L, 0, f.x, f.y, f.z, 0, P.x, P.y, P.z, 1], i * 16); const near = Math.min(1, Math.max(0, (B.Vector3.Distance(eye, P) - 1.6) / 2)), b = (1 - u) * k * near; col.set([1, .72 - .3 * u, .36 - .28 * u, b * 5], i * 4); });
      m.thinInstanceBufferUpdated('matrix'); m.thinInstanceBufferUpdated('beam');
    } };
  }
  G.VCFx = { heads, confetti, sparks };
})(typeof self !== 'undefined' ? self : this);
