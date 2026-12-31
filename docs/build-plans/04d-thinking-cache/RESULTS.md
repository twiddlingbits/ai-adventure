# 04D · Thinking prompt cache results

**Keep the new layout.** With the two stories played repeatedly, the same 144 moves cost an estimated $0.963 after the change, down from $3.207. Terra's typical turn took about as long as before. Astra was faster in this run. The blind reviews gave no clear storytelling winner.

The [plan](PLAN.md) used the original request at `8c4fc6a` and the [new adapter](https://github.com/twiddlingbits/ai-adventure-kit/blob/5b0ad27b22d87d4160f2c8d3199efa1697151b23/backend/thinking/game-master.mjs) at `e5d4566`. The Game Master instructions, notebook example, adventure texts, service tier, low reasoning effort and output limit stayed the same. The new layout moves the instructions into a developer message, separates the module from player data, explicitly caches through the module and drops the extra “Respond in JSON.” line. The [architecture guide](../../architecture/thinking.md#what-the-model-receives) shows each message.

For a direct comparison of the Game Masters, see [Terra Low, Terra High and Astra Low](QUALITY.md). The blind readings below compare request layouts within each model.

## Live results

Each row covers 72 moves in nine fresh games, including the first request for each story. Every move completed in one request. No corrections, retries or failed requests occurred.

| Model | Layout | Requests with a hit | Cache writes | Estimated cost | Median | Mean | 95th percentile |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Terra 6.1 | Original | 4 | 68 | $0.324106 | 3.779 s | 3.900 s | 5.113 s |
| Terra 6.1 | New | 70 | 2 | $0.086881 | 3.758 s | 3.858 s | 5.581 s |
| Astra 6.3 | Original | 0 | 72 | $2.883214 | 5.495 s | 5.516 s | 8.454 s |
| Astra 6.3 | New | 70 | 2 | $0.875650 | 4.935 s | 5.009 s | 7.164 s |

The first move in each new story wrote the shared prefix. Every subsequent move reused it, including across different playthroughs. Each hit read 2,474 tokens for *Telling the Bees* or 3,290 for *The Hollow That Answers*. Terra's four original hits were all opening commands. We retained them. Long breaks, different adventures and individual cold starts may save less.

| Model and layout | Total input | Cached reads | 30-minute writes | Output |
| --- | ---: | ---: | ---: | ---: |
| Terra original | 225,683 | 11,627 | 213,840 | 11,196 |
| Terra new | 225,489 | 203,372 | 5,764 | 10,625 |
| Astra original | 235,763 | 0 | 182,195 | 15,818 |
| Astra new | 232,847 | 203,372 | 5,764 | 13,674 |

Costs use per-request usage and the [OpenAI standard short-context rates](https://developers.openai.com/api/docs/pricing/). Reads and writes are subsets of input. Per million tokens, Terra costs $1 for ordinary input, $1.25 for a 30-minute write, $0.05 for a read and $5 for output. Astra costs $8, $10, $0.40 and $40 respectively. The local meter rounds each request up to a microdollar. The comparison cost $4.169851. Six separate receipt checks on *The Bell in the Fog* cost $0.029786, bringing the Thinking subtotal to $4.199637. The [Classic follow-up](https://github.com/twiddlingbits/ai-adventure/blob/7eaa52e5372e33613696ccd285e3e65050993d96/docs/build-plans/04d-thinking-cache/CLASSIC.md) used the same evaluation allowance. The browser budget is separate.

Terra's cost fell 73.2% and Astra's 69.6%. End-to-end elapsed time fell on 37 of 72 matched Terra moves and 47 of 72 Astra moves. Terra's slowest 5% started at a higher time. Astra also generated about 14% fewer output tokens. Each route ran once per layout in sequence, with parallel story and model runs. Output length, network and service variation all affect the timings. These results measure the combined request changes and do not isolate the effect of cache reads on latency or prose.

## What happened in play

All four runs reached five wins, one expected capture and three routes still in progress. An independent mechanics check matched all 152 cave fuel readings, both 10- and 15-point endings and the Bees custody and ritual checks against the [Classic reference](../04c-thinking-web/RESULTS.md).

One mistake escaped the ending and fuel checks. On move four of `silence`, Astra in the original layout stayed at the Fossil pool when the player tried to keep a clapper quiet and go north. Classic lets the player enter the roost, where the noise interrupts play. The location stayed wrong through move six. Both new runs and the original Terra run reached the roost. Check that location explicitly when evaluating the cricket. One successful replay cannot establish a general fix.

Both models adapted the unrelated notebook example. All 144 new snapshots had at least two short labeled lines. They recorded facts such as a discovered passage and which container held the swarm. None copied the theatre example's props or characters. The format remains a suggestion.

### Blind readings

Reviewers saw only the commands, replies and outcomes. The first reader for each model saw pairs shuffled by route. A separate reader assessed all 18 pairs with left and right reversed. The readers agreed on six preferences for the original and six for the new version. In five pairs at least one reader tied them and in one the preferences conflicted.

| Model | Both preferred original | Both preferred new | Tied or mixed |
| --- | ---: | ---: | ---: |
| Terra | 2 | 2 | 5 |
| Astra | 4 | 4 | 1 |

The strongest replies showed whether a requested wait actually happened, followed a creative idea through to its consequence and made a refusal understandable. For example, new Terra explained why fingers could not reach the bell clapper. Original Terra was clearer that a requested wait had been interrupted. These are qualitative observations about this sample.

## Repeat the comparison

Use an authorized local test setup with the original shared ledger, available allowance and backend credential. The [evaluation guide](https://github.com/twiddlingbits/ai-adventure-kit/blob/89159b12e8bddba0725c5fe8ab1fce74a3d9d22f/scripts/thinking/README.md#reproduce-the-tests) explains the charges and private output. Run these commands at each revision, with one process per line. Use separate private output files. `--cache-eval` selects the budget only. Use the adapter at each revision to change the layout.

```powershell
node scripts/shared/compare-modes.mjs terra thinking --cache-eval blocked decoy silence oil hollow
node scripts/shared/compare-modes.mjs terra thinking --cache-eval custody wind bees balm
node scripts/shared/compare-modes.mjs astra thinking --cache-eval blocked decoy silence oil hollow
node scripts/shared/compare-modes.mjs astra thinking --cache-eval custody wind bees balm
```

Match by route and move number. Sum all receipts per move, including corrections. Use `elapsedMs` on the move, the median of the middle two times and nearest-rank p95. Concurrent processes share one balance, so summing their reported balances would count spending more than once.

The implementation review found two gaps. We now retain the reservation on missing or contradictory explicit cache counts and time failed moves too. The [API's receipt breakdown](https://developers.openai.com/api/docs/guides/prompt-caching/) was verified on both models. The original successful runs preceded that stricter check. A second live check of each model passed with the final meter. Offline checks passed, including 36 Thinking tests and 667 project tests in total, TypeScript and the seven-page documentation build. The lifecycle and Classic game rules are unchanged.
