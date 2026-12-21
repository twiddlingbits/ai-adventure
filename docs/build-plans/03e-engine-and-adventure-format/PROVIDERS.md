# Game Master comparison after Step 3E

[One callable turn](../../decisions/011-provider-turns.md) · [3E evidence](RESULTS.md) · [Instructions](../../../scripts/classic/README.md#optional-live-testing)

**Try Terra next. Keep Gemini available.** Terra gave the strongest writing in a small blind review, took less time and cost less in these trials. Gemini followed the rules best. Neither result establishes a production default. No release was made.

## Matched comparison at 3d46149

Each model played the same 141 isolated test turns, including repeated trials and a three-step shed follow-up, plus seven scripted routes with 62 planned turns. These are synthetic player inputs. Each model saw the same initial facts and controls, then its own earlier replies and confirmed actions. Native message formats differ. Standard OpenAI Responses used reasoning off and storage disabled. Global Vertex Gemini 3.8 Flash used low thinking and requested Priority PayGo. All priced Gemini receipts in the comparison reported ordinary on-demand traffic. This cannot measure a guaranteed priority tier.

| Model | State and tool checks | Routes won at intended step | Median / p95 | USD per 1,000 turns | Failed turns / factual fallbacks | Blind votes |
|---|---:|---:|---:|---:|---:|---:|
| Gemini 3.8 Flash | 138/141 | 7/7 | 3.93 / 10.99 s | 4.37 | 0 / 1 | 5 |
| GPT-6.1 Terra | 129/141 | 7/7 | 2.37 / 4.64 s | 2.18 | 0 / 0 | 24 |
| GPT-6 Luna | 112/141 | 5/7 | 1.40 / 2.67 s | 0.25 | 4 / 2 | 6 |
| GPT-5.4 mini | 102/141 | 7/7 | 1.35 / 2.36 s | 2.40 | 2 / 2 | 1 |

- **Correctness.** A pass requires the scripted state and any specified tool trace. This is stricter than getting a plausible answer. Terra asked which ruby in ordinary prose three times without registering a pending choice. It attempted an already open gate again, picked up a notebook unnecessarily and mistook rolling for throwing. Gemini repeated a gate action twice and accepted a quoted riddle answer. Luna finished two routes a turn early by crossing or boarding without authorization. All models eventually reached seven victories. The original runner counted early wins as passes. The current runner flags them.
- **Time.** Compare the 201 turn positions shared by all four runs, including 15 local shortcuts per model. Nearest-rank percentiles measure the whole local play call with retries and tool results, excluding browser, HTTP and database work. Three workers per queue, some queues overlapped. The models made 379, 384, 408 and 379 requests respectively. Eleven Gemini turns took over ten seconds. No matched OpenAI turn did. The comparison does not isolate model speed from network or capacity.
- **Cost.** Returned usage and [OpenAI rates](https://developers.openai.com/api/docs/pricing) or [Vertex rates](https://cloud.google.com/model-garden/pricing) give estimates, not invoices. Matched receipt estimates were $0.878, $0.438, $0.050 and $0.482. Two Gemini timeouts left $0.059 reserved separately. Gemini uses full prompt prices before any cache discounts. OpenAI accounts for reported cache reads and writes. About 75% of Terra input was cached. Repeated fixtures favor caching. At $1 per million input and $5 per million output, charging ordinary uncached rates for the same Terra tokens would be about $5.79 per 1,000 turns. Measure again on real traffic before forecasting spend.
- **Writing.** Two independent AI reviewers each chose one favorite from 18 sets of four shuffled, anonymous responses. Use the first repetition of each chosen scene where everyone passed, called a model and avoided fallback. Include movement, questions, clues, danger and interruptions. Review for clarity, truth, agency, character and brevity. Reviewers agreed on 12 winners. They preferred clear stopping points and disliked repeated warnings. Sample selection favors shared successes. This is a preference check, not a human study. Verify suspected inventions against the book. For instance a tram emblem really is present even though the abbreviated review context omitted it.

## Reliability and longer moves at abc6fd6

A guest exhausted the old local 100-call quota. A regression test now reproduces a cutoff after the first successful action, reports the reason and verifies idempotent replay and undo. Local play shares a 400-call server ceiling with its guest ceiling. Hosted limits stay unchanged. An explicit server refusal no longer consumes a guest slot.

Before the comparison, serial Gemini trials twice exhausted both attempts. An initial OpenAI integration also caused HTTP 400 at the end of two bridge routes on both Terra and mini. The JSON narration request now includes the format instruction in the input. We reran all OpenAI routes after the fix. These preliminary runs are outside the table. Including setup trials, repeat runs and the later checks, the synthetic runner recorded about $2.90 in usage estimates and $0.59 in unconfirmed reservations. Separate health checks and interactive play are excluded.

The earlier prompt told the model to repeat unchanged facts after an unsupported act. It now invites a brief, grounded response to the idea. Test whether a joke about eating a jewel leaves it untouched. Check both the prose and the tool trace. Luna examined the jewel without permission even after the revision.

The comparison above used the former three-action policy. We then removed the blanket refusal, keeping six model requests within 25 seconds. The first revision sometimes stopped after one step. Explicitly asking the model to continue after success and preserve separate examinations helped Terra.

- In the final focused check Terra passed 19/19, Luna 18/19 and mini 13/19. Gemini passed eight of nine attempted checks before a double timeout stopped the queue. A separate serial four-step shed check also timed out. The comparison of longer orders is incomplete.
- Terra then passed **140/146** isolated turns and **7/7** routes. Its 208 turns had median 2.28 s, p95 4.56 s, two late narration timeouts recovered by factual replies, zero failed turns, $0.404 estimated usage and $0.110 held. The remaining misses were three repeated gate operations, an unsolicited hint, a roll interpreted as a throw and an extra pickup. This changed suite is separate from the matched table.
- In all six final Terra shed trials the trace was open, examine, take, move. A separate HTTP playthrough with the same four steps finished in 6.05 s. Retrying returned the same receipt and undo put the player back in the shed empty-handed. The longer sequence used one undo point.

Before switching a hosted default, repeat all models on the revised suite under stable connectivity. Check missed actions, early wins, warnings and clarification controls independently of prose. Keep the test games private.
