/* AFTERHOURS District — isometric orthographic camera with overview / follow / close framing, limited orbit, pinch + wheel zoom. */
(function (G) {
  'use strict';
  const B = G.BABYLON, DV = G.DV3;
  const HOME_ALPHA = -Math.PI * 0.75, HOME_BETA = 0.97;

  function makeCamera(app, canvas) {
    const scene = app.scene, engine = app.engine, bd = app.world.bounds;
    const center = new B.Vector3((bd.x0 + bd.x1) / 2, 0, (bd.z0 + bd.z1) / 2 + 2);
    const cam = new B.ArcRotateCamera('iso', HOME_ALPHA, HOME_BETA, 160, center.clone(), scene);
    cam.mode = B.Camera.ORTHOGRAPHIC_CAMERA; cam.minZ = 1; cam.maxZ = 600; cam.lowerRadiusLimit = 160; cam.upperRadiusLimit = 160;
    cam.lowerBetaLimit = .78; cam.upperBetaLimit = 1.16; cam.lowerAlphaLimit = HOME_ALPHA - .5; cam.upperAlphaLimit = HOME_ALPHA + .5; // keep fronts facing the camera
    cam.angularSensibilityX = 700; cam.angularSensibilityY = 900; cam.inertia = .85; cam.panningSensibility = 0; cam.wheelPrecision = 0; cam.attachControl(canvas, true);
    cam.inputs.removeByType('ArcRotateCameraMouseWheelInput');
    const st = { target: center.clone(), goal: center.clone(), half: 40, goalHalf: 40, mode: 'overview', zoom: 1, follow: null };
    app.cam = cam; app.camState = st;

    function viewExtents() { // extents of the world bounds in view space for the current angles -> half-height that fits it all
      cam.getViewMatrix(true); const vm = cam.getViewMatrix(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const x of [bd.x0, bd.x1]) for (const z of [bd.z0, bd.z1]) for (const y of [-3, 16]) { const p = B.Vector3.TransformCoordinates(new B.Vector3(x, y, z), vm); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
      return { w: x1 - x0, h: y1 - y0 };
    }
    function applyOrtho() {
      const ratio = engine.getRenderWidth() / engine.getRenderHeight(), half = st.half / st.zoom;
      cam.orthoTop = half; cam.orthoBottom = -half; cam.orthoLeft = -half * ratio; cam.orthoRight = half * ratio;
    }
    function fitOverview() { const e = viewExtents(), ratio = engine.getRenderWidth() / engine.getRenderHeight(); return Math.max(e.h / 2, e.w / 2 / ratio) * 1.04; }
    app.frame = function (mode, point, half) {
      st.mode = mode; if (point) st.goal.copyFrom(point);
      if (mode === 'overview') { st.goal.copyFrom(center); st.goalHalf = fitOverview(); st.zoom = 1; }
      else if (half) st.goalHalf = half;
    };
    app.zoomBy = f => { st.zoom = Math.min(3.2, Math.max(.45, st.zoom * f)); };
    app.resetCamera = () => { cam.alpha = HOME_ALPHA; cam.beta = HOME_BETA; app.frame('overview'); };
    window.addEventListener('resize', () => { engine.resize(); if (st.mode === 'overview') st.goalHalf = fitOverview(); });
    canvas.addEventListener('wheel', e => { e.preventDefault(); app.zoomBy(e.deltaY < 0 ? 1.12 : 1 / 1.12); }, { passive: false });
    // pinch zoom (two pointers)
    const ptrs = new Map(); let pd = 0;
    canvas.addEventListener('pointerdown', e => { ptrs.set(e.pointerId, [e.clientX, e.clientY]); });
    canvas.addEventListener('pointermove', e => { if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, [e.clientX, e.clientY]); if (ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pd) app.zoomBy(d / pd); pd = d; } });
    const up = e => { ptrs.delete(e.pointerId); pd = 0; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', up);
    scene.onBeforeRenderObservable.add(() => {
      const dt = Math.min(.05, engine.getDeltaTime() / 1000), k = 1 - Math.pow(.0009, dt);
      if (st.follow) { st.goal.x = st.follow.x; st.goal.z = st.follow.z; }
      st.target.x += (st.goal.x - st.target.x) * k; st.target.z += (st.goal.z - st.target.z) * k; st.target.y += (st.goal.y - st.target.y) * k; st.half += (st.goalHalf - st.half) * k;
      cam.target.copyFrom(st.target); applyOrtho();
    });
    engine.resize(); st.half = st.goalHalf = fitOverview(); applyOrtho(); return cam;
  }
  DV.makeCamera = makeCamera;
})(window);
