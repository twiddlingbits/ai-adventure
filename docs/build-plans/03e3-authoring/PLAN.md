# Step 3E.3 · Adventure format cleanup and change review

[Requirements](../../../GAME_REQUIREMENTS.md#3e3-revise-a-puzzle-without-breaking-its-story) · [Decision 015](../../decisions/015-authoring-rules.md) · [Earlier trial](../03e2-classic-simplification/PHASE-C.md)

A creator asks for a third ring. The assistant finds the counter, the actions that use it and the visible evidence worth rereading. A player following the revised inscription can win. Someone following the old one can hear why the tram has yet to move and recover. The author can test both without a model account.

## A. Freeze the comparison and change the file once

Use `3c9c9a7` as the baseline. Before migration, capture offline outcomes, state, player text and public tool context at each turn of the three bee paths, Tram and the starter. Include other games in the regression suite. Freeze the prior fixture evidence separately. Compare after the rewrite using identical inputs. Account for changes to format metadata and explain any other differences. No planned puzzle or balance edits.

Apply these names only in the adventure definition. Maintain the existing public contract, live tool arguments and briefing fields. Keep labels on routes and supply units. Preserve the distinction between player-facing wording and private conditions.

| Context | Old | Format 4 |
| --- | --- | --- |
| Interaction | label, meaning, remote | choiceText, actionDescription, outOfReach |
| Object | inventory, light | inventoryDescription, givesLightIf |
| Location | approach, departed | exitDescription, afterWin |
| Failed interaction prerequisite | event | failureEvent |
| Advance effect | event | countPhrase |
| Specific placement test | inside, container | item, inside |
| Advance after completion | repeat and after | optional onRepeat |
| Object discovery | discovery as one record or array | discovery as a nonempty array when present |
| Discover effect | observation or literal | text with optional verbatim, guidance only for paraphrasable text |

Omitting `onRepeat` blocks completed counts. Supplying it continues with that observation. Preserve the existing exact quotation limit and journal behavior. Keep `initialDescription` and `stored`. Omit empty location `details` and interaction `requires`. Treat omitted lists as empty. Every `if` is a list. A prerequisite needs at least one condition. Every member must hold. Distinct prerequisites retain their order, refusal and optional failure event. Preserve existing list semantics elsewhere. No broader rules language.

Migrate the eight adventures, starter, current examples, typed fixtures, local commands and assertions. Keep prior plans and archived evidence intact. Adapt frozen samples only within their tests. No compatibility reader, rewriting user saves or changing public story IDs. Check earlier drafts are rejected and incompatible sessions cannot apply an old turn to a new run. Test a blocked route, conditional pickup, implied pickup, undo, both repeat policies, discovery and fallback.

## B. Help the assistant review changes

Extend the local Node runner with `node scripts/try-adventure.mjs <adventure.json> --references <id>`. Validate first. Produce deterministic, readable JSON with paths, definitions, direct references and related records to reread. Handle IDs shared across categories or locations by distinguishing their kind and scope. Include transitive links through relevant actions and their targets with bounded traversal. Avoid pulling the entire connected map into a report. Reject missing IDs with a useful error. Check exact links for the Tram counter, both hive actions, conditions, hints and another game.

A relationship is not proof of a wording conflict. Include the actual clue and hint candidates or enough paths to inspect them. Where prose or test inputs have no structural link, direct the assistant to review them separately. No English parser or automatic rewriting. No new provider, storage, network access or dependency. Keep the report out of the app and deployment. Teach the workflow in the guide and exercise the published command in tests.

## C. Compare editing and storytelling choices

1. Have independent assistants use the revised guide, report and offline runner on disposable copies. Change the Tram to three rings, add the mourning crepe ritual, and change an unfamiliar third puzzle. For each record model or role, material seen, elapsed time when available, edits to mechanics versus prose, missed checks, failures and recovery. Compare with the historical six and ten edit baselines. Check a rule-only change, outdated wording or assertion, then corrected case. Exercise both bee solutions, wrong hive and premature completion. Keep published games unchanged. Treat unmatched trials as usability evidence only.
2. Compare the existing inline rules with a small named condition and a stage derived from current state on two different puzzles. Use reversible and out-of-order actions. Check hint locality, differing refusals, added references and late edits. Private prototypes may expand to existing data. Adopt only if demonstrably easier across both with no behavioral loss. Otherwise document why they remain out.
3. Try black crepe on a hive and one unrelated placement. Compare live narration with current public context alone against an authoring assistant supplying a conditional scene detail in existing data. Include initial placement, later observation without the original turn, direct direction entry, fallback, undo and absence. Test a concealed item as a negative control. Compare a placement-specific field prototype if needed. Measure correctness before prose quality. Use synthetic prompts and authorized direct Terra with the existing local ledger. Report any unavailable evidence. Do not expose concealed contents or require a paid request on shortcuts. If simpler context wins, keep the format small.

### Changes from independent review

Run a matched pair on the same revised Tram and task. Give one independent author the reference report and ask the other to use ordinary reading and search. Record suspected stale prose before running cases. Check the hints after both one and two strikes, read and unread, and recover from early boarding. The counter report must reach the inscription and hint candidates without calling them hard dependencies. Test cloth and swarm sharing one target, a wrong target, actual removal and return separately from undo. Compare what a player can see when a closed container is empty and occupied. A condition about possession never grants visibility. Verify stale definitions are rejected before old receipts. Keep live checks within the authorized local Terra ledger. The Gemini hold remains in force.

## D. Acceptance

Update both author guide sections, templates, examples and developer overview. Verify the recorded Tram exchange against the current model-facing schema. Regenerate the live exchange only if the exchange changes. Have independent reviewers check the integrated diff, format coverage and reference output before closeout. Run `npm run check`, `npm test`, and `npm run docs:build`. Compare baseline traces, replay all games, verify links, record evidence, trade-offs, implementation commit and open checks in RESULTS.md and update the index.

No production deployment, account changes, public import feature, new offline interpreter, player save migration or Adaptive mechanics. Keep the ferry, cave and revised bee newcomer checks before Step 4. A change requiring further design can remain a documented experiment.
