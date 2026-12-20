# 3E.13 · Player properties and sublocations

Implemented locally in `9abc7f1` after independent review of the [plan](PLAN.md). [Decision 028](../../decisions/028-player-and-position.md) explains the boundaries. All eight adventures and the starter use format 16. Start a fresh game.

## What changed

In The Toll Bridge, drinking the potion changes the bottle and the player's strength together. Dropping the bottle leaves the player strong. In The Last Tram, sitting and standing use ordinary routes. The player has one exact location. A position within a room adds its own details and shares the room's surroundings. Leaving the room clears the position naturally.

The author reference, principles, tool examples and validation guide cover the new rules. The Tram walkthrough retains the recorded Terra replies and identifies the historical run. The current tool vocabulary and examples were checked offline.

## Review and lessons

- Plan review identified the need to remember travel by the location that owns each route. An internal move also needs to preserve the surrounding danger. A remote landing that names a child could reveal a hidden position, so validation rejects it.
- Independent implementation review reproduced an implicit transfer that skipped a cost when the item lay elsewhere in the room. The engine now evaluates step costs with the item in hand. Both the advertised action and the attempted transfer require a separate pickup when the cost applies.
- Review also found misleading placement in darkness and a conflict between the bench and an authored floor description. The engine identifies the actual drop position. The Tram supplies only the original hiding place. We replayed sitting, taking, dropping, standing, recovering the token and leaving directly from the bench.
- The lair and driver examples exercise two positions with different local opportunities. The engine has no built-in sitting verbs or separate posture state. Positions are one level deep.

## Verification

- Both TypeScript checks passed. All 465 tests passed with no skips. tzDocs checked and generated five author pages.
- All 50 offline comparisons matched the previous build excluding time. These covered 14 resource cases, 22 discovery cases and 14 ordered actions. The three cave routes still won for 10, 10 and 15 points with 8, 7 and 4 units of oil.
- Ten recorded cases ran through both provider adapters for 198 turns in total. These exercise the engine and adapter exchange. Live model interpretation and speed remain unmeasured in this step.
- Regression tests include local controls and clues, inherited exits, remembered paths in darkness, alert and retreat, the pickup interruption, property bounds, atomic updates, malformed maps, retries, undo and restoration.

No deployment or paid model calls. The existing provider timeout issue remains open for hosted verification. Further Classic work and entry into Adaptive await the project owner's decision.
