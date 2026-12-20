# 3E.9 · Integer properties and comparisons

Implemented locally in `736b694` against the [plan](PLAN.md) and [decision 024](../../decisions/024-integer-properties.md).

All eight games and the starter use format 11. The Tram counts rings on the bell and Bees counts knocks on the hive. A property can hold a fixed integer or declare an initial value and a reusable threshold. The threshold supplies a comparison value. It does not cap increments. A crossing describes one upward transition, including an overshoot. A fixed assignment can reset the value, allowing another crossing.

## Evidence

- `npm run check` passed. All 415 offline tests passed with no skips. The suite replays every built-in adventure.
- The 82-turn comparison against format 10 matched after mapping only the two old counter entries to the new property paths. No change to story outcomes or player text was intended or observed in those cases.
- `npm run docs:build` checked and built five pages. The served format reference, starter download and Tram walkthrough returned HTTP 200 and contained the expected examples.
- Independent review caught a stale Bees mutation test and a rejected increment that could dismiss a hint offer or advance its attempt count. The corrected test makes a valid change to the wrong property. Overflow now preserves the state immediately before the rejected step, including earlier actions, choices and hints. The reviewer verified 67 focused tests and three consecutive overflow refusals.

## Lessons and limits

A property value is safe to report as a running total only when that total follows directly from the observed repetitions. Tests isolate preloaded, remote, shared and resettable values. Clock tests cover grouped fixed assignments, a minute-only change, a reset and an unchanged time. Authors still specify assignment values. Accepting arbitrary values from a model would need a separate input contract.

No saved-game migration, live model run or deployment was part of this step.
