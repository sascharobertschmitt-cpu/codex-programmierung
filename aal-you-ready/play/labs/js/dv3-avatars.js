/* AFTERHOURS District — avatar tokens: loads the four existing synthetic rigged GLBs (Ara export, UAL clips), colour ring, walk/run/idle/dance/cheer. */
(function (G) {
  'use strict';
  const B = G.BABYLON, DV = G.DV3, H = DV._h.H, C3 = DV._h.C3;
  let ringTex = null;
  function ring(scene) { if (ringTex) return ringTex; const t = new B.DynamicTexture('avRing', { width: 128, height: 128 }, scene, true), c = t.getContext(), g = c.createRadialGradient(64, 64, 24, 64, 64, 62); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.62, 'rgba(255,255,255,.95)'); g.addColorStop(.8, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); t.update(); t.hasAlpha = true; return (ringTex = t); }

  async function loadAvatar(scene, entry, color, opts) {
    opts = opts || {};
    const av = { entry, root: new B.TransformNode('av_' + entry.file, scene), groups: {}, current: null, name: null, fallback: false, yaw: 0, stats: {} };
    const lod = opts.lod || 'mobile';
    const loadMesh = async () => { // opts.defer: GLB streams in after the first frame; root/ring/arrow exist immediately
    try {
      const res = await B.SceneLoader.ImportMeshAsync('', '../assets/avatars/', entry.file + '.' + lod + '.glb', scene);
      res.meshes[0].parent = av.root; av.meshes = res.meshes;
      for (const g of res.animationGroups) { g.stop(); av.groups[g.name] = g; g.targetedAnimations.forEach(t => { t.animation.enableBlending = true; t.animation.blendingSpeed = .08; }); }
      for (const m of res.meshes) { if (m.material && /details/i.test(m.material.name)) { m.material.zOffset = -2; m.material.zOffsetUnits = -2; } if (m.skeleton) { m.alwaysSelectAsActiveMesh = true; m.receiveShadows = false; } m.isPickable = false; }
      let tris = 0; for (const m of res.meshes) if (m.getTotalIndices) tris += m.getTotalIndices() / 3; av.stats.tris = tris; av.stats.clips = Object.keys(av.groups);
      if (opts.shadow) res.meshes.forEach(m => { if (m.getTotalVertices && m.getTotalVertices() > 0) opts.shadow.addShadowCaster(m); });
    } catch (e) { console.warn('[avatar] GLB failed, fallback capsule', entry.file, e && e.message); av.fallback = true; const m = B.MeshBuilder.CreateCapsule('cap', { height: 1.75, radius: .28 }, scene); m.parent = av.root; m.position.y = .88; const mm = new B.StandardMaterial('capM', scene); mm.diffuseColor = H(color); m.material = mm; }
    };
    av.root.scaling.setAll(opts.scale || 1.12);
    const rg = B.MeshBuilder.CreateGround('avring_' + entry.file, { width: 2.3, height: 2.3 }, scene), rm = new B.StandardMaterial('avringM_' + entry.file, scene);
    rm.diffuseTexture = ring(scene); rm.opacityTexture = ring(scene); rm.emissiveColor = H(color); rm.disableLighting = true; rm.alphaMode = B.Engine.ALPHA_ADD; rm.specularColor = C3(0, 0, 0); rm.zOffset = -6;
    rg.material = rm; rg.parent = av.root; rg.position.y = .06; rg.isPickable = false; rg.scaling.setAll(1 / (opts.scale || 1.12) * 1.2); av.ring = rg;
    const arrow = B.MeshBuilder.CreateCylinder('avarrow_' + entry.file, { diameterTop: .5, diameterBottom: 0, height: .55, tessellation: 4 }, scene), am = new B.StandardMaterial('avarrowM_' + entry.file, scene);
    am.emissiveColor = H(color); am.disableLighting = true; am.specularColor = C3(0, 0, 0); arrow.material = am; arrow.parent = av.root; arrow.position.y = 2.15; arrow.rotation.x = Math.PI; arrow.isPickable = false; arrow.setEnabled(false); av.arrow = arrow;
    av.play = (name, o) => { o = o || {}; const g = av.groups[name]; if (!g) return false; if (av.current === g) { if (o.speed) g.speedRatio = o.speed; return true; } if (av.current) av.current.stop(); g.start(o.loop !== false, o.speed || 1, g.from, g.to, false); av.current = g; av.name = name; return true; };
    av.place = (x, y, z) => av.root.position.set(x, y, z); av.face = yaw => { av.yaw = yaw; av.root.rotation.y = yaw; };
    if (opts.defer) { av.loading = true; av.ready = loadMesh().then(() => { av.loading = false; av.play('Idle'); return av; }); return av; }
    await loadMesh(); av.play('Idle');
    return av;
  }

  // Moves an avatar along waypoints at constant speed (in-place clips, root motion none). Promise resolves on arrival.
  function walk(scene, av, pts, speed) {
    return new Promise(res => {
      let i = 0; const pos = av.root.position; speed = speed || 9;
      const obs = scene.onBeforeRenderObservable.add(() => {
        const dt = Math.min(.05, scene.getEngine().getDeltaTime() / 1000);
        if (i >= pts.length) { scene.onBeforeRenderObservable.remove(obs); av.play('Idle'); res(); return; }
        const t = pts[i], dx = t.x - pos.x, dz = t.z - pos.z, len = Math.hypot(dx, dz), step = speed * dt;
        av.play(speed > 6 ? 'Run' : 'Walk', { speed: Math.max(.8, Math.min(1.6, speed / 6)) });
        if (len <= step) { pos.x = t.x; pos.z = t.z; i++; }
        else { pos.x += dx / len * step; pos.z += dz / len * step; const want = Math.atan2(dx, dz); let diff = ((want - av.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; av.face(av.yaw + diff * Math.min(1, dt * 12)); }
      });
    });
  }
  DV.loadAvatar = loadAvatar; DV.walkAvatar = walk;
})(window);
