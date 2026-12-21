# 029 · Movement and consequences

[Decision 034](034-object-transfers.md) supersedes earlier object transfer examples and object movement syntax in format 23.

[031](031-execution-lifecycle.md) supersedes the timing and event names for format 19.

Classic format 17 extends [blockers](021-blockers.md), [atomic groups](022-containers-and-effects.md), [automatic changes](025-automatic-properties.md) and [position](028-player-and-position.md). See the [build plan](../build-plans/03e14-movement-and-consequences/PLAN.md).

## Decision

Keep a preview pure and give a real attempt one resolution. The first matching local blocker can change a property while stopping the action. Apply only the stated consequence and normal step costs. Check the resulting world for endings. A rule author can describe an alarm without granting the rejected action. Use the same small property changes on entry. Exclude chains of new actions.

Author the destination of a move. Relocate a free-standing fixture by its identity and keep one authoritative position. A separate movePlayer effect represents involuntary travel. Share arrival processing with routes without inventing route knowledge. Keep ordinary object transfers and their possession checks intact.

Condition lists still require every entry. Use anyOf within the list for alternative individual tests. Preserve the validation rules at each use site. Do not introduce a recursive expression language.

## Test of simplicity

The press must charge for a spoiled proof only once. Either occupied hive can prompt the same instruction. A move should work for the guards as well as the flock. Try replacing the crossing behavior with ordinary rules. Retain specialized behavior only where removing it would cost clarity, fairness or recovery. Record the [trial](../build-plans/03e15-cave-trial/PLAN.md) before choosing further work.

## Outcome of the cave trial

Remove the special distraction effect and automatic return verb. Use ordinary placement for the flock and guards. Keep the crossing policy with a reference to the object. Route blockers reproduced the warning and loss. They could not distinguish walking back toward the vault from crossing toward it for the first time, preserve waiting through free observations or establish a safe autosave. A relocation never teaches a retreat route. Enter danger even when the threat arrives at a stationary player.
