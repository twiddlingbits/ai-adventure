# Step 3E.1 · Classic readiness

**Proposed before Step 4.** [Requirements](../../../GAME_REQUIREMENTS.md#3e1-classic-readiness) · [3E results](../03e-engine-and-adventure-format/RESULTS.md) · [Independent reviews](../03e-engine-and-adventure-format/REVIEW.md) · [Turn rules](../../decisions/011-provider-turns.md)

A creator should be able to correct a bad draft, express two ways through one obstacle and trust that an interrupted order leaves a playable game. Finish with a short, privately playable Classic adventure, a tested guide and a decision about starting Adaptive. Public release comes later.

## Play it first

Build **The Night Ferry**, a two-room test in `adventures/test/`. The ferryman accepts either a pear or a bun. A clearly visible chain bars the east gangway. A folded chart can independently reveal a hidden shortcut back from the deck. A departure bell ends the trip deliberately so that the player can return to the landing first.

1. Look at the landing. East is visible. Try east before paying. The chain stops you. The panel still shows the gangway and the explanation does not disclose the shortcut.
2. Take both foods and offer the ferryman a snack. Choose the pear. Check that the bun remains in the bag and that the chain no longer blocks the way. A second offer cannot consume the bun.
3. Cross east, look at the chart, return and cross again. Ring the bell on deck to win. Repeat with just the bun and skip the chart. Both games must be winnable.
4. Save before paying. Try a compound offer and crossing with one eligible food. Replay that request before undo and verify the same receipt, inventory and location. Undo once to recover the original inventory and location. The old paid move must now return HTTP 409. Restore the named save, retry the restore itself and verify the same facts. Replaying the abandoned move must still return HTTP 409.

Use the existing private selection mechanism and a test-only scenario file. No automatic listing. Keep the draft off the public site. Record the first playable path before building additional conveniences.

## 1. Make author mistakes easy to correct

Start with the ordinary mistakes reproduced against `555c532`. Add failing load tests before changing validation. Exercise the same cases through the local runner and confirm that a corrected file plays. Preserve the public turn contract.

| Mistake | Useful result |
| --- | --- |
| Kite gate switch written as the string “false” | Identify `objects.gate.switch` and show a boolean example before checking dependent scenery. |
| A condition is empty or combines two operators | Identify the actual list entry. Require one test plus optional negation. Show how to put two tests in a list. |
| Blank bell cue | Name `objects.bell.cue.text` without inventing an array index. |
| Missing, misspelled or malformed effect, missing interaction target, missing prize placement | Name the declaration first. Distinguish a missing object, missing type and unsupported effect. A valid encounter or scoring rule must not take the blame. |
| Keypad ID typo, unknown field, malformed JSON or wrong list shape | Give a field or parse location and a correction where possible. Exit unsuccessfully without an internal stack or a dump of the file. |
| A required jewel in a shut chest with no opening interaction | Run the intended winning route and report the first failed step. Contrast this with an optional quest item behind permanently sealed glass, which already fails validation. Never present a successful load as proof of solvability. |

Check simple declaration types and required fields before cross-references. Keep one validator. Distinguish load errors from a broken walkthrough. Verify failure leaves prior saves unchanged.

Add a local, no-network check using the actual live briefing builder. Reproduce the 18 matching 500-character details that load offline but exceed the 9,000-character serialized opening budget. Check a crowded scene reached mid-game too. Report the scene, measured length and practical editing advice. Keep secrets out of public errors. Exercise the boundary just below and above the limit after history trimming and inventory abbreviation. Do not silently remove required evidence or reject an offline draft solely for exceeding a provider budget.

## 2. Test two small improvements to the format

Use the ferry and a second example for each change. Keep one source of truth in the engine and no new model tool unless a replay demonstrates a need.

- **Either item satisfies the toll.** Compare the existing [two-food test variant](../../../tests/classic/engine/bridge.ts), an authoring template and a reusable condition derived from the ferryman's actual holdings. Add a third food. Count edits, repeated declarations, ambiguous cases and extra model requests. Prefer the simplest design that lets the author define acceptance once and reuse it in the refusal, objective, description and crossing. A second example is baking with lemon or lime. Test neither, either, both, a second attempt, removal where supported and undo. Preserve concealment and pickup rules. No general expression language.
- **Visibility and passage are separate.** Keep an undiscovered route absent from the panel, briefing and tool choices. A known blocked route must be discoverable, addressable and explainable from this side. Compare a visible chain with the kite gate and a genuinely hidden path. Both faces of a shared obstruction must read the same underlying fact. Test both directions, relocking, darkness, a wrong-order crossing, undo and restore. A blocked crossing must stop the order. The model describes the obstacle from the ruling. Avoid a second map or a story-specific verb.

A new syntax must reduce repeated decisions or eliminate a demonstrated failure. Record the comparison before adopting it. Keep older games working, revise changed definitions and examples together and bump content versions for incompatible saves. Use the existing UI if it can distinguish a usable exit from a blocked one. If it cannot, change the smallest public view needed and check both screen sizes, keyboard navigation and the future mobile boundary.

## 3. Recover from interruptions and preserve conversation

Use injected failures first. The observed Terra interruption followed two confirmed actions during a four-action Shed request. The earlier Gemini issue concerns two timeouts before any ruling. Measure them separately.

| Failure point | What must be true |
| --- | --- |
| Before a ruling | No game change. A bounded retry is safe. Explain whether the player can edit or must first check an uncertain result. |
| After opening and examining, before taking | The lid stays open and the item stays put. Report confirmed progress and make the interruption visible. Do not pretend the order finished or resume it silently. Retrying a committed request returns its receipt. One undo restores the whole order. |
| Narration fails before save | Build a fallback from confirmed facts. Save the outcome and fallback together before telling the client the move succeeded. |
| Save outcome uncertain or response lost | Tell the player that confirmation is pending. Retry with the same request ID. Never claim an unconfirmed outcome. Verify reload and duplicate delivery do not repeat a payment, reward or fuel charge. Check isolation between guests. |
| Local store unavailable | Rehearse with a disposable database. With the tab open, preserve the pending request across a server restart. Separately reload the browser and read the saved revision without automatically reissuing a command or persisting private input. Review transcripts only on an isolated copy. Verify the original save, revision and a subsequent move. |

Keep six model requests, the 25-second deadline and bounded spend. Compare actual causes before changing them. No silent provider switch, player-language parser or dialogue filter. Use the three recent exchanges for reference, never as permission. Test an implied follow-up, a direction question and a joke callback. Contrast “Would that help?” with “Then open it.” Also try two short cries and a long one over three turns in the wrong room. Allow a conversational callback. The vault must remain locked and the Game Master must not invent a puzzle response. Grade tool choices, order, state, relevance, disclosure and prose separately. Flag generic replies for review even when state is correct.

## 4. Decide whether Classic is ready

1. Run `npm run check`, `npm test` and `npm run docs:build`. Keep the original six games and ten live routes, including the cinema fixture that runs outside the picker. Add both ferry wins and failed crossings. Replay offline and with deterministic tool calls before paid checks. Compare visibility, state, tools, UI and ending. Repeat interrupted orders across recovery, replay and undo.
2. Recheck the author reference in both directions. Test the documented examples. Verify the [guide’s distinction](../../../authoring/classic/FORMAT.md#where-does-the-game-master-see-guidance) between live play, offline questions and separate narration using `banter`, local guidance and `possibility`. Tie any proposal to change those features to a demonstrated need. Have a fresh author add the third food from the guide alone.
3. Run the matched routes on Terra with the existing private meter. Repeat each critical ambiguity, blocked passage, follow-up and compound order at least three times. Record numerator and denominator, model and tool calls, typical and p95 latency, fallbacks, estimated spend and outstanding holds. Stop on a double timeout or budget exhaustion. Report failures alongside isolated reruns. Check the open Gemini timeout separately before recommending that route again.
4. Have a newcomer play the ferry and cave without a walkthrough. Check if the detour cost, remaining light, noisy retreat and deliberate finish were understood. Test a refill trip before going after the second prize. Record human balance feedback separately from agent replays.
5. Require passing deterministic tests, all winning routes, no reproduced hidden-information leak, duplicated effect or lost progress, and a clear explanation of any interrupted order. Correct reproducible failures and rerun affected cases. Document remaining reliability and balance risks in `RESULTS.md` with the implementation commit, evidence and an independent review. Hold if required live or newcomer evidence is missing, or if a game can still advance through a reordered or unauthorized action, even if the final state wins. An optional-provider outage alone need not block the verified default. Recommend proceeding or holding before Step 4. Leave the decision visible in the index.

**Deferred.** Atomic exchanges and a correct answer that immediately awards evidence or ends play deserve a separate comparison when a real game requires them. Also defer autonomous characters, invented properties, Adaptive judgment, a new provider, custom code, public hosting and account work. No blanket promise of solvability or perfect prose.
