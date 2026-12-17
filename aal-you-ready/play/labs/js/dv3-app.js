/* AFTERHOURS District — playable visual lab: scene, lighting, camera, lots, avatars, HUD and offline turn loop. */
(function (G) {
  'use strict';
  const B = G.BABYLON, DV = G.DV3, S = G.DV3State, H = DV._h.H;
  const q = new URLSearchParams(location.search);
  const TIER = q.get('tier') || (/Mobi|Android|iPhone/.test(navigator.userAgent) ? 'mid' : 'high');
  const PLAYER_COLORS = ['#46e6ff', '#b6ff3c', '#d65bff', '#ffb347'];
  const AVATARS = [{ file: 'raver_m', label: 'Raver' }, { file: 'diva_f', label: 'Diva' }, { file: 'lean_f', label: 'Cyan' }, { file: 'brute_m', label: 'Doorman' }];

  async function boot() {
    const canvas = document.querySelector('#view'), status = document.querySelector('#status');
    const engine = new B.Engine(canvas, true, { alpha: true, antialias: TIER !== 'low', preserveDrawingBuffer: false, stencil: false, powerPreference: 'high-performance' });
    engine.setHardwareScalingLevel(TIER === 'low' ? 1.5 : 1);
    const scene = new B.Scene(engine); scene.clearColor = new B.Color4(0, 0, 0, 0);
    const app = { engine, scene, tier: TIER, S, stats: {} };
    G.APP = app;

    /* ---- lighting: cold moon key, hemispheric fill, warm spill from windows is baked via emissives ---- */
    const hemi = new B.HemisphericLight('sky', new B.Vector3(.1, 1, -.2), scene); hemi.diffuse = new B.Color3(.52, .6, .85); hemi.groundColor = new B.Color3(.16, .12, .2); hemi.intensity = DV.FLAGS.on('light') ? .95 : 1.05; /* ?off=light restores the previous scene lighting and window glow */
    const moon = new B.DirectionalLight('moon', new B.Vector3(.55, -.8, .5), scene); moon.diffuse = new B.Color3(.7, .78, 1); moon.intensity = DV.FLAGS.on('light') ? 1.75 : 1.9; moon.position = new B.Vector3(-60, 80, -50);
    const warm = new B.DirectionalLight('warmFill', new B.Vector3(-.5, -.35, -.7), scene); warm.diffuse = new B.Color3(1, .66, .4); warm.intensity = DV.FLAGS.on('light') ? .38 : .55;
    let shadow = null;
    if (TIER !== 'low') {
      shadow = new B.ShadowGenerator(TIER === 'high' ? 2048 : 1024, moon); shadow.usePercentageCloserFiltering = TIER === 'high'; shadow.useBlurExponentialShadowMap = TIER !== 'high'; shadow.blurKernel = 12; shadow.bias = .0008; shadow.normalBias = .02; shadow.darkness = .35;
      moon.shadowMinZ = 1; moon.shadowMaxZ = 260;
    }
    const ip = scene.imageProcessingConfiguration; ip.toneMappingEnabled = true; ip.toneMappingType = B.ImageProcessingConfiguration.TONEMAPPING_ACES; ip.exposure = 1.4; ip.contrast = 1.18; ip.vignetteEnabled = true; ip.vignetteWeight = 1.3; ip.vignetteColor = new B.Color4(0, 0, .02, 0); ip.vignetteStretch = .4;
    scene.environmentIntensity = .9;
    if (TIER === 'high') { const gl = new B.GlowLayer('glow', scene, { mainTextureFixedSize: 512, blurKernelSize: 24 }); gl.intensity = .35; app.glow = gl; }
    scene.skipPointerMovePicking = true;

    /* ---- kit + world ---- */
    status.textContent = 'Lade Module …';
    const kit = new DV.Kit(scene, 'assets/district-v3/'); app.kit = kit;
    await kit.load();
    const world = await DV.createWorld(scene, kit, shadow); app.world = world;
    app.lots = await DV.buildLots(scene, kit, world, shadow); // per lot stage groups

    /* ---- camera ---- */
    DV.makeCamera(app, canvas);
    return app;
  }
  G.DV3.boot = boot;
})(window);
