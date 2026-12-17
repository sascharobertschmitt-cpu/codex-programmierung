/* AFTERHOURS 3D lab — camera rig: overview / follow / close-up with smooth blending. */
(function (G) {
  'use strict';
  const B = G.BABYLON;
  function Rig(scene, canvas) {
    this.scene = scene; this.cam = new B.ArcRotateCamera('cam', -Math.PI / 2, 1.18, 40, new B.Vector3(0, 3, 6), scene);
    this.cam.minZ = 0.2; this.cam.maxZ = 220; this.cam.fov = 0.82; this.cam.lowerRadiusLimit = 2; this.cam.upperRadiusLimit = 90; this.cam.lowerBetaLimit = 0.35; this.cam.upperBetaLimit = 1.5;
    this.cam.wheelDeltaPercentage = 0.01; this.cam.pinchDeltaPercentage = 0.004; this.cam.panningSensibility = 0; this.cam.inertia = 0.88; this.cam.attachControl(canvas, true);
    this.goal = null; this.mode = 'overview'; this.follow = null; this.t = 0;
  }
  Rig.prototype.preset = function (name, target) {
    const P = {
      overview: { alpha: -Math.PI / 2, beta: 0.98, radius: 36, target: new B.Vector3(0, 2.5, 9) },
      street:   { alpha: -Math.PI / 2 - 0.35, beta: 1.12, radius: 26, target: new B.Vector3(0, 3.2, 8) },
      club:     { alpha: -Math.PI / 2 + 0.18, beta: 1.33, radius: 17, target: new B.Vector3(12, 4.5, 11) },
      bar:      { alpha: -Math.PI / 2 - 0.1, beta: 1.36, radius: 13, target: new B.Vector3(0, 2.8, 10) },
      plot:     { alpha: -Math.PI / 2 + 0.2, beta: 1.25, radius: 14, target: new B.Vector3(-12, 2.5, 11) },
      follow:   { alpha: -Math.PI / 2, beta: 1.22, radius: 9, target: target || new B.Vector3() },
      close:    { alpha: -Math.PI / 2 + 0.35, beta: 1.42, radius: 3.0, target: target || new B.Vector3() }
    };
    this.mode = name; this.goal = P[name] || P.overview; this.following = (name === 'follow' || name === 'close') ? this.follow : null;
  };
  Rig.prototype.setFollow = function (fn) { this.follow = fn; };
  Rig.prototype.update = function (dt) {
    const g = this.goal; if (!g) return; const k = 1 - Math.exp(-dt * 3.2), c = this.cam;
    let tgt = g.target; if (this.following) { const p = this.following(); tgt = new B.Vector3(p.x, p.y + (this.mode === 'close' ? 1.35 : 1.4), p.z); }
    c.target = B.Vector3.Lerp(c.target, tgt, this.following ? Math.min(1, k * 2.2) : k);
    c.alpha += (g.alpha - c.alpha) * k; c.beta += (g.beta - c.beta) * k; c.radius += (g.radius - c.radius) * k;
    if (this.following && this.mode === 'follow') { /* keep user orbit freedom: only ease radius */ }
  };
  Rig.prototype.settled = function () { const g = this.goal, c = this.cam; return !g || (Math.abs(c.alpha - g.alpha) < 0.01 && Math.abs(c.radius - g.radius) < 0.05); };
  G.AH3D.CameraRig = Rig;
})(window);
