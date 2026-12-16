# Shared handoff — 17 December 2026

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
