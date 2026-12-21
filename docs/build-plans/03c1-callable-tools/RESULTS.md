# Step 3C.1 · A tool-using Game Master

**Current decision.** [009](../../decisions/009-live-tools.md) adopts callable tools for all live games. The original comparison below records why the preview initially stayed private. Retrieve the former live implementation at `5b46bdb` for historical comparison.

**Initial decision on December 19, 2026. Keep the preview opt-in.** Gemini handled dependent actions much better when it could see the results of its own calls. Median turn time barely changed. The model sometimes mistook a question for permission to act during development. We need stronger evidence on that risk before changing the default.

[Plan](PLAN.md) · [Private preview and setup](../../../README.md) · [Author walkthrough](../../../authoring/classic/ENGINE.md)

## What changed

Implementation `67547d9`. The starting engine was `d1dc53f` with the plan at `8a18c0f` and initial scenarios at `390d770`. The comparison runs the structured adapter and callable adapter against the same current rules, including new item handling. This isolates the way Gemini interacts with the engine. It does not compare providers or time two historical builds.

The Game Master can request public facts, attempt one action or use a game control. The engine checks each attempt against the latest draft. A successful action refreshes what Gemini can see and do. On “slide the bolt and go south,” the route only appears after the bolt slides. A rejected action or interrupt stops further changes. One command has one saved reply and one undo. If the conversation breaks after an action, preserve confirmed results and give a factual account of the stopping point.

The preview bounds a turn to two reads, three actions, six provider requests including any retry, and a 25-second deadline. The default structured path and offline interpreter remain available. The direct Google connection stays local. The public protocol, production service and deployment credentials are unchanged.

## Paired tests

We used global Vertex Gemini 3.8 Flash with low thinking and requested Priority on both paths. The runner used three workers. Within a pair it started with the baseline on the first trial and reversed order on the next repeat. The 42 scenarios included ten tested three times each. These included the gate, ambiguous food, blocked pickup, paid bell and interrupting warning. The tests compare game outcomes with expected results from individual steps. A pass says nothing about literary quality.

| After reconnecting, 62 trials per path | Structured | Callable |
| --- | ---: | ---: |
| Correct | 52 | 61 |
| Median turn | 3.744 s | 3.727 s |
| 95th percentile | 10.249 s | 9.131 s |
| Provider calls | 112 | 113 |
| Input tokens reported | 242,330 | 245,947 |
| Output including reasoning | 10,750 | 12,534 |
| Estimated USD from usage | 0.2221 | 0.2315 |
| Missing usage receipts | 1 | 0 |
| Factual fallbacks | 0 | 0 |

Turn times include all calls through the engine and errors, excluding browser rendering and save I/O. We use the middle pair's average for an even sample and nearest rank for p95. One-call turns took a median 2.34 seconds (22 trials), two calls 3.90 (27), three 6.21 (11). One turn took four calls and 8.77 seconds. The inventory shortcut needed none. A longer chain costs time even when the overall median holds steady.

The structured path missed all three gate crossings, two newly visible targets and two throws requiring both an object and a recipient. All three ambiguous food offers produced invalid choices. The callable path missed one food choice. We then let Gemini omit the undecided item so the engine could offer the currently valid items. A **separate** 16-trial follow-up passed all 16, including three food offers. Neither the paired score nor the route scores include that retest.

## Whole games

Each path received 62 moves across seven routes, including two versions of the tram playthrough. The games used format 2, The Kite Line and The Toll Bridge v1, The Last Tram and The Hollow That Answers v7. These runs preceded the final prompt and edge-case changes.

| Route | Moves | Structured result and estimated USD | Callable result and estimated USD |
| --- | ---: | ---: | ---: |
| Kite Line | 2 | Unfinished 0.0071 | Won 0.0079 |
| Toll Bridge, explicit pickup | 9 | Unfinished 0.0242 | Won 0.0292 |
| Toll Bridge, direct throw | 7 | Unfinished 0.0194 | Won 0.0238 |
| Tram without inscription | 9 | Won 0.0297 | Won 0.0258 |
| Tram, recorded route | 9 | Won 0.0294 | Won 0.0288 |
| Cave, echo | 12 | Won 0.0390 | Won 0.0424 |
| Cave, notebook | 14 | Won 0.0377 | Won 0.0413 |

Callable won 7/7 with 111 calls, 226,722 input and 7,754 output tokens, no fallbacks, a 3.709 s median and 7.775 s p95. Structured won 4/7 with 109 calls, 222,334 input and 5,241 output tokens, four fallbacks, a 3.900 s median and 9.312 s p95. Reported usage gave estimated totals of $0.1991 and $0.1864 respectively. Five structured requests lacked usage receipts. Failed routes and missing receipts make the costs unsuitable for claiming savings.

## What still needs attention

