---
name: 3d-asset-pipeline
description: "Create, import, optimize, audit and export Blender/glTF/GLB assets and PBR textures for AFTERHOURS; use for asset packs, models, materials, LODs, animation export and licensing."
---

# 3D asset pipeline
Read `aal-you-ready/tools/visual/README.md`, `VISUAL_PIPELINE.md`, `SOURCES.lock.json`, and existing third-party notices before adding assets.

## Inputs and production
- First use own models and reproducible Blender scripts. For PBR material inputs use verified CC0 Poly Haven maps; existing `texture-provenance.json` pins URL and checksum. Kenney Industrial/Commercial CC0 is blockout only unless visually reworked. Audit artwork and audio separately from code licenses.
- Follow project reference workflow: `node tools/ayr-reference.mjs --list`; `--fetch <id>` only for chosen pinned source after inspecting license and code. External source is research, not an installed dependency. Never execute arbitrary remote scripts or ship GPL tool code. No paid asset pack or new service without owner approval.
- Build in Blender 4.3+ when available. Model meaningful silhouettes/recesses/edges and architectural details; UV unwrap and consistent real-world texel scale; PBR color in sRGB, normal/roughness noncolor, materials shared; bounded emissive surfaces. Use metre units, origin/ground and front marker for venues. Export glTF Y-up, check winding and normals.
- Reproduce existing venue build from `aal-you-ready/tools/visual/`: `python fetch_textures.py` then `blender -b -t 6 --python build_venues.py -- textures out`. Do not replace these files without test and provenance.
- Static meshes: batch by material; preserve meaningful animation nodes/markers and colliders. Export full and low detail variants only when useful. Use `gltf-transform` pinned tool on copies; verify Babylon 7.54.3 supports chosen extensions and decoding. Avoid needless decoder dependencies.

## Budgets (initial targets, not measured FPS)
- Asset pilot baseline bar 20,120 triangles/8 meshes/1.92 MB, club 29,032/10/2.33 MB. Aim no regression without written justification and measured frame cost. Share cloned materials and buffers.
- Mobile textures commonly 512 or 1024 px; avatar ~10–30k triangles; measure bytes, decoded textures, tris, draw calls and loaded scene total. Reduce size/LOD based on real results, not arbitrary sacrifices in quality.

## Verification/provenance
- Validate GLB header, bounds, marker/orientation, mesh/material/texture counts, rig/animation clips where relevant. Reimport to Blender and render; load in pinned Babylon; real WebGL screenshot mandatory for visual gate.
- Store asset URL, pinned commit/version, author, license for each file/clip, required attribution, checksum, any modifications, export command and test evidence. Update `THIRD_PARTY_NOTICES.md` where applicable. No private portraits or unlicensed packs in public Git.
- If Blender/asset tools unavailable, don't invent generated assets. Use audited existing assets and document remaining work.
