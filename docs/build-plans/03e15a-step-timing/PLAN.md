# 3E.15a · One tick per action

[Decision 030](../../decisions/030-step-timing.md) · [Requirements](../../../GAME_REQUIREMENTS.md#3e15a-one-tick-per-action)

1. Count one step for each valid player action the engine resolves as successful, observed or blocked, including look, examine, wait, failed attempts and movement. No clock for a question, clarification, system control, internal lookup, invalid proposal, retry or narration. Keep the difference between a player action and reading facts for the model. Do not parse clauses. Keep one tick per action even with grouped effects or counted inputs.
2. Retire interaction cost in format 18. Update all drafts, checks, examples and author guidance. Keep onStep and onChange, their guard timing and all bounds. State changes, cover, warnings and darkness apply before the next step. Keep saves atomic per player command. Preserve previously observed facts without leaving a stale gauge as the current reading.
3. Demonstrate three ticks for look, take and travel in one order. Verify last-light interruption on look, one tick on a refusal and none on internal reads. Verify a forced move before a pickup cannot collect the old object. Check the Game Master request distinguishes an explicit look from reading context. Retest cave routes, warnings, cover, recovery, unrelated games and provider replays. Compare with the prior oil readings. No new clock, per-verb costs, location hooks or published adventure.
4. Independently review the plan and implementation. Run type checks, tests and author docs build. Record discrepancies with previous expectations, especially any cave tuning or changed implicit actions.

## Review and lamp behavior

A lit lamp burns even when left behind or in the hut. Remove its location guard. Other adventures can still limit a rule to specific locations. A target left behind after a move is a stale tool reference, never a second action. A valid but blocked action counts. Only serve shortcut refusals if no step rule or encounter can change. Check that observations consume cover, that a question does not and that a final reading or signal is current. Compare previous and revised cave routes, including light, refill and darkness.
