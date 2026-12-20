# 3E.6 · Results

Implemented locally in `1d1f7de`. [Decision 021](../../decisions/021-blockers.md) covers the format 8 cutover. All eight adventures and the starter now use the same rules. Start a new run for this version. Historical fixtures remain intact, with translation confined to archived test inputs.

## Evidence

- Before and after migration, 82 recorded turns across the starter, The Last Tram, Telling the Bees and Last Proof produced identical results, state, scenes, briefings, tool requests, tool results, hints and journal responses where applicable.
- An independent reviewer verified the conversion of all nine files and found a missing target clarification could take precedence over a remote refusal for a distraction. The fix keeps the clarification local. The reviewer verified both outcomes.
- Added coverage for public and private obstacles, all-of tests, old fields, invalid remote events and order, payment, opaque lids and sealed glass. An early test incorrectly required a colon immediately after a reference path in a diagnostic. The assertion now covers both missing discovery declarations and unknown discovery references.
- `npm run check` passed. `npm test` passed 385 tests with no skips. `npm run docs:build` checked and built five pages. Verified the served format reference, Tram walkthrough and version 8 starter.

## Scope

The migration changes author syntax and addresses the distraction case. It leaves one-level storage, fixed containers and the live Game Master protocol intact. These were offline tests. No live model evaluation, deployment or hosted playtest was needed. Newcomer playtests remain before Adaptive.
