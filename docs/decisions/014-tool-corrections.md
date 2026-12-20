# 014 · Let the Game Master correct tool arguments

Accepted during the 3E.2 playtest. Extends [011](011-provider-turns.md) and [013](013-author-testing.md).

## Why

An instruction to knock three times with a door key produced an argument error before the first ruling. Asking the player to repeat a clear instruction gave the model no new information. The original log did not identify the fields. A reproducible example pairs a counted verb with an extra item. Both fields can be valid in the scene, yet only one applies to that verb.

## Decision

Use the existing tool conversation. When a single offered call fails argument validation before execution, use the public declaration and current briefing to explain a correctable mistake. For example, return `invalid_arguments`, `actionPerformed: false` and “Omit item. This verb takes count.” The model may correct that step or ask for clarification. The engine checks every new attempt. The harness never edits an operation into a different one.

Keep the original order, prior receipts, current scene and call identities. A correction costs a model request, consumes no game time itself and creates no separate save or undo point. Allow two corrections in total, only when another tool request and the final narration fit within [011](011-provider-turns.md). Keep the same deadline, request size and spending limits. Never restart the turn to correct arguments.

An in-world refusal is a ruling. Respect stops even if the model insists. Keep malformed envelopes, unknown tools, guessed private IDs, invalid hint or cancel controls, conflicting call identities and internal failures outside correction. A model cannot supply the player's confirmation. Never suggest an unobserved target, disclose a prerequisite or echo arbitrary values in feedback. On exhaustion use normal recovery. Preserve confirmed progress once or leave the starting state untouched.

## Verification

Exercise both provider message formats with substitute transports. Check the correction itself, the next call, counted effects, blocked outcomes, undo, duplicates and exhaustion. Keep a live language case separate from scripted proof of recovery. Log the safe field, reason, request position and recovery disposition. A recorded test must surface unexpected argument mistakes even when the model recovers.
