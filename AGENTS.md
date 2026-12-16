# Shared coding-agent instructions — AFTERHOURS

These instructions apply to the AFTERHOURS Silvester project (`aal-you-ready/`, relevant `tools/` and `supabase/` files). Other projects are out of scope.

## Start every session
1. Inspect `git status --short --branch`, current worktree and remote release head. Do not change or stash someone else's work.
2. Read `aal-you-ready/HANDOFF.md`, `EXECUTION_BATCHES.md`, `CLAUDE_NEXT_TASK.md`, `WORK_PACKAGES.md` and `SILVESTER_RELEASE.md`. The current handoff and batch assignment win over historical status.
3. Pick one large execution batch (it can span multiple numbered WPs) and update the handoff claim via a small commit/PR, coordinate with the other agent. Execute the full batch continuously until its gate or genuine blocker; do not request approval for routine work choices. Do not work on overlapping files; separate worktree/branch per worker, no shared uncommitted changes. Branch from latest `feature/silvester-release`, e.g. `feature/ayr-wp02-economy`.
4. Before integration, rebase or merge the current release head without overwriting peer work; review diff and test. Normal fast-forward or reviewed PR only. No force pushes, main merge, release deployment or production DB mutations without explicit owner approval.

## Engineering
- Approved final public title: **AFTERHOURS**. Claim: **OWN THE NIGHT.** Remove the old name and subtitle in new game UI, titles, instructions and results; retain legacy technical identifiers, classic fallback and production routing unchanged. No replacement artwork or final logo commissioned yet.
- Current app entry: `aal-you-ready/play/index.html`; Babylon.js 7.54.3. Keep existing HTML/JS runtime, do not introduce React/Vite/another engine merely to use an external repo.
- Authoritative backend (Supabase) owns room, current player, action, ownership, cash, XP, duel result. Client renders snapshots. Validate membership, phase, ownership, server price, funds and replay-safe action IDs; atomic state changes; RLS and least privileges. Never publish credentials or tokens.
- Existing SQL migration history and repo SQL are not necessarily identical. Inspect live read-only; snapshot/backup and separate test DB required before schema changes. Production restore is already performed. PR #12 SQL modifies function text and requires exact matching definitions; never blindly apply.
- Preserve classic mode and old game assets. Build original property game, not a recreation of another title; no external art without license proof.
- Use `aal-you-ready/SOURCES.lock.json` as source inventory; `node tools/ayr-reference.mjs --list` lists pins, `--fetch <id>` obtains a detached, ignored reference checkout, **not an installation**. Only copy necessary licensed modules after verification and document exact license/NOTICE/commit in `THIRD_PARTY_NOTICES.md`.
- Public repo: no photographs, personal card data, private manifest, room tokens, DB dumps, .env files, or credentials. See private assets guide. Do not upload personal imagery to public Cloudflare assets.
- Minimum tests: `node tools/test_club_rules.js`, syntax checks of changed JavaScript, feature unit tests, real isolated multiplayer integration where applicable; note untested WebGL/iOS/Android explicitly. Never claim green tests not run.
- Each change: small scoped commit, describe acceptance criteria, add tests, update HANDOFF with head, actual result, open blocker, next file/action; no fabricated completion. Don't disable failing tests to pass.

## Release gates
Target freeze 2026-12-28, party 2026-12-31. Prioritize a correct playable loop over advanced visuals. If no staging backup or actual device access, stop production work with explicit blocker; local work may proceed. Ask owner before new paid resources or privacy changes.
