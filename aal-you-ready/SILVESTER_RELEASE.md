# AFTERHOURS — Silvester 2026

**OWN THE NIGHT.**

Previously titled AAL YOU READY?; historical technical paths unchanged. Current handoff and execution batches supersede earlier checkpoint status.

Release target: 31 December 2026. Target freeze: 28 December.
Work on `feature/silvester-release`. Keep main and production deployment unchanged until acceptance.

## Scope and priorities

- P0: recover and verify multiplayer; one authoritative game state per room, reconnect, consistent turn order.
- P0: original property-based party board: purchase sites, build bar, upgrade to club, collect visit fees, finish after equal turns. Test economy before assigning final prices.
- P0: reuse existing Babylon 7 assets and board rendering; map every server field ID to one scene location. Provide a usable 2D fallback.
- P0: single personal character card per player, XP, bounded upgrades, character-specific strengths and weaknesses, short peer battles. Separate XP from cash. Simulate equal-level matchups and prevent repeat-duel farming. Final values are not yet approved.
- P1: preserve existing Activity and SLF; integrate a small selection of tested, licensed party minigames through a common result adapter.
- P1: free club exploration, further visual effects or larger game catalogue only if all P0 gates pass.

## Work packages

| WP | Status | Acceptance gate |
|---|---|---|
| 01 Foundation | In progress | Supabase healthy, schema inspected and backup obtained; two clients join, start, roll, refresh successfully on isolated test setup |
| 02 Board & economy | Pending | Valid purchase and fee settle once; no negative cash; correct ownership, build progression, endgame |
| 03 3D | Pending | Current state rendered correctly; iOS/Android test, 2D fallback |
| 04 Character battles | Pending | XP and levels persist, no duplicate rewards, simulated balance and actual peer matches |
| 05 Minigames | Pending | All existing games regressions checked; new modules time out safely and return score exactly once |
| 06 Final QA | Pending | Two complete parties, reconnect, 2/4/8 clients, verified staging and rollback |

## Foundation checkpoint — 17 December

- Release branch created from main commit `9a4e67440076a9f1abc9f1313c82a8d8c26e37ae` (build 9.2).
- Existing Supabase project restore accepted; status at the time of this checkpoint: COMING_UP. No migration or database writes performed by this work.
- Existing rule tests: 8/8 pass. Test source blob matched the release branch. Main index inline script syntax passes; source blob matched release branch.
- PR #12 (build 9.3) remains open, with two changed files: play/index.html and a SQL migration. Inline JS syntax passes; schema compatibility and end-to-end testing pending.
- No production merge or deployment requested.
- Next: wait for healthy project, inspect tables, migrations and issues, obtain backup before any schema change, verify baseline with isolated test clients. Do not apply 9.3 migration until compatible with current database and tested.

## Reference repositories

Use selected modules only, after runtime and license checks; do not copy existing game assets or full UI.

- 3D: ssatguru/BabylonJS-CharacterController v0.4.4, yoannmoinet/nipplejs v1.0.4, donmccurdy/glTF-Transform; Babylon 7 remains the runtime.
- Multiplayer architecture: arhamshah800/literature-game.
- Card logic reference: AAWA-byt/scientists-quartet (not its global state or card broadcasting), geordiedigital/TopTrumps, Bjwebb/top_trumps.
- Minigames: Hartwich/Open-Party-Lab and individual candidate repositories tap-race, air-hockey, light-trails, zeichnen-und-erraten, schaetzorama, imposter. Select and test a small catalogue, document code and asset licenses in third-party notices.

No external code has been integrated by this checkpoint.
