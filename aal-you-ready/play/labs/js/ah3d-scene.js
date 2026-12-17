/* AFTERHOURS 3D lab — scene assembly: lighting, atmosphere, world slice, avatars, quality tiers. */
(function (G) {
  'use strict';
  const B = G.BABYLON, A = G.AH3D;
  const C3 = h => B.Color3.FromHexString(h);

  function envCube(scene) { // tiny procedural neon night environment (no external HDRI needed)
    const faces = [];
    const mk = (draw) => { const c = document.createElement('canvas'); c.width = c.height = 64; draw(c.getContext('2d'), 64); return c.toDataURL('image/png'); };
    const side = (hueA, hueB) => mk((g, s) => { const gr = g.createLinearGradient(0, 0, 0, s); gr.addColorStop(0, '#0a0d1c'); gr.addColorStop(.55, '#161236'); gr.addColorStop(1, '#2b1240'); g.fillStyle = gr; g.fillRect(0, 0, s, s); const r = g.createRadialGradient(s * .3, s * .62, 0, s * .3, s * .62, s * .35); r.addColorStop(0, hueA); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); const r2 = g.createRadialGradient(s * .75, s * .5, 0, s * .75, s * .5, s * .3); r2.addColorStop(0, hueB); r2.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r2; g.fillRect(0, 0, s, s); });
    const top = mk((g, s) => { g.fillStyle = '#070918'; g.fillRect(0, 0, s, s); });
    const bot = mk((g, s) => { g.fillStyle = '#0d0f16'; g.fillRect(0, 0, s, s); });
    // order: +x,+y,+z,-x,-y,-z
    const urls = [side('rgba(255,43,214,.9)', 'rgba(0,229,255,.7)'), top, side('rgba(0,229,255,.8)', 'rgba(166,75,255,.8)'), side('rgba(166,75,255,.9)', 'rgba(255,170,90,.6)'), bot, side('rgba(255,170,90,.7)', 'rgba(255,43,214,.7)')];
    return B.CubeTexture.CreateFromImages(urls, scene);
  }

  async function create(canvas, opts) {
    opts = opts || {}; const tierName = opts.tier || A.defaultTier(); const tier = A.TIERS[tierName];
    const engine = new B.Engine(canvas, tier.aa, { stencil: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.preserve }, false);
    engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, opts.maxDpr || (tierName === 'low' ? 1 : 2)));
    const scene = new B.Scene(engine); scene.clearColor = C3('#05060d').toColor4(1);
    scene.fogMode = B.Scene.FOGMODE_EXP2; scene.fogDensity = 0.0105; scene.fogColor = C3('#120a26');
    scene.environmentTexture = envCube(scene); scene.environmentIntensity = 0.9;
    // lights: dim blue ambient + weak moon key; coloured point lights are added per parcel stage (few, ranged)
    const hemi = new B.HemisphericLight('hemi', new B.Vector3(0.2, 1, -0.1), scene); hemi.intensity = 0.62; hemi.diffuse = C3('#6a7cff'); hemi.groundColor = C3('#2a1033');
    const moon = new B.DirectionalLight('moon', new B.Vector3(-0.4, -1, 0.6), scene); moon.intensity = 1.0; moon.diffuse = C3('#8fa6ff'); moon.position = new B.Vector3(20, 40, -10);
    const M = A.makeMaterials(scene, tier); M.windowsFor && 0;
    M.asphalt.maxSimultaneousLights = M.concrete.maxSimultaneousLights = M.brick.maxSimultaneousLights = M.cladding.maxSimultaneousLights = M.paving.maxSimultaneousLights = M.gravel.maxSimultaneousLights = tier.maxLights;
    const kit = new A.WorldKit(scene, tier, M);
    const world = { kit, parcels: [], tier, tierName, extras: [] };
    kit.buildStreet(96);
    // fixed frontage: party walls between parcels, outer buildings, south side across the street
    const PX = [-12, 0, 12]; const PZ = 9;
    PX.forEach((x, i) => world.parcels.push(kit.createParcel(['F07', 'F08', 'F09'][i], x, PZ)));
    const part = []; for (const x of [-18.2, -6, 6, 18.2]) { kit.box(part, 'partyWall', 1.1, 10.5, 15, M.concrete, x, 5.45, PZ + 7.3); }
    kit.mergeStatic(part, 'party');
    const bl = [];
    bl.push(...kit.building({ x: -30, z: PZ + 7, w: 22, d: 14, h: 15, style: 'brick', seed: 3, front: 1, sign: { text: 'RAMEN 24', color: '#ff9a3c' } }));
    bl.push(...kit.building({ x: 31, z: PZ + 7, w: 22, d: 14, h: 18, style: 'concrete', seed: 5, front: 1, sign: { text: 'TAPE', color: '#00e5ff' } }));
    bl.push(...kit.building({ x: -48, z: PZ + 7, w: 14, d: 14, h: 22, style: 'warehouse', seed: 8, front: 1 }));
    bl.push(...kit.building({ x: 49, z: PZ + 7, w: 14, d: 14, h: 24, style: 'brick', seed: 9, front: 1 }));
    for (let i = 0; i < 4; i++) bl.push(...kit.building({ x: -36 + i * 24, z: -17, w: 22, d: 12, h: 5.2 + (i % 3) * 0.7, style: ['concrete', 'brick', 'warehouse', 'brick'][i], seed: 20 + i, front: -1, sign: i === 1 ? { text: 'SUBWAY 9', color: '#b6ff3c' } : null }));
    kit.addToMirror(bl); world.extras.push(...bl);
    // streetlights, cables, props
    const poles = []; for (const x of [-27, -15, -3, 9, 21, 33]) { kit.streetLight(x, 4.7, -1).forEach(m => kit.addToMirror([m])); poles.push(new B.Vector3(x, 6.3, 4.7 - 1.6)); }
    const cb = []; for (let i = 0; i < poles.length - 1; i++) { kit.cableSpan(cb, poles[i], poles[i + 1], 0.7, M.blackMetal); kit.cableSpan(cb, poles[i].add(new B.Vector3(0, -0.3, 0.1)), poles[i + 1].add(new B.Vector3(0, -0.3, 0.1)), 0.55, M.blackMetal); }
    // cross-street cables to the south side
    for (const x of [-15, 9]) kit.cableSpan(cb, new B.Vector3(x, 6.1, 3.1), new B.Vector3(x + 1, 9, -10), 1.4, M.blackMetal);
    kit.mergeStatic(cb, 'cables');
    const props = []; for (const x of [-22, -8, 3, 16, 26, -34]) { kit.cyl(props, 'bollard', 0.28, 0.3, 0.9, M.blackMetal, x, 0.65, 4.4, 10); }
    for (const x of [-24, 24]) { kit.box(props, 'bin', 0.7, 1.0, 0.7, kit.coloured('#2c3340', .4, .5), x, 0.7, 8.2); }
    kit.box(props, 'bench', 1.8, 0.1, 0.5, M.wood, -22, 0.7, 8.4); kit.box(props, 'benchB', 1.8, 0.5, 0.08, M.wood, -22, 0.98, 8.65);
    kit.box(props, 'hydrant', 0.3, 0.7, 0.3, kit.coloured('#a8231f', .1, .5), 4.2, 0.55, 4.5);
    // street sign
    kit.cyl(props, 'signPole', 0.07, 0.07, 3.0, M.steel, -9.2, 1.7, 4.5, 6); kit.box(props, 'signPlate', 1.1, 0.3, 0.05, kit.coloured('#164a8a', .3, .5), -9.2, 3.0, 4.5);
    kit.mergeStatic(props, 'props');
    // skyline backdrop (fogged): far towers with lit windows
    const sky = []; const r = A.rng(99);
    for (let i = 0; i < 16; i++) { const w = 8 + r() * 9, h = 28 + r() * 40; const x = -80 + i * 11 + r() * 4, z = 52 + r() * 22; const m = B.MeshBuilder.CreateBox('tw', { width: w, height: h, depth: 8 }, scene); m.position.set(x, h / 2, z); m.material = M.windowsFor(300 + i, Math.round(w / 2), Math.round(h / 3), 0.3, i % 3 ? '#ffb45a' : '#7ad7ff'); sky.push(m); }
    for (let i = 0; i < 10; i++) { const w = 10 + r() * 10, h = 20 + r() * 40; const m = B.MeshBuilder.CreateBox('tws', { width: w, height: h, depth: 8 }, scene); m.position.set(-60 + i * 14, h / 2, -42 - r() * 14); m.material = M.windowsFor(400 + i, Math.round(w / 2), Math.round(h / 3), 0.28, '#ffb45a'); sky.push(m); }
    world.extras.push(...sky); sky.forEach(m => { m.freezeWorldMatrix(); m.isPickable = false; });

    // post-processing by tier
    const cam = new A.CameraRig(scene, canvas);
    let pipe = null;
    if (tier.bloom) { pipe = new B.DefaultRenderingPipeline('pipe', true, scene, [cam.cam]); pipe.bloomEnabled = true; pipe.bloomThreshold = 0.62; pipe.bloomWeight = tierName === 'high' ? 0.55 : 0.4; pipe.bloomKernel = tierName === 'high' ? 56 : 32; pipe.bloomScale = 0.5; pipe.samples = tierName === 'high' ? 4 : 1; pipe.fxaaEnabled = tierName !== 'high'; pipe.sharpenEnabled = true; pipe.sharpen.edgeAmount = 0.25; pipe.imageProcessingEnabled = true; const ip = pipe.imageProcessing; ip.toneMappingEnabled = true; ip.toneMappingType = B.ImageProcessingConfiguration.TONEMAPPING_ACES; ip.exposure = 1.35; ip.contrast = 1.18; ip.vignetteEnabled = true; ip.vignetteWeight = 2.2; ip.vignetteColor = new B.Color4(0.02, 0, 0.06, 0); }
    else { scene.imageProcessingConfiguration.toneMappingEnabled = true; scene.imageProcessingConfiguration.toneMappingType = B.ImageProcessingConfiguration.TONEMAPPING_ACES; scene.imageProcessingConfiguration.exposure = 1.5; scene.imageProcessingConfiguration.contrast = 1.15; }
    scene.skipPointerMovePicking = true; scene.autoClear = false; scene.autoClearDepthAndStencil = true; scene.clearColor = C3('#05060d').toColor4(1);
    // freeze static materials to save per-frame work
    scene.blockMaterialDirtyMechanism = false;
    if (tier.shadows) { const sg = new B.ShadowGenerator(2048, moon); sg.usePercentageCloserFiltering = true; sg.filteringQuality = B.ShadowGenerator.QUALITY_MEDIUM; sg.bias = 0.0008; sg.normalBias = 0.02; moon.shadowMinZ = 5; moon.shadowMaxZ = 120; moon.autoUpdateExtends = true; world.shadowGen = sg; world.shadowGen.getShadowMap().refreshRate = B.RenderTargetTexture.REFRESHRATE_RENDER_ONCE; kit.shadowGen = sg; }
    if (tierName === 'high') { try { const ssao = new B.SSAO2RenderingPipeline('ssao', scene, { ssaoRatio: 0.5, blurRatio: 0.5 }, [cam.cam]); ssao.radius = 2.2; ssao.totalStrength = 1.1; ssao.expensiveBlur = false; ssao.samples = 12; ssao.maxZ = 80; world.ssao = ssao; } catch (e) { console.warn('ssao unavailable', e.message); } }
    world.scene = scene; world.engine = engine; world.cam = cam; world.pipe = pipe; world.M = M; world.moon = moon;
    return world;
  }
  G.AH3D.createScene = create;
})(window);
