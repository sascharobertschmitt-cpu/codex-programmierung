---
name: game-design-balancing
description: "Design and test original board turn economy, plot/bar/club purchases and equipment, personal avatar card duels, XP/levels, rewards, fairness and state-machine rules for AFTERHOURS."
---

# Game design and balancing
Follow `WORK_PACKAGES.md` WP02/WP04, `EXECUTION_BATCHES.md` and the current Batch A contract. Work independently of 3D visuals; don't recreate another game's branded board, exact ruleset or content.

## Economy
- 2–8 local players; canonical stable field IDs, equal number of turns, explicit buy/decline and plot -> bar -> club ownership. Virtual cash only; config-driven integer prices, visit fees, asset value and optional equipment. No required debt/default deadlock. Provisional winner by net assets after equal turns; tie rule documented.
- Use deterministic pure rules, action ID/idempotency and expected revision; validate player, phase, ownership, balance and price. Authoritative backend owns cash, XP, dice and results; mock is clearly local. Preserve Classic and existing rules.
- Simulate short/standard matches for 2/4/8 players with fixed seeds. Measure affordability, turn length, win concentration, comeback potential, runaway leaders, invalid/duplicate actions and termination.

## Personal cards and duels
- One persistent character/card per player, unique strengths and weaknesses. All attributes fictional; never infer or encourage real substance use from theme. Public data synthetic.
- WP04 provisional: five normalized 0–100 categories (resistance, clarity inverse confusion, stamina, cognition, shield), equal total 300; secondary raw attributes map to abilities without penalizing missing stats. Levels 1–5, +6 allocatable points per level, per-stat bonus cap +8 and total +24; XP participation plus modest winner bonus. Do not silently change approved/spec values; record experimental configs.
- 1v1 best-of-three distinct sampled categories, seeded server-side dice/effects, bounded unique magic/deficit and once-per-duel magic. Fixed deadline and bounded tie/reconnect policy. Reward exactly once; block repeated same-opponent XP farm in one board round. Compare mechanics in pinned `literature`, `scientists-quartet`, `geordie-toptrumps`, `bjwebb-toptrumps`; use only audited compatible code, original assets and a distinct game.
- Run at least 10k seeded duels per synthetic pairing at equal level and meaningful different levels; report win/loss/tie, confidence/assumptions, category effects, strategy and level advantage (provisional equal-level target 45–55%). Investigate dominant combinations, don't promise fairness from an average. Tune caps, not hidden rigging.

## Acceptance
Test buy, decline, insufficient funds, all upgrades, rent, duplicate/stale actions, round wrap, deterministic winner, XP/reward/caps, duel timeout and reconnect. Record provisional prices/formula and simulation results. No real money, production DB writes or public personal card content. Changes remain draft until isolated multiplayer tests and owner acceptance.
