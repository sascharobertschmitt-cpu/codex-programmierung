# Shared handoff — 17 December 2026 (updated 16 Dec 2026 container date, Claude Code session)

**Release branch:** `feature/silvester-release`  
**Production:** Cloudflare (leave unchanged); GitHub main build 9.2, commit `9a4e67440076a9f1abc9f1313c82a8d8c26e37ae`.  
**Active work package:** WP01 foundation. No agent currently claims an implementation file. Owner has approved setup and collaboration.

## Verified baseline
- Release branch created from main, historical checkpoint commit `6aaa67ddf5bd2b139c34da67b8f8f52545fcefc3`.
- Supabase project “Aal You Ready Multiplayer” restored; latest status ACTIVE_HEALTHY (17 Dec). Public table list and migration history accessible. Exact read-only counts prove existing rooms, members, tasks, event texts and cards are nonempty; do NOT assume empty database based on approximate table metadata.
- Database lacks `party_rooms.board_layout` and `party_tasks.seconds`; 9.3 migration not applied. Latest listed migration: `20261121195145 task_catalog_v92`.
- PR #12 remains open, build 9.3 commit `df63587483466912827342d67d0ecb169fe9c309`; changes entry HTML and one migration. Syntax passed; migration has string-pattern patches requiring source compatibility.
- Existing 64-field club rule test passed 8/8; HTML inline-script syntax baseline and PR #12 passed. No restored-backend multiplayer test, production backup/export, 3D device test or new-system test yet.
- Existing 80-field Circuit source and GLB asset branch are pinned in SOURCES.lock.json. Do not merge old entry HTML wholesale.
- Current repo public; original avatar cards have not been committed. Use synthetic placeholders until private asset delivery is approved.
- No external code installed or merged; main and live deployment unchanged.

## Next actions (in order)
1. Obtain/verify a backup of current production schema and data through a secure owner-controlled path; do not write dumps into Git. Read-only inspect RPC definitions, exact schema, security issues and migration history. Prepare isolated test DB without paid resources unless approved.
2. Reproduce current build in local/staging, verify two clients joining, starting, rolling and reconnecting. Record evidence.
3. Review PR #12 against current DB and adapt SQL on isolated DB (or defer 9.3 if compatibility delays game). Do not apply to production now.
4. Proceed with WP02 after gate, or implement pure rules & tests offline while blocked. Coordinate a separate branch/file claim first.

## Session log format
- Date / agent / branch / HEAD (before changes).
- Claimed WP / files; acceptance criteria.
- Commits and tested commands/results; actual integration vs reference only.
- Blockers / decisions requiring owner; next action; release claim.


## Session log — Claude Code, WP01 review
- Date: 2026-12-16 (container clock) / agent: Claude Code / branch: `claude/adoring-bell-q4fr9i`, created from `origin/feature/silvester-release` @ `3e4f09b` (pushed to this session branch only; not to `feature/silvester-release`, not main).
- Claimed WP: WP01 (docs/inspection only; no game files changed).
- Read-only Supabase checks (project `rlmuglsqeyeniutlmvbw`, no writes, no migrations):
  - Status ACTIVE_HEALTHY, Postgres 17.11, no Supabase dev branches exist.
  - Exact counts: party_rooms 168, party_members 426, party_tasks 433, party_event_texts 56, party_cards 32; game_rooms 0, game_players 0. Table-list metadata `rows: 0` is wrong; ignore it.
  - `party_rooms.board_layout` and `party_tasks.seconds` absent -> 9.3 migration (PR #12) not applied. 26 live migrations, latest `20261121195145 task_catalog_v92`.
  - Repo `supabase/migrations` holds only 3 files (bots_solo, task_catalog_events_rematch_avatar, task_catalog_v92) vs 26 live: the base schema is NOT reproducible from the repo.
  - Security advisors: 8 tables RLS on without policies (intended: access only via RPC); 18 SECURITY DEFINER `party_*` RPCs executable by anon/authenticated (token-based design, expected, but review for WP02). `party_circuit_star(p_room, p_member, p_buy)` takes room and member UUIDs without a token parameter -> check authorization in its definition (WP02 hardening candidate). Helper functions (`party_round_end`, `party_points_to_coins`, `party_member_default_hat`, `party_pick_*`) look like trigger/internal functions exposed via RPC; consider revoking EXECUTE after tests.
- Tests run: `node tools/test_club_rules.js` -> 8/8 passed. Not run: PR #12 syntax re-check, browser smoke, any multiplayer test.
- Blockers (owner/environment):
  1. No secure production backup yet. Needs owner-controlled export (Supabase dashboard backup or `pg_dump` with owner credentials, stored outside Git).
  2. No isolated test DB: this container has no Docker daemon, no local Postgres, and the repo lacks the base schema. Path forward: with owner approval, create a free-tier/separate test project or local Postgres and rebuild schema from a read-only schema export of live (functions/tables, no data).
  3. Two-client smoke test therefore NOT done; must not be run against production (it would create rooms).
- Next actions: (a) owner provides backup + test DB approval; (b) export live schema (read-only) into an ignored local file and load into the test DB; (c) run two-client join/start/roll/reload with `tools/browser_smoke.mjs`-style Playwright script; (d) review PR #12 migration against exported definitions; (e) meanwhile start WP02 pure rules (`play/js/board-rules.js`, `economy.js`) with unit tests on a separate branch `feature/ayr-wp02-economy` after claiming it here.
- Release claim: none. WP01 gate NOT met.
