---
name: 3d-world-design
description: "Design or build AFTERHOURS 3D map, districts, streets, parcel buildings, bar or club upgrades, interiors, scene composition and board layout. Invoke for world asset changes and map expansion."
---

# 3D world design
Read art direction skill, visual pipeline and current venue pilot. Scope to the current assigned branch; do not replace the game board or import a conflicting engine.

## Design contract
- Stable canonical field ID and transform; owner, parcel stage, fee and equipment are gameplay snapshot data. 3D meshes are visual representation.
- Map is an original compact loop of nightlife locations, not a sprawling open world. Keep route arrows/field markers readable, clear camera targets, occlusion handling and meaningful landmark silhouettes.
- A parcel has fixed collider and anchor across vacant plot -> bar -> club. Upgrade equipment changes visible objects or effects; no geometry intersection with sidewalks, adjacent sites, entrance paths or avatar.
- Preserve existing UI/camera/2D fallback. No need for interiors to play a turn; build optional separate interior lab only after core is good.

## Execution
1. Run existing `aal-you-ready/play/labs/afterhours-asset-lab.html`; use high/low tiers and street/overview/close cameras; inspect stage and equipment alignment. Apply corrections before expanding.
2. Selectively reuse `circuit`, `club-assets`, and the two authored venue GLBs with their source scripts. Inspect `SOURCES.lock.json`; do not blanket-merge old branches.
3. Design 4–6 distinct modular facades (factory, warehouse, corner venue, industrial hall, shutter workshop, alley). Define dimensions, anchor and front axis, materials, texture scale, variants, repeated props. Use real authored models. Optional `procgen-maps` only for offline blockout, not canonical game route.
4. Assemble a complete reference block: curb/road, drainage, doors, vents, gutters, cables, signs, streetlights, entry queue/props, purposeful background depth. Ground avatars and scale architecture against them.
5. Batch repeated static geometry by material, instance props, cull far/unseen detail, keep real lighting budgets. Use quality presets with low-tier shadows/mirror/postprocessing reduced. Do not introduce expensive all-scene real-time reflections.
6. Only expand after real screenshots and state tests show the block is visually coherent. Map all canonical field IDs exactly once and test stage transitions and route wrap. Store original IDs/provenance.

## Deliver
Commit scene code, authored or audited assets, build recipe, field mapping tests, screenshots and measurements; log known gaps. Check `visual-quality-assurance` before closing. Do not claim a finished world from a three-parcel preview.
