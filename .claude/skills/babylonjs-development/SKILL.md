---
name: babylonjs-development
description: "Implement or review Babylon.js 7.54.3 gameplay rendering, scene loaders, camera, controls, GLB integration, resource lifetime, quality tiers and browser performance for AFTERHOURS."
---

# Babylon.js development
Use the existing pinned Babylon.js + loaders 7.54.3 and HTML/JS architecture. Do not introduce a second engine or framework merely for a library. Read AGENTS.md and assigned batch.

## Existing contracts
- Production entry `aal-you-ready/play/index.html` remains untouched until release integration. Use isolated labs. Current pilot files `play/labs/afterhours-asset-lab.html`, `js/ah3d-venue-assets.js`, `js/ah3d-asset-lab.js` under labs; base `ah3d-*` modules retain avatar/camera/world behavior.
- Load GLBs through asset containers; reuse geometry/materials across instances. Validate marker/mesh before replacing stage; keep fallback for missing/corrupt assets, report failed visual check; don't hide failures.
- One field ID maps to one stable position; snapshot drives visual state; never calculate authoritative cash/rewards or turn result from mesh/input. Preserve camera/route animation and rejoin position.

## Workflow
1. Inspect scene and lifecycle first. Build the smallest isolated test that exercises real assets and stage changes.
2. Use scene/mesh collisions as needed, not as server rules; choose stable anchor; keep motion in-place. Test touch, keyboard and camera follow/overview. Trial pinned `character-controller` / `nipplejs` only if compatible, otherwise existing minimal controls.
3. Set bounded texture, light, shadow and reflection budgets. Profile active meshes, indices, calls, materials, lights, FPS/frame time. Dispose scene, texture containers, event hooks, animations, timers and listeners on exit. Test WebGL context loss/fallback.
4. Test high/mid/low tier, asset cache/load failures, state changes with old meshes hidden, camera and avatar animation, equipment alignment, resizing/orientation. Preserve identical 2D game state.
5. Run syntax checks and `node aal-you-ready/tools/visual/test_venue_assets.cjs` (see README for local dependencies). NullEngine proves API/data behavior only; actual WebGL + device tests required for rendering acceptance.

## Output
Report baseline versus changed bytes/draws/frame time, device/browser/version and test commands, raw results, screenshots. Never label software/headless rendering as real mobile performance. No deployment, new paid service, or production mutation without owner approval.
