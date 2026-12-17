---
name: 3d-character-design
description: "Build or revise AFTERHOURS playable 3D avatars, personal card-to-character identity, rigging, clothing, hair, character animation, low/high GLB and avatar selection previews."
---

# 3D character design
Read `VISUAL_PIPELINE.md`, `WORK_PACKAGES.md` WP04 and art/asset skills. One player = one persistent avatar and card; visual cosmetics do not alter fairness.

## Identity and privacy
- Preserve player/character IDs. Use synthetic stand-ins in public source; no names, identifiable pictures, original personal cards, private manifests or face geometry from real participants in public Git. Obtain appropriate approved private delivery before processing actual personal photos. Do not assert resemblance or approval that has not occurred.
- Aim for varied recognizable silhouette, body proportions, hairstyle/beard, techwear/hoodie/bomber, sunglasses and shoes, distinctive color accent. Avoid generic identical skins or photorealism that clashes with world. Make at least two body types and five synthetic looks initially if feasible; scale only after one rig/style proof.

## Production procedure
1. Inspect existing avatar catalog/GLBs and clips in `aal-you-ready/play/labs/js/ah3d-avatar.js` and linked assets. Do not discard working avatar rig blindly.
2. Evaluate pinned `ara-avatar-generator` for offline generation, `mpfb2` as Blender alternative, and CC0 free Quaternius bases/animations (`universal-animation`) if suitable. Check actual code/asset and motion terms; CMU motion has separate requirements. `mpfb-mcp` is optional only with explicitly available local Blender capability. No unapproved paid pack or upload of personal photos.
3. Model/adapt body, garments and hair; use consistent metres, ground, root and forward direction. Weight and skin an actual skeleton. Test garment/hair clipping at joints and correct feet grounding, fingers/limbs. Use shared rigs only if actual retargeting works.
4. Export GLB with PBR, skin and clips named Idle, Walk, Run, Cheer, Dance (if available and licensed). In-place animation for board movement; no root-motion position drift. Choose low/mobile asset width and texture budgets; do not remove rig during optimization.
5. Load real GLB in Babylon, showcase full-body/close camera and transition Idle -> Walk -> Run -> Cheer/Dance. Verify loading fallback, correct root, heights, collision anchor, distinct look at board zoom. Test low tier on phone.

## Deliverable
One approved-quality synthetic avatar lab before generating the rest; later private identity mapping only with owner-managed approvals. Commit source recipe, licensing, stats, exact test commands and real screenshots. Keep card combat attributes in rule model, not in visual mesh metadata.
