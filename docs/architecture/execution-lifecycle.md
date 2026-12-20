# Game execution lifecycle

An adventure author should be able to predict the outcome of a sequence of actions from the adventure file and these rules, without reading the engine source.

## What advances the world

A **turn** is one player command. A **step** is one resolved player action. An **effect** is one change the action or an event causes. An **event** is a point in the sequence below. A **briefing** gives the Game Master the current public facts.

“Look, take the rock, go west” is one turn with three steps. A successful action, observation or valid blocked attempt spends one step, even when it groups several effects. An automatic effect never starts a step. A question answered without acting, internal read, clarification, invalid call, control or retry spends none. A compound order that stops after acting still closes that turn. A pure conversation does not advance the world.

## Order in format 19

1. **Prepare the prompt.** Setup places the player directly without firing entry. On new game setup and after a turn with steps, run `onTurnStart` once in the exact current position. Apply the first matching property rule, its reactions and any ending. Skip this phase after victory or defeat. Never run it again on load, undo, retry or while waiting. Deliver public facts before inviting input.
2. **Choose an action.** A unique bare compass shortcut such as `east` can create a local `move` action without a model request to interpret it. A winning shortcut may still request narration. In “go east and take the key” the model calls `attempt_action` with the move verb and a current route ID. Both use the same resolver. The adventure effect `movePlayer` can also request travel without a route. The effect `move` relocates an object.
3. **Step start.** Record the origin, properties and other facts. Validate targets, reach and blockers. A first matching blocker refuses the action and may apply its own consequence. Otherwise apply the validated action effects together. Queue any player travel. Object placement and property changes are already visible at step end.
4. **Step end.** Evaluate `onTurnStepEnd` in the origin against the same post-action snapshot. The exact location chooses its first matching rule. It can adjust a qualified property or request travel. Each eligible player or object rule may adjust its own integer. Stored and lost objects do not tick. Use ordinary `at` conditions to restrict by player location. Apply the selected changes together. The destination does not get an extra step.
5. **Travel once.** A successful route or action-requested relocation wins over automatic travel. Ignore the displaced move, including its text and interruption. A blocked attempt can still trigger automatic travel. Only route traversal records a traveled path and its identifiable reverse. Visibility can mark exits seen. A loop can be traversed without re-entering. For newly entered layers run `onEnter` once, parent then position. Each sees the prior layer’s effects. Entry cannot request more travel.
6. **React and settle.** Evaluate `onPropertyChange` once, comparing the step-start snapshot to the state after entry. All reactions read that same state. Apply their Boolean writes together without recursion. Resolve encounter signals, select public action results and check endings. Use the first matching [ending](../decisions/019-endings.md). An `after` action applies only on its successful step, including a completed discovery. Capture selects its dedicated ending. An ending wins over an interruption. Preserve confirmed facts in story order, including a failed reach before a landing.
7. **Return evidence.** Refresh the public scene before another action. A refusal, interrupt, ending, clarification or execution limit stops the order. `interrupt: true` preserves the step and suppresses further actions from this command. It cannot cancel entry, reactions, defeat or preparation for the next turn. Otherwise the model can choose another action using the new briefing. Repeat from step start.
8. **Turn end.** Close the order once. Prepare the next prompt as in step 1 before accepting input. If a tool result already ends the order, include next-turn consequences in the final evidence and remove action tools. If the model’s prose itself closes the order, append any new public result once. A failed narration falls back to the confirmed account. Commit the command, reply and state together. Undo returns to the pre-command state.

Step start and turn end are internal boundaries. Format 19 has no writable `onTurnStepStart` or `onTurnEnd` fields. The next prompt can be prepared while the previous reply is being assembled.

## Cases that fix the order

- A refused group writes none of its intended effects, even if just one adjustment is already at its limit. A separately authored blocker consequence can still run. Reject duplicate movement subjects, including two moves to the same destination.
- A successful route loop claims the movement slot. An ineffective `movePlayer` to the current position does not, even inside a group. A suppressed automatic move cannot print, interrupt or select a second rule.
- Locations use exact positions for step end and turn start. A parent `at` condition includes its children. It always asks where the player is. Format 18’s extra test of the object's position has been removed. Use `reachable` for a device that must be within reach. Otherwise placed and carried objects can tick remotely. Stored, consumed and lost objects cannot.
- Each location event takes its first match. An unchanged or clamped property write consumes the match silently. A location step rule uses a qualified property and a fixed numeric amount for arithmetic. Entry and turn start require public text. At step end a move requires public text and a property effect can omit it. Guidance and interruption require text. All matching owner rules run. Reject an owner step rule and a location step rule writing the same property, even under different guards. Alternatives at one location and rules at distinct locations may share a writer.
- Reactions can change a distant object. Only the player and reachable owners deliver their reaction messages and interruptions. Losing light can independently stop the order. Examine checks visibility before acting. A look during forced travel describes the origin before landing. Otherwise a look reports the settled scene. `onSuccess` reads settled facts and compares transitions to the step start.

Script a compound order with `play` and one tool loop. Each isolated `resolveProposal` call is its own order with no previous step context.

## How rules compose

Within a phase all guards see its starting facts. Condition lists mean all, `anyOf` means alternatives, and a first-match list stops at its first match. Field order inside an object never changes the meaning. The loader rejects multiple player destinations in one group and competing step writers for one property. Different phases may update the same property. Property reactions see the net transition, so two changes that cancel produce no `becomes` event.

| Example | Consequence |
| --- | --- |
| Light a lamp with two units, then extinguish it | Ignition leaves one. Extinguishing leaves one. With one unit at ignition the light goes out in that step. |
| Climb onto the ledge, then jump with one tick left | Entry grants the full allowance. The jump spends the last tick on the ledge. The player reaches midair before the ending checks location. |
| Try to grab distant gold in midair | The grab fails. The floor receives the player. An interruption closes the order. The awake dragon eats the player at turn start before another prompt. |
| Strike the eye instead | The landing still occurs. Victory ends play before the dragon gets a turn. |
| Teleport in midair and take something left behind | The teleport wins over falling. Within one order a stale target cannot transfer or spend a second step. A fresh visible target is judged in the destination. |
