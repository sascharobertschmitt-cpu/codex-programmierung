/* AFTERHOURS architecture prototype: generated modules (Gen_*) from the kit in one small scene — arched steel-glazed windows, brick facade,
 * stepped gable with oculus, standing-seam metal roof with skylights, night lighting. Debug params: alpha, beta, half, at=x,y,z, light=0|1, env=0|1, wash=0|1, mode=front|all */
(function (G) {
  'use strict';
  const B = G.BABYLON, q = new URLSearchParams(location.search), num = (k, d) => (q.has(k) ? +q.get(k) : d);
  async function boot() {
    const canvas = document.querySelector('#view'), engine = new B.Engine(canvas, true, { antialias: true, preserveDrawingBuffer: true, stencil: false });
    const scene = new B.Scene(engine); scene.clearColor = B.Color4.FromHexString('#080b1fff');
    const hemi = new B.HemisphericLight('sky', new B.Vector3(.1, 1, -.2), scene); hemi.diffuse = new B.Color3(.45, .52, .8); hemi.groundColor = new B.Color3(.14, .1, .16); hemi.intensity = num('hemi', .8);
    const moon = new B.DirectionalLight('moon', new B.Vector3(.5, -.65, .55), scene); moon.diffuse = new B.Color3(.62, .7, 1); moon.intensity = num('moon', 1.1);
    const ip = scene.imageProcessingConfiguration; ip.toneMappingEnabled = true; ip.toneMappingType = B.ImageProcessingConfiguration.TONEMAPPING_ACES; ip.exposure = num('exp', 1.35); ip.contrast = 1.15;
    ip.vignetteEnabled = true; ip.vignetteWeight = 1.2; ip.vignetteColor = new B.Color4(0, 0, .02, 0); ip.vignetteStretch = .4;
    if (num('env', 1)) { // tiny generated night-sky environment so the metal roof and steel read (no external file)
      const faces = [], mk = (top, bot) => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, top); gr.addColorStop(1, bot); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c.toDataURL(); };
      const side = mk('#25306a', '#8a5a52'), up = mk('#131a45', '#131a45'), dn = mk('#2a1d22', '#2a1d22');
      faces.push(side, side, up, dn, side, side); // +x -x +y -y +z -z
      const env = B.CubeTexture.CreateFromImages(faces, scene); scene.environmentTexture = env; scene.environmentIntensity = num('envk', .85);
    }
    const kit = new G.DV3.Kit(scene, 'assets/district-v3/'); await kit.load();
    const root = new B.TransformNode('root', scene);
    // find the yaw that turns a module front (-z) toward -x
    const probe = yaw => B.Vector3.TransformNormal(new B.Vector3(0, 0, -1), B.Matrix.RotationY(yaw * Math.PI / 180));
    const yawL = Math.abs(probe(90).x + 1) < .01 ? 90 : -90;
    const b = kit.build('proto');
    for (let x = -12; x <= 12; x += 2) for (let z = -8; z <= 14; z += 2) b.put(z < -4.2 ? 'Gen_Ground_Asphalt_2x2' : 'Gen_Ground_Slabs_2x2', x, .02, z, 0);
    const FZ = -3.0;
    b.put('Gen_Front_Hall3', 0, 0, FZ, 0);
    b.put('Gen_Side_Hall9', -6.3, 0, FZ + 4.5, yawL);
    b.put('Gen_Roof_Gable_12p6x9_P32', 0, 0, FZ, 0);
    b.put('Gen_Canopy_Club', 0, 0, FZ, 0);
    b.put('Gen_Chimney', 3.4, 8.9, FZ + 6.5, 0);
    for (const [x, y, z] of [[1.2, 10.2, FZ + 5.2], [2.6, 9.7, FZ + 6.0]]) b.put('Gen_Vent', x, y, z, 0);
    // local light: wall lamps on the pilasters with cone decals (no scene lights, no streaks)
    if (num('wash', 1)) for (const x of [-5.9, 5.9, -2.75, 2.75]) { b.put('Gen_Lamp_Wall', x, 3.6, FZ - .36, 0); b.put('Gen_Cone_Wall', x, 3.6, FZ - .372, 0); b.put('Gen_Pool_Floor', x, .05, FZ - 1.8, 0, { s: .55 }); }
    b.put('Gen_Pool_Violet', 0, .05, FZ - 3.6, 0);
    b.put('Gen_Lamp_Street', -6.8, 0, -5.2, 0); b.put('Gen_Lamp_Street', 6.8, 0, -5.2, 0); b.put('Gen_Pool_Floor', -6.8, .05, -5.2, 0); b.put('Gen_Pool_Floor', 6.8, .05, -5.2, 0);
    b.put('Gen_Planter', -6.0, .02, -1.4, 0); b.put('Gen_Shrub_A', -6.0, .75, -1.4, 0); b.put('Gen_Planter', 6.0, .02, -1.4, 0); b.put('Gen_Shrub_B', 6.0, .75, -1.4, 0);
    b.put('Gen_Ivy_Tall', -6.45, .2, FZ - .03, 0);
    b.emit(root).forEach(m => { if ((q.get('hide') || '').split(',').some(h => h && m.name.indexOf(h) >= 0)) m.setEnabled(false); });
    if (num('light', 0)) for (const [x, z] of [[-7.5, -5.5], [7.5, -5.5]]) { const l = new B.PointLight('lamp', new B.Vector3(x, 4.2, z), scene); l.diffuse = new B.Color3(1, .62, .32); l.intensity = num("lampk", 14); l.range = 15; l.falloffType = B.Light.FALLOFF_PHYSICAL; }
    // camera: orthographic like the game
    const cam = new B.ArcRotateCamera('cam', num('alpha', -2.356), num('beta', .97), 80, q.has('at') ? new B.Vector3(...q.get('at').split(',').map(Number)) : new B.Vector3(0, 4.5, 3), scene);
    cam.mode = B.Camera.ORTHOGRAPHIC_CAMERA; cam.minZ = 1; cam.maxZ = 300;
    const half = num('half', 9), ratio = engine.getRenderWidth() / engine.getRenderHeight(); cam.orthoTop = half; cam.orthoBottom = -half; cam.orthoLeft = -half * ratio; cam.orthoRight = half * ratio;
    engine.runRenderLoop(() => scene.render());
    G.PROTO = { scene, engine, ready: false, tris: kit.stats.tris };
    scene.executeWhenReady(() => { setTimeout(() => { G.PROTO.ready = true; document.querySelector('#status').textContent = 'bereit'; }, 1500); });
    addEventListener('resize', () => engine.resize());
  }
  boot();
})(window);
