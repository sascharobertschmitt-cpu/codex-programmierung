/* AFTERHOURS: import authored assets into existing parcel lifecycle. No game/DB writes. */
(function (G) {
  'use strict';
  const A = G.AH3D, B = G.BABYLON;
  const specs = [{ stage: 1, file: 'venue-bar.glb', front: 1.6 },
                 { stage: 2, file: 'venue-club.glb', front: 1.2 }];
  A.installVenueAssets = async function (world, base = 'assets/venues/') {
    const scene = world.scene, results = [], containers = [];
    for (const spec of specs) {
      let container;
      try {
        container = await B.SceneLoader.LoadAssetContainerAsync(base, spec.file, scene);
        containers.push(container);
      } catch (e) {
        results.push({ file: spec.file, ok: false, error: String(e) });
        continue;
      }
      for (const p of world.parcels) {
        let root, entries;
        try {
          entries = container.instantiateModelsToScene(n => p.id + '_' + spec.stage + '_' + n, false, { doNotInstantiate: true });
          root = new B.TransformNode(p.id + '_venue_' + spec.stage, scene);
          for (const node of entries.rootNodes) node.parent = root;
          const marker = root.getDescendants().find(n => n.name.includes('AFTERHOURS_FRONT'));
          const meshes = root.getChildMeshes().filter(m => m.getTotalVertices() > 0);
          if (!marker || !meshes.length) throw Error('Invalid venue asset: missing front marker or mesh');
          marker.computeWorldMatrix(true);
          const z = marker.getAbsolutePosition().z;
          if (Math.abs(z) < 0.1) throw Error('Invalid venue front axis');
          root.rotation.y = z > 0 ? Math.PI : 0;
          root.position.set(p.ox, 0.2, p.oz + spec.front);
          const stage = p.stages[spec.stage];
          // Register only after the asset has been validated. Keep original stages as fallback.
          for (const m of meshes) {
            m.receiveShadows = !!world.shadowGen;
            if (world.shadowGen) world.shadowGen.addShadowCaster(m);
          }
          if (world.kit.addToMirror) world.kit.addToMirror(meshes);
          stage.fallbackMeshes = stage.meshes;
          stage.fallbackMeshes.forEach(m => m.setEnabled(false));
          stage.meshes = [root];
          root.setEnabled(p.stage === spec.stage);
          results.push({ file: spec.file, parcel: p.id, ok: true, meshes: meshes.length });
        } catch (e) {
          if (root) root.dispose();
          else if (entries) entries.rootNodes.forEach(n => n.dispose());
          results.push({ file: spec.file, parcel: p.id, ok: false, error: String(e) });
        }
      }
    }
    world.venueContainers = containers;
    world.venueAssetResult = { ok: results.length === specs.length * world.parcels.length && results.every(r => r.ok), results };
    return world.venueAssetResult;
  };
})(window);
