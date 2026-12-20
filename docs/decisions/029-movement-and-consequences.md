# 029 · Movement and consequences

Classic format 17 extends [blockers](021-blockers.md), [atomic groups](022-containers-and-effects.md), [automatic changes](025-automatic-properties.md) and [position](028-player-and-position.md). See the [build plan](../03e14-movement-and-consequences/PLAN.md).

## Decision

Keep a preview pure and give a real attempt one resolution. The first matching local blocker can change a property while stopping the action. Apply only the stated consequence and normal step costs. Check the resulting world for endings. A rule author can describe an alarm without granting the rejected action. Use the same small property changes on entry. Exclude chains of new actions.

Author the destination of a move. Relocate a free-standing fixture by its identity and keep one authoritative position. A separate movePlayer effect represents involuntary travel. Share arrival processing with routes without inventing route knowledge. Keep ordinary object transfers and their possession checks intact.

Condition lists still require every entry. Use anyOf within the list for alternative individual tests. Preserve the validation rules at each use site. Do not introduce a recursive expression language.

## Test of simplicity

The press must charge for a spoiled proof only once. Either occupied hive can prompt the same instruction. A move should work for the guards as well as the flock. Try replacing the crossing behavior with ordinary rules. Retain specialized behavior only where removing it would cost clarity, fairness or recovery. Record the [trial](../03e15-cave-trial/PLAN.md) before choosing further work.
