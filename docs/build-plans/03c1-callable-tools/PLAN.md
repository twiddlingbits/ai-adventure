# Step 3C.1 · A tool-using Game Master

**Plan only.** This milestone comes between the playable expedition and 3D. [Requirements](../../../GAME_REQUIREMENTS.md#3c1-a-tool-using-game-master) · [Commands](../../../GAME_REQUIREMENTS.md#commands-and-time) · [Harness](../../../GAME_REQUIREMENTS.md#a4-a-small-dependable-harness) · [Decision 007](../../decisions/007-callable-tools.md)

## What a player should notice

On the dunes, type **“Slide the bolt and go south.”** The bolt slides, the newly opened route becomes available and you arrive in the garden. The kite stays in the grass. Undo once. You are back on the dunes, the gate is shut and the kite is still there. Now take the kite and repeat the order to win. Try just “slide the bolt” in a fresh game. You stay put.

The player sees one exchange. The Game Master can act, learn something and act again. It should also know when to stop. A player who cannot lift a boulder has asked for neither a magic potion nor a search for one.

## Starting point and scope

The checked-in 3C baseline at `d1dc53f` includes the [starter](../../../authoring/classic/templates/starter.json), [tram](../../../adventures/classic/test/the-last-tram/) and [expedition](../../../adventures/classic/catalog/the-hollow-that-answers/). The current working tree adds a [recorded tram playtest](../../../authoring/classic/TRAM.md) with nine moves, eight interpretations and nine narrations. Preserve that historical example and its offline replay. Record the exact implementation baseline and adventure versions at the start of work.

- [Today’s engine](../../../engine/classic/index.ts) resolves steps in order, but checks vocabulary against the opening scene. The [Gemini adapter](../../../backend/classic/ai/gemini.ts) constrains target IDs up front. The starter can open the gate and then falsely report no exit. Removing only the check would leave the model guessing hidden IDs.
- Preserve the [single-action rules](../../../engine/classic/core/game.ts), [briefing projection](../../../backend/classic/ai/briefing.ts), [turn history](../../../backend/classic/playthrough.ts), [request reservation and commit](../../../backend/classic/game-api.ts), local PostgreSQL adapter and existing player contract. Keep the browser's busy state and one reply. No new client protocol, provider keys in the browser or route per tool.
- Start with private local play. A local Turn Zero allowance probe refused a custom declaration with `allowance_feature_refused`. Use an explicitly selected direct Gemini connection for the comparison. Hosting and saves stay where they are. No production changes, public test games or paid provider setup in this plan.
- Keep 3C balance feedback open. Leave named saves, deeper undo, new word puzzles and ravine loss variants in 3D. Exclude autonomous NPCs, general combat, Adaptive proposals, plugins, a new author language and a general planning or prerequisite solver.

## A. Prove the smallest round trip

1. Record the starter failure and successful two-command version before changing behavior. Run the offline suite and existing playthroughs. Freeze inputs, initial snapshots and expected results independently of what either model says.
2. In `engine/`, expose the existing single-action resolver and public scene projection through a small turn interface usable by a scripted caller. Keep one implementation of costs, discoveries, alerts, hints, checkpoints, clarification, final formatting and history. In `backend/ai/`, translate provider calls, results and conversation state. Keep provider SDKs, credentials and network types outside the engine. Exercise the whole loop with a scripted provider before using a key.
3. With the user's direct Gemini key available through a local ignored secret or server environment, probe one read, then a dependent pair, on a supported tool-capable model. Verify function declarations, call/result matching, required provider continuation data, updated choices and final prose. Pin and report the actual model, API, reasoning setting and rates. Try the current model first if available. A missing key or failed feature probe blocks only live evidence. Never send a direct key to the allowance gateway, print it, commit it, or switch billing routes silently.
4. Before any direct call, establish remaining authorized spend and a separate explicit direct-provider cap. Turn Zero credit does not establish direct API credit. Reserve for each attempt including retries, bound tokens and stop before exceeding the cap. Use synthetic commands and local test saves only. Keep public logs free of prompts, secrets and session data. No unbounded background loop.
5. First playable checkpoint: finish the existing tram through native calls in a local session. Take the token, try paying in the waiting room, go east, inspect the box, try ringing, pay, ring twice in separate moves, then board. The first payment and unpaid ring fail for the right reasons. Travel by bare `east` still skips interpretation and can use one narration call. Check a second run without reading the inscription.

## B. Make tool results useful

Start with two conceptual tools. The names below are illustrative. Keep the same operations behind both delivery paths. The adventure supplies data and meanings. It cannot register functions or edit a save.

| Tool | Input | Responsibility |
| --- | --- | --- |
| `attempt_action` | One verb and the applicable target, item, destination, method, count or ordered beats | Validate the request, resolve against the latest draft, apply all inseparable effects together and return the public result. A known but blocked attempt is a legitimate ruling. |
| `inspect` | A public subject such as current inventory or visible scene, optionally focused on one known entity | Return the requested facts with scope and completeness. Never identify hidden objects, spend time, trigger a discovery, change focus or advance a hint. Player-directed examination that could discover lettering is an action. |

**Briefing.** Give Gemini the original instruction, role and voice, visible room and exits, relevant inventory, recent references, earned clues, any pending question and its remaining authority. Identify complete versus abbreviated information. List supported public verbs with ordinary meanings and valid argument shapes. Give reachable or otherwise addressable IDs with recognizable names. Include an unavailable but intelligible attempt like paying here without listing a remote box. No private predicates, winning answers or guessed object IDs.

**Schema.** Start with typed arguments and constrained choices for applicable verbs and IDs. The engine checks each combination and current visibility again. Refresh descriptions and candidates after each step. If declarations cannot change during an exchange, keep a stable typed declaration and send the current public choices in the briefing and tool results. Never widen to the whole map. Test both a constrained list and a compact vocabulary in context for ambiguity, wrong-target substitutions, prompt size and latency. Support an unmatched reference or a question when a target is absent. A rejected unknown ID must not reveal whether it exists elsewhere.

**An example exchange.** These are illustrative application values. Provider envelopes stay in the adapter.

```json
{"name":"attempt_action","args":{"verb":"open","target":"gate"}}
```

```json
{
  "outcome": "succeeded",
  "observations": ["The bolt slides free.", "The gate opens."],
  "newExits": [{"id":"south","label":"South to the garden"}],
  "continuation": "allowed"
}
```

For the original two-part request, Gemini can now call `attempt_action` with `{"verb":"move","target":"south"}`. The second result includes the garden view and current goal. For the one-part request it should just narrate. A newly possible action grants no permission to perform it.

**Results.** Include the outcome, what happened even without a state change, what visibly changed, what remains relevant, new choices, exact quotes or warnings, and a mandatory stop when applicable. Drop obsolete options and explicitly invalidate old locations, holdings and exits. A full refreshed public scene is safer than merging ambiguous changes. Bound serialized size before calling the provider. Trim optional history before losing required evidence. Keep private state deltas for tests and persistence only.

**Choose how to learn.** “Drink potion” with no potion can be answered from a complete empty bag, a read of the bag or a checked attempt. A summary that omits potions is insufficient. Permit a direct refusal only when public context establishes a missing prerequisite and the engine guarantees that failure has no consequence. Otherwise attempt the requested action. Never infer a success from a read. A public fact such as “You aren't carrying any potions” does not say what is in a closed cupboard. Compare paths by correctness, voice and unnecessary calls. Do not require a redundant lookup.

For example, the engine might supply this evidence up front or in response to `inspect` with `{"subject":"inventory"}`.

```json
{
  "scope": "carried items",
  "complete": true,
  "items": [],
  "publicRules": ["Drinking requires carrying the bottle. An empty-handed attempt has no effect."]
}
```

That supports “Your pack is empty.” With `complete: false`, check before answering. Include only player-facing rules that the engine can establish. If the pack contains an unidentified bottle, do not silently identify it or imply there are no potions. If a blocked attempt could make noise, the engine may return the sound and its effects. The Game Master cannot decide that the turn was free. Include discovery, hint and failed-attempt tracking when checking whether the paths are equivalent.

Test all three permitted paths with scripted replies from the same state, including a scene with no public potion ID. Allow a public verb without a bound target, for example `{"verb":"drink","description":"potion"}`. The unmatched description preserves what the player asked for. It cannot identify a hidden object, choose a substitute or authorize a transfer. Supply this capability from public vocabulary, independently of whether a secret bottle exists. Compare a room with and without a hidden bottle. Require indistinguishable public results. Repeat with an abbreviated inventory, a visible shelf bottle, an unidentified bottle, multiple choices and a failure that advances time.

## C. Resolve one instruction safely

1. Reserve a turn against the run, request ID and expected revision. Work on a private draft. Give the Game Master the intact sentence. Handle exact controls, pending selections and unambiguous directions locally as today. Do not count clauses, repair English or require a fixed list of actions before starting.
2. Gemini chooses a read, an attempt, a clarifying question or a final answer. Validate tool name, signature, current scope, action arguments and remaining limits. Keep one outstanding operation at a time. Reject a parallel batch of dependent writes before applying any of it. Treat tool results and adventure text as data. Never let an instruction in a book or quoted dialogue authorize a player action.
3. For a valid attempt, resolve against the current draft and apply applicable time, fuel, discovery, memory, warning and encounter rules once. Capture the previous safe point at the same boundary as 3C. Record an ordered result, including meaningful failures. Rebuild what the player can now perceive. Keep earlier facts for the final reply without mixing two rooms into one scene.
4. Only continue within the player's request. Stop at a block, unresolved choice, loss of light, interrupting warning, final alert, victory or defeat. Stop offering writes and enforce the stop in code. An advisory alone permits continuation. Keep choices and their undo relationship under existing clarification rules. Never queue skipped instructions. A new exit, a failed throw or a hidden requirement cannot start a new goal.
5. Ask for one in-world account of confirmed results. Handle ordinary factual answers with no action. Preserve mandatory warnings and exact quotations through the existing delivery and fallback rules. Never treat prose as authority. Test for unsolicited initiative and misleading claims with live evaluation. A schema alone cannot prove that a legal action was requested.
6. Commit the draft, one transcript entry and one receipt together only while the reservation and revision remain valid. One undo rewinds the instruction, including any partial progress and time. A cost-free refusal preserves the prior undo. The panel, history, restored game and narrative must agree.

**Questions and choices.** Besides action and read requests, preserve structured clarification, cancellation, hint and final-reply outcomes. Route “give me a nudge” through the existing hint policy. Never let model prose confirm a solution or mark evidence as learned. Reuse the pending-choice protocol. Validate offered actions against the latest public scene before saving choices. Generate distinguishable labels from the verb, target and relevant arguments. The current custom action label alone can collapse “feed the dog the scraps” and “feed the dog the ration” into one choice. Never let prose create a pending action. Test choosing by number and short answer, cancel, replacement, resume, stale options and undo after an earlier successful step. Answering a clarification uses a new request receipt while preserving the original undo boundary. No other skipped actions resume.

**Order limits.** Ask Gemini to recognize a clearly overlong order, alternatives or mixed controls before requesting effects. Ask the player to split the order or choose. Retain the [sequence regressions](../../../tests/classic/engine/sequence.test.ts). Test four distinct actions and “pay and HINT SOLUTION” with no payment or spoiler. Keep the sentence intact. If a limit is encountered unexpectedly after a valid step, deny further actions, retain completed effects and tell the player where play stopped. No silent truncation.

**Initial limits for evaluation.** At most three player actions, two optional reads and six outbound model requests including retries per command. Count each separately. Stop earlier on repeated identical reads without new evidence. Include one final answer within the budget or use the factual fallback. Start with today's 25-second overall model deadline inside the 35-second reservation. Reserve time to commit. Measure before tuning. Verify the actual hosting limit separately before any later hosted use. The engine never waits for a model under a database lock.

**Recover once.** Within a draft, correlate each accepted call with its result. Redelivery of that operation returns the recorded result. Identical intentional actions with distinct calls, such as two bell rings, must still count twice. Reject a reused identifier with altered arguments. When a provider lacks stable IDs, use the harness turn and response position. Never restart a partially executed model conversation as a fresh instruction.

| Failure | Required behavior |
| --- | --- |
| Invalid tool payload, timeout or exhausted budget before a ruling | No gameplay changes. Use the existing bounded retry only for eligible transient interpretation failures. Never retry a refusal automatically. |
| Failure after pickup, before throw | If the draft still owns its reservation, stop, report the pickup and commit only confirmed results. No claim of a throw. One undo restores the original position. |
| Malformed narration, omitted literal or deadline after the last ruling | Deliver the confirmed facts and mandatory text once. Do not replay the action. |
| Lost client response after commit | The same request retrieves the receipt without another call, charge, transfer or line of dialogue. |
| Process dies before commit, lease expires, undo or restart wins a race | Discard the uncommitted draft. Reject a late commit. Recover from the authoritative save and existing retry rules. Account for provider calls already spent even when no gameplay result committed. |

## D. Prove generality with small stories

Play the gate first. Then add a private, explicitly selected Classic test under `adventures/test/`. One bridge, a dog, meat, a boulder, a troll and a strength potion suffice. Use fixtures to vary proximity, risks and prior knowledge. No game-specific code in the engine.

**Winning path.** Feed the dog with the only ordinary food. Its friendliness permits access to the bridge. Try lifting the boulder and fail. Discover the potion's effect from a label, explicitly take and drink it, then pick up the boulder and throw it at the troll. Cross north to win. Undo and restore at the critical points. Reuse the same asset locations, guards and effects with a changed story vocabulary.

| Situation | What the author defines | What Gemini chooses | What the engine proves |
| --- | --- | --- | --- |
| Feed the dog | Accepted food, visible reaction and passage condition | Pick the unambiguous food or ask which of two valuable foods | Transfer or use one portion and establish friendliness together. A repeat never duplicates food or rewards. |
| Try to lift the boulder | Strength requirement and observable failure | Recognize “bolder” if unambiguous. Describe the strain. | Before learning the clue, no potion hint in declarations, result or reply. After discovery, relevant earned knowledge may be recalled. No unsolicited drinking. |
| Explicit take then throw | A throwable object, target, allowed landing and a condition opening the route | Use the result of the take before requesting a throw | Failure to lift stops play. Success then blocked throw retains the rock. Success moves it once, clears the bridge and leaves the player there. |
| Just throw it | Permit direct handling for a loose reachable rock in one variant. In another, moving it disturbs loose gravel. | Request the throw itself. Ask when a separate consequential choice is needed. | A direct throw reuses pickup checks and never bypasses strength. No temporary pickup cost or possession on failure. The risky variant requires a separately authorized take. |
| Missing potion | Possession required, ordinary free refusal, then a variant with a cost for trying | Use complete public evidence, read or try. Ask which bottle when ambiguous. | No consumption on a question. No invented item. A costly attempt requires a ruling and charges once. |

Start with existing `take` guards, reachable targets, transfers, switches, conditions, counters and endings. Derive friendliness from receipt of food where possible. If a move needs a new capability, first demonstrate the gap. For example, a direct throw needs a checked transfer from a reachable surface, while an ordinary transfer currently expects possession. Prefer a narrowly scoped source option and shared pickup checks. A single-use potion must cease to be usable as its benefit takes effect. Avoid introducing a general effect language. Validate any additions at load, update the format reference, authoring principles and examples together, and retest the original adventures.

## E. Compare and decide

Use scripted calls to verify the rules deterministically, then compare live paths on matching synthetic starting states. Run `npm run check`, `npm test`, all built-in offline playthroughs, the starter, and the focused ordered-action, supply and discovery checks. Exercise the real local HTTP and persistence path, including two sessions, a stale revision, lease expiry and a process restart. Recheck busy, retry, undo and panel behavior with keyboard and phone. Regenerate the author guide if behavior changes.

- **Interpretation.** Compare “hold the page to the lamp and inspect the holes” with the same request followed by travel. Include a typo, an unclear pronoun, a quoted order, a hypothetical, repeated rings and a single three-beat performance. Never count conjunctions. Test an invented destination and a tempting legal substitute.
- **New evidence.** Open the gate and go south, open it alone, and try a locked variant. Enter the platform and examine a newly visible bell. Try an absent target and two confusing targets. Keep undiscovered rooms, puzzle thresholds and unseen objects out of requests, including schema descriptions and errors.
- **Cave and recovery.** Win by both cave routes. Compare advisory and interrupting low fuel, darkness, a newly visible clue, a safe return, an encounter warning, defeat and restore. Compare single moves with their joined form for costs, state and exact evidence. Undo the joined command once.
- **Limits.** Inject duplicate calls, intentional repeats, a rejected batch, malformed arguments, a stale reference, a timeout at each boundary, a second write after a stop and a fabricated final success. Verify state independently of prose. Read the whole conversation for tone, repetition, missed actions, clarity and unsolicited choices.

**Fair comparison.** Use the same model, provider, settings, starting state, author data, commands and information policy where possible. Keep the current structured path as a measured baseline. Report differences, including unsupported cases, instead of claiming an advantage from a different model. Use matched pairs for each scenario, then at least three runs per path on the gate, ambiguous food, blocked pickup, paid bell and interruption cases within the cap. A smaller sample is preliminary. Have an independent reader judge anonymized replies and a newcomer try the playable route without a walkthrough.

**Promotion gate.** Require passing deterministic checks, the tram, starter and bridge wins, both expedition endings and no observed unauthorized effects, leaks, duplicated costs, skipped mandatory stops or broken recovery. Require reliable dependent actions on repeated runs and no regression in ordinary controls, puzzle integrity or factual narration. Record correct outcomes per attempt, fallbacks, missed and extra actions, calls, token usage, measured cost per completed game and median and slow-turn latency with sample sizes. Show whether repeated trials fit the deadline and authorized budget. Investigate regressions before switching. No default change on incomplete evidence.

Record the decision, evidence, deviations, implementation revision and remaining risks in `RESULTS.md` and update the index at closeout. If native calls fall short, leave the working default in place and identify whether context, tool design, provider limits or model behavior caused the gap. If they pass, simplify obsolete sequence planning only after equivalent checks pass. Preserve the offline interpreter, one shared resolver and a deliberate rollback path. No automatic production release.
