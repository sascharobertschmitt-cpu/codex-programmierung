---
name: visual-quality-assurance
description: "Review visual quality, capture genuine browser/screenshots and verify 3D avatars/world, asset changes, responsiveness, performance, fallback and release readiness. Use before reporting any graphical work complete."
---

# Visual quality assurance
Read `aal-you-ready/tools/visual/SKILLS_WORKFLOW.md` (scorecard/quality gate), `VISUAL_PIPELINE.md`, current lab and branch handoff.

## Evidence sequence
1. Verify current branch SHA, clean file scope, URLs, actual asset provenance and render method. Check pinned Babylon runtime and independently reproducing the lab. Browser tests on a locally served or authorized isolated preview only; never production rooms.
2. Capture actual Babylon WebGL screenshots in overview, street and close camera for vacant, bar, club, equipment 0/1/2/3, avatar select and walking. Use desktop and portrait dimensions, high and low tier. The Blender preview is useful but not equivalent to browser runtime; concepts not proof.
3. Inspect screenshots, not just console output. Apply all scorecard criteria: composition, silhouette/geometry, texture scale, lighting/color, identity/readability, stage state, clipping, HUD/touch. Fix representative defects then recapture. Distinguish measured automatic tests from subjective visual assessment; owner is final taste approver.
4. Validate asset loads (no silent fallback), toggles, same collider/anchor, camera, avatar clips, keyboard/touch, missing asset/WebGL failure, 2D identical state, viewport rotation/resizing. Run syntax, existing `node tools/test_club_rules.js`, feature tests and venue test as relevant. Record actual results.
5. Record device/model, OS/browser, quality mode, resolution, scene state, FPS/frame time over sustained 15-minute play, tris/draw calls and load bytes. Initial aim >=30 FPS weaker supported real phone and >=60 desktop; target not a claim. Browser emulation/headless/NullEngine are not real-phone measurements. Record exact unknowns, no invented data.
6. Store screenshots (synthetic identities only), report and exact commit/test commands. If one blocking criterion fails or actual browser unavailable, status = blocked/not verified, not pass. Continue independent work; do not scale visually unapproved design or merge/deploy.

## Release boundary
Actual isolated multi-client tests, backup/DB gate and final owner review are separate requirements. No production changes. Update HANDOFF with actual test evidence and residual issues. Freeze 2026-12-28 per existing release plan.
