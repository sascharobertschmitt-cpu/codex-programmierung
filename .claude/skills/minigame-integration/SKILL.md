---
name: minigame-integration
description: "Research, adapt, build and test short party minigames from the pinned repositories; connect minigame lifecycle, results and rewards with AFTERHOURS multiplayer and board."
---

# Minigame integration
Read WP05, Batch A/B contracts, `SOURCES.lock.json` and notices. Existing Activity & SLF are P0 preservation; new minigames should enhance the party and not block board completion.

## Candidate order
1. `tap-race` (short reaction), `air-hockey` (competitive skill).
2. `drawing` or `estimates` (group play).
3. `light-trails` or `imposter` as reserve; `party-lab` as architecture reference.
Each is a pinned candidate, not installed or proven. Inspect license and actual repo code before selection. Use the existing reference checkout command from AGENTS.md. Copy only necessary permitted logic, document SHA, license, attribution and modifications; original visual themes/assets; no unrelated backend or framework.

## Adapter
- Implement shared lifecycle: init, start, snapshot, submit, timeout/cancel and dispose. Unique match ID, participant IDs, deadline, deterministic/result validation, typed result (score/rank), error/fallback.
- Board hands off input/phase and regains control after exactly one result, timeout or cancellation. Only valid current match/participants can submit; stale/duplicate events ignored, host/server determines or validates outcome and permits reward once. Do not trust client-supplied cash. Explicitly document score-cheat limits.
- Short readable rules, countdown, touch first and keyboard as feasible, responsive phone/TV layout, meaningful feedback, sound optional/mute. Do not reuse copyrighted songs or graphics.
- Prefer one genuinely polished minigame over several broken clones. Start standalone; integrate only after adapter/lifecycle passes. If dependency unsuitable, build a small original implementation rather than embedding unverified code.

## Test matrix
Normal completion, tie, timeout, cancel, reload/rejoin, late/stale submission, duplicate reward, participant mismatch, orientation/resize, listener/timer disposal, repeated matches and return to board. Test local and actual isolated room separately. Commit runnable demos, instructions, result test, license audit and measured/screenshot evidence. No production rooms or migrations.
