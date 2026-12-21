# Step 2A.1 results · The Last Tram

**Local implementation `b0979d9` · 18 December 2026** · [Reviewed plan](PLAN.md) · [Earlier results](../02-short-cave/RESULTS.md)

**Decision.** Use complete Gemini narration with the world's voice and verified observations for the private tram. Keep optional local guidance available for evaluation. Adding a reminder on every interaction made ordinary responses longer and less consistent. The current choice applies to one short Classic game. Repeat the comparison with lighting, restoration and a second story in 2B.

## What changed

Starting revision `3174b05` passed 43 offline checks. Format 2, content 4 requires a new test run. The engine now distinguishes a failed pull, an audible strike, a one-time arrival and another successful strike after arrival. It retains a checked seated posture across turns and clears it on standing or travel. It preserves the intended method and destination of a transfer. The station has no rule that can throw away the fare.

The direct route, detour, nine commands and missed clue still win. The extra ring now succeeds instead of being labeled blocked. Its sound and the waiting tram are separate observations. A directed throw leaves the token in hand. A focused location question includes the bench while seated. The UI still shows the waiting room. A whole reply replaces the baseline's authored sentence and optional reaction. Controls and fallback remain deterministic.

## What we verified

- `npm run check` and `npm test` passed with 58 tests covering the engine, provider adapter, session recovery, disposable PostgreSQL-compatible storage and package. Tests exercised briefing limits, private rules, required text, the one-time visible cue, local guidance, restart and failed narration. A stool and a three-ring fixture tested reuse.
- An independent review found accidental payment for placement beside the box and confusion between repetitions and other numbers. Added tests for both, including inaccurate proposals and pending choices. The reviewer reproduced and rechecked the fixes. Separate scoring checks rejected a location answer to a feasibility question and a throw targeting the wrong object.
- A separate browser check completed the offline game and replay at 1440×900 and 320×640. Losing a reply after commit, then retrying, produced one confirmed turn with the original request ID. Inventory, pending indication and focus recovered. The phone size was simulated.
- Ten live interpretation probes started from the same position. All ten yielded the expected item state. Two directed requests lost destination information in the raw proposal. The harness preserved the nonlocal intent from the command. Replaying those ten proposals offline also verified the checked ruling, destination and retained item.

## Writing comparison

Requested Gemini 3.8 Flash at low effort through Turn Zero. The provider reported `gemini-3.8-flash` without confirming effort. The same gameplay limits applied across treatments, including 18 seconds for interpretation, seven for narration and 25 combined. Narration allowed 768 generated tokens including reasoning, with a 900-character display limit on full replies.

The [comparison script](https://github.com/twiddlingbits/ai-adventure/blob/b0979d93856e5b17e3a07d2f002195330af6dff3/scripts/compare-narrators.mjs) used ten resolved situations, two phrasings, two trials and three presentation styles. An independent AI reviewer ranked 40 shuffled sets without seeing the labels and rejected the planted false payment. All required inscriptions survived. No writing sample needed a fallback.

| Comparison | Preferred first | Tie | Preferred second |
| --- | ---: | ---: | ---: |
| World voice vs baseline | 36 | 0 | 4 |
| Additional local guidance vs baseline | 14 | 0 | 26 |
| Additional local guidance vs world voice | 6 | 1 | 33 |

Mean lengths were 92 characters with world voice, 99 with the baseline and 163 with local guidance. The local direction about a cold handle repeatedly introduced gloves. Another direction made the narrator dwell on the ravine. The baseline sometimes added a misleading chime to payment or a motive for keeping the token. The winning treatment communicated the extra strike and the stationary tram directly. It could still sound generic in conversation. These are preferences of one blinded AI reviewer, without human preference data.

## End-to-end comparison

Each row covers 53 turns over five completed synthetic routes, including the new bench, throw and extra-ring sequence. Three treatments ran concurrently. The counts below include only reported usage. A timeout can lack provider measurements.

| Treatment | Input / output tokens | Median turn | Slowest | Factual fallbacks | Estimated model cost per route |
| --- | ---: | ---: | ---: | ---: | ---: |
| Baseline | 123,048 / 3,447 | 4.18 s | 23.24 s | 2 | $0.014–0.044 |
| World voice | 132,099 / 4,506 | 4.42 s | 10.80 s | 4 | $0.016–0.048 |
| Added guidance | 138,183 / 5,832 | 4.66 s | 14.10 s | 1 | $0.017–0.050 |

All five world-voice routes finished without a material contradiction, false progress or a leaked answer. The extra cue was visible before discovery. Four of 53 turns used the verified fallback. The chosen path met the five-second median ceiling and estimated $0.10 per-route ceiling. The three-second target remains open.

Three of the five turns over ten seconds exhausted the narration window. One baseline interpretation needed a retry and one guided interpretation took 8.95 seconds. A separate guided detour failed after two interpretation timeouts and was rerun to completion. The table includes the completed rerun. The original failed attempt is excluded. Client timings cannot attribute the delay to any particular service.

Cost estimates use reported input and output including thinking, the [Gemini Flash rates](https://aistudio.google.com/docs/pricing#gemini-3.8-flash) on the test date and [Turn Zero's markup](https://turnzero.ai/pricing). They exclude unreported usage on timeouts and are approximate.

**Final verification after review fixes.** Reran the ten live intent probes and all five world-voice routes. The probes passed and all five games finished. The 53 turns had a 4.82 s median, no narration fallbacks and one interpretation timeout on a clue inspection. The test driver retried that move from the unchanged state. Its 24.30 s duration includes the retry. The browser asks the player to retry. The timeout remains a real risk.

## Follow-up after owner play

In `fe2e5db` we separated generic offline wording from observable facts, removed an unsolicited instruction on early boarding and let a successful boarding preserve the player's verb. All five live tram routes finished. Two consecutive-failure runs produced different openings but still replaced a leap with a step. Strengthening the general verb instruction improved the next complete non-fallback run. An automated opening check also flagged two different refusals starting with “You can't”. Repeated phrasing is a review signal. Read the replies in context. The follow-up stayed on the same model. Several isolated interpretation batches encountered client timeouts. The subsequent comparison and remaining cave work are tracked in [Step 2B](../02b-short-cave/PLAN.md).

## Limits and next comparison

The private testing group remains unchanged. No deployment, recurring resource, new tester or public catalog entry. Physical-device, screen-reader, unaided newcomer and hosted checks remain unverified. Ask the owner to compare the new tram before starting the cave. Measure the authoring work the engine saves or creates as the second story is built. The [creator comparison](../../../GAME_REQUIREMENTS.md#authoring-tests) remains a separate product test.
