/* AFTERHOURS — rendering-pipeline lab layer (additive; loaded ONLY by afterhours-render-lab.html).
 * Wraps DV3.boot and applies switchable render effects on top of the unchanged game scene.
 *   ?profile=A|B|C|D        A baseline (no change), B mobile basis, C balanced, D premium test
 *   ?fx=a,b  / ?nofx=a,b    add / remove single effects on top of the profile (one-property A/B)
 * Every effect has an on() that returns a disposer; nothing here touches game state or geometry of the lots. */
(function (G) {
  'use strict';
  const B = G.BABYLON, DV = G.DV3, q = new URLSearchParams(location.search);
  const PROFILES = {
    A: [],
    B: ['ip', 'env', 'wetmask', 'contact', 'tilecalm', 'glowoff'],
    C: ['ip', 'env', 'wetmask', 'contact', 'lamps', 'glowsel', 'tilecalm'],
    D: ['ip', 'env', 'wetmask', 'contact', 'lamps', 'glowsel', 'tilecalm', 'ssao']
  };
  const list = s => (s || '').split(',').map(x => x.trim()).filter(Boolean);
  const prof = (q.get('profile') || 'A').toUpperCase();
  const want = new Set(PROFILES[prof] || []); list(q.get('fx')).forEach(x => want.add(x)); list(q.get('nofx')).forEach(x => want.delete(x));
  const FZ = -3.0, GY = .13;
  const R = G.RENDER = { profile: prof, active: new Set(), disposers: {}, app: null };

  /* ---------- helpers ---------- */
  function canvasTex(scene, w, h, draw, name) { const t = new B.DynamicTexture(name, { width: w, height: h }, scene, true); draw(t.getContext(), w, h); t.update(); t.hasAlpha = true; return t; }
  function lotLocal(app, id) { const r = app.lots[id].root; return { x: r.position.x, z: r.position.z }; }
  const stageOn = (scene, n) => { const m = scene.getMeshByName(n); return !!(m && m.isEnabled()); };

  const FX = {
    /* colour management: exposure/contrast/tonemapping under constant light (ACES kept, no double tonemapping) */
    ip(app) {
      const ip = app.scene.imageProcessingConfiguration, old = [ip.exposure, ip.contrast, ip.vignetteWeight];
      ip.exposure = +(q.get('exp') || 1.3); ip.contrast = +(q.get('con') || 1.12); ip.vignetteWeight = 1.1;
      return () => { ip.exposure = old[0]; ip.contrast = old[1]; ip.vignetteWeight = old[2]; };
    },
    /* one shared, self-generated night environment as scene IBL (mip-chain filtered by the GPU; no external file) */
    env(app) {
      const e = app.kit.env(); if (!e) return () => {};
      const sc = app.scene, old = [sc.environmentTexture, sc.environmentIntensity];
      sc.environmentTexture = e; sc.environmentIntensity = +(q.get('envi') || .55);
      return () => { sc.environmentTexture = old[0]; sc.environmentIntensity = old[1]; };
    },
    /* wet/dry roughness mask for the road: tileable low-frequency noise, rough dry asphalt with smooth damp patches */
    wetmask(app) {
      const sc = app.scene, rm = sc.getMaterialByName('roadWet'); if (!rm) return () => {};
      const old = { mt: rm.metallicTexture, ro: rm.roughness, me: rm.metallic, ei: rm.environmentIntensity, g: rm.useRoughnessFromMetallicTextureGreen, ao: rm.useAmbientOcclusionFromMetallicTextureRed, mb: rm.useMetallnessFromMetallicTextureBlue };
      const N = 256, t = canvasTex(sc, N, N, (c, w, h) => {
        const img = c.createImageData(w, h), P = [[1, 0, 1.0, 0], [0, 1, .8, 1.7], [2, 1, .5, 3.1], [1, 3, .35, .4], [4, 2, .22, 2.2], [3, 5, .15, 5.1], [7, 6, .08, 1.3]];
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          let v = 0, s = 0; for (const [fx, fy, a, ph] of P) { v += a * Math.sin(2 * Math.PI * (fx * x / w + fy * y / h) + ph) * Math.cos(2 * Math.PI * (fy * x / w - fx * y / h) * .5 + ph); s += a; }
          v = v / s; const wet = Math.max(0, Math.min(1, (v - .03) / .2)), grain = (Math.random() - .5) * .08;
          const rough = Math.max(.08, Math.min(1, .86 - .72 * wet * wet * (3 - 2 * wet) + grain));
          const i = (y * w + x) * 4; img.data[i] = 255; img.data[i + 1] = rough * 255; img.data[i + 2] = 0; img.data[i + 3] = 255;
        } c.putImageData(img, 0, 0);
      }, 'roadRoughMask');
      t.hasAlpha = false; t.uScale = t.vScale = +(q.get('wetscale') || .12); t.wrapU = t.wrapV = B.Texture.WRAP_ADDRESSMODE;
      rm.metallicTexture = t; rm.useRoughnessFromMetallicTextureGreen = true; rm.useAmbientOcclusionFromMetallicTextureRed = false; rm.useMetallnessFromMetallicTextureBlue = true; rm.metallic = 0; rm.roughness = 1; rm.environmentIntensity = +(q.get('wetenv') || .9);
      return () => { rm.metallicTexture = old.mt; rm.roughness = old.ro; rm.metallic = old.me; rm.environmentIntensity = old.ei; rm.useRoughnessFromMetallicTextureGreen = old.g; rm.useAmbientOcclusionFromMetallicTextureRed = old.ao; rm.useMetallnessFromMetallicTextureBlue = old.mb; t.dispose(); };
    },
    /* baked-style contact masks: soft dark alpha blobs/strips (instances of 2 planes, 2 draw calls), only where objects touch the ground */
    contact(app) {
      const sc = app.scene, L = lotLocal(app, 'f08'), made = [];
      const blob = canvasTex(sc, 128, 128, (c, w, h) => { const g = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.45, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }, 'ctBlob');
      const strip = canvasTex(sc, 8, 64, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.35, 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }, 'ctStrip');
      const mk = (name, tex) => { const m = new B.StandardMaterial(name, sc); m.disableLighting = true; m.emissiveColor = B.Color3.Black(); m.diffuseColor = B.Color3.Black(); m.specularColor = B.Color3.Black(); m.opacityTexture = tex; m.backFaceCulling = false; m.zOffset = -2; m.alphaMode = B.Engine.ALPHA_COMBINE; made.push(m); return m; };
      const mb = mk('ctBlobM', blob), ms = mk('ctStripM', strip);
      const pb = B.MeshBuilder.CreateGround('ctBlobSrc', { width: 1, height: 1 }, sc), ps = B.MeshBuilder.CreateGround('ctStripSrc', { width: 1, height: 1 }, sc);
      pb.material = mb; ps.material = ms; pb.isPickable = ps.isPickable = false; pb.setEnabled(false); ps.setEnabled(false); pb.renderingGroupId = ps.renderingGroupId = 0;
      const inst = [];
      const add = (src, x, z, w, d, a, y, stage) => { const i = src.createInstance('ct'); i.position.set(L.x + x, y, L.z + z); i.scaling.set(w, 1, d); i.alwaysSelectAsActiveMesh = true; i.isPickable = false; i._stage = stage; inst.push(i); };
      const Y = .158, YW = .212;
      /* lot-local coordinates identical to the placements in dv3-ref.js (club stage); strip gradient runs +z (dark at wall) */
      add(ps, 0, FZ - .75, 13.4, 1.5, 1, Y, 2); inst[inst.length - 1].rotation.y = Math.PI; // strip: dark at the wall base, fading outwards
      add(pb, 0, FZ - 1.5, 6.4, 2.6, .5, Y, 2); // under the canopy
      for (const x of [-5.3, 5.3]) add(pb, x, -4.6, 1.9, 1.9, .65, Y, 2); // planters
      for (const [x, z] of [[-7.2, FZ + 2.3], [-7.1, FZ + 5.0], [-7.25, FZ + 7.6], [7.2, FZ + 3.0], [7.2, FZ + 6.2]]) add(pb, x, z, 1.5, 1.5, .5, Y, 2);
      for (const [x, z] of [[-1.85, -4.0], [-1.9, -4.95], [-1.8, -5.9], [-3.2, -4.6], [2.5, -4.7], [3.3, -4.1], [3.9, -5.1], [1.75, -3.7]]) add(pb, x, z, .95, .95, .6, Y, 2); // queue
      for (const x of [-1.05, 1.05]) for (const z of [-3.9, -5.1, -6.3]) add(pb, x, z, .42, .42, .55, Y, 2); // stanchions
      for (const x of [-6.3, -4.5, -2.7, 2.7, 4.5, 6.3]) add(pb, x, -8.7, .85, .85, .6, YW, -1); // bollards (every stage)
      for (const [x, z] of [[9.5, 20.4], [-10.2, 20.4]]) add(pb, x - L.x, z - L.z, 3.2, 3.2, .5, .19, -1); // trees at the kerb (world positions)
      const upd = () => { const on = stageOn(sc, 'kessel_s2/GEN_Brick'); for (const i of inst) i.setEnabled(i._stage === -1 || on); };
      const ob = sc.onBeforeRenderObservable.add(upd);
      return () => { sc.onBeforeRenderObservable.remove(ob); inst.forEach(i => i.dispose()); pb.dispose(); ps.dispose(); made.forEach(m => m.dispose()); blob.dispose(); strip.dispose(); };
    },
    /* a few directional, range-limited warm spots on the pilasters; only the Kesselhaus facade meshes receive them */
    lamps(app) {
      const sc = app.scene, L = lotLocal(app, 'f08'), spots = [], mats = new Set(), inc = [];
      const names = ['Brick', 'Stone', 'Slabs', 'Concrete', 'Steel', 'Glass', 'Rubber'].map(n => 'kessel_s2/GEN_' + n);
      for (const n of names) { const m = sc.getMeshByName(n); if (m) { inc.push(m); mats.add(m.material); } }
      const I = +(q.get('lampi') || 14), rng = +(q.get('lampr') || 7);
      for (const x of [-5.9, -2.75, 2.75, 5.9]) {
        const s = new B.SpotLight('lampSpot', new B.Vector3(L.x + x, 3.5, L.z + FZ - .6), new B.Vector3(0, -.8, .6), 1.25, 3, sc);
        s.diffuse = new B.Color3(1, .6, .3); s.specular = new B.Color3(1, .6, .3); s.intensity = I; s.range = rng; s.falloffType = B.Light.FALLOFF_STANDARD; inc.forEach(m => s.includedOnlyMeshes.push(m)); spots.push(s);
      }
      const old = [...mats].map(m => [m, m.maxSimultaneousLights]); mats.forEach(m => { m.maxSimultaneousLights = 8; });
      const gate = sc.onBeforeRenderObservable.add(() => { const on = stageOn(sc, 'kessel_s2/GEN_Brick'); spots.forEach(s => s.setEnabled(on)); });
      return () => { sc.onBeforeRenderObservable.remove(gate); spots.forEach(s => s.dispose()); old.forEach(([m, v]) => { m.maxSimultaneousLights = v; }); };
    },
    /* baseline glow stays as shipped on 'high'; mobile basis switches it off (emission only through material, no blur pass) */
    glowoff(app) { const g = app.glow; if (!g) return () => {}; g.isEnabled = false; return () => { g.isEnabled = true; }; },
    /* selective glow: only dedicated emitters, small and weak; field markers and light pools excluded */
    glowsel(app) {
      const sc = app.scene; let g = app.glow, own = false;
      if (!g) { g = new B.GlowLayer('glowSel', sc, { mainTextureFixedSize: 256, blurKernelSize: 20 }); own = true; }
      const old = [g.intensity, g.isEnabled]; g.isEnabled = true; g.intensity = +(q.get('glowi') || .55);
      const inc = sc.meshes.filter(m => /GEN_(GlowWarm|GlowViolet|Bulb|SignGold)$|procGlow$/.test(m.name) && !/tile_|own_|lpool|lrefl/.test(m.name));
      const add = [], rm = m => { try { g.removeIncludedOnlyMesh(m); } catch (e) { } };
      inc.forEach(m => { g.addIncludedOnlyMesh(m); add.push(m); });
      return () => { add.forEach(rm); if (own) g.dispose(); else { g.intensity = old[0]; g.isEnabled = old[1]; } };
    },
    /* field markers: calm in the normal state (weaker owner ring + inlay emission), clear selection via ?select=<fieldId>; picking/meshes untouched */
    tilecalm(app) {
      const sc = app.scene, sel = q.get('select'), old = [];
      for (const m of sc.materials) {
        const n = m.name; if (/^ownM_/.test(n)) { old.push([m, 'alpha', m.alpha]); m.alpha = n === 'ownM_' + sel ? .85 : .3; } else if (/^tileM_/.test(n)) { old.push([m, 'e', m.emissiveColor.clone()]); const k = n === 'tileM_' + sel ? .95 : .5; m.emissiveColor = new B.Color3(k, k, k); }
      }
      return () => old.forEach(([m, k, v]) => { if (k === 'alpha') m.alpha = v; else m.emissiveColor = v; });
    },
    /* premium test: reduced SSAO2 (half-res), needs WebGL2 + geometry buffer */
    ssao(app) {
      if (app.engine.webGLVersion < 2 || !B.SSAO2RenderingPipeline) return () => {};
      const p = new B.SSAO2RenderingPipeline('ssao2', app.scene, { ssaoRatio: .5, blurRatio: .5 }, [app.cam]);
      p.radius = +(q.get('ssaor') || 2.2); p.totalStrength = +(q.get('ssaos') || .9); p.expensiveBlur = false; p.samples = 12; p.maxZ = 120;
      return () => { app.scene.postProcessRenderPipelineManager.detachCamerasFromRenderPipeline('ssao2', [app.cam]); p.dispose(); };
    },
    /* optional material-channel test: rough/smooth x dielectric/metal spheres next to the Kesselhaus entrance */
    testplane(app) {
      const sc = app.scene, L = lotLocal(app, 'f08'), out = [];
      for (let i = 0; i < 6; i++) { const s = B.MeshBuilder.CreateSphere('tp' + i, { diameter: .8, segments: 24 }, sc), m = new B.PBRMaterial('tpm' + i, sc); m.albedoColor = new B.Color3(.6, .6, .62); m.metallic = i < 3 ? 0 : 1; m.roughness = [.1, .5, .9][i % 3]; s.material = m; s.position.set(L.x - 2.5 + i * 1, .55, L.z - 10); out.push(s, m); }
      return () => out.forEach(o => o.dispose());
    }
  };

  R.set = function (name, on) {
    if (!FX[name]) return false; const has = R.active.has(name);
    if (on && !has) { R.disposers[name] = FX[name](R.app) || (() => { }); R.active.add(name); } else if (!on && has) { R.disposers[name](); delete R.disposers[name]; R.active.delete(name); }
    return true;
  };
  R.metrics = function () {
    const s = R.app.scene, e = R.app.engine, am = s.getActiveMeshes(); let tris = 0; for (let i = 0; i < am.length; i++) { const m = am.data[i]; if (m.getTotalIndices) tris += m.getTotalIndices() / 3; }
    const used = new Set(); for (let i = 0; i < am.length; i++) { const m = am.data[i], mt = m.material || (m.sourceMesh && m.sourceMesh.material); if (mt) used.add(mt); }
    const imgs = new Set(); s.textures.forEach(t => { const u = t.url || t.name; if (u && !/^data:|Dynamic|ctBlob|ctStrip|roadRough/.test(u)) imgs.add(u); });
    return { profile: prof, fx: [...R.active].join('+'), activeTris: Math.round(tris), meshes: s.meshes.length, activeMeshes: am.length, activeMaterials: used.size, materials: s.materials.length, textureObjects: s.textures.length, uniqueImageFiles: imgs.size, lights: s.lights.length, shadowGenerators: s.lights.filter(l => l.getShadowGenerator && l.getShadowGenerator()).length, effectLayers: s.effectLayers.length, postProcessPipelines: s.postProcessRenderPipelineManager ? Object.keys(s.postProcessRenderPipelineManager.supportedPipelines || {}).length : 0, renderW: e.getRenderWidth(), renderH: e.getRenderHeight(), hwScale: e.getHardwareScalingLevel(), dpr: window.devicePixelRatio, drawCalls: e._drawCalls ? e._drawCalls.current : null, babylon: B.Engine.Version, webgl: e.webGLVersion };
  };
  /* wrap boot: apply after the unchanged game scene exists */
  const boot = DV.boot;
  DV.boot = async function () {
    const app = await boot(); R.app = app;
    for (const n of want) R.set(n, true);
    return app;
  };
  /* deterministic capture state: camera converged, animation time stopped (used by the screenshot harness) */
  R.freeze = function () { const a = R.app, st = a.camState; st.target.copyFrom(st.goal); st.half = st.goalHalf; a.scene.animationTimeScale = 0; const t0 = performance.now(); performance.now = () => t0; a.cam.target.copyFrom(st.target); return true; };
  R.fxNames = Object.keys(FX);
})(window);
