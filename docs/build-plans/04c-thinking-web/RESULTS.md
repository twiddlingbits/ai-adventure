# 04C · The same adventures in Classic and Thinking

**Both modes reached the same outcomes on nine paired routes.** The player commands were identical, including improvised methods. These results describe the evaluated version at `4b40d35`. Later wording changes to the Game Master prompt have separate offline checks.

## Matched play

Use the [comparison runner](../../../scripts/shared/compare-modes.mjs) with the [synthetic routes](../../../tests/shared/cases/paired-stories.mjs). Each mode ran 72 moves on Terra with standard service. Classic used its callable tools and no reasoning effort. Thinking used low reasoning effort, the whole module and ordered notebook edits. This measures the two configurations together.

| Measure | Classic | Thinking |
| --- | ---: | ---: |
| Model requests | 221 | 72 |
| Input tokens | 1,128,750 | 231,634 |
| Output tokens | 8,880 | 9,652 |
| Median time per move | 5.493 s | 3.120 s |
| 95th percentile | 11.388 s | 5.337 s |
| Estimated cost for 72 moves | $0.606844 | $0.337772 |

No correction or fallback was needed in the matched sample. The largest notebook after any of the 72 Thinking moves contained 785 UTF-16 units. This sample covers short games only. Exploration and the matched comparison together used an estimated $4.614345 of the $5 evaluation limit. Manual browser play has a separate meter.

## What mattered in play

- Both paths reached five victories and one earned loss. Three scenarios deliberately stopped in progress. All 38 checked oil readings agreed. Running out of light, failed movement and a second exposed attempt had consequences.
- The cave accepted a rolled pebble as a decoy and a lamp as a drumstick. Wrapping the cricket worked for the bonus. Pinching its clapper failed in both versions, a useful example of how tightly written rules can limit a plausible idea.
- The bees could be brought home with smoke or lemon balm. Both runs handled the wrong hive, the upwind smoke and branch shake, and leaving a loaded basket behind. Claiming to have it did not put it back in the player's hands.
- A blind reader preferred Thinking's shorter responses and handling of improvisation. Classic more consistently introduced clues and exits. Neither always mentioned every relevant detail. Matching outcomes does not establish equal storytelling quality or general reliability.

## Verification

The local browser supports refresh, recovery, undo, restart and return to the picker. A separate offline browser rehearsal exercised desktop and phone layouts. The private history includes notebook edits and request usage. Duplicate requests, stale revisions, uncertain charges and incompatible modules have offline coverage. The pre-move suite passed all 664 tests. Nothing was deployed.
