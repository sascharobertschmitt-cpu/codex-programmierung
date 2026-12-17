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
    // ground: generated warm paving, wet-ish
    const gm = kit.mats['GEN_Paving'].clone('pave'); for (const t of [gm.albedoTexture, gm.bumpTexture, gm.metallicTexture]) if (t) { t.uScale = 20; t.vScale = 20; } gm.roughness = .6; gm.metallic = 0;
    const gnd = B.MeshBuilder.CreateGround('g', { width: 40, height: 40, subdivisions: 1 }, scene); gnd.material = gm; gnd.position.set(0, 0, 2); gnd.parent = root;
    // find the yaw that turns a module front (-z) toward -x
    const probe = yaw => B.Vector3.TransformNormal(new B.Vector3(0, 0, -1), B.Matrix.RotationY(yaw * Math.PI / 180));
    const yawL = Math.abs(probe(90).x + 1) < .01 ? 90 : -90;
    const b = kit.build('proto');
    b.put('Gen_Front_Hall3', 0, 0, 0, 0);
    b.put('Gen_Side_Hall9', -6.3, 0, 4.5, yawL);
    b.put('Gen_Roof_Gable_12p6x9_P32', 0, 0, 0, 0);
    b.emit(root).forEach(m => { if ((q.get('hide') || '').split(',').some(h => h && m.name.indexOf(h) >= 0)) m.setEnabled(false); });
    // optional warm wash decals on the pilasters + light pools (emissive additive gradients, no scene lights)
    const tex = new B.DynamicTexture('wash', { width: 128, height: 256 }, scene, true), g = tex.getContext();
    const gr = g.createLinearGradient(0, 256, 0, 0); gr.addColorStop(0, 'rgba(255,150,70,.30)'); gr.addColorStop(.55, 'rgba(255,135,60,.12)'); gr.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 256);
    g.globalCompositeOperation = 'destination-in'; const hx = g.createLinearGradient(0, 0, 128, 0); hx.addColorStop(0, 'rgba(0,0,0,0)'); hx.addColorStop(.5, 'rgba(0,0,0,1)'); hx.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = hx; g.fillRect(0, 0, 128, 256);
    tex.update(); tex.hasAlpha = true;
    const wm = new B.StandardMaterial('washM', scene); wm.disableLighting = true; wm.emissiveTexture = tex; wm.opacityTexture = tex; wm.diffuseColor = B.Color3.Black(); wm.specularColor = B.Color3.Black(); wm.alphaMode = B.Engine.ALPHA_ADD; wm.backFaceCulling = false; wm.emissiveColor = new B.Color3(1, 1, 1);
    if (num('wash', 1)) for (const x of [-5.9, -2.75, 2.75, 5.9]) { const p = B.MeshBuilder.CreatePlane('w', { width: 1.5, height: 4.2 }, scene); p.position.set(x, 2.1, -.4); p.rotation.y = 0; p.material = wm; p.parent = root; p.isPickable = false; }
    if (num('light', 1)) for (const [x, z] of [[-7.5, -5.5], [7.5, -5.5]]) { const l = new B.PointLight('lamp', new B.Vector3(x, 4.2, z), scene); l.diffuse = new B.Color3(1, .62, .32); l.intensity = num("lampk", 28); l.range = 15; l.falloffType = B.Light.FALLOFF_STANDARD; }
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
