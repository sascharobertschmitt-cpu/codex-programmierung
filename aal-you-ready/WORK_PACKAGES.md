# AFTERHOURS — detailed implementation specification

Use EXECUTION_BATCHES.md for larger deliveries. The WP numbers are acceptance gates, not separate chat turns. Local/offline work may run ahead of WP01; never interpret that as production readiness.

Branding: **AFTERHOURS** / **OWN THE NIGHT.** (exact spelling; claim is not a subtitle).

Product direction: original 3D nightlife property party game, 2–8 local party participants via phones, own personal character card per participant, bars → clubs, interactive minigames. Use existing Classic mode as fallback. Target 45–75 minutes is proposed, not tested. Freeze Dec 28.

## WP01 — foundation (P0)
State: blocked on secure owner backup and isolated server test. Read-only review completed. See HANDOFF.
- Read-only live schema/functions/issue review, secure backup, isolated test environment (no automatic paid branch), two-client smoke test. Keep production unchanged.
- Compare PR #12 with DB, test only on isolated instance. Verify WebGL fallback and browser build/version identity. Do not replace old entry entirely.
Gate: documented backup, two clients join/start/roll/reload; staging deployment separated from production; source/SQL compatibility documented.

## WP02 — board / economy (P0)
- Pure state machine first; stable field IDs and canonical route (64 or 80 only after compatibility decision), fixed equal number of turns.
- Suggested fields: start, property, activity, SLF, event, skill/minigame, battle. Property owners buy unowned sites, upgrade site → bar → club. Visit fees depend on tier; optional equipment upgrades with club value. Multiple properties per player. Existing Classic separate.
- Provisional prices in virtual currency, balance before locking, no real payments. Explicit opt-in buy; decline is allowed, no debt by default; insufficient funds must not deadlock turns. Suggested win condition: highest net asset value after equal turns; tie break by cash/XP only after owner review.
- Server authorizes all mutations; action UUID/idempotency and expected version, row locks/transaction, deterministic result event. No duplicate cash, negative balances or user-supplied prices; rejoin snapshots and no stale state overwrite.
- Suggested modules `play/js/board-rules.js`, `economy.js`, `game-state.js`, plus migrations after gate. In Batch A, start these as standalone local modules and build a test lab rather than touching the existing production entry. Keep pure functions unit-testable before wiring. Do not implement irreversible rules without specifying.
Gate: automated tests for buy/decline, upgrades, ownership, rent, insufficient money, replay, round wrap, deterministic winner; complete two-client game later.

## WP03 — 3D (P0)
- Required art direction and rig/scene pipeline: [VISUAL_PIPELINE.md](VISUAL_PIPELINE.md).
- Babylon 7.54.3; selective circuit scene and asset branch import. Isolated lab first. Root collision mesh adapter for avatar TransformNode; CharacterController v0.4.4 and NippleJS v1.0.4 only if compatible. No bundled conflicting Babylon runtime.
- Automatic board movement from server field IDs; camera overview and follow. Existing own GLBs. Visible site/bar/club stages; own club interior optional if stable. No free building editor. 2D board same state.
Gate: scene field positions align with server; model load failure fallback, no stuck controls, real iPhone Safari / Android Chrome checks, 15-minute performance test.

## WP04 — personal avatar & battles (P0)
- One persistent character per player in a party, not a random card deck. Use private supplied art via approved delivery; preserve names/styles on device after access confirmed. Synthetic data committed only.
- Five common mechanically normalized attributes on 0–100 scale: themed resistance, clarity (inverse confusion), stamina, cognition, shield. Start with balanced 300-point budget; individual profiles retain distinct strengths. Extra original attributes map to abilities rather than disadvantaging missing stats. All names are fictional game stats, not real-world claims.
- Proposal: levels 1–5, each level +6 allocatable points; per-stat upgrade cap +8; fixed-level max bonus +24. XP from participation and modest winner bonus, separate from cash, no XP farming through repeated same-opponent challenge within a board round. Final thresholds, XP values, stat assignment and effect mapping require balancing review.
- Battle 1v1; best of three unique categories sampled without replacement. Both roll server-side dice, compare normalized category score and capped special modifier. Magie and Defizit preserve unique flavor with bounded comparable expected impacts (no permanent penalties or knockout from a single effect); once per duel magic. Fixed deadline, reconnection, tie handling bounded, reward once. Choose a documented provisional formula and implement deterministic seeded simulator/test; do not wait for routine balancing approval. In the local simulator outcomes are not server-authoritative; future backend must validate/derive them.
- Balance target equal-level comparable skill roughly 45–55% win probability across pairings; test at least 10k simulated duels/pair and report with ties and skill assumptions. High levels have genuine but bounded advantage. Review dominant strategies and avoid snowball.
Gate: equal budgets, level cap, no negative or duplicate reward, deterministic replay, timeout, 10k simulation, test actual cards only after approved private assets, two-client duel.

## WP05 — minigames (P1; existing games preserved P0)
- Keep Activity & SLF; target first tap-race, air-hockey, one group game (drawing or estimates) subject to technical lab and actual suitability. Light Trails and Imposter reserve candidates.
- Pinned sources in lock; adapt game logic, not branded assets or a second framework. Each exposes init, start, snapshot, submit, timeout, dispose and typed result (matchId, score/rank); host server authorizes reward once, not trust client cash. Race/skill games need winner validation and bounded time.
Gate: standalone smoke tests then room test, timeout/reload recovery, no orphaned handlers, results synchronized.

## WP06 — acceptance / launch (P0)
- Two complete games, 2/4/8 clients (distinguish simulated from real), real devices, UI navigation, restart, duplicate actions, network interruption, correct rankings. Clear rules, accessible fallbacks.
- Release freeze Dec 28. Only blockers thereafter. Main/production promotion requires owner approval and rollback.
