# 019 · Resolve endings after each game action

See [021](021-blockers.md) for format 8 and the current refusal and reach syntax.

Accepted for Step 3E.5. Format 7 replaces the version in [017](017-condition-syntax.md) and retains [018](018-single-condition.md). It applies [002](002-action-results.md) and [004](004-playthrough.md) to the end of play.

## Why

Arrival victories, final interactions, lost objects, encounters and quest bonuses put the answer to “How can this end?” in five places. Arrival alone cannot express defeating a troll anywhere. A permanent boarded flag would exist only to tell us what the player just did.

## Decision

Use one ordered top-level `endings` list. Evaluate the resulting state with ordinary conditions, including `at` and `notAt`. An optional `after` names a successful authored interaction **in this step**. Combine it with `if` when needed. A rule needs at least one trigger. Select the first match. An interaction may omit its effect only when an unconditional ending for that interaction guarantees completion. Keep all normal preconditions. The tram's `board` has no other effect. A successful action with a normal effect can also qualify.

Check after the step's effects, encounter movement and resource costs. Only a state test can match a failed attempt that incurred a cost. Capture is a forced loss with closing text in a required `after: "encounter:caught"` rule for adventures with an encounter. This reserved event cannot be an interaction ID. A completed discovery counts even when it is free. Learning evidence on examination can satisfy a state rule immediately. Controls, previews and narration never trigger an ending.

Keep total points on wins. Use the first matching victory for an optional prize. Keep quest focus separate. [Decision 027](027-objectives.md) replaces Classic focus with optional objectives. Preserve defeat text, public facts, undo and terminal stops. No changes to model tools or the player protocol. A new format requires a fresh run. Verify rule order, malformed drafts, unavailable actions, interrupted orders, ordinary wins, bonuses, losses and restored play across the games.
