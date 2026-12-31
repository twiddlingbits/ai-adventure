# 04C · The same adventures in Classic and Thinking

**Both modes reached the same outcomes on nine paired routes.** The player commands were identical, including improvised methods. These results describe the evaluated version at `4b40d35`. A follow-up below covers the shorter Game Master prompt.

## Matched play

Use the [comparison runner](https://github.com/twiddlingbits/ai-adventure/blob/7eaa52e5372e33613696ccd285e3e65050993d96/scripts/shared/compare-modes.mjs) with the [synthetic routes](https://github.com/twiddlingbits/ai-adventure-kit/blob/89159b12e8bddba0725c5fe8ab1fce74a3d9d22f/tests/shared/cases/paired-stories.mjs). Each mode ran 72 moves on Terra with standard service. Classic used its callable tools and no reasoning effort. Thinking used low reasoning effort, the whole module and ordered notebook edits. This measures the two configurations together.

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

## Follow-up after the layout and prompt review

Commit `1a04c78` moved both modes into [parallel directories](../../decisions/042-repository-layout.md). Independent reviews covered filenames, mode boundaries, the request contract and the [Thinking prompt](https://github.com/twiddlingbits/ai-adventure-kit/blob/5b0ad27b22d87d4160f2c8d3199efa1697151b23/backend/thinking/game-master.md). The shorter instructions clarify which actions a player requested, how a blocked step changes the world, and how to correct a rejected edit. The lifecycle specification and the playable story data did not change.

Terra ran four synthetic cases again with the revised prompt. Across 30 moves, all commands and per-move outcomes matched the corresponding Classic runs. All 14 cave oil readings agreed. There were 30 model requests and no edit repairs. The additional estimated spend was $0.135628, bringing the local evaluation total to $4.749973 of $5.

| Case | Observation |
| --- | --- |
| `blocked` | Trying to light an already lit lamp spent one step and stopped travel. A second exposed crossing ended in defeat. |
| `custody` | A false claim about the swarm left the basket in the orchard. Returning and taking it preserved its contents. |
| `wind` | Upwind smoke and shaking the branch brought the swarm home. The player completed the ritual. |
| `decoy` | Rolling the pebble and using the lamp as a drumstick led to a ten-point win. |

Both the isolated checkout and the integrated working tree passed type checks, the seven-page guide build and all 665 offline tests. The new test loads Classic through Vite and follows its import of the shared stylesheet. All 460 local references in the generated guides resolved. The Thinking browser passed a separate offline check at desktop, tablet and phone widths. These checks did not publish a game.
