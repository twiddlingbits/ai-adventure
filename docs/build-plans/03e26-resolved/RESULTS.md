# 3E.26 · Encounters through world rules

The owner approved the [lifecycle](../../architecture/execution-lifecycle.md) in 0870252. Implementation fedb23b includes the two Cave conversions, validation, author tools, engine, independent test work and review fixes. See [decision 051](../../decisions/051-classic-step-resolution.md) and the [runnable guard example](../../../authoring/classic/FORMAT.md#world-rules-after-movement).

## What changed

Removed `world.roaming`, `onContact` and the engine's pursuit state. Both games use `world.onStepResolved` after travel and entry. One stage can move characters and the next can compare their current and previous rooms to the player's room. Authored rules decide when to pursue, throw a knife, steal, or leave. A guard can block a retreat using `world.travelBlockers`. The bridge troll retains its existing puzzle.

The author can select steps by `system.action`, check an area in `world.lists` with `system.here`, repeat a stage for each named fixture with `forEach` and `self`, and count matching fixtures for one shared message. A fixture can start hidden. A `moveObject` destination can use a list and integer index or choose among eligible neighbors. Portable transfers keep their explicit sources and fresh-item rules.

## Cost to authors

Compare the compact JSON character count after parsing each file, so indentation has no effect. The baseline is 0870252.

| Edition | Before | After | Stages | Explanation |
| --- | ---: | ---: | ---: | --- |
| Original | 69,804 | 72,422 | 8 | A fixed itinerary needs explicit delays, advancement, pursuit and attack rules. |
| 350 points | 202,677 | 199,930 | 15 | The two wandering rules reuse the map. The dwarf rule overrides six rooms and the pirate rule overrides four. |

The engine core and entry point together lost 13 lines. Format definitions and validation gained 138, for a net increase of 125 engine lines. A single static guard remains easier to write as an ordinary exit blocker. The new vocabulary earns its place when different stories need different movement and encounter policies.

## Evidence

- Both TypeScript checks and 845 offline tests passed. All 13 built-in Classic adventures were covered. Running all 23 Classic case files separately also passed, across 469 commands. Rebuilt the mixed menu, both standalone Cave packages and nine author pages. All 296 offline prompt estimates passed.
- Compared the actual previous and current engines on all four recorded Cave cases. All 292 commands matched on replies, locations, placements, prior story properties, paths, score, win/loss and random state. The comparison excludes replaced patrol bookkeeping and newly authored properties.
- The original returned five treasures and matched 65 of 65 historical positions. The long Woods replay earned 350 points, matched 340 of 340 aligned positions and retained blocked steps 195, 218 and 227. The short Woods replay still matches 46 of 47. At step 13 Classic requires light before entering an unfamiliar dark passage. The [earlier fidelity limits](../03e24-roaming/RESULTS.md) remain. This is a comparison on recorded routes, not a claim of complete historical equivalence.
- Independent review exercised recovery, hidden movement, retries and rejected groups. Regression tests include first movement by an interaction, an examination whose target leaves, unchanged state after cancelling writes, a blocked travel spell, and loops and positions within rooms. A separate test reaches room 42 from the actual opening with seed zero. A stationary dwarf can throw there without blocking the north loop.
- The guide's guard and a museum exercise the same rules outside Cave. An isolated browser rehearsal at widths 375 and 1440 exercised Undo, a named save and both restore options. Fresh browser profiles checked both Cave openings, shared name handling and the mixed menu. No paid play or deployment.

Format 27 retains the recovery behavior from [3E.25](../03e25-offstage/RESULTS.md). Both Cave content versions advanced from 4 to 5. Start a new game when switching from an older save.