- **Player intent.** In the first batch, Gemini spent a token when the player asked whether they could pay and ring. We added clearer examples of questions and requests. The larger comparison handled all 12 questions and three polite orders correctly. A legal action can still be unwanted. Test new phrasings, quoted instructions and changes of mind before promotion.
- **Repetition and prose.** Gemini can compress two separate rings into one counted performance. Check costs and interruptions where those differ. A blind reader of 48 earlier pairs preferred callable 17 times, structured 16 times and tied 15. Some replies ran long or left the stopping point unclear. No clear storytelling win. A fabricated success in prose cannot change state, but can mislead the player.
- **New player.** An independent player finished the bridge in ten commands without a walkthrough. Their run exposed an inconsistent bottle description, now corrected. The short item label and room description must agree after drinking.
- **Network and price.** We kept interrupted trials separate. A serial rerun of 14 affected cases after reconnecting scored 14/14 callable and 9/14 structured. Some calls received Priority in smaller tests. Every usage receipt in the main paired and whole-game runs reported standard service. The data cannot establish a speedup from Priority or from this key. Estimated costs use [Google's listed rates](https://cloud.google.com/model-garden/pricing) for the reported tier. They exclude missing receipts. The local meter conservatively reserves for those calls and is separate from billing.
- **Schema size.** A smaller declaration without target enums passed 20/20 versus 19/20 for the constrained version on the same subset in a separate run. It saved about 2,000 input tokens overall. Network conditions differed. Keep current-scene choices until a repeatable benefit justifies changing them.

## Verification and reproduction

Type checks, the build and 174 offline tests passed. Independent review prompted further checks for stale choices, repeated call IDs and incomplete inventory. Desktop and mobile browser checks covered pending input, losing an HTTP reply after commit, retrying without a duplicate entry, and undoing the gate crossing. The five-page author guide built successfully. The new tool loop was checked at 390 and 1440 pixels.

Use `npm run check`, `npm test` and `npm run docs:build` offline. With an authorized private backend configuration, `npm run eval:tools -- cases paired` and `npm run eval:tools -- games paired` incur real charges. They share the preview's local meter and write private results under `.local-saves/`. Repeats use the latest instructions and may differ. Keep raw turns out of Git.

Before switching the default, repeat the full comparison after the follow-up fixes and test ambiguous authorization, repeated actions with costs, and interrupted sequences with fresh players. No public release is part of this result.

## Follow-up on slow opening turns

Two live turns exhausted both 12-second attempts before a ruling. In isolation, a valid first tool call arrived after 14.7 seconds and the follow-up finished 1.75 seconds later. Both standard and Priority requests stalled in a small comparison. The source of the delay remains uncertain.

The callable preview now allows up to 17 seconds per request inside the same 25-second turn deadline. This leaves about eight seconds after a slow first attempt. A retry is still eligible only before the first accepted call. The local server logs timing, status and serving tier for slow responses when available. It omits player text and credentials.

All 175 offline tests passed, including a simulated slow response and two timeouts sharing one deadline. A separate HTTP session completed the two opening turns in 3.4 and 4.0 seconds. Replaying each request returned the same revision. Those timings are a smoke check, not a new latency benchmark.

## Follow-up after playing The Toll Bridge

Implementation `f2d4175`. An order to use a reachable item can include taking it under the [ordinary pickup rules](../../decisions/008-implied-pickup.md). The Game Master sees the result before deciding whether to continue. Questions grant no such permission. A visible but unsuitable target now gets an in-world refusal. Hidden or invented targets still fail validation. The bridge author accepts rolling the boulder under the same strength rule as throwing it. No new tool or command parser was needed.

The focused live run reached the expected outcome in 12 of 13 trials. Two used fallback narration, including the miss. In two of three shelf trials the Game Master took the bottle and drank from it. In the third, the next request timed out after pickup. The bottle remained in hand and the dose remained available. Preserve that distinction in the reply and verify recovery before promotion. The live run preceded a final prompt clarification about explicit pickup sequences. The earlier full comparison has not been repeated.

The [offline recovery test](../../../tests/classic/save-recovery.test.mjs) forces the second request to time out. The reply confirms only the pickup. Replaying the request returns the original receipt without contacting the model again. One undo restores the scene and transcript. Replaying the old request after undo returns HTTP 409.

Type checks, 180 offline tests and the five-page author guide passed. Browser checks covered three wins and one defeat at 390 and 1280 pixels. The ending leaves the final turn readable. The player can return home or reveal recovery and replay choices. Checks covered keyboard navigation, expanding and collapsing the choices, canceling confirmations, resuming a finished run and undoing the last change.

## Reliability and model calls after adoption

Implementation `529a82f` removes the old live proposal adapter and its runtime selector. Offline play keeps its independent scripted interpreter. Confirmed action results remain usable when a later model request fails. Bare compass movement can use the resulting scene directly. A victory can still receive a narrated ending and a numbered answer can need prose. Controls and final authored losses need no extra request. Keep the read tool available. It was unused on the matched routes, so removing it would have saved no calls there.

We replayed the same seven private routes, comprising 62 player commands, against the callable implementation before and after shortening the route for exact controls. Both runs reached all seven endings. These figures measure model requests, including retries, separately from in-game actions.

| Measure | Before | After |
| --- | ---: | ---: |
| Model requests | 112 | 99 |
| Requests per command | 1.81 | 1.60 |
| Median command | 3.69 s | 3.35 s |
| 95th percentile | 7.51 s | 6.70 s |
| Factual fallback replies | 3 | 0 |
| Local usage estimate with holds | $0.276 | $0.219 |

The observed reduction was 11.6%. Provider timing and retries vary. This is a small sample and the local meter includes reservations for missing receipts. Compound orders still wait for the previous ruling. We check the requested operations as well as the resulting state, since “ring and ring” and “ring twice” can reach the same counter through different calls.

A separate 76-trial run passed all state checks. After strengthening the call checks and adding word puzzles, 86 of 87 passed. The remaining ambiguous food offer timed out twice before any ruling. A focused repeat also showed an intermittent timeout. A later serial run passed three out of three ambiguous offers. See [Step 3D](../03d-recovery-and-puzzles/RESULTS.md) for timeout handling and remaining limits.
