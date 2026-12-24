# 06F · Thinking playtest results

Commit `4ccc0dd` adds private GM observations to the local Thinking preview and a [guide for authors](../../../authoring/PLAYTEST.md). The player sees the ordinary game. Authors can read issues, ideas for entertainment and optional challenges in a separate report. No adventure was revised in response to this test.

## Checks

- Type checks, guide checks and 942 automated tests passed. A clean installation of the packed toolkit passed both starter checks, including a simulated assistant playtest.
- Tests exercise opt-in isolation, validation, repairs, retries, undo, private storage and observer failure. A failed report cannot invalidate an accepted move.
- Ran the unchanged catalog draft of *The Dragon's Small Lair* through the packed local preview with Terra. These were scripted checks with knowledge of the solution. They do not measure whether a new player can discover it.
- An initial run stopped after 16 responses. Undo correctly went back past a clarification with no state change. The external test driver had assumed every reply made a checkpoint. Replayed the leap when needed in two complete runs, one ordinary and one with observations. No product change was needed.

## Findings

Both complete runs met 19 of 21 shared checks, including the opening. The location and inventory illustrations tracked the climb and return. The warning, retreat, timeout, unarmed leap, aimed attacks, midair inventory question and sword-on-eye action worked. A separate directed hit on the armor produced the fire ending.

Both exceptions concern an attack without a target area. The GM asked where to aim instead of resolving a miss, both during a combined leap and strike and after a separate leap. It never picked the weak spot for the player. The initial partial run resolved the combined move as a miss. The author can decide how to judge this ambiguity before the next story revision. Some victories also showed a nearby sword icon despite the buried blade.

The complete playtest produced 24 valid reports for 24 responses. All three lists were empty throughout. The GM did not flag the differences found by independent checks. The ordinary run used 23 responses. All 63 requests across the three runs were accounted for, about $0.10 in total. No raw transcripts, private reports or story files are included here.

## Additional path and picture checks

Six consecutive round trips by typed move and three in a fresh game using exit labels kept the dragon alert. The floor items reappeared each time. Retreat from the high ledge brought fire immediately, both before and after the warning. An initial probe used the development image URL against the packaged preview. Rechecking with the packaged player's image URL confirmed all 30 image responses matched the ten corresponding files. The existing fire illustration shows a blast across the hoard even when the player is high above it. The author is reviewing the artwork. These two runs added 30 metered requests, about $0.04.
