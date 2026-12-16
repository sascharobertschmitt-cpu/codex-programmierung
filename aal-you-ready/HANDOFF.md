# AFTERHOURS — shared handoff (17 December 2026)

**Approved final title:** AFTERHOURS. **Claim:** OWN THE NIGHT. (no former name or subtitle in new player-facing UI). Keep legacy repo/folder names, Supabase project name, live URL and old fallback technically unchanged.
**Release branch:** `feature/silvester-release`. **Main:** build 9.2, commit `9a4e67440076a9f1abc9f1313c82a8d8c26e37ae`. Cloudflare production unchanged.
**Current assignment:** Batch A (offline gameplay vertical slice) is **implemented and locally tested on session branch `claude/confident-keller-vhedpj`** (see Batch A session log below); awaiting review. Next: Batch B (3D + minigame content) on top of the Batch A API; Batch C needs WP01 (backup + isolated test DB). ChatGPT/owner handles WP01 backup/isolation logistics. Do not wait for database approval to finish independent local features.

## Verified baseline / previous sessions
- Release baseline commit `6aaa67ddf5bd2b139c34da67b8f8f52545fcefc3` and joint instructions commit `3e4f09bfd065e89c2fd1aeabe76110bb56d81790`.
- Supabase production project ACTIVE_HEALTHY, existing data confirmed by exact read-only counts (not empty; metadata row estimates inaccurate). No data or schema written. Missing 9.3 layout/time columns, migration not applied. Latest listed live migration `20261121195145 task_catalog_v92`.
- Claude inspected LIVE read-only in a dedicated session branch `claude/adoring-bell-q4fr9i`, commit `47ede283f04c174f10dedb8750981580d67f1930`. Diff verified: HANDOFF.md only, no game code. Relevant findings incorporated here; no production merge. Existing private operational/security specifics should be reviewed through authorized tools rather than copied into new public files.
- Repo migration inventory has 3 files versus 26 live migrations; current base schema cannot be reconstructed from checked-in migrations alone. Restore/schema export and secure owner backup required. RPC security findings require review before release; token ownership and helper execution grants must be tested on isolated DB. Do not treat RLS enabled as sufficient.
- PR #12 build 9.3 (`df63587483466912827342d67d0ecb169fe9c309`) remains open; one entry HTML and one SQL migration. Syntax passed; string-pattern function patch requires matching definitions. Do not blindly apply or adopt 9.3 as mandatory if it puts new release at risk.
- Existing rule tests 8/8 pass; no browser, real device, current multiplayer smoke or production backup verified. WP01 remains OPEN.
- 18 pinned references in SOURCES.lock.json; no new dependencies integrated. Existing 80-field circuit and own GLBs must be selectively reused.
- Personal original avatar portraits and profile data have not been committed: repo is public. Use synthetic stand-ins, then owner-approved private delivery.

## Current gates / decisions
1. WP01: secure production backup outside Git. Separate test DB consent/possible cost unresolved; no new paid resources, new project, production room creation, SQL writes or migrations authorized. Current Claude environment has no Docker/Postgres; check owner-managed machine or approved hosted test environment. Export schema only via authorized owner-controlled route, test restoration; do not copy existing personal data into test.
2. Batch A is authorized as offline development and isolated lab (current task in CLAUDE_NEXT_TASK.md). If backend unavailable, implement all pure rules, UI, local mock adapter, tests, and draft schema contract (not applied) without waiting. Claim branch/files before work, avoid concurrent overlap, commit intermediate milestones.
3. Before any release integration, review diff and tests and obtain approved staging/backup. Future batches in EXECUTION_BATCHES.md. No production deployment until owner approval and verified end-to-end.
4. Final title and claim apply to the new title screen; title applies to all new screens, docs and narrative. Existing live branding intentionally unchanged until deployment. Final pricing, duration, combat balance are testable provisional assumptions; record decisions, don't ask for every parameter.

## Session log format
Date / agent / branch / starting SHA; claimed batch and files; commits; actual commands/test evidence; local vs staging vs production; blockers/decisions; next specific action; readiness (not claimed until proven).

## Session log — Batch A (Claude, 16 Dec 2026 session clock)
- **Branch / start:** `claude/confident-keller-vhedpj`, from `feature/silvester-release` (`ab226b1`, then merged `787328b` AFTERHOURS branding). Pushed to origin on that branch only; **not merged** into release or main.
- **Claimed files (all new, no overlap with production entry):** `aal-you-ready/play/js/{rng,board-rules,economy,characters,battle,minigame-adapter,game-state,bots}.js`, `aal-you-ready/play/labs/{takeover-lab.html,takeover-lab.js,BATCH_A_NOTES.md,SERVER_CONTRACT_DRAFT.md,SIMULATION_REPORT.md}`, `tools/{test_takeover.js,test_takeover_browser.mjs,simulate_takeover.js,test_all.sh}`. Existing files only changed by the branding merge. `play/index.html`, Classic, Supabase, Cloudflare untouched.
- **Delivered:** 40-field board `ayt-40` (stable ids f00–f39); pure reducer with action ids, revisions, replay safety, forbidden client values, timeout path for every phase; plot→bar→club economy with fees, no debt (grace), equal turns, deterministic winner/tie-break; 8 synthetic avatars (300-point budget, raw vs normalized), levels 1–5 (+6/level, +8/stat cap), XP once per event; best-of-three duel engine with bounded magic/deficit; minigame adapter + original reaction game; hot-seat lab UI with bots, snapshot restore (explicit reset), keyboard/touch; server contract draft (not applied).
- **Commands and actual results (this session):**
  - `bash tools/test_all.sh` → club rules 8/8, `node tools/test_takeover.js` 38/38, browser `node tools/test_takeover_browser.mjs` 11/11.
  - `node tools/simulate_takeover.js --games 400 --duels 10000 --md aal-you-ready/play/labs/SIMULATION_REPORT.md` → report committed.
  - Bug found by tests and fixed: profile normalization produced 195 instead of 300 points for extreme raw values.
- **Honest limits:** Equal-level duel win rates 45.8–55.4 % (target 45–55 %; 0.4 pt over for kuro/bruno), not proof of fairness. 8-player games saturate (≈98 % sites sold). Seat compensation is a measured heuristic (2-player seat 1 still 52–54 %). Browser test = headless Chromium software rendering only; no real iOS/Android, no WebGL (lab is 2D HTML). No two-client or network test (Batch C). 45–75 min target untested. All numbers provisional.
- **Local vs staging vs production:** local only. No SQL, no migration, no room creation, no paid resources, no deployment.
- **WP01 / blockers:** still open (owner/ChatGPT: backup, isolated test DB). Not needed for Batch A.
- **Next action:** review the branch; then Batch B (3D board using ids f00–f39, more minigames through `TakeoverMinigame` contract) and Batch C once WP01 is done.
- **Readiness:** Gate A reached locally (setup → winner, buy/build/pay/duel/level, restore state, tests). Release readiness NOT claimed.
