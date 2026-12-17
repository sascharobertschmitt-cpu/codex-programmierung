# AFTERHOURS — skill workflow and visual gate

These are project instructions for Claude Code and other coding agents, not an installed graphics toolchain. All eight skills are under the repository root `.claude/skills/`, scoped to AFTERHOURS. Read the files explicitly if automatic skill discovery is unavailable in the app. Existing AGENTS rules and the assigned batch remain controlling. No special permissions, plugins, credentials or paid services are enabled.

| Task | Skills (slash commands in Claude Code where supported) |
| --- | --- |
| Scene, look, UI, world | /afterhours-art-direction, /3d-world-design, /3d-asset-pipeline, /babylonjs-development, /visual-quality-assurance |
| Avatars | /afterhours-art-direction, /3d-character-design, /3d-asset-pipeline, /babylonjs-development, /visual-quality-assurance |
| Board/cash/card duels | /game-design-balancing |
| Minigames | /minigame-integration, /game-design-balancing, /visual-quality-assurance |

## Start on the premium venue branch
1. Inspect status and current SHA. Read root CLAUDE.md/AGENTS.md plus HANDOFF; claim the visual scope on this branch or app-created child branch based on it. Do not mix with the independent Batch A branch, which retains its own assignment.
2. Read `aal-you-ready/tools/visual/README.md`, `VISUAL_PIPELINE.md`, source lock and relevant skills. The existing actual GLBs and screenshot recipe are the baseline. Verify exact code before changing.
3. Execute the full visual pilot work package without asking routine questions. Run the existing lab first, capture genuine screenshot evidence, improve one block, then only scale if gate passes. If a necessary tool is unavailable, complete independent tasks and mark visual gate blocked. Do not replace real assets with placeholder primitives or claim visual acceptance from code inspection.
4. Commit reviewable checkpoints, update HANDOFF and give one final report with actual tests, screenshots and known blockers. Do not merge release, deploy, publish private likenesses or change production DB.

## Visual review scorecard
Score each category 0 (unacceptable/missing), 1 (functional but weak), 2 (strong, review-ready). Evaluate actual browser screenshot plus movement, not concept art. Target at least 14/16, no zero, and every mandatory technical gate passed before scaling; this is a provisional review threshold, not owner approval. If any row scores 0, correct it even if total is high.

| Check | 2-point criterion |
| --- | --- |
| World composition | Recognizable original industrial nightlife district with purposeful silhouettes and coherent streets |
| Architecture | Believable proportions, depth, details, distinct bar and club with clear entrances; no final block placeholders |
| Materials | Appropriate PBR textures and scale, masonry/metal/concrete readable in scene lighting |
| Lighting | Deliberate shadows, warm windows, controlled neon and depth; no uniformly dark/saturated wash |
| Character identity | Distinct readable avatar silhouette, clean animation/grounding, visual consistency with environment |
| Game readability | Owner, field, move route and plot/bar/club/equipment stages unmistakable |
| Quality and fit | No obvious clipping, floating mesh, intersections, misaligned props, unintended asset fallback |
| Interface | Responsive portrait/desktop HUD with readable text, controls and touch, no overlap |

Mandatory technical gates: real Babylon WebGL screenshots in overview/street/close (not Blender or mock); real stage/anchor and fallback tests; device/runtime evidence recorded separately; no failing critical tests; no unauthorized assets. For release also require real mobile tests, 15-minute performance and isolated multiplayer, WP01 backup gate and owner approval. If owner approval or device access is pending, explicitly report that. Never treat a numerical score as owner approval.

## Evidence report (copy structure into HANDOFF)
- Date, branch, starting and ending SHA, files claimed, skill names used.
- Changed assets/geometry/provenance; build commands, exact source references; screenshot paths and capture mode.
- Scorecard with reasons and defects per category; before/after screenshots in same viewpoint.
- Test commands, passed/failed counts; scene tier, device/browser/resolution, loaded bytes, active meshes/tris/draw calls, FPS/frame time over time; label headless and simulated separately.
- What is not verified, remaining blockers, next exact actions, provisional decisions. No claim of production readiness until independent release gates pass.
