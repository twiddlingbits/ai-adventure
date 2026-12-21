# Step 3E · Engine and adventure format simplification

**Approved for private implementation.** [Requirements](../../../GAME_REQUIREMENTS.md#3e-engine-and-adventure-format-simplification) · [Callable results](../03c1-callable-tools/RESULTS.md) · [Recovery](../03d-recovery-and-puzzles/RESULTS.md) · [Architecture](../../architecture/)

## What should get easier

A player can ask for something they suspect is inside a chest. The author can put it there once. Opening the lid changes what the player sees, what the Game Master can attempt and what the engine will allow. No special verb for a ruby. No second copy of the contents in the room description.

**The Customs Shed** is a proposed two-room private Classic test. Start in a shed with an opaque chest and a west exit to the quay. The goal is to bring a missing jewel back to the quay. An empty-handed visit leaves the way back east open. Make the successful route playable before broadening the format.

1. Try **“Open the chest and take the ruby.”** The author knows what is inside. The opening briefing contains no evidence for or against the player's guess. The Game Master asks to open the chest. The engine checks the lid, reveals the actual contents and refreshes the available targets. Only then can Gemini request a pickup.
2. Go **west**. Arrival with the jewel wins. Describe bringing it back. If the ending says the traveler handed it over, require a real transfer. Otherwise it remains in inventory.
3. Undo the crossing, then undo the joined order. The chest is shut and its contents hidden. Try opening alone. Nothing leaves the chest.

## Baseline and unresolved work

Start from `45f4e8e`. The [original comparison](../03c1-callable-tools/RESULTS.md) favored callable play on correctness, 61/62 versus 52/62. Blind prose preferences were close. Treat the change as a gain in handling intent. Do not assume better writing, lower cost or a simpler engine.

The change from `5b46bdb` to `529a82f` retired the second live path. Production TypeScript under `backend/ai/` went from 647 to 487 lines. Under `engine/` it went from 2,968 to 2,973, excluding tests. The latter includes unrelated milestone work. Line counts describe where code changed. The test of simplification is whether fewer places must agree when a rule changes.

- [The turn coordinator](../../../engine/classic/index.ts) already uses [one resolver](../../../engine/classic/core/game.ts). Offline sequences check proposed steps against the initial vocabulary. Live play gets fresh facts after each operation. They separately collect evidence, notices, stopping points and recovery information. An internal typed action is still useful after retiring whole-order live proposals.
- [Format 2](../../../engine/classic/format/adventure.ts) starts objects in rooms. Stored items normally leave ordinary reach. A take requirement alone would expose the jewel early. A named removal interaction risks advertising its contents. Making all storage reversible would refund the tram fare and return the dog's meal.
- The [3D baseline](../03d-recovery-and-puzzles/RESULTS.md) includes five saves, 20 undo boundaries and 195 automated checks. Intermittent timeouts remain. Compare later changes against the current callable implementation. Keep the retired adapter in Git history.

## Decisions

The owner accepted the recommended starting points. Use one typed switch for the lid and a checked first-use notice for an independent, one-time interruption. Keep a larger property system and freely composable effects as comparison designs. See the [authoring comparison](AUTHORING.md).

| Question | Recommended starting point | Alternative and cost |
| --- | --- | --- |
| How should the game handle a bad tool argument? | Prefer a normal blocked result when the attempted action and visible obstacle are clear. For an invalid request, offer one bounded correction using public facts if safe. Never guess a replacement action. | Blind retries spend more and can repeat the error. A blanket conversion of invalid calls into in-world outcomes could hide real faults or leak secrets. |
| Who decides the next action? | Keep Gemini in charge of live sequencing. Share how confirmed operations stop and become one turn. Keep the small offline interpreter for play and use scripted operations for precise parity tests. | Have the offline interpreter also choose its next operation from each refreshed scene. Do this only if it retires a complete execution path without building another language parser or losing existing offline behavior. |
| What does being inside mean? | Allow one level of initial placement in a fixed container. Explicitly opt into revealing and retrieving contents. Derive visibility and access separately. Ordinary pickup uses existing checks. | A specific extraction interaction is useful for a sealed mechanism but awkward for every possible object. A container tree would add movement, lighting and cycle rules without a current player need. |
| How much state can an author define? | Try the existing switch first. Where independent facts really change independently, compare a small set of declared, typed flags on the same object. Only authored actions may change them. Keep placement, fuel, counters and answers checked by the engine. | One exclusive state such as locked, closed or open works for a simple lid. A general property map with arbitrary effect lists adds ordering, validation and conflict rules. Require evidence before adopting either as the common format. |
| Can one action change two facts? | Allow the alarm example to update the lid and the armed flag together and issue an interrupt as one checked action. Test a second use before generalizing. | If we choose single changes only, keep the one-shot alarm as a paper test. Use an existing interrupting resource warning for the playable danger case. Record the remaining limitation. |
| Where should authoring get simpler? | Let the assistant express everyday patterns using existing rules and show the creator what those rules mean. Use a new engine concept only for a behavior the author cannot express cleanly. | A new universal rule language may shorten a file while increasing the work of understanding, testing and revising it. Compare both tasks. |

**Unchanged boundaries.** [Live tools](../../decisions/009-live-tools.md) remain `inspect`, `attempt_action` and `game_control`. No model write to arbitrary state. Keep [implied handling](../../decisions/008-implied-pickup.md), exact local controls, no parsing of live English by the harness, private story selection and a single public turn protocol. A hint or read cannot satisfy a discovery requirement. Retry an eligible provider failure before a ruling at most once within the existing deadline. HTTP replay returns a receipt without running the action again.

## Build sequence

Before changing any code, freeze the existing scenarios and collect the baseline described in section 2. Keep the first implementation change limited to diagnosing the rejection.

### 1. Diagnose and recover from rejected operations first

Start with The Kite Line. Use a fresh synthetic game and a stubbed provider. Ask to walk through a bolted gate and **then** unbolt it. Try a typo, a paraphrase and an obstruction in a different story. The first attempted crossing should leave the player outside and the gate shut. The reply should explain the visible bolt. Never silently reverse the order. Reverse the player's instruction explicitly and verify that opening first allows passage. Asking whether either plan is possible must change nothing.

**A method can be part of one action.** In [The Kite Line](../../../authoring/classic/templates/starter.json), “open the gate, then move the bolt” can describe the same operation twice. The interaction defines moving the bolt as the way to open the gate. Accept one opening, one cost and no travel. With a different authored lock, trying to open before unlocking must fail. Keep explicit repetitions with separate consequences distinct.

**What we know.** During private play the original submission and a manual retry both reached `invalid_proposal`. One attempt also needed a transport retry. The [handler](../../../backend/classic/game-api.ts) groups several checks together. The [tool schema](../../../backend/classic/ai/callable.ts) allows both object and route IDs in the target list. A move using an object ID is a plausible reproduction. The original offending field is unknown.

**First deliverable.** Preserve the player-visible reference across manual retries. Give each submission a separate internal attempt identifier. Preserve the original request ID and receipt semantics. For each failure, record the stage, model request number, tool position, allowlisted tool and verb if known, field path, expected kind, received kind, stable reason, elapsed time, accepted action count and recovery outcome. Distinguish transport, malformed envelope, invalid arguments, unavailable target, valid rule refusal and unusable final prose. A diagnostic might say `attempt_action · move · args.target · expected route · received visible object · 0 actions applied`. A missing target can be valid. Never force every failure to name a field.

Use bounded categories for unknown keys, values and private references. No raw input, player or session identity, credentials, payloads, thought signatures, hidden IDs or free text in logs. Return only safe feedback to the model and the ordinary in-world result to the player. Keep the reference for genuine service failures. Test that a developer can identify the failing field on two different attempts while known secret markers never appear in output.

**Recovery proposal.** First inspect the new evidence. Teach Gemini how to describe an obviously blocked request when there is no eligible route, and use the ordinary resolver for any attempt with costs or consequences. If the operation is invalid but recognizable, make no changes. For an unambiguous blocked first step, stop further actions and allow narration only. Never offer a correction that can unbolt or move after that stop. Force an attempted unlock from the model after the block and verify the gate stays shut and the blocked result is preserved without extra cost. For an ambiguous intent, ask the player. Only when the same operation can be retried safely with corrected arguments, consider one correction before any accepted action. Keep the intent, verb and target fixed. Share the existing retry allowance and deadline. Never repeat a confirmed operation. If the model fails after an accepted step, deliver that step's factual result. Keep malformed or conflicting calls and unknown targets fail-closed. Do not add a gate-specific parser.

Force wrong target kind, unoffered ID, wrong argument type, invalid final text, silence, timeout then invalid proposal, and a duplicate request after a successful commit. Check state, inventory, time, pending choices, receipt, reply and next briefing. Confirm the normal blocked case requires no Retry button. Escalate any repeatable service failure separately from a game refusal.

### 2. Protect the behaviors we already like

First record the current results and expected operation traces. Use synthetic commands and disposable saves. Compare like-for-like operations, separate from whether a language adapter picked them correctly.

| Case | Evidence to preserve |
| --- | --- |
| Kite Line | Open the gate and go south without the kite. No victory. From the garden ask to go north, fetch the kite and return to the starting spot. Confirm movement, pickup, return and victory. One undo returns to the garden empty-handed with the gate open. |
| Remembered placement | After dropping an item and crossing into another room, ask where it was left. Report the witnessed location without asserting the item is still there. Avoid repeating the same scenery on focused follow-ups. |
| Changed reference | Change the compass directions and object names. “Here” still refers to the place where the request began. Ask whether the trip is possible and verify nothing moves. Interrupt after pickup and verify there is no invented return. |
| Tram and cave | Compare two separate strikes with one counted action. Check intermediate clues, costs, exact inscriptions, an advisory and an interrupting warning, darkness, defeat, both cave solutions and the optional prize. |
| Toll Bridge | Test an implied pickup, ambiguity, failed lift, direct throw and a timeout after a confirmed pickup. Preserve the held item. A retry cannot duplicate it. |

Run the existing offline routes. Capture a pre-change sample on the original revision for the existing games only, including the blocked-order case in section 1. Do not send real playthroughs to the model for testing.

### 3. Compare adventure descriptions on paper

Use the same brief, required outcomes and one revision for each candidate. Start with unmodified format 2 and its current guide. Compare clearer guidance on the same format, narrow placement and access rules with declared state only where needed, and general properties with composable effects. Show short data excerpts and the plain-language explanation an author would see. Mark unsupported cases. Build only the selected option.

| Example | What should be easy to say and change |
| --- | --- |
| Customs shed | Put one jewel inside the chest. Change one to two, then make the lid transparent. The author should not have to rewrite object lists, action labels, clues or model prompts to keep them synchronized. |
| [Flashlight control](../../../tests/classic/engine/lighting.ts) | Remove the battery while the switch is on. The beam vanishes. Reinsert the battery. With the original switch unchanged the light comes back. Now make removal require switching off first. This should need only a guard. |
| Flooded observatory | Fit a cell, switch on a radio and send a warning. Revise it so removal is allowed while on and resets the switch. Reinsertion must leave the radio off. This requires a second lasting change. Derive “cell fitted” from placement in both versions. |
| Museum plaque | Accept river and stream. Later include brook. Describe this to authors as a list of accepted answers. Keep the solution private. Try making the reward a revealed clue instead of a changed switch. Check whether testing an answer can be separated from its effect. |

Ask an independent authoring assistant to draft and revise from the briefs. Count independent facts, repeated conditions, dummy objects, edits per revision, unsupported behaviors, author corrections, time and model usage where measured. Report paper predictions separately from measured work. Verify the selected design with the same behavioral cases. Keep the simplest option that preserves intent and demonstrably removes a repeated decision or makes an otherwise unsupported behavior possible. Report ties. A shorter file alone is insufficient. This comparison contributes evidence to the [authoring goal](../../../GAME_REQUIREMENTS.md#authoring-tests). It cannot establish the separate claim about building a game from scratch.

**Review the comparison before changing the format.** If a larger mechanism appears necessary, bring the new evidence back to the owner. Keep the playable test small and the unsupported cases explicit.

### 4. Share turn handling, then replay the old games

Keep Gemini messages and call IDs in [the backend](../../../backend/classic/ai/callable.ts). In the engine, let live requests and scripted operations use the same single-action checks. Collect confirmed steps in order, apply mandatory stops and produce one result with notices, required words, discoveries, danger transitions, clarification and factual fallback. Reuse the existing [run and recovery logic](../../../backend/classic/playthrough.ts).

Use a scripted caller of `GameMaster.converse` to choose a newly revealed target from the updated briefing. Also win via separate commands in the offline interpreter. Compare final and intermediate state, available targets, observations, warnings, outcome, undo and replay. A planned offline sequence can know an unattempted tail that live play cannot. Never invent one to force identical wording. Preserve narration for numbered choices where needed. Retire branches only after checking their callers, tests and offline authoring use. If the shared design needs more special cases, retain the smaller helpers and document why. Replay all existing adventures before introducing chest behavior.

### 5. Make the chest playable and test its limits

Use `adventures/test/` and explicit private registration. Keep variants as fixtures. No new UI or public endpoint is expected. Validate one starting place per item and all references. Reject cycles, unsupported nesting, conflicting state, unknown properties and references to undeclared targets. Keep adventure data inert. If a format change is necessary, version it, update existing games and templates together, compare their old and new routes and explain any fresh-start requirement. Never reset an active playtest to run the comparison.

A closed, opaque chest with a hidden jewel and an otherwise identical empty chest must give the same public scene, tool declarations, model briefing and observable response to premature guesses. Compare with the same input and prior knowledge. Include IDs, aliases, action availability, errors, hints and read tools. A player's own words may mention a ruby. They grant no knowledge or permission. Do not rely on a model keeping an exposed secret.

| Variant | Expected result |
| --- | --- |
| One ruby | A checked open reveals it. A checked take moves it once, observes normal portability, guards and costs, and removes it from the contents. Closing and reopening never duplicates it. |
| Empty or wrong item | Report observable emptiness or what is actually present. The chest stays open. No fabricated item, substitute pickup or implied success. |
| Two distinct rubies | Show distinguishing details and ask which. Save and resume the pending question, choose one, then undo the whole order. Cancel leaves the opened chest and takes neither. |
| Locked | Opening fails without revealing contents. Do not fetch a key or solve the puzzle. In a keyed variant, explicit unlocking with the correct key leaves the lid shut. |
| Alarm | A one-time alarm on opening interrupts before pickup. The open lid and spent alarm persist. Close and reopen without a second alarm. From the interrupted state a separate pickup is possible. Undo that pickup to leave the chest open, then undo the opening to re-arm it. Replay cannot spring the alarm twice. |
| Glass, darkness and memory | A visible jewel behind glass can be examined but cannot be taken. Darkness must not assert emptiness. Leaving and returning, or closing after seeing it, preserves learned information without granting current reach. |
| Failure after opening | Fall back to the confirmed opening and visible contents only. Do not retry the pickup automatically. Restore and undo return the right state, evidence and transcript. |

Confirm the agreed approach against these variants. A trap that changes independently of its lid is a stronger case for separate state than three mutually exclusive lid positions. If the alarm stays a paper test, exercise the warning alternative from the decision table and label the omitted variant. Test the same behavior with a renamed container and different contents using data alone. Do not add a tool for opening chests or an unrestricted effect interpreter.

### 6. Decide what earns a permanent place

- Run `npm run check`, `npm test`, the previous offline scenario checks and new recorded-operation replays. Include changed rooms, visibility, shortcuts, duplicate requests, failed actions, saves and recovery. Compare the author file, actual tool results, final prose and panel separately.
- Run matched private Gemini trials with the same game versions, commands, model and settings, recording intentional content differences. Start with the seven existing routes. Repeat the blocked order, return trip, ambiguity, question and interruption cases at least three times each. Test new chest cases separately with at least three live trials per critical variant. Compare their outcomes against authored expectations. No earlier build supports a direct comparison. Check ordering and unsupported actions even when the final state looks correct. Record timeouts and retries separately. Use the shared meter, check the remaining approved allowance before running and stop on a double timeout. No deployment.
- Report player outcomes, mistakes, hidden-information leaks, unsupported effects, per-turn model requests, tool operations, typical and 95th-percentile latency, observed cost and unconfirmed holds separately. Compare only matched samples. Check public projections and permitted tool arguments exactly in deterministic tests. Judge meaning and continuity in live prose. Explain any regression or extra model request. A failed route cannot be counted as a saving.
- Have a newcomer play without a walkthrough and an independent reviewer check the evidence. Require all deterministic cases and original winning paths, no reproduced leak, unintended transfer or replay side effect, and a correct explanation for partial success. Resolve material regressions before proceeding. Document skipped or unreliable live checks explicitly.
- Update [authoring principles](../../../authoring/classic/PRINCIPLES.md), format examples, engine guidance and diagrams for adopted behavior. Verify links and rebuild with `npm run docs:build`. Record the implementation commit, before/after evidence, rejected alternatives and open questions in `RESULTS.md`. Update the [index](../README.md).

**Outside 3E.** Step 4 owns Adaptive judgment, remembered promises, improvisation and character behavior. Public hosting changes, arbitrary plugins, a visual editor, a new authoring service and a general scripting language are outside this step.
