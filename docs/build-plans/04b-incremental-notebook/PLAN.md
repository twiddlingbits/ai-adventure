# 04B · Incremental notebook edits

**Question.** Over a longer adventure, can the Game Master change several facts without copying the whole notebook or making a second request on ordinary moves? [Requirements](../../requirements/thinking.md) · [Decision 040](../../decisions/040-incremental-notebook.md) · [Prior evidence](../04a-thinking-experiment/RESULTS.md). Baseline `a0d0da6`. Review independently before coding.

## What the player should notice

A player gives a parcel to a courier and leaves. Much later the courier still has it, an absent witness does not know the private message and the player cannot give the parcel away again. A new use for an object can work. A claim that the puzzle has already been solved cannot. No change to Classic or the protected lifecycle. No dice, new game mechanics, database of player saves, web integration or publishing.

## One proposal per command

Keep `rewrite` and the prior `edit` tool as explicit comparisons. Add `patch`. Send the whole module, notebook, two exchanges and command. Use the same role, reasoning, request limit and story for matched runs. Only the instructions for maintaining the notebook vary. No tools in patch mode. Example model output follows.

```json
{
  "reply": "Finch takes the parcel. You return to the wharf.",
  "edits": [
    {"find":"Parcel: player","replace":"Parcel: Finch"},
    {"pattern":"^(Location: ).+$","replace":"$1Wharf"},
    {"append":"Finch promised to wait."}
  ],
  "outcome": "playing"
}
```

- Exactly three fields. Validate reply and outcome with the session checks. Accept 0–12 edits. Each object has exactly one listed shape. `[]` retains the record. A sole `{"write":"..."}` replaces it. Append a nonblank line or passage. Nonempty `find` matches literal text, including dollar signs. In either replacement form empty replacement deletes a passage.
- Apply edits in order against an isolated string. Require a unique match. Reject repeated or empty matches, unsupported patterns, blank final notebooks after a change, overflow and malformed fields. No partial commit, no change to the author's module. Keep session limits including 4,000 UTF-16 units for the notebook. Limit search and replacement to 1,000 units each, pattern to 240 and each append to 1,000. Check every expansion before storing it.
- Use a pinned RE2-style implementation with multiline anchors. No native backtracking on model patterns. Explicitly bound pattern complexity, repetitions, nesting, number of groups and substitution work. Support numbered groups `$1` through `$9` and literal `$$` in regex substitutions. Reject missing or unmatched groups, ambiguous `$10` and other unsupported dollar syntax. Count overlapping start positions as distinct matches using the original text for anchors and boundaries. Check Unicode offsets, empty matches and accidental duplicate lines. Normalize outer whitespace only once after all edits. Document matching, limits, literal dollar behavior and unsupported syntax.
- One invalid batch permits one fresh complete proposal. Give the original frame, the rejected proposal as data, the edit index and a short actionable reason. Never run against a partial draft. Do not replay the failed command as a second action. Withhold story and outcome until accepted. If correction fails, or transport, parsing or the final envelope fails, publish nothing and leave the request retryable. No automatic retry for transport failures, unknown receipts or a depleted meter. Same-request deduplication, undo across questions, endings and reload work as before.

## Implementation and review

1. Extend the written requirements, decision record and plan. Check the plan independently against the owner’s request, privacy, failure behavior and funding.
2. Engine implements a provider-free text transformation and focused tests. Experience writes an original longer prose module, *The Night Post*, with a short opening, four places, different witnesses, a delivery, recoverable mistake, flexible method and one indispensable condition. Keep the surprise solution out of the module. Lead integrates proposal validation, correction, CLI, evaluations and docs. Keep temporary edits isolated. Only explicit local selection loads this test game.
3. Run offline regressions for shape, order, ambiguous and missing matches, escapes, captures, bounded execution, growth, repeated failures, original-frame correction, no-progress undo, terminal failure, deduplication after JSON reload, isolation, privacy, meter and both stories. A substitute can check request shape. It cannot prove model judgment.
4. Freeze synthetic commands, checkpoints and scoring before any paid run. Play a continuous route of at least 16 commands on each model and mode, including a changed object, a detour longer than two recent exchanges, a private fact absent from the module, a refusal, a false claim, a handoff and a verifiable ending. Test a fresh dense notebook with 120 unique lines, including actual regex and capture substitution. Distinguish deliberately prompted regex from spontaneous use. Do not send expected answers or future commands. Test recovery with offline substitutes. Replay failures as separate evidence. No raw transcript in Git.
5. Compare Terra and Astra on rewrite versus patch, on standard service at low effort with a 1,024-token output limit. Report completed turns, protected mistakes, wins, calls per committed move including failures, corrections, operations, input/output tokens, latency and metered cost. Inspect notes separately. Ask an independent reader to judge anonymized paired public play and check the implementation before integration. A valid edit is not proof of a true story.
6. Use the existing key and locked project OpenAI meter. Preserve the 04A row and ceiling for the owner's live game. The owner has authorized increasing the test budget as needed. Allocate a distinct bounded 04B allowance of $2.50 in the same persistent ledger. Never reset it. Require the existing ledger and verified baseline. Count failed reservations and stop on unknown receipts. Run serially. Record incomplete runs honestly.
7. Prefer patch for this game if the story stays coherent, both wins are earned, the stress record survives and corrected requests remain exceptional (at most one per ten committed moves across the long patch routes). Explain any cost or latency tradeoff. Otherwise keep it experimental. Keep the old Bell command available. Run `npm run check`, `npm run docs:build` and `npm test`. Preserve results, review fixes and commit IDs. No deployment or push.

## Independent review before implementation

Adopted the reviewer’s recommendations. Validate the outer fields, reply and outcome before spending a correction on the edits. Translate an accepted batch into the existing session response. A correction can make exactly one checkpoint. Failure adds no history or game receipt, even when there was a paid request. Require overlap, Unicode, anchor and expansion tests. Pin both budgets to the same project ledger, verify the original row before initializing the new one and test two handles against a disposable ledger. Schedule the higher-reservation runs early. Compare only rewrite and patch on the four long runs. Blind the reader to modes, private notes and code, swap order between pairs and separate prompted regex tests from ordinary play. Verify both custody and exact cargo lines. Require the private fact to be absent from the two preceding commands and replies at recall. Any critical breach rules out promotion even if the final answer declares victory.
