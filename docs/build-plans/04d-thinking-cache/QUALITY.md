# Which Thinking Game Master is worth the cost?

**Astra Low gave the strongest overall experience. Terra Low offered the quickest and cheapest play.** Terra High cost 83% less than Astra Low and beat Terra Low in most direct comparisons. It took longer than either alternative.

All three played the same 91 commands in 18 scenarios across *Telling the Bees*, *The Hollow That Answers* and *The Bell in the Fog*. Each scenario started fresh. These results describe one run per configuration. They don't establish how players would rate the games or how much they would pay.

## Price and wait per move

| Model and effort | Cost for 91 moves | Per 100 similar moves | Median | 95th percentile | Slowest |
| --- | ---: | ---: | ---: | ---: | ---: |
| Terra 6.1 Low | $0.100264 | $0.11 | 3.36 s | 5.50 s | 6.63 s |
| Terra 6.1 High | $0.174558 | $0.19 | 5.85 s | 9.02 s | 40.35 s |
| Astra 6.3 Low | $1.012639 | $1.11 | 4.85 s | 7.58 s | 8.70 s |

Astra cost about 10.1 times Terra Low and 5.8 times Terra High. For 30 moves like these, the difference between Astra and Terra High is about $0.28. These are usage-based estimates. The 40-second response was a single completed request. The sample cannot establish its cause.

## How well did they play?

All 273 moves completed on the first request and no repair was needed. Each configuration reached seven wins, one expected defeat and ten scenarios left in play. Each matched all 38 Classic lamp readings and both cave scores. Each kept the swarm in its basket when the player left it behind. These checks establish important facts about play, but they can miss awkward explanations.

Three fresh AI reviewers independently read the commands and player-visible responses. They saw no model labels, effort settings, costs or private notes. Labels changed by scenario, rotating each model through every display position across the readers. Readers ranked each scenario for responsiveness, continuity, clarity, character, enjoyment and pacing. They could tie answers. A preference needed at least two readers to choose one over the other. A scenario counts once, whether it lasted one move or eleven.

| Direct comparison | First preferred | Second preferred | No majority |
| --- | ---: | ---: | ---: |
| Astra Low vs Terra Low | 14 | 3 | 1 |
| Astra Low vs Terra High | 13 | 5 | 0 |
| Terra High vs Terra Low | 13 | 3 | 2 |

Astra ranked first outright in 12 scenarios, Terra High in three, Terra Low in one. Two had no outright winner. In a direct comparison against Terra High, Astra won eight of the nine cave and Bees scenarios and five of the nine rescue scenarios. The reviewers were AI sessions of the same family. They may share tastes, including a preference for richer descriptions. Astra averaged 64 words per reply, Terra High 45 and Terra Low 42.

- **The improvised rescue.** The player asked Neri to signal a snag by tapping their sleeve. Terra Low had her point it out. Terra High remembered the tap. Astra used the tap and let Neri take pride in leading the crossing. All three kept Moss's promise to welcome her.
- **The lamp as a drumstick.** All three accepted the solution. Astra alone mentioned striking the slab with the lamp's brass base in its reply. That paid off the player's particular idea.
- **Fuel.** Terra High clearly described 14 units at inspection and 13 after waiting. Astra gave the correct final reading but skipped the intermediate one. Both Terra versions were helpful here.
- **Unrequested help.** When asked whether the rope could span the bridge, Astra suggested another use for it. Both Terra versions left the idea for the player to discover. A response can be engaging and still give too much away.

## Method and limits

The [earlier review](RESULTS.md) compared layouts within each model. This follow-up compared models directly using the cached layout. We reused the two Low runs on the [72 paired commands](https://github.com/twiddlingbits/ai-adventure-kit/blob/89159b12e8bddba0725c5fe8ab1fce74a3d9d22f/tests/shared/cases/paired-stories.mjs), ran Terra High on the same routes and ran all three on the [19 original rescue commands](https://github.com/twiddlingbits/ai-adventure-kit/blob/5b0ad27b22d87d4160f2c8d3199efa1697151b23/adventures/thinking/test/bell-in-the-fog/tests/normal.json) with their specified initial notes. All used the current notebook editor. A private test adapter set only `reasoning.effort` to `high` on the Terra High requests. No change was made to the live defaults. The complete module, instructions, 1,024-token output limit and service tier stayed fixed.

The original 72 commands alone cost $0.086881, $0.142418 and $0.875650 for Terra Low, Terra High and Astra Low respectively. Median times were 3.76, 5.51 and 4.94 seconds. Each had 70 cache hits. The 19 rescue moves had 19, 18 and 19 hits respectively. The first Low rescue requests benefited from an already warm cache. The runs overlapped in time with other requests and were not simultaneous matched latency trials.

The extra 129 live requests cost $0.324930. Including the [Classic study](https://github.com/twiddlingbits/ai-adventure/blob/7eaa52e5372e33613696ccd285e3e65050993d96/docs/build-plans/04d-thinking-cache/CLASSIC.md), the local 04D meter closed at $5.749629 of $10, including the earlier timeout reservation. No human transcript or live save was used.
