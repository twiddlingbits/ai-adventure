# 3E.10 · Automatic property changes

Implemented locally in `b38225b`. See the [plan](PLAN.md) and [decision 025](../../decisions/025-automatic-properties.md).

## What changed

Format 13 replaces the separate supply state and refill effect with bounded integers, optional public gauges, fixed adjustments, step costs and object reactions. The cave declares oil, refilling, warnings and the switch in its adventure file. All eight adventures and the starter use format 13. Begin a fresh run. No compatibility layer or saved-game conversion was added.

During review we extended the initial numeric watch to Boolean properties and introduced explicit `becomes`. Ordinary conditions retain the same meaning everywhere. A rule can check that time just ran out while the bomb is still armed, or that disarming and running out of time happened together. Every reaction reads the same state before reaction writes. No automatic chain follows. Action results and endings see the settled state.

## Evidence

- `npm run check`, `npm run docs:build` and `npm test` passed. All 428 tests passed with no skips. The five-page guide built, and the preview served the updated format page, starter and tram walkthrough.
- Compared the old and new runs of `scripts/check-supplies.mjs` and `scripts/check-discoveries.mjs`. All 14 and 22 respective records matched after excluding elapsed milliseconds, including the player text. An early version unconditionally interrupted on empty. We restored the advisory because the sunstone can still light the way. Actual darkness still stops the order.
- Lamp, scanner, gate, bomb, rising water and paired lights exercise free and costly actions, capped changes, cancellation, last-tick disarming, blocked attempts, undo, simultaneous expiry in either object order and non-recursion. A duplicate tool receipt preserves one tick and one notice.
- Independent plan and implementation reviews included offline provider substitutes. The implementation review caught two defects. A grouped payment could expose a hidden adjustment, and reordering placement keys could bypass duplicate detection. Both reproductions are now regression tests.
- No live model calls, production deployment or changes to active saves. This evidence covers deterministic behavior and adapter replay. It does not measure live narration or latency.

## Limits

A transition compares the start and end of a single action. It cannot detect an intermediate value that was undone within that action. Exact transitions skip values passed over in one adjustment. Use `crosses` in the writing action’s result for an upward threshold. Reactions can set local Booleans only. The validator accepts competing assignments only when conflicting exact conditions establish mutual exclusion.
