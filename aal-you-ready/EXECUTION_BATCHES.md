# After Hour Takeover — large implementation batches

Owner direction: finish larger coherent packages in a single working assignment, avoid constant prompting. Each batch contains multiple existing work packages. Intermediate commits and tests are mandatory checkpoints, not user interruptions. Deadline: freeze 28 Dec 2026, event 31 Dec 2026. Preserve current production and Classic game.

| Batch | Scope | Owner / start | Final gate |
|---|---|---|---|
| A — Playable game core | WP02 + WP04 + part WP05/06: original board/economy, character progression & duels, responsive playable test lab, minigame contract, branding, simulations | Claude; start immediately without DB | Complete local game, deterministic tests, no network/production requirement |
| B — 3D + minigame content | WP03 + remaining WP05 + UI polish: 3D board, stages, camera/touch, asset reuse, 3 candidate minigames and existing activities, integration into Batch A contract | Separate branch after A API stable; can start isolated 3D/minigame experiments earlier if no file overlap | Same rules across 2D/3D, local integrated complete round, device checks |
| C — Backend + real multiplayer | WP01 completion and server-authoritative integration of A/B; schema reproducibility, security, transaction tests, two/4/8 clients and reconnect | Only after owner-controlled backup and approved isolated test DB; ChatGPT/owner owns infra logistics | Tested isolated backend and playable room; genuine network tests |
| D — Release hardening | WP06: full parties, balancing, mobile performance, fallback, private assets, onboarding/results, release candidate | After A/B/C gates | Two full games, no blockers, security review, deployment/rollback approved |

## Batch A — full playable vertical slice

Deliver as one end-to-end assignment (details in CLAUDE_NEXT_TASK.md and WORK_PACKAGES.md). Create a separate local lab, not a rewrite or a second framework. Start from existing repo release branch after syncing this change.

1. Product: new title After Hour Takeover everywhere in new lab, original visual theme dark nightlife/neon; no old subtitle; use synthetic profile portraits.
2. Core rule model: stable field IDs, suggested 40–64 field route selectable/validated (reuse canonical 64 if compatible; old 80 remains separate; never mix). Support 2–8 local participants, deterministic shuffle/dice, equal round cap, correct turn/rent/purchase/upgrade/end conditions. Sites can be owned by different players; each site stages plot → bar → club. Transparent fees, affordable early decisions, bankruptcy-free recovery/skip paths, deterministic tie break.
3. Economy: config-driven virtual prices, payouts and fees, integer nonnegative cash, atomic pure reducer, action IDs/revision; event log and serializable snapshots. Buyer checks server-shaped actions (local simulation only), no client override prices. Test purchase/decline/insufficient funds, all upgrades, visit fees, repeat actions, round wrap, finish. Proposed numbers are test fixtures not final rules; record rationale and simulate short/standard games.
4. Characters: one avatar each, synthetic balanced 300-point baseline across 5 normalized categories; levels 1–5, +6 allocatable per level and +8 cap per stat. XP participation + modest winner bonus, once per eligible event. Add unique bounded magic/deficit effect engine. UI supports upgrades and current card display. Distinguish original raw stats vs normalized combat stats, no mandatory deck collection.
5. Battle: short 1v1, best-of-three distinct categories, deterministic dice/effects, bounded tie rule, timeout model, one result/reward + XP per battle, no repeat same-opponent farming in board round. Design provisional formula, test >=10k simulated duels per synthetic matchup; report equal-level target ~45–55%, level advantage bounded; identify any deviations and adjust or document instead of claiming proven fairness.
6. Minigame adapter: common lifecycle and result ID, validates game/participant, returns rank or score, applies reward once, handles cancel/timeout. Include one genuinely interactive lightweight local minigame/test harness (e.g. original simple timing/reaction challenge with no third-party art) to exercise adapter. Preserve existing Activity and SLF in their legacy entry; B integrates into new loop. Do not invent claims about imported minigames.
7. Lab UI: new separate page (suggest `aal-you-ready/play/labs/takeover-lab.html`) and modules; board view, active player, dice, cash, ownership, buy/decline, upgrades, mini/battle actions, XP, game end. User can play a full local hot-seat/mock game. New branding title. Accessible keyboard/touch controls, reload via local snapshot with explicit reset. No remote API key, production room or live DB writes. Label “local test” internally/UI where needed.
8. Tests: existing 8 baseline tests plus new pure rule unit tests, reproducible simulation script, invalid inputs, stale/duplicate actions, same session restart/rejoin serialization, adapter disposal and full game finish for 2/4/8 virtual clients. Browser smoke if available; otherwise explicit limitation not a pass. A documented test command verifies the new modules. Record exact result and known gaps.

