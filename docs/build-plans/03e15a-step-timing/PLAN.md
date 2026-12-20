# 3E.15a · One tick per action

[Decision 030](../../decisions/030-step-timing.md) · [Requirements](../../../GAME_REQUIREMENTS.md#3e15a-one-tick-per-action)

1. Count one step for each valid player action the engine resolves as successful, observed or blocked, including look, examine, wait, failed attempts and movement. No clock for a question, clarification, system control, internal lookup, invalid proposal, retry or narration. Keep the difference between a player action and reading facts for the model. Do not parse clauses. Keep one tick per action even with grouped effects or counted inputs.
2. Retire interaction cost in format 18. Update all drafts, checks, examples and author guidance. Keep onTurnStep and onChange, their guard timing and all bounds. State changes, cover, warnings and darkness apply before the next step. Keep saves atomic per player command. Preserve previously observed facts without leaving a stale gauge as the current reading.
3. Demonstrate three ticks for look, take and travel in one order. Verify last-light interruption on look, one tick on a refusal and none on internal reads. Verify a forced move before a pickup cannot collect the old object. Check the Game Master request distinguishes an explicit look from reading context. Retest cave routes, warnings, cover, recovery, unrelated games and provider replays. Compare with the prior oil readings. No new clock, per-verb costs or published adventure.
4. Independently review the plan and implementation. Run type checks, tests and author docs build. Record discrepancies with previous expectations, especially any cave tuning or changed implicit actions.

## Review and lamp behavior

A lit lamp burns even when left behind or in the hut. Remove its location guard. Other adventures can still limit a rule to specific locations. A target left behind after a move is a stale tool reference, never a second action. A valid but blocked action counts. Only serve shortcut refusals if no step rule or encounter can change. Check that observations consume cover, that a question does not and that a final reading or signal is current. Compare previous and revised cave routes, including light, refill and darkness.

## Added test · The dragon

Use onTurnStep for the single-action window. A location can supply an ordered list of guarded movePlayer effects with public text, first match only. Apply only in the exact location where the action started and ended, before entry processing and arithmetic. Arrival never also triggers the destination step rule. Preserve ordinary route knowledge and never chain two relocations. Do not activate this on a look-up for the model, a clarification or replay. Exclude any movement action which has already traveled. Use existing onEnter interruption to pause on the jump. Resolve the next action against the airborne scene and land before any further action. Show the landing and check the correct ending on the new state.

Prove the mechanic using a local test game. A player climbs as the dragon wakes, can linger too long, jumps, strikes the eye or misses, and cannot take the sword from below. Ordinary play and recovery must work. Never deploy this test. Rename the optional object and player rule restriction to onlyInLocations. Do not add onTurnEnd.

Independent review clarified that location guards see the action’s effects. A forced move alone counts for undo and endings, even on a blocked attempt. It cannot be bypassed via remote refusal or implicit pickup shortcuts.

### Reach and landing

Compare the shared bench with a ledge. A child may declare parentObjects as visibleOnly, leaving the parent scene visible for examination while preventing physical access to items outside this position. Carried items and the eye at this position remain accessible. Check objects in containers, implicit transfers, darkness, tools and refusal timing. A child's optional dropsTo names its parent. Keep the normal drop at the exact position elsewhere. Record the real landing in history.

The complete bonus route spent 16 units with the revised timing. Increase the tank to 20 to leave four actions in reserve. Retain the six-unit flask. Verify fresh, near-empty and refilled lamps.

## Next turn and narration

The owner wants a survivor of the fall to be eaten before the next prompt. An optional interrupt on the movement rule ends this order after landing, in time to resolve the next turn. The exact position can have onTurnStart, an ordered list with the same single property effect and public text as entry. Check the first match on initial setup and once after a command with a resolved action, before the next input. No extra fuel, no repetition on read, clarification alone, retries or restore. Respect a prior ending. Apply property reactions and state endings. Test both an unrelated clock and the dragon.

Return ordered public action, movement and next-turn facts to the narrator when the last action ends the order. If the model has already narrated a normal order by the time the boundary is known, append the public next-turn result once. Never generate an extra request for a control, never invent another player action, and keep a complete fallback. Allow narration after loss, with tools removed. Include relevant guidance for routes, travel and other tool calls. A note controls style only. Never expose hidden rules or unchosen guidance. Verify actual adapter payloads using scripted responses.
