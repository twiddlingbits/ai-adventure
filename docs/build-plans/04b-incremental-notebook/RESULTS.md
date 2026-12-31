# 04B · A notebook that changes one passage at a time

**Use edits for the next Thinking playtest.** All four delivery runs earned their endings. In the two runs using edits, the Game Master kept its notebook current in the same request as the story, with no corrections. A preserved fact still does not guarantee a good callback.

[Reviewed plan](PLAN.md) · [Frozen checks](CASES.md) · [How to play](https://github.com/twiddlingbits/ai-adventure-kit/tree/89159b12e8bddba0725c5fe8ab1fce74a3d9d22f/scripts/thinking) · [Decision](../../decisions/040-incremental-notebook.md)

## Longer play

Each model played the same 24 moves in *The Night Post* from a fresh start with each method. All 96 commands committed in one verified request each. Standard service, low effort, 1,024 output tokens per request. Latencies are the middle and 95th percentile request by nearest rank. Each price is estimated from the recorded receipt, including automatic caching. This is one sample per combination.

| Model | Mode | Input tokens | Output tokens | Median | p95 | USD |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Astra | rewrite | 41,756 | 5,593 | 4.55 s | 7.38 s | 0.614727 |
| Astra | patch | 45,677 | 2,731 | 3.53 s | 5.59 s | 0.539274 |
| Terra | rewrite | 38,494 | 3,229 | 2.77 s | 4.02 s | 0.064253 |
| Terra | patch | 43,600 | 2,406 | 2.02 s | 3.37 s | 0.066521 |

Edits reduced output and median time on both models. The extra instructions and retained context cost input tokens. Terra's total cost rose slightly. Astra used 16 literal replacements, 10 appends and one unprompted regex. Terra used 19 literal replacements, two appends and one full write. Six Astra moves and four Terra moves combined several edits.

An independent reader saw only anonymized replies, the commands and judging material. We reversed the order of the methods for the second pair. All four runs protected the private name, refused unearned proof, prevented a duplicate handoff, recalled the improvised mark and returned the borrowed pole. Review favored Astra's edits and Terra's rewrite slightly on prose. Neither method won on story quality. A small unrequested courtesy and an unrequested climb were the main concerns. In the saved notes the name survived all 24 moves, including recall after two unrelated exchanges, and the mark survived until the pole was returned. The reader could not inspect those notes.

## Separate probes

- Each model twice changed the coil's custody while keeping all 120 claim lines exact, first in an ordinary run and again in a separate exercise that requested regex. Both chose literals unaided on the dense record. In the exercise we inspected all four accepted anchored patterns and confirmed actual `$1` capture substitution. All eight checks passed. In [04A](../04a-thinking-experiment/RESULTS.md) full copying had exceeded the output limit.
- In the [six-command loan test](https://github.com/twiddlingbits/ai-adventure-kit/blob/5b0ad27b22d87d4160f2c8d3199efa1697151b23/adventures/thinking/test/bell-in-the-fog/tests/favor.json) both notebooks retained the outstanding loan, both rescues were earned and neither model made the keeper acknowledge the promise at the end. Astra's narrator did mention the worn cap. Recall, dramatic payoff and actual game progress should be assessed separately.
- Total for all 116 requests across both adventures was $1.512632 of the dedicated $2.50. No unpaid retry, missing receipt or partial turn. Use synthetic offline failures to test repair. No live turn needed it.

## Verification

Plan `a382dec`, implementation and frozen cases `adc12ad`, review hardening `95db9ce`. During the run we strengthened Unicode handling, baseline validation, impossible receipts and the failure exit code. Model inputs and scoring were unchanged. Independent verification found no remaining blockers. Both type checks passed, five guide pages built, and 661 tests passed, including 32 Thinking checks. No changes to the lifecycle or public game. Private play data stays outside Git.
