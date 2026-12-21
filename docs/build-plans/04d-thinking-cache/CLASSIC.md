# Can Classic save more with caching?

**Yes, on the tested Terra routes.** Keep the current adapter while evaluating the evidence. This was a request-layout experiment with synthetic commands only. No change was made to the way Classic runs a game.

## Starting point

The [original 72-move Classic comparison](../04c-thinking-web/RESULTS.md) already got automatic cache hits on 190 of 221 requests. The receipts showed 707,017 cached tokens among 1,128,750 input tokens, plus 421,070 tokens billed as cache writes. The model generated 8,880 output tokens. At [standard Terra prices](https://developers.openai.com/api/docs/pricing/) that cost $0.606844, about 48% below the estimated $1.173150 for the same tokens without any caching.

**Why Classic differs from Thinking.** Classic can call the model several times for one player move. For example, picking up the lamp, lighting it and heading east can take four requests. The engine still sends the same opening scene and original player command when it adds each tool result. The [callable adapter](../../../backend/classic/ai/callable.ts) refreshes the available actions as the scene changes, removes superseded briefings and withdraws the tools on a stop. A change to a tool definition early in the request can invalidate a later [cache breakpoint](https://developers.openai.com/api/docs/guides/prompt-caching/).

## What we tested

Replay `decoy custody oil` in that order with fresh games through the real Classic engine and Terra, using the [paired runner](../../../scripts/shared/compare-modes.mjs). A private transport wrapper compared three layouts. Each ran in its own process. Different counts of leading line breaks in the instructions separated the prefixes between variants. Each variant started with a confirmed miss. We preserved the actual tools, order, player moves, rules, response settings and stopping behavior.

1. **Automatic.** Use the current top-level instructions and default caching.
2. **Fixed only.** Move the instructions to a developer message with an explicit breakpoint. Keep current tools at the top level. No subsequent writes.
3. **Fixed and opening.** Use the same fixed breakpoint. When tools are available, also mark the first user message, which contains the original player command and scene. Keep the tool exchanges after both boundaries. Each explicit variant used the 30-minute option and a routing key based on instructions and tools.

The third option includes player data. Classic's automatic behavior already caches dynamic text. Explicitly selecting a per-move prefix requires its own privacy review before adoption. The Thinking implementation keeps all player data after its only breakpoint. A cache hit never authorizes an action or takes the place of checking current state.

## Results

For the same 25 moves, the two-breakpoint layout saved **10.1%**, or about $0.09 per 100 similar moves. All 25 engine state snapshots matched the automatic control exactly, including the 10-point victory, basket custody and lamp refill. Terra asked for an extra inspection on one move. Median time increased from 5.66 to 5.93 seconds in this small sample. There is no evidence of a speed gain.

| Case | Automatic | Fixed only | Fixed and opening |
| --- | ---: | ---: | ---: |
| Cave decoy, 8 moves | $0.072576 | Excluded | $0.069249 |
| Bees custody, 8 moves | $0.087800 | $0.087658 | $0.077424 |
| Cave oil, 9 moves | $0.071369 | $0.075868 | $0.061738 |
| Matched full run | $0.231745 | Incomparable | $0.208411 |
| Requests with hits / total | 68 / 83 | 70 / 81 | 69 / 84 |
| Tokens billed as writes | 161,883 | 38,031 | 86,263 |

The fixed-only run cost $0.206530 but missed the decoy. Terra declined to roll the pebble instead of calling the action, skipping the win and four model calls. A separate warm replay won for $0.055335. It cannot replace a cold run in the table. This discrepancy does not establish a causal link to caching.

The two-breakpoint advantage came from writing fewer one-off tool results while still reusing the original scene. The best example was the oil route with 36 requests in both layouts. The number of requests with a write fell from 36 to 11. One observation per route measures feasibility, with no guarantee that the same savings will hold for shorter orders, other games or other providers.

**Recommendation.** Keep automatic caching for Classic for now. The small additional saving merits comparison with shorter instructions at the [next Classic prompt review](https://tztrack.turnzero.ai/issues/486dcc5f-ac7f-46b5-8087-e5f85c3bbb76/35). Check both the actual state and the quality of the rulings. The default Classic OpenAI model is Terra. This evaluation does not cover Gemini or add Astra to the Classic model list.

## Accounting

An initial parallel pilot had one timed-out request on the fixed-only decoy route. Its verified receipts cost $0.446533 and the local meter retained a $0.076508 reservation for the unconfirmed request. We excluded the pilot from the comparison. The three fresh runs and separate decoy replay cost $0.702021. Together with the [Thinking work](RESULTS.md), the local meter stands at $5.424699 of $10, including the reservation. This is a conservative local estimate, not a provider invoice.
