# 3E.18 · Classic architecture review

[Requirements](../../../GAME_REQUIREMENTS.md#3e17-location-properties-and-global-timing) · [Approved lifecycle](../../architecture/execution-lifecycle.md) · [Previous results](../03e17-global-timing/RESULTS.md)

Review format 20 at `3bb306a`. Can an author and their assistant describe, change and test a game without learning incidental details of the engine? Can the same action produce a different outcome solely because of how it was written?

## Evidence to collect

1. Have independent reviewers inspect the runtime, adventure format and Game Master interface. Ask each to compare a smaller alternative with keeping the current behavior. Require examples that would distinguish them.
2. Check the ten adventures and starter. Use the independent [Mouse Matinee trial](../../../adventures/classic/test/mouse-matinee/NOTES.md) to compare the effort to write a puzzle with the effort to test it. Change one puzzle rule in memory. Check what a passing replay can miss.
3. Compare equivalent effects, questions with pending choices, exact and inherited position, competing timers and the cave crossing. Judge a simplification by what the player experiences, including stops, recovery, private information and the order of confirmed events.
4. Inspect both callable adapters using local substitutes. Distinguish request size from latency, cost and writing quality. Separate evidence from historical experiments.
5. Have the Experience session align the author guides with the approved lifecycle. Cross-check the updated text independently, including setup, timing, travel, reactions, narration and recovery. Build the site, check examples and run the offline suite.

## Decision boundary

The initial review changes only the guides and review records. Present the alternatives, evidence, risks, recommendation and next checks to the owner before coding. A different lifecycle requires explicit human approval of the proposed specification. Keep live trials, independent Classic acceptance and the decision to begin Adaptive separate.

## Owner-approved follow-up during review

After the initial review, the owner requested the four Game Master instruction names. Apply this naming change alone as [format 21](../../../GAME_REQUIREMENTS.md#3e18-classic-architecture-review). Migrate active adventure files, validation, tests and author documentation together. Check loader errors, clarification labels and both providers’ recorded requests. Keep the approved format 20 lifecycle intact. Comparison symbols, generated choices and the other design proposals remain separate.
