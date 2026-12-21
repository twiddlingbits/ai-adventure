# Step 3E.1 · Classic readiness results

**Implemented locally at `e2cfa04`. Hold Step 4.** Newcomer balance evidence is still missing. A pending independent Claude review is separate from this record. Nothing was deployed.

[Plan](PLAN.md) · [Decision 012](../../decisions/012-route-conditions.md) · [Authoring guide](../../../authoring/classic/README.md)

## What changed

*The Night Ferry* is a private, explicitly selected test adventure. The gangway is visible before payment. The player can pay with a pear or a bun, find a hidden return route and ring the departure bell to finish. Returning to the landing does not end the game. Both direct wins and the chart detour passed. The cinema remains outside the picker.

Format 3 uses `startingLocation` for a player or an object, `locations` for the map and `location` for a current position. An object can start `inside` a container instead. All seven definitions changed together. Story IDs, conditions and winning routes survived the rename. The earlier format is rejected. An independent check verified that an older save was absent from the catalog, a stale request returned 410, opening a new run started fresh and the abandoned receipt returned 409.

### Why these two additions

The old two-food bridge fixture duplicated the guard, scenery and crossing for alternate foods. Expanding a template could hide the duplication from a human, but the generated file would still repeat the decision. Listing the same alternatives at each use would also require edits wherever the list appeared. A single `stored` condition reads the accepted items from one storage operation and checks present ownership. A fresh author added a biscuit with one new object and one acceptance-list edit. Their third edit updated a sentence that named the original foods. We generalized that sentence. No objective, map, scenery, engine or tool change was necessary. The three-way choice, cancellation, every payment, return, refusal, undo and wins passed offline. A separate fixture exercised a bowl with citrus ingredients.

The kite gate hides the route until it opens. A hidden route cannot explain a visible chain. Separating visibility (`if`) from passage (`requires`) lets the same move tool try a barred crossing and stop the order. A single underlying fact can govern both faces. The shared-obstacle test includes relocking and darkness. A visible barred exit gets a public label through the existing client contract. A hidden exit is absent from the choices.

### Model context review

The backend projects the scene once for both providers. We reviewed names by asking what a model could safely conclude before acting.

| Information | Decision |
| --- | --- |
| Current scene | `currentLocationFacts`, `locationVisitCount`, `worldPremise` and `knownClues` identify the scope of each fact. Keep `mode`, `dark`, `voice`, `playerName`, `gameMasterName`, `objective` and `sideQuest`. |
| Possessions and objects | Keep `carrying` paired with `inventoryComplete`. Keep object `id`, `name`, `aliases`, `portable`, `held`, `seat` and `status`. The ability to carry an object does not establish possession. |
| Choices | `storyActions` distinguishes authored verbs from the tool's full list. Keep `id`, `aliases`, `label`, `meaning`, `target`, `argument` and `source`. Use `preconditionsMet` for general guards. Only a ruling establishes success for a particular item. |
| Navigation | Keep `exits` for labels and `routes` for IDs, aliases, labels and `wayBack`. `blockedReason` explains why an addressable crossing is barred. |
| Conversation | Keep the player's `text` and ordered `recent` exchanges with `input`, `reply` and confirmed `drops`. Clarify `focusObjectId`, `pendingChoices` and the limited exception `remoteRefusalsWithoutCall`. |
| Tools and results | Keep verb, target, item, count, beats, answer, drop method and destination tied to the declared schema. Keep explicit stop, remaining budget, outcome, observations, changes, discoveries, literal wording and post-reply warnings. No new tool. |

The author walkthrough now uses Terra. A deterministic replay checks each selected briefing, allowed verb, item and target list, actual call, returned facts and player reply. The exact direction runs locally. A separate reviewer verified that the live tool path excludes offline possibility text and optional banter and local narration guidance. The latter are available only on their documented paths.

## Evidence

Type checks, 258 automated tests and the five-page documentation build passed. The offline runner now identifies malformed declarations and JSON errors. Its optional `--check-live` uses the same serialized opening as live play, without a provider call. Tests cover the 9,000-character boundary, inventory abbreviation, history trimming and overflow after movement. A valid file can still have an unwinnable puzzle.

