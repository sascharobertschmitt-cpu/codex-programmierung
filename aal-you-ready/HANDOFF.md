# AFTERHOURS — shared handoff (17 December 2026)

**Approved final title:** AFTERHOURS. **Claim:** OWN THE NIGHT. (no former name or subtitle in new player-facing UI). Keep legacy repo/folder names, Supabase project name, live URL and old fallback technically unchanged.
**Release branch:** `feature/silvester-release`. **Main:** build 9.2, commit `9a4e67440076a9f1abc9f1313c82a8d8c26e37ae`. Cloudflare production unchanged.
**Current assignment:** Claude should take Batch A, the complete offline gameplay vertical slice, on `feature/ayr-batch-a` (or its existing session branch from updated release). ChatGPT/owner handles WP01 backup/isolation logistics. Do not wait for database approval to finish independent local features.

## Verified baseline / previous sessions
- Release baseline commit `6aaa67ddf5bd2b139c34da67b8f8f52545fcefc3` and joint instructions commit `3e4f09bfd065e89c2fd1aeabe76110bb56d81790`.
- Supabase production project ACTIVE_HEALTHY, existing data confirmed by exact read-only counts (not empty; metadata row estimates inaccurate). No data or schema written. Missing 9.3 layout/time columns, migration not applied. Latest listed live migration `20261121195145 task_catalog_v92`.
- Claude inspected LIVE read-only in a dedicated session branch `claude/adoring-bell-q4fr9i`, commit `47ede283f04c174f10dedb8750981580d67f1930`. Diff verified: HANDOFF.md only, no game code. Relevant findings incorporated here; no production merge. Existing private operational/security specifics should be reviewed through authorized tools rather than copied into new public files.
- Repo migration inventory has 3 files versus 26 live migrations; current base schema cannot be reconstructed from checked-in migrations alone. Restore/schema export and secure owner backup required. RPC security findings require review before release; token ownership and helper execution grants must be tested on isolated DB. Do not treat RLS enabled as sufficient.
- PR #12 build 9.3 (`df63587483466912827342d67d0ecb169fe9c309`) remains open; one entry HTML and one SQL migration. Syntax passed; string-pattern function patch requires matching definitions. Do not blindly apply or adopt 9.3 as mandatory if it puts new release at risk.
- Existing rule tests 8/8 pass; no browser, real device, current multiplayer smoke or production backup verified. WP01 remains OPEN.
- 24 pinned references in SOURCES.lock.json; no new dependencies integrated. Existing 80-field circuit and own GLBs must be selectively reused.
- Personal original avatar portraits and profile data have not been committed: repo is public. Use synthetic stand-ins, then owner-approved private delivery.

## Visual source update
- User explicitly requested premium 3D avatars and world. Added VISUAL_PIPELINE.md and six pinned visual tooling/asset-source candidates. Batch B now requires a visual-quality lab before scaling; no imported assets or tested generator yet. Keep Batch A independent and mobile performance measurable.

## Current gates / decisions
1. WP01: secure production backup outside Git. Separate test DB consent/possible cost unresolved; no new paid resources, new project, production room creation, SQL writes or migrations authorized. Current Claude environment has no Docker/Postgres; check owner-managed machine or approved hosted test environment. Export schema only via authorized owner-controlled route, test restoration; do not copy existing personal data into test.
2. Batch A is authorized as offline development and isolated lab (current task in CLAUDE_NEXT_TASK.md). If backend unavailable, implement all pure rules, UI, local mock adapter, tests, and draft schema contract (not applied) without waiting. Claim branch/files before work, avoid concurrent overlap, commit intermediate milestones.
3. Before any release integration, review diff and tests and obtain approved staging/backup. Future batches in EXECUTION_BATCHES.md. No production deployment until owner approval and verified end-to-end.
4. Final title and claim apply to the new title screen; title applies to all new screens, docs and narrative. Existing live branding intentionally unchanged until deployment. Final pricing, duration, combat balance are testable provisional assumptions; record decisions, don't ask for every parameter.

## Session log format
Date / agent / branch / starting SHA; claimed batch and files; commits; actual commands/test evidence; local vs staging vs production; blockers/decisions; next specific action; readiness (not claimed until proven).

## Branch-specific update — premium venue pilot and Claude skills (17 December 2026)
- Base branch `feature/ayr-premium-venues`, pilot commit `935a07ae4b83577705c229dd9f517b35edeefa31`: two authored GLBs, isolated new asset lab, Blender build/provenance and real NullEngine import/stage tests. Actual WebGL/mobile visual gate is still OPEN. Read `aal-you-ready/tools/visual/README.md`. The independent Batch A assignment above still applies to its own branch; on this visual branch use the pilot work package instead.
- Added eight scoped Claude Code skills in `.claude/skills/`, root CLAUDE.md skill selection instructions and `aal-you-ready/tools/visual/SKILLS_WORKFLOW.md` with scorecard, evidence and branch-specific procedure. No new runtime dependencies or permissions. Current change is documentation only; no new gameplay, render, browser or device tests performed for this change. Next action: open actual asset lab, perform WebGL quality audit then implement the visual package with matching skills. No release merge, private input publication, paid resource or production writes.
