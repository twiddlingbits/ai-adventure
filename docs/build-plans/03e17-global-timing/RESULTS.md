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
