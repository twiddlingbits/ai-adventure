# Step 3E.2 · Phase B evidence

## Where the space went

Replay the R4 test in `tests/replay.test.mjs`. Start at the orchard after seven setup turns and issue five operations in order, then narrate. Each request still carries the opening, all calls and their public rulings, and the latest full scene. Earlier scenes have expired. The engine retains the evidence. We kept provider signatures and call IDs and reserved the last request for the answer.

Serialized characters including tools, instructions and escaping, with the Phase A book at `d9230ef` and the integrated B book and instructions

| Adapter and scene | Old final | B requests 1–6 |
| --- | ---: | --- |
| OpenAI, ordinary | 39,213 | 17,201 / 21,458 / 22,239 / 22,914 / 26,751 / 23,505 |
| OpenAI, padded | 63,935 | 21,483 / 30,022 / 30,803 / 31,478 / 36,105 / 32,859 |
| Gemini, ordinary | 36,993 | 17,106 / 21,014 / 21,746 / 22,398 / 25,992 / 22,849 |
| Gemini, padded | 61,701 | 21,388 / 29,578 / 30,310 / 30,962 / 35,332 / 32,189 |

Both old padded runs withheld narration and returned 3,203 characters of fallback. All four new recorded runs dispatched six requests and preserved the five rulings and the final line. Book edits explain the difference from the planning baseline. Under identical content the first two requests keep their context. Continuations of 59,999 and 60,000 characters dispatch. At 60,001 the adapter diagnoses `request_size` before reserving a call. A later failure keeps earlier progress and its undo point. The author CLI distinguishes opening estimates from complete recorded request measurements.

## Direct Terra comparison

We alternated arms using the same synthetic inputs, starting states, history and tools. Three runs per arm each used `gate-return`, `shed-four`, `four` and the R4 orchard order. Direct gpt-6.1-terra used default service and the same instructions for this comparison. Only history projection differed. The recorded-provider tests above are separate.

| Arm | Correct state | Requests | Input / cached / output tokens | Estimated USD | Median / slowest turn |
| --- | --- | ---: | --- | ---: | --- |
| Original | 9/12 | 48 | 182,643 / 148,053 / 1,465 | 0.0580 | 6.10 / 6.74 s |
| Latest scene | 10/12 | 52 | 186,308 / 163,160 / 1,567 | 0.0449 | 6.43 / 7.55 s |

No timeouts, fallbacks, retries or unoffered IDs in these pairs. One more full orchard run accounts for four additional calls. Across the nine matched completions per arm, input fell from 158,505 to 141,996 tokens at 42 requests each. Caching, order and the small sample limit cost and speed conclusions. A separate assistant judged randomized anonymized pairs for continuity, clarity, faithfulness and voice before inspecting code. Four preferences each and four ties give no clear preference. Keep the change for reliable delivery of the final answer.

## What play revealed

- Five of six orchard replies stopped after smoking. Terra treated shaking the bees into a basket as unsupported. The settled swarm now explains how to take it when the basket is in hand. All three follow-up trials completed the same five operations. These runs include the new progress instructions.
- Both orders of the hives and interactions favored straw on an ambiguous request. One action owned the alias “house the bees”. With distinct destination aliases both orders produced a clarification and all four named choices went to the correct hive. Numbered answers still need one narration request.
- Of 16 other synthetic checks, 15 matched. On the notebook typo Terra took the notebook before holding it to the lamp. The clue was right, but the extra pickup differed from the recorded state. Keep that strict check. We saw rule refusals and no unoffered identifiers, so added no second interpretation path.
- The Game Master can now distinguish repetitions on this turn from an observed total after conversation rolls off. A local counter used by one interaction counts actual repetitions including overshoots. Shared and remote counters, the completion threshold and unsafe totals stay private. Crossing the threshold still fires completion once.
- Independent review reproduced two edge cases. A duplicate after a read must retain its original request allowance, and a rejected ID after a read can be checked without creating a turn. Both have regression tests.

Type checks and 278 tests passed. The live local ledger, including prior work, went from $4.365392 to $4.646844 for 172 requests. Estimates include cache accounting and are separate from provider billing. Gemini live tests remain on hold.
