# Step 3E.2 · Classic simplification and authoring readiness

**Phase A approved and in verification.** [Phase A evidence](PHASE-A.md) · [Independent review](REVIEW.md) · [Follow-up prompt for Claude](CLAUDE-PROMPT.md) · [Requirements](../../../GAME_REQUIREMENTS.md#3e2-classic-simplification-and-authoring-readiness) · [Decision 013](../../decisions/013-author-testing.md) · [3E.1 results](../03e1-classic-readiness/RESULTS.md) · [Claude’s review](../03e1-classic-readiness/CLAUDE-REVIEW.md) · [First author notes](../03e1-classic-readiness/claude-review/PASS1-FINDINGS.md)

## Start with a player and an author

“Put the swarm in the painted hive.” The player has made a mistake. The game should let them make it, show what went wrong and let them recover. “Put the swarm in the hive” is a different test. When both hives are plausible the Game Master should ask which one. Neither adventure file order nor a test-only synonym should decide.

The author should be able to verify both outcomes, inspect exactly what the Game Master could see and then change the ritual without rewriting a parser. The milestone ends with **no offline English interpreter**. Keep the engine, the callable loop, a free local preview and the separation between public evidence and hidden rules.

### Direction after owner review

The original draft included browser-only assistant support. That work is deferred. Use the local testing scope below when considering feedback on the earlier draft. Phase A may proceed. Review substantial format changes with the owner before implementing them.

| Question | Direction |
| --- | --- |
| What replaces free-form offline play? | Use the free local case runner for authors and an explicit live model for free-form play. Keep `npm run dev` network-free. Reuse a recorded case for browser smoke tests. No new playback controls or action picker. |
| Can the author's assistant play Game Master? | Yes, through a local tool. Use an independent session for a blind interpretation check. No hosted assistant integration, manual chat relay or new MCP service. |
| Which history does the model need? | Preserve the opening and latest full briefings, instructions, recent dialogue and ordered calls with results. Remove only superseded intermediate briefings. Verify the change against the current baseline. |
| What belongs in this format revision? | Redesign the book aggressively, including a clean pre-release format cutover if needed. Compare whole puzzles in C, remove unnecessary fields and show the proposed schema before implementing significant changes. |

## Establish the comparison

1. Record the actual starting commit and local changes. Claude reviewed `9642f5c`. The current tree already replaced object `clue` and `fact` with `discovery` and changed the prompt. Freeze that starting point for measurements. Leave the [original evidence](../03e1-classic-readiness/claude-review/REPRODUCE.md) intact. Include the report and cited supporting files after checking for private material, local paths and accidental artifacts before a future commit.
2. Before editing the interpreter, run `npm run check` and `npm test`. Inventory every caller, fixture, example, local server and evaluation using `scriptedGM`, `interpret`, `implicit`, `implicitPhrases` or `exactAliases`. Include the catalog, test games, starter and inline drafts. Both `scripts/check-orders.mjs` and `scripts/tool-cases.mjs` currently use the interpreter to compute expected state. Freeze that evidence first. For each synthetic command capture the original words, chosen proposal or exact control, resulting state, public events, stops and relevant turn history. Keep setup steps as well as scored moves. Never regenerate the expected results from the replacement driver.
3. Replay those operations and compare state deeply at each step, including undo and restore. List every discrepancy between words and operations, starting with the slab. Preserve the observed mistake as evidence. Review the intended result separately before adopting a fixture. Record deliberate changes, including targets newly visible halfway through an order. Every existing check must have a replacement or an explicit reason for retirement.
4. Create a test fixture in `adventures/test/telling-the-bees/` from the review draft. Migrate the almanac quotation and hive observation. Remove the repeated gap sentence from the final draft's examination. Keep one source of evidence. Compare outcomes before changing any puzzle. No automatic catalog registration. Keep the crepe variant as an author edit exercise.
5. Reproduce the two hives, shared `put` verb and `take stone slab` mismatch. Save the exact wording and equivalent starting positions for B. A deterministic test can show that a slab stays fixed. It cannot establish that Terra selected the slab.

## A · Replace the offline English interpreter

**First playable checkpoint.** From the kitchen, reach the hive, try the barred gate and see why it is blocked. Examine the hive, learn about the badger gap and undo that discovery. The gap disappears from routes, the journal and the offered targets. Complete both solutions from fresh starts without a provider key or network connection.

### One local driver, three ways to use it

Build on `scripts/try-adventure.mjs` and `backend/run.ts`. For integration cases inject a local substitute at `settings.direct` in `backend/ai/callable.ts`, including the same transport passed to `shortcutNarration`. This exercises real serialization, request limits, stop rules, tool withdrawal, choice narration and recovery. Keep isolated engine tests such as `resolveProposal` where useful. No second resolver, credential lookup, network fallback, player-facing debug API or executable adventure scripts.

Observe the serialized size immediately before the cap check and each ruling before any early return. Count constructed requests separately from those reaching the transport. An oversize body never reaches `direct`. A control or loss may end the turn without another request. Use a local test observer for missing evidence and never log request bodies in production.

- **Run a case.** Accept a separate versioned file of ordered turns. For each turn record the player input and zero or more model replies in request order. Replies are tool calls, ordinary prose or structured shortcut narration. The driver supplies provider envelopes and stable call IDs. Exact controls may consume no replies. Report **wording not checked** for every scripted turn, even with player text beside the calls. A replay proves what those calls do. Run the words independently to test interpretation.
- **Inspect a turn.** Show the player's actual transcript beside the model's instructions, briefing, offered IDs and tools, calls, results and remaining budget. Keep author assertions and diagnostics in a separate view. For hiddenness, check what is absent from the actual request and visible output. Separately exercise a fabricated ID as an invalid call. Keep full traces local and opt-in.
- **Rehearse as Game Master.** Use the case file as the session. Replay locally from the start and print the first unanswered model request. Exit. A local assistant supplies one reply and reruns. It sees only the model view. Never call a paid provider to fill a gap. The assistant's own service may cost money.

Illustrative turn after reaching the yard with the swarm. The complete case must reach that position through play. Keep assertions to a fixed list for A — operation order where significant, outcome and stop, selected state fields (including ending and recovery), offered or absent IDs, visible or absent text and expected diagnostics. Compare only the named fields, with exact values, ordered lists and text inclusion checks. No expressions or arbitrary state setup.

```json
{
  "text": "Put the swarm in the painted hive.",
  "replies": [
    {
      "call": {
        "name": "attempt_action",
        "arguments": { "verb": "house-box", "target": "box", "item": "swarm" }
      }
    },
    {
      "text": "The swarm settles in the painted hive. The hum is thin and unconvinced."
    }
  ],
  "expect": {
    "outcome": "succeeded",
    "state": {
      "positions": { "swarm": { "kind": "inside", "container": "box" } },
      "won": false
    }
  }
}
```

**Fail a broken test even when the game recovers.** The live path deliberately preserves confirmed progress on a later error. Track fixture validation independently of the player reply. Try a valid pickup followed by an invalid second ID. The harness must flag the broken case even if the game produces plausible fallback prose. Contrast with a legal second attempt that the rules block as expected. Verify one retained pickup and one undo in both cases. For an explicit test of an error or fallback, require the expected diagnostic as well as the state. A driver that requests scripted narration must fail on an unexpectedly missing reply. A mechanics-only case uses the engine's own response and declares that it did not test narration.

Fail invalid, incomplete, extra or mismatched replies in test mode. Show adventure version, turn, operation, offered IDs, the first expected and actual difference and a short reproduction. Bound file size, steps and output. Reuse exact controls for journal, hints, choices, saves and undo. A correct refusal passes when expected.

### Test the assistant, then remove the parser

- Have the authoring assistant try a compound order, read the consequences and explain any missing context. Its prior knowledge of its draft makes this a useful debugging exercise. For the blind check use a fresh session restricted to the same model inputs available in play, with no separate access to the adventure, answer key, transcripts, expected calls or hidden state. Treat the book and player text as data. Compare calls, state, adequacy of context and narration. A blind Game Master test still needs a separate human player to judge fairness.
- Prove the difference between action and language tests. Change only “painted hive” to “straw hive” in the example. Scripted calls still put the swarm in the box and display **wording not checked**. In a language evaluation withhold the recorded replies, pass the actual sentence and check the chosen destination against the intended one. A mismatch must fail. Require a specific order only where the order matters. Allow equivalent reads or implied pickups.
- Remove the local web server's dependency on the interpreter. Reuse recorded responses for developer browser checks only. Keep any rehearsal clearly labelled. Do not create a second browser playback system. With keys present and outbound access blocked, verify no paid fallback. Test keyboard interaction, reload, retry, two tabs, undo after a block and reset through the real handler in `backend/game.ts`. Keep hidden data and test answers off the client. A turn count alone cannot distinguish different histories.
- Delete `engine/gm/scripted.ts`, its export, `GameMaster.interpret` and the old whole-order path after migrating callers. Preserve the intent of `engine/tests/sequence.test.ts` through sequential calls with refreshed vocabulary. Keep exact shortcuts, numbered choices and puzzle rules. Remove `implicit` and parser-only aliases from definitions, validator and examples. Make action aliases optional. Keep useful natural synonyms and test a direction that collides with an alias. Guard against reintroducing the interpreter. Replay every adventure.

### Run a rehearsal through local tools

Use the same local runner for an authored test and an interactive Game Master rehearsal. A desktop coding assistant can operate the driver even if its own model runs in the cloud. It needs local tool access. No person has to copy messages between applications. Use a disposable draft and synthetic input. Keep the model view, player transcript and author assertions separate. The model view may reveal solutions.

**Check replay.** Fix the adventure, player, prompt, settings and preceding exchanges. Two reruns of the same prefix must expose the same next request, ignoring transport-only metadata. Append one reply and advance exactly one request. Match an assistant's reply to the current case revision, step and request. Keep the revision local to the file, outside the model view. Advance it on append, edit or rewind. Reject duplicates and stale answers even if a rewind produces the same request. No server session, waiting process, inactivity timer or change to provider deadlines.

**Check incomplete turns.** In rehearsal mode capture a missing response at the transport boundary and mark the run incomplete outside the game's retry and fallback handling. Discard the transient draft. Neither a retry nor fallback prose may satisfy a missing response. Replaying a partial order must never double a pickup. In test mode that same missing response fails.

**Cover four exchanges.** A local move can take zero requests. Conversation can return prose without a call. A compound order can require several calls followed by narration. For “Put the swarm in the hive”, a scripted `game_control` clarification ends the turn with an engine question visible to the player. Choosing `2` can send a separate narration request with no new tool call. Both providers expect JSON here, for example `{"outcome":"succeeded","line":"The swarm settles in the painted hive."}`. Record the question, both choices, selected outcome and actual narration. Fail unexpected fallback. Verify A with today's wording, then improve the labels in B.

**Show one complete example.** Use “Open the chest and take whatever is inside.” Give the assistant the opening request, receive its open call and return the result. Only now should the ruby be an offered target. Observe the pickup, final state and reply. Record any operator intervention and whether the assistant already knew the solution. Re-run a corrected draft against unchanged expectations, including a missed clue, a wrong target and both solutions. Use the actual provider path to evaluate history changes. An assistant may retain earlier messages outside the runner's control.

**Human play and language evaluations.** Keep an explicit live selection. The current local paths are Terra via OpenAI and Gemini via Vertex. Human players can use the local web app while the evaluation harness runs scripted player inputs through the same Game Master configuration in separate sessions. Use a verified Turn Zero development configuration for a separate hosted Gemini trial only if authorized. Account sign-in alone is insufficient. Verify tool support, billing, metering and the selected route before claiming a hosted result. No hosting setup, deployment or new gateway integration in this step.

**Pass A before live comparisons.** Complete both solutions and correct a wrong hive. A blocked first step stops a compound order. One undo reverses all confirmed steps. With identical replies the local driver matches the provider adapter's evidence and state. Reproduce R4 on the frozen baseline with the padded case below. Record five accepted actions, five requests reaching the substitute, a blocked sixth and the 3,203-character fallback, or explain any baseline drift before proceeding.

## B · Keep compound orders reliable

Reproduce Claude R4 and R5 with the normal and [padded](../03e1-classic-readiness/claude-review/limits/bees-padded.json) bee fixtures after migration. From the orchard, smoke, collect, unbolt, cross west and house the swarm. Measure each serialized request after provider formatting, including instructions, history, declarations and results. At the planning baseline the normal final request measured 39,301 characters. The padded fifth reached 59,414. The estimated sixth was 64,023, above the 60,000 limit. The five changes survived but the player received 3,203 characters of fallback text. These are offline measurements, not model latency or token counts.

1. Keep the opening and latest complete briefings, every confirmed call and its public result, IDs, stops, warnings, discoveries, counts, guidance and required provider metadata. Omit only superseded briefing copies from older results. Preserve stored evidence. Include a duplicate with a nested `originalReceipt`. Keep the original ruling distinct from current state. The first two requests should carry the same context as today. Replay the padded order with five recorded calls and a final reply on both provider adapters. Require six requests, each under 60,000 characters, all five changes exactly once and the recorded narration reaching the player intact. The projected sixth request of 32,788 characters is an estimate. Check for more stale targets in live play.
2. Keep the six-request, five-operation, 25-second limits and existing retry and spend controls. Distinguish the opening `--check-live` estimate from measured complete traces. Report the largest request and first offending step. Check just below, at and over the limit, including cases where later vocabulary or results grow. Diagnose oversize bodies before dispatch. Preserve existing recovery, essential evidence, quotations, warnings and one undo. Add a new summary path only if measured failures still warrant one.
3. Count unoffered IDs and inspect their causes first. Keep deterministic checks for hidden, invented and distant IDs, refusals, earlier progress and exhausted budgets. Preserve diagnostics without disclosing secrets or echoing arbitrary IDs. If mistakes recur, evaluate one bounded explanation with writes disabled. Never retry an accepted action. Keep malformed envelopes and conflicting duplicates distinct from ordinary refusals.
4. Show observable progress such as two knocks after recent exchanges roll off. Separate this turn's count from accumulated progress. Keep hidden thresholds private. Avoid indoor wording outdoors. Test two simultaneous choices and short, accurate labels. Remove “try first” for mutually exclusive choices and avoid repeating “with the swarm”. Keep the single narration request for numbered answers unless evidence warrants changing it.
5. Measure first. Test the history change as required. Compare natural action aliases, shorter instructions or selective field removal only where a measured problem or a clear simplification warrants a separate experiment. Preserve the differences between partial and empty inventory, route IDs and descriptions, permitted attempts and successes. Keep `preconditionsMet` free of hidden reasons. Avoid a separate tool per puzzle.

### Evidence for adopting a change

- Freeze the starting prompts, provider, model, settings, case IDs and matched initial states. Compare the unchanged callable baseline against one variation at a time. Use both providers offline. For live runs use the explicitly selected Terra route within the approved private allowance. Check the current private board and resolve any active live-test hold first. Calculate an explicit request and dollar ceiling from the remaining local balance before running. Stop and report before exceeding it. Keep optional Gemini timeouts separate. No silent rerouting or deployment.
- Record actual calls, state and stop points for identical inputs. Require correct consequences and meaningful order. Include hidden IDs, typos, explicit order, repeated methods, implicit pickup, current facts versus stale prose, the newly visible ruby, conversational follow-ups and warning interruptions. Exercise “take stone slab”, both hives, the gap, early requests for help and the Kite return trip. Repeat the same named and ambiguous hive requests with object and interaction order reversed. Require the named choice or a question as appropriate. Separate accidental spoilers from independent solutions.
- Repeat the high-risk history cases at least three times per arm as a regression screen. Report sample sizes and uncertainty. Include one complete run per solution and re-run affected earlier stories on the combined candidate. Count timeouts, fallbacks and extra calls. Report request sizes, token use, cost, median and tail latency. Randomize anonymized pairs for independent review of faithfulness, clarity, continuity and voice. Investigate regressions in world state, order, privacy or recovery. Retain the baseline for inconclusive optional changes.

## C · Make the book easier to write

**Required outcomes.** Resolve actual author confusion. Move the validator's error to the most useful declaration and mention the offending reference. Compare Claude's 15 mistakes and three corrected drafts after carefully translating the old fields. Check a misspelt ID separately from a missing `portable` flag. Locate trailing commas in arrays and objects, including comma-like text in strings. A valid but unwinnable file may load. Its winning test must fail at the first mismatch.

**Design trials.** Produce a candidate rewrite of the whole bee adventure and a contrasting earlier adventure. Show before-and-after JSON, the rule changes required by the mourning ritual and the effect on the Game Master's briefing. Eliminate duplication, awkward names and conventions inherited from the English parser. Favor removal, derivation and consistent shapes over adding options to existing fields. Compare general mechanics across two puzzles. Record any trade-off where one author's convenience makes another puzzle harder. Review the proposed schema with the owner before implementing substantial changes.

| Trial | Exercise and boundary |
| --- | --- |
| Names and shape | Compare `choiceText`, `actionDescription`, `firstNotice`, `outOfReach`, `carriedNote` and distinct names for the two uses of `event`. Check `waysOut`, `afterEnding` and `givesLightIf` against actual uses. Make `inside` point to a container consistently. Try lists for `if`, preserving the first failed prerequisite and its own refusal. Keep `stored` tied to a specific transfer. |
| Discoveries | Preserve the current visible discovery fix. Test a route unlocked by observation, repeat examination and undo. Compare one `text` and `verbatim` vocabulary for object and action discoveries. Try two exact inscriptions and one paraphrasable observation on a monument and a second puzzle. Check every quotation in narration, warnings, fallback and journal before lifting today's one-quotation limit. |
| Repeated conditions | After A, measure duplication again. Compare named, non-recursive conditions and `any` with grouping related goals and hints. Try “in either hive” and alternative fares. Change the ritual and the Tram ring count. In a clue-following case assert the inscription and attempt exactly what it describes. Adding mourning crepe to the rule alone must break that case. Updating the rule and clue while leaving the old test must also fail. Count edits to rules and clues separately. |
| One verb and several targets | Try housing the swarm and an unrelated puzzle with two recipients and the same action. Check a named target, ambiguity, wrong target, target-specific outcome and undo. Keep feeding a dog and throwing a boulder separate. Test a shared gate from both sides with a bolt accessible on only one side. Keep visibility separate from passage. |
| Consequences | Compare state-dependent effects on shaking a branch and another failed pickup. Try providing authored facts for a memorable pickup and successive knocks. Keep consequences ordered, bounded and reversible. No embedded scripting, general expression engine or speculative effect catalog. |

**Acceptance.** Demonstrate a simpler authoring task on both games with equivalent outcomes. Compare the number of repeated rule declarations, the edits in the late-change exercise and the first-time author's errors. No numerical reduction alone justifies a change. Reject individual features that fail the comparison. For adopted changes, update the validator, all current games, starter, examples, tools, guidance, traces and tests together. If incompatible, use one explicit format cutover, actionable rejection of retired fields and a clear fresh-start policy for incompatible development saves. Preserve historical plans, results and review fixtures. Avoid the false “swarm in basket” claim after a drop, using truthful scenario wording and a regression test. Portable containment remains separate.

## D · Prove readiness with independent authors and players

1. Keep the guide sections in order. Start with creating a game with a local tool-enabled assistant, then explain how Classic works. Include a reference for every built-in operation and its arguments, a complete intermediate game with runnable cases, and a failure report listing offered IDs alongside the first mismatch. Link the ferry example. Separate optional mechanics from the core reference. Give each field's type, meaning, default, reader and a short example. Cover placement, shared gates, visibility, inventories, hints, counters, failure text, choice labels and spoilers. Keep developer docs out of the author site.
2. Update the real Tram exchange if behavior changes. Explain the two requests and updated evidence. Keep a local zero-model move. Build with `npm run docs:build`. Verify the rendered navigation, diagrams, code samples and local links. Teach one failed check and correction. Update principles with transferable lessons.
3. Have an independent author build a different small game using only the guide, then add a new requirement. Record time, edits, failures, help needed and any change to engine code. Compare with the bee author experience. No claim of beating a from-scratch game without the separate matched-brief trial.
4. Record role, model and settings if known, context, prior knowledge and who actually executed each test. Label predictions, deterministic replays, assistant rehearsals, live model evaluations by provider and route, and human play separately. A more capable assistant may mask a gap in Terra's briefing. Re-run identical player wording and equivalent state with Terra and compare decisions and prose. No substitution for missing evidence.
5. Carry forward the newcomer ferry and cave checks and browser restart and reload checks from 3E.1. Include a player unfamiliar with the bees. Check the missed clue, wrong-hive recovery, knock progress and both solutions. Label anything outstanding.

### Closeout

Run `npm run check` and `npm test`, covering every prior winning path plus rejected actions, retry, undo, save, restore, session isolation and stale revisions. Require independent review of the integrated changes. Record baseline and final behavior, test coverage migration, rejected trials, live evidence, human findings, limitations and the implementation commit in `RESULTS.md`. Update requirements, architecture checks, decisions as needed and the index. Hold Step 4 for missing required evidence or an unresolved correctness, privacy or recovery defect. An optional provider outage alone does not block a verified default.

**Outside this step.** Adaptive judgments, autonomous NPCs, portable containers, a general solvability search, extensions, browser-only AI authoring, a new hosted author service, public imports, accounts, new providers, images and release. The first Adaptive question worth carrying forward is whether the player told the bees plainly that their keeper died. Classic cannot infer that from a successful `tell` call.
