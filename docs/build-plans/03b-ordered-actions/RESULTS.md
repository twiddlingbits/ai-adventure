# Step 3B results

**Playable locally at `e087d28`.** A single move can now contain up to three ordered actions. One interpretation proposes the parts. The engine checks their coverage against the player's words, tries each in turn and briefs the Game Master on what actually happened. One undo covers the whole order. No new adventure fields, browser protocol or database tables were needed.

## What we learned

- “Grab the coin and put it in the slot” worked with the token on the platform. A blocked payment kept the token in hand. A dry click from trying to ring before paying correctly stopped the order, but the live reply did not say that payment was skipped. The engine now adds an explicit note for steps left unattempted after an obstacle.
- “Put it in the slot” failed after travel even with the right verb because moving cleared the focus. A single carried item can now resolve that pronoun. Two possible items are still ambiguous.
- A first probe collapsed “ring and ring” into a single signal. Clarified the distinction between repeated verbs and one coordinated performance. Independent review found that “or” could join two partial rhythms into a winning answer. Tests now cover alternatives, repeated verbs within one rhythm, quotes, negative instructions, and undo after answering an open question with no numbered choices.
- Conditions still apply per action. After travel an unknown target can require a fresh instruction. The engine does not send hidden objects to the interpreter to complete a plan. Free-form English can still be misunderstood. An exact excerpt establishes which words were covered. The model can still choose the wrong meaning.

## Evidence

Type checks, the deployment build and 111 offline tests passed. The 14 offline comparisons in [check-orders.mjs](../../../scripts/classic/check-orders.mjs) check the resulting state against separately played steps. Recovery checks include an interrupted order, lost response, duplicate receipt, discovery, clarification and pre-victory checkpoint. Browser checks covered both stories, keyboard input, inventory changes and undo.

| Synthetic Gemini sample | Result | Median elapsed | Approximate cost |
| --- | --- | --- | --- |
| Eight single moves before changes, interpretation only | 7/8 | 2.96 s | $0.018 |
| Same single moves after, interpretation only | 8/8 | 2.48 s | $0.019 |
| Ordered moves and non-action controls including narration when needed | 14/14 expected game states, 25 calls | 4.00 s | $0.050 |

The complete ordered sample used 46,548 input and 1,412 output tokens. One response used the factual fallback when both exact clues had to survive. Its text preserved both. The slowest example took 8.35 seconds. These are small samples from a development build, not a speed guarantee or a judgment of every line. Costs use [$0.75 and $3.75 per million plus 25%](../02b-short-cave/RESULTS.md) on reported tokens. They exclude setup experiments and other regressions. Offering the sequence schema on every request added hundreds of tokens, so we now include it only for likely multi-part input.

Follow-up live checks passed 20 rhythm cases and the original nine-turn tram route. The samples preceded final hardening of the skipped-step note and clarification recovery. No public rollout. Step 3C applies the same stopping rule to warnings and danger.
