# 052 · Light, sight and travel

## Context

In the short Woods expedition the player walks west into darkness and then lights the lamp. Classic required those actions in the opposite order. A different author might want a safe return along familiar paths, or spectacles that let one player see without lighting the room.

## Decision

Follow the [approved lifecycle](../architecture/execution-lifecycle.md). Separate illumination from personal sight. Use the same sight decision for the visible scene, route memory, visual targets and Game Master. Keep the underlying conditions private.

Replace the travel blockers in [051](051-classic-step-resolution.md) with the read-only `world.onMoveAttempt`. The first matching result decides this check. Ordinary restrictions still apply. Without the hook, keep the usual rule for unfamiliar dark routes. With it, authors decide the policy and can consider the destination with carried equipment.

Use `system.traveled` in `world.onStepResolved` for completed crossings. A refusal alone cannot use up a free crossing. A loop counts and an automatic move can change the player's position even after a refusal. A stage can state a single result directly. Keep `firstMatch` for ordered alternatives.

## Consequences and checks

Classic play remains text only. The scene reports `canSee` and the Game Master receives a dark view when sight fails. A player in darkness gets a generic refusal to avoid revealing an unseen guard. Test a spent lamp, potion expiry, glasses, blocked spells, route memory, Undo and restore in [visibility tests](../../tests/classic/visibility.test.mjs). Replay the [short expedition](../../adventures/classic/catalog/colossal-cave-350/tests/expedition.case.json) in its original order and the full game through the final score.
