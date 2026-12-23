# 3E.29 · Selecting portable items across rooms

Implementation `ab89023` extends [automatic transfers](../../../authoring/classic/FORMAT.md#automatic-transfers) in Classic format 27. The earlier syntax, saved state and timing rules are unchanged. The 350-point adventure keeps content version 8.

## What changed in the Cave

| Rule | Before | After |
| --- | --- | --- |
| Join the two sides of the dragon | 56 individual moves | One `all: true` batch from two named rooms |
| Recall eggs lying loose | 123 room checks at step end and two after movement | One `anyRoom` check in the first stage after movement |
| Empty inventory at closure | List of 28 IDs | All directly held portable items |
| Pirate theft | Selected treasures with a conditional exclusion | Same explicit list and exclusion |

The [adventure](../../../adventures/classic/catalog/colossal-cave-350/adventure.json) went from 5,021 to 4,823 lines and 288,316 to 261,329 UTF-8 bytes with LF endings. The two new batches can also select the marked rod and the scrawl if the author makes them available in future. The rod is in the sealed repository and the scrawl cannot be picked up.

The old two-stage split for loose eggs prevented competing transfers in the dragon rooms. Keeping the merge at step end and checking loose eggs in the first resolved stage preserves that separation. Held eggs and replacements from offstage still have their own rules. The flag clears independently even when there is nothing to transfer.

## Evidence

- Captured a digest of state and the latest reply after every turn of all 14 [Woods cases](../../../adventures/classic/catalog/colossal-cave-350/tests/) before changing the engine. All 499 digests matched after the rewrite.
- The private [Fortran check](../03e-colossal-cave/RESULTS.md#woods-350-point-edition) passed again. The short route matched 47 positions and earned 81 points. The full replay matched 340 aligned positions and earned 350/350. No flag or pre-closure carry count differences appeared.
- Independent review checked 510 synthetic egg recalls against the earlier rules, including forced closure on the same step. All agreed. Overlapping sources in one batch selected each item once at both hooks.
- [Transfer tests](../../../tests/classic/automatic-transfers.test.mjs) exercise both selection forms, loose placements, exceptions, contents, item state, empty results, Undo and replay. [Validation tests](../../../tests/classic/offstage-format.test.mjs) cover competing rules, malformed selectors, source-only keywords and named rooms.
- All 52 standalone cases across 13 Classic games passed. `npm run check`, all 927 tests in `npm test`, the standalone Woods build and the nine authoring pages passed. No live model calls or deployment were needed.
