# 3E.15 · Cave trial

Integrated in `bea40ea` with [3E.14](../03e14-movement-and-consequences/RESULTS.md). See the [trial design](PLAN.md) and [decision](../../decisions/029-movement-and-consequences.md).

## What could be removed

The stonewings and museum guards are objects. Both distraction actions move the same object. Opening the vault also returns the flock. The museum uses an interrupting change warning when the crown is lifted. The cave gives an advisory return observation. Removed `divert`, `home`, `distraction`, `returnsOn`, `return` and the duplicate threat position in the save.

## What stayed

An in-memory copy of the cave replaced the crossing with ordered route blockers and two player properties. The first unsafe crossing raised the alarm and the second caused defeat. Three differences ruled out this substitution.

| Situation | Shared crossing policy | Blockers alone |
| --- | --- | --- |
| East after waiting | Reached the vault | Stayed in the roost |
| East after entering from the vault | Retreated safely | Blocked like an arrival from the ledge |
| First arrival | Created a safe recovery boundary | No danger signal |

Keep a narrower `encounter` for directional retreat, one-step cover, noise, capture and recovery. Existing tests also exercise free observations, darkness, sublocations, moving threats and both warning policies. The echo, notebook and both-treasures runs won for 10, 10 and 15 points with 8, 7 and 4 units of oil.

## Timing question

An additional temporary dragon scenario used a ledge and a midair position. Entering the air interrupted the order. A guarded step countdown allowed a decisive strike or a fatal fall. A pickup blocker with `anyOf` prevented reaching a sword below from either position. The experiment exposed the difference between a physical step and the end of a player's whole instruction. Format 17 has no automatic turn-end movement.
