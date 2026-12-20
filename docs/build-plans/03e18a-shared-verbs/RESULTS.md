# 3E.18a · Shared verbs and simpler author tests

Implemented in `3451535` after the reviewed [plan](PLAN.md) and [decision 033](../../decisions/033-shared-verbs.md). No execution lifecycle or hosting change. Start a fresh run for format 22.

## What changed

All ten games and the starter use format 22. Bees uses `put` on two different targets. Sixteen placement checks now name the swarm and its recipient directly. The engine asks about visible alternatives by name and accepts an unambiguous name or number. No `choiceText` or story-action label is required or accepted. Comparisons use mathematical symbols. Authors can record one turn as an ordered list of mechanics steps and check its outcome without inventing dialogue.

The independent plan review separated public action pairs from authored references. A generated chest opening must never count as an authored gate opening. Implementation reviewers reproduced cross-target undo, private parameter ranges, inconsistent argument order, impossible placements after an override, and weak validation of compact case expectations. Corrections and regression cases are in the implementation commit. In particular, recovery records the exact target even when only one of the competing actions was written by the author.

## Evidence

- `npm run check` passed both TypeScript configurations. `npm run docs:build` passed tzDocs checks and built five pages. All 94 JSON examples parsed.
- `npm test` passed 553 tests with no skips. The offline suite covers all built-in adventures, private targets, stale choices, qualified references, failure and undo, direct actions, both provider substitutes and rejection of old saves and retries.
- The three Bees recordings ran for 19, 17 and 21 turns. The migration check matched all 114 turn comparisons against the previous format across both provider substitutes. The two Mouse Matinee compact routes matched the recorded state and outcome after every turn. The independent reviewer replayed all 11 adventure cases.
- This measures engine behavior and recorded exchanges. Live interpretation, storytelling and human acceptance remain separate checks. No deployment or paid calls.

## Follow-up

The hive rules still repeat the restriction to one kind of item. Compare a constrained container and general object movement with the five active `store` rules before the next format change. Preserve recovery from the painted hive and keep the dog, ferry and thrown boulder distinct from ordinary storage. Classic acceptance and Adaptive remain owner decisions.
