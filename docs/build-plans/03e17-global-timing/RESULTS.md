# 3E.17 · Location properties and global timing results

[Plan](PLAN.md) · [Decision 032](../../decisions/032-global-timing.md) · [Lifecycle](../../architecture/execution-lifecycle.md)

Implemented locally in `f75ae8b` after the plan and decision at `7ce7be6`. All nine adventures and the starter use format 20. Begin a fresh run.

## Evidence

- `npm run check` passed both TypeScript configurations. `npm test` passed all 515 offline tests, including the complete adventure playthroughs and the recorded Tram tool calls. No live model, hosted test or deployment was needed.
- The leaking cabin and stream fixture spends three air units and restores one fish for a three-step command. Reversing the command restores both properties. Repair stops the leak in the same step. Entry on the last unit and arrival after depletion both expose the danger. Offstage text and gauges stay private.
- One Heartbeat now keeps its countdown and warning on the ledge. The ledge explicitly checks player presence. Its arrival rule resets the timer. All nine dragon tests passed, including a last-tick escape, failure to grab the gold, landing, defeat, victory and undo.
- All 93 JSON examples parsed. tzDocs validated and built five pages. A transient Windows rename failure cleared on retry.

## Review and limits

The independent plan review covered the difference between a room's own event and a reaction after travel. An independent implementation review ran 44 targeted checks. It found a missing critical warning after a stopped call and a duplicated opening gauge. Both have regression coverage. The review also clarified the timing of reactions and guidance in the guide.

A location selects its first eligible alternative per phase. Player and object arithmetic rules can maintain several properties at once. A parent `at` test includes child positions, so the dragon's floor hazard excludes three positions. Review those two authoring costs during the proposed 3E.18 simplification audit. Step start remains internal. Classic acceptance and the decision to proceed to Adaptive remain separate.

## Follow-up review of the lifecycle

A plain-language review found an obsolete lamp rule in the requirements. A separate implementation audit tested the specification against the engine and checked code paths the specification had omitted. The approved revision explains the lamp, current conditions versus transitions, the timing of visibility, and when an answer to a clarification shares an undo point.

At `e7276c6` the engine checks setup endings even without a property change. The shed test now explicitly requires a visit before the return victory. Interrupting warnings and later events keep their order, including after a blocked action. Forced travel still allows the Game Master to describe the landing. A turn boundary withdraws stale choices and keeps a location gauge hidden in the dark. Independent verification passed 130 targeted tests.

[The Mouse Matinee](../../../adventures/classic/test/mouse-matinee/NOTES.md) at `48fd16d` supplies early evidence for the next audit. An independent author using only the guides predicted the offstage curtain timing correctly. Adding the reverse rhythm required more new lines in the winning test than in the adventure. Compare a compact way to submit actions and check state with the full model exchange during 3E.18. Keep the two purposes distinct.

The final offline suite passed 521 tests with both Mouse Matinee routes. Type checking and the five-page authoring build passed. No live model or deployment was used.
