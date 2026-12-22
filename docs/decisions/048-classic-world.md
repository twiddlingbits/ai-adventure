# 048 · Separate shared rules from physical objects

The [private Cave tests](../build-plans/03e-colossal-cave/RESULTS.md) exposed an accidental dependency. Asking for a score required a lamp and closing the cave required rules in 118 rooms. One score needed hundreds of endings. The answer to a question should not depend on which prop happens to be nearby.

Extend [shared verbs](033-shared-verbs.md) with an action that takes no target. Authors choose one form per verb. An authored quit is a step, and a score inquiry is a control. Report one checked integer and optional rank independently of whether the player wins, loses or quits. Retain fixed victory points for stories that only score the finish.

Extend [global timing](032-global-timing.md) with an optional world owner. Reuse the existing snapshots. Select a world move ahead of a location move. Preserve [requested travel](031-execution-lifecycle.md) by default. An explicit override permits an unavoidable event with just one arrival. Interruption still controls only subsequent actions.

Draw chance values in applied assignments. Conditions stay pure even when the interface asks about the same object repeatedly. Restore the private sequence on undo with the other game state. Never ask the model to roll or supply hidden values. Follow the [approved sequence](../architecture/execution-lifecycle.md) and verify the [3E.23 plan](../build-plans/03e23-classic-rules/PLAN.md).