Gate A: a reviewer can run lab offline with synthetic cards, finish from setup to a winner, buy/build/pay/duel/level, see results, and restore state. Unit/simulation tests pass. No production mutations. Request review of one coherent branch/PR after all runnable subtasks, not individual micro-approvals.

## Batch B — game world and variety

- Selectively import existing own circuit and GLB assets. Match A field identifiers; use Babylon 7.54.3, try CharacterController and NippleJS pinned versions in isolated lab; if not compatible use minimal fallback. 3D site/bar/club stages, camera follow and overview, touch/keyboard, quality setting, visible ownership, correct scene dispose. 2D uses same authoritative state; free interior exploration optional. Reuse models legally.
- Integrate at least three distinct polished local minigames if quality allows: Tap Race and Air Hockey candidates plus drawing/estimates or Light Trails. Validate each pinned source and license before copying. Use shared adapter, preserve Activity and SLF in new loop once verified, timeout, cancellation, score/rank, replay protection. If dependency problematic, replace with original tested module not unverified imports. Avoid new framework.
- Integrate into lab via A contract, new title, responsive HUD, original sound/graphics only. Actual iOS/Android and GLB performance checks where devices exist. Commit tests + source notices.
Gate B: real playback, game flow regained after every minigame, same field + cash/ownership state 3D/2D, no WebGL fatal block.

## Batch C — server integration and WP01 closure

- Secure backup of existing production outside Git (verify restore test; no public secrets/dumps), consent for isolated test DB. Reconstruct baseline using authorized schema-only export; no personal production rows in test. Review 26-live/3-repo migration gap, record reproducible migration baseline. Review public RPC membership/access, especially legacy purchase/ownership functions and helper grants; no sensitive finding text in public logs.
- Test current Build 9.2 with two isolated clients. PR #12 9.3 review and decide targeted compatible integration or defer; no blanket merge. Build new isolated schema/RPC for board, inventory, XP, match state, result rewards. Ownership/phase funds checks, token/auth membership before mutation, row locks, action idempotency, exact server prices, snapshots with revision, least privilege and RLS; ensure no full secret hand leakage. Use mock adapter contract from A; client never controls authoritative cash/dice/XP. Minigame score validation as feasible, disclose trust limitations.
- Integrate frontend, real 2/4/8 clients, simultaneous and duplicate actions, invalid tokens, disconnect/reconnect, resume, timeout, persistent progress, end result; read-only production except explicitly approved maintenance. Run security checks/DB restore test before staging. Test on private isolated data.
Gate C: reproducible isolated environment plus multi-client evidence, no unauthorized writes, no open critical vulnerabilities; WP01 marked complete only after backup and join/start/roll/reload.

## Batch D — polish and release

- Two full party runs, true phones where available, performance measurements, rules clarity, avoid runaway economy and unfair character combos. Test network/fallback; include private actual card art only through authorized access-controlled mechanism, never public repo/static hosting without approval. Approve defaults and freeze reward config; no late features.
- Confirm new product branding in title, menu, results, instructions and test release, preserve legacy URLs and Classic fallback. Validate deploy, rollback, migration plan, backups, exact version; request explicit approval to ship. Freeze Dec 28; Dec 29–30 only blockers. No claim of release with missing gates.

## Coordination
Claude owns A unless updated. ChatGPT/owner manages backup/test DB decision and integration review; parallel B lab only if file claims do not overlap. No forced branch moves, do not overwrite peer work. One batch may have several scoped commits, one final handoff.