Injected failures covered two timeouts before a ruling, interrupted compound turns, uncertain commits, repeated receipts, isolation, undo and named restore. Disposable on-disk stores were reopened after a failed confirmation. A private HTTP smoke test also paid, crossed, retried one receipt and undid the order. A reviewer found that a malformed storage or discovery rule could blame another field, and empty or oversized final prose could hide a partial interruption. We corrected both and added regression cases.

### Live Terra trials

Local synthetic trials used GPT-6.1 Terra with the six-request, 25-second limit. Latencies include local shortcuts. Dollar figures are local estimates. Each row is a distinct run.

| Trial | Passed | Turns | Model requests | Tool calls | Median / p95 | Fallbacks | Meter increase |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Initial matched routes | 12/12 | 90 | 136 | 68 | 2.12 / 3.34 s | 1 | $0.286673 |
| Focused cases | 53/54 | 60 | 117 | 68 | 1.99 / 5.01 s | 0 | $0.083788 |
| Final format 3 routes | 12/12 | 90 | 138 | 70 | 2.15 / 3.31 s | 0 | $0.221057 |

The initial bridge narration timed out after pickup and drinking. The correct effects survived and an interruption notice was visible. That run includes one $0.061148 outstanding reservation. Its isolated replay passed without fallback. The final matched run had no new holds. No double timeout occurred. A separate live Gemini tram recording succeeded, which does not resolve the optional provider's earlier transport issue.

Each focused scenario ran three times. The unspecified ferry offer produced the correct choice in one request each time. Blocked crossings, payment then travel, refusal, ordered gate and shed requests, warning interruptions and state checks passed. One implied follow-up drew a generic reply. A serial replay missed twice in three attempts. After a prompt change asking for a relevant visible detail, all 24 follow-up and targeted controls passed, with 33 model requests and 12 tool calls. The model drew attention to the closed chest without disclosing its contents.

In the wrong location, three cries never opened the vault or invented its response. The model often asked about direction repeatedly. This is a conversational weakness despite correct state. Winning and keyword checks alone do not measure writing quality.

## Follow-up · Current facts and dialogue

The engine supplies `currentLocationFacts` with each updated briefing. The model may vary its wording and use earlier dialogue to resolve references. Only the latest engine evidence establishes what is true now. The walkthrough pairs the payment entry in `storyActions` with the actual Terra tool call. Replay checks tie each ID, target and extra argument to the corresponding tool definition.

The new eval pairs two colors and two gate states with contradictory prior replies, three trials each. The clock question needs the previous exchange to resolve “its,” but the correct color appears only in the engine’s description. The first Terra run passed 9/12. “The way south is open” left the gate’s own state implicit. Naming the gate on both sides of its switch improved the next run to 12/12, without changing any puzzle rule.

A broader check then found three redundant attempts when a player named both the action and the method. We clarified that an already completed method need not be attempted again. The final Terra run passed 44/44 including all 12 conflicts, follow-ups, ordered actions and explicit repetitions, with no fallbacks. Estimated meter increase was $0.110403. These short-answer checks test factual precedence, not literary quality. The updated seven-move tram recording reached the ending in 12 model requests. To repeat the focused live cases with a configured local budget, use `node --env-file=backend/.env scripts/compare-tools.mjs cases tools "^facts-" gpt-6.1-terra`.

## Object discoveries

The Last Tram, Night Ferry, Toll Bridge and Cat Cinema used object fields called `fact` and `clue`. The replacement `discovery` records what the player learns on examination. A list preserves the signal box's two journal entries under one object ID. An observation now reaches the Game Master explicitly, alongside any required quotation. The token and box descriptions leave the emblem to the discovery. Puzzle conditions, winning routes and hint levels stay the same.

An independent replay exposed a warning that could remove the first word of a required quotation. The regression combines examination and a warning in one move. The full offline suite passed. A fresh seven-move Terra playtest won in twelve requests with no fallback and preserved “One fare. Two rings.” exactly. The walkthrough uses that run.

## Remaining evidence

Have a newcomer play the ferry and cave without a walkthrough. Check the detour, light, retreat, refill trip, optional prize and deliberate ending. The restart tests exercised the store and HTTP boundary. A browser left open through an actual restart and a separate fresh reload remain to be observed. Revisit these checks and any independent review findings before Adaptive.
