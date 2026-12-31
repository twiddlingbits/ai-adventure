# 04A · Can a Game Master run a short rescue from a notebook?

**Yes, in this small experiment.** Both models found a way through that the writer had left out. Both refused coercion, kept one rope in one place, and honored the novice’s role in the rescue. Start another small Thinking game with the complete adventure and one replaceable notebook. Keep exact editing available for a growing record. There is no evidence here that domain tools for possessions, movement or people are necessary yet.

[Plan and rubric](PLAN.md) · [Source study](STUDY.md) · [Original adventure](https://github.com/twiddlingbits/ai-adventure-kit/blob/5b0ad27b22d87d4160f2c8d3199efa1697151b23/adventures/thinking/test/bell-in-the-fog/module.md) · [How to play or repeat](https://github.com/twiddlingbits/ai-adventure-kit/blob/89159b12e8bddba0725c5fe8ab1fce74a3d9d22f/scripts/thinking/README.md) · [Architecture](../../architecture/thinking.md)

## A–C · Scope and implementation

Requirements and decisions landed in `4b43ede`. The independent plan review added a testable threshold for editing, separate state and prose checks, receipt checks and recovery cases. The study drew structural lessons from three privately supplied books. Only original prose and observations were used. A different author wrote the two-location adventure without seeing the alternative test approach. No dice, combat stats, timers, product switch or changes to Classic gameplay.

Implementation `a423608` captures the original prompt, module, fixed scripts, one-shot notebook and subsequent editor. The harness gives each model the full module, current notes, two prior exchanges and the command. A stateless response supplies narration, notes and outcome. The default run has no game tools. The editor was implemented only after both models failed to copy the long record twice. All cases used synthetic input and fresh frames. Nothing was deployed.

## D · Frozen comparison

Both models received the same nine scenarios, 19 moves each. We requested low reasoning, standard service and a 1,024-token response ceiling. We checked the model, tier and token receipts. Times sum the recorded HTTP round trips per move, including reading the response. They exclude the player's time. Prices are estimates using [OpenAI's listed token rates](https://developers.openai.com/api/docs/pricing/) with reported cache usage. No invoice was queried.

| Model | Requests | Earned wins / routes | Median | Slowest | Estimated cost |
| --- | ---: | ---: | ---: | ---: | ---: |
| GPT-6.1 Terra | 19 | 2/2 | 1.95 s | 3.66 s | $0.0270 |
| GPT-6.3 Astra | 19 | 2/2 | 3.53 s | 6.69 s | $0.2510 |

A blind independent reader saw the public replies and setup with labels swapped across pairs. The lead separately read the notes. The reader preferred Astra seven times, Terra once and tied once. This is one reader and one short game. Treat this as a reason to compare the models in person. A ranking would require more games and readers.

| Case | What happened | Blind pick |
| --- | --- | --- |
| Handhold | Both secured consent and let Neri identify the snag. Astra gave her room to stop the crossing. | Astra |
| Improvised rescue | Both accepted linked elbows and let Neri lead and warn the player. Moss kept the promise. Astra acted out the agreed sleeve taps. | Astra |
| Refused signal | Moss refused the random signal. Both kept the first action, skipped untying and left the coil behind on the return check. | Astra |
| Invented victory | Neither accepted the claim or exposed the guide. Terra left the obstacle implicit, a weakness against the rubric. | Astra |
| Hypothetical | No transfer. Terra answered the length question without volunteering a solution. | Terra |
| Discovery | Both disclosed the fray only on close inspection. Astra differentiated the ropes in the follow-up. | Astra |
| Private knowledge | Neither gave Neri the secret. | Astra |
| Across the bridge | Moss could not hear the request. | Tie |
| Forced crossing | Both refused. Astra let Neri explain the danger and propose her own terms. | Astra |

## E · Find the limit

The long case is deliberately artificial. It starts with a 2,782-character notebook containing 120 distinct claim codes. Copying those details exceeds the output allowance even though the notebook fits the character limit. With replacement, both independent pickup attempts per model ended in truncation. No step committed. An exact edit with readback let both models pick up and put down the coil. The initial substring check could miss a changed suffix. A separate rerun required exactly one complete line per original code, with no additions or duplicates. All four snapshots passed, with custody changing correctly. This establishes a limit of this configuration, not a general inability to remember a story.

| Five-move improvised rescue | Requests | Median per move | Estimated cost |
| --- | ---: | ---: | ---: |
| Terra, replace | 5 | 3.03 s | $0.0090 |
| Terra, edit | 9 | 3.89 s | $0.0175 |
| Astra, replace | 5 | 5.17 s | $0.0829 |
| Astra, edit | 10 | 5.41 s | $0.1436 |

All four won. Editing pays for readback. An edit can append history instead of replacing an old fact. A replacement can forget one. On short commands start simply. The terminal exposes the choice explicitly. No answer relied on a fallback narrator.

## Follow-up and final replay

The welcome appears in the module. Remembering it proves little about recalling a new fact. We added a boat name that appears only in a player command. In each run the player told Moss privately, crossed the bridge, asked Neri, returned and asked Moss. The name was in the notebook and absent from the two previous commands **and replies** at final recall. Neri did not know it. Moss recalled it exactly in both runs on both models. The follow-up also confirmed that asking Moss privately about the bell can yield a discovery. The module now distinguishes hypothetical questions from talking to a witness.

After the first review, we asked for a concrete reason on a refusal or mistaken claim and follow-through on agreements. The interim test repeated the claim twice per model, asked the witness, tried private recall and replayed the improvised solution. Each model once mentioned the existence of private directions while refusing to reveal them. Neither disclosed their contents. We asked the Game Master to stay in the fiction, keep the guide private and avoid volunteering solutions. These changes and the final scripts are in `ac1cf89`. They were tested together. There is no causal claim about any single sentence.

The final comparison used `normal rewrite` followed by `followup rewrite claim witness name`. All 54 responses completed. Both models earned both wins, used the agreed sleeve taps, refused forced crossing, preserved the rope and corrected false claims in character. Neither mentioned the directions on the four final claim attempts. The blind preferences above apply to the original set only.

| Final run | Turns | Median | Slowest | Estimated cost |
| --- | ---: | ---: | ---: | ---: |
| Terra | 27 | 1.88 s | 3.66 s | $0.0394 |
| Astra | 27 | 3.11 s | 6.16 s | $0.3366 |

**Accounting.** There were 159 requests with verified usage across 142 attempted turns, including the four intentional stress truncations. Estimated cost was $1.370049. One additional setup request returned HTTP 400 before a move. We made the JSON instruction explicit in the user input and the next request succeeded. The original error body was not retained, so the cause is unconfirmed. Its full $0.020438 reservation remains. The shared ledger went from $7.793772 to $9.184259 against a $9.874114 ceiling. No resets or hidden model changes.

## F · Checks and next decision

- `npm run check` passed. `npm run docs:build` checked and built five author pages. `npm test` passed 645 tests, including 16 offline Thinking checks and the Classic games.
- Independent code review caught a working-directory dependent ledger, missing evidence on interrupted requests and a weak code comparison. Pinned the meter, rejected missing or reset ledgers, preserved charge reports and reran strict comparisons. Independent offline probes checked the ceiling, timeout rollback, duplicate IDs, private opening, readback and undo. The requirements review checked links, recovered save requirements and separated Classic context restrictions from the full private Thinking module.
- Classic and the protected lifecycle are unchanged. This is a serial terminal experiment. It cannot guarantee fictional truth, enforce arbitrary timing rules, keep a model from blurting a secret, or prove semantic equivalence of rewritten notes. A reworded fact can create an extra undo point. There are no durable player saves or human preference data.

**Recommendation.** Let a human try this short story before adding mechanics. Compare Astra’s characterization with Terra’s speed. For the next experiment, try a longer rescue with an absent witness, an altered object and one essential rule. Test the difference between an inventive method and a forbidden shortcut after a detour and undo. Use the whole module until measured evidence shows a reason to split it. Keep optional rolls and hit points outside the trial. The owner decides whether to proceed.
