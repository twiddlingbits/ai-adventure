# Step 2B · Two adventures and a way back

**Local checkpoint** · `a106501` on 18 December 2026. [Plan](PLAN.md) · [Step 2 checks](../02-short-cave/PLAN.md). No public release, hosted database or change to production.

## What worked

- Both games use the same resolver, guest protocol, PostgreSQL adapter and web UI. The short cave has two routes to a clue and two routes home. The player can inspect both ends of the same shortcut. Resuming another story leaves the first one where it was.
- Type checks, package build and **85 offline tests passed**. They cover both games, a renamed starter, flashlight, glowing chest, archive, stale workers, long sessions, an actual fresh Node process reading the same temporary database, lost acknowledgements and rewinding discoveries. Browser checks included keyboard input, a narrow layout, canceling a replacement, switching stories, restoring after victory, undo and a typed restore canceled with a lit lamp still in hand. The later catalog puts privacy and name before the story buttons. No assistive technology or hosted tests.
- One owner ran the cave to completion in 34 commands. They independently revisited a fragile-looking clue with the right equipment. An early valid performance failed. We repaired interpretation, preserved the original definition and resumed the same game. The first retry worked. This was assisted completion, not an unaided success. Two newcomer sessions, unaided difficulty and a reliable duration estimate remain open. No private transcript is part of the repository.

## What changed because of testing

**Interpretation.** Gemini identified the right interaction but omitted an optional array. All five valid performances in the first 12-case probe failed. The other seven appeared to pass even though incorrect performances also lacked the requested notes. Require an explicit ordered transcription for this action type, including in clarification options. An empty array requests clarification. The server compares the proposal with the private pattern. A partial match in the offline vocabulary must never overwrite a live transcription. The original twelve passed in three follow-ups. The expanded eighteen passed with vocal cues, dot and dash notation, a homophone and near misses. Compare **what was attempted** in addition to the final state. A 15-command scenery route completed with one factual fallback.

**Clues and continuity.** Show a built-in striker at first sight. Reuse the same lit state in the panel. Give the shaft two inspectable ends and state where it stops. Keep the audible comparison distinct in the GM's observations. Remove visible page detail in darkness and restate iron when the claws move. The comparison had previously disappeared in some generated looks. A request for a hint was treated as speech. Address help and journal explicitly in 3A. Keep the notebook discovery subtle.

**Authoring.** Independent tests found that the format supported movement, physical interlocks, shared conditions and two ways of finding a clue. It lacked a reusable test for whether evidence was known. One condition now covers examined facts and discovered interactions. The archive fixture requires evidence from two sources, in either order. Invalid containment now fails at load time. The [starter](../../../authoring/classic/FORMAT.md) and archive use existing operations. Lighting, removal, visibility, arrival goals and ordered sounds needed new mechanics for this step. Moving characters, new kinds of evaluation and general events still need work. No claim yet about comparative authoring cost.

## Writing comparison

A blind independent reviewer compared 14 fixed situations with two phrasings and two trials across three treatments, 168 outputs including direct replies and recoveries. The planted false payment was flagged. Exclude a pair when either side fell back. Counts are wins, ties, losses and exclusions for the first treatment.

| Pair | Wins | Ties | Losses | Excluded |
| --- | ---: | ---: | ---: | ---: |
| World vs baseline | 24 | 2 | 24 | 6 |
| Guided vs baseline | 13 | 0 | 34 | 9 |
| Guided vs world | 9 | 1 | 39 | 7 |

Keep the existing world voice. It tied the reaction baseline and missed the latency target. No challenger earned promotion. Detailed guidance sometimes supplied an unwanted player reaction. The baseline sometimes repeated a departure or attributed a line twice. Keep exact discoveries protected. The writing sample predates the final clue presentation and owner fixes. Repeat the affected comparisons before claiming improvement.

## Live route evidence

The requested and reported model was Gemini 3.8 Flash via Turn Zero. Requested LOW reasoning, actual effort unverified. Each approach completed the same five synthetic routes. The direct world and baseline attempts first exhausted the permitted retry during a slowdown. The rows use their successful replays. The ten separate intent cases passed after previous timeout-interrupted sessions. The nine-turn world replay kept one token, reported the stationary tram directly, distinguished arrival and departure, and leaked no inscription. A callback to the snack was absent and unnecessary.

Median seconds per turn across 50 turns were 6.09 world, 5.25 baseline, 4.19 guided, 2.32 hybrid and 1.93 selective. World and baseline each had eight turns over ten seconds. Several overlapped long interpretation waits, the 18-second timeout, a manual-style retry or the seven-second narration deadline. No evidence isolates provider time from gateway or transport. Some runs overlapped and others ran sequentially. Avoid interpreting this as an isolated speed comparison. Hybrid saves a generation on routine actions. Selective also recognizes a few exact commands locally. Both lose some of the voice. Keep comparing them with player experience in mind.

The table reports returned tokens and mean milliseconds for completed calls by phase, wall seconds including retry per turn, fallback and interpretation retry counts, and approximate charges on reported usage alone. Timed-out calls can still cost money. Estimates use the test rates of $0.75 and $3.75 per million tokens with 25% added. All reported route costs were below $0.10. Account usage across the project was about $3.08 at closeout. There is no per-game billing reconciliation.

| Mode | Route | Turns | Input / output | Interpret / narrate ms | Median / max s | Fallback / retry | Estimate |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| world | direct | 6 | 16422 / 365 | 2658 / 2407 | 5.01 / 6.03 | 0 / 0 | $0.0171 |
| world | nine | 9 | 23379 / 844 | 5610 / 3138 | 6.41 / 32.86 | 1 / 1 | $0.0259 |
| world | detour | 17 | 44102 / 1047 | 2782 / 2515 | 5.42 / 10.46 | 3 / 0 | $0.0463 |
| world | echo | 9 | 27405 / 642 | 3925 / 2985 | 5.83 / 11.32 | 0 / 0 | $0.0287 |
| world | notebook | 9 | 24625 / 542 | 3218 / 3061 | 7.42 / 27.68 | 3 / 1 | $0.0256 |
| baseline | direct | 6 | 15215 / 260 | 3211 / 1816 | 4.70 / 6.75 | 0 / 0 | $0.0155 |
| baseline | nine | 9 | 20186 / 454 | 4174 / 2606 | 5.66 / 15.19 | 2 / 0 | $0.0211 |
| baseline | detour | 17 | 43391 / 699 | 3177 / 2126 | 4.73 / 13.66 | 0 / 0 | $0.0440 |
| baseline | echo | 9 | 25543 / 508 | 3795 / 3206 | 9.26 / 25.34 | 2 / 1 | $0.0263 |
| baseline | notebook | 9 | 24283 / 365 | 3492 / 2971 | 7.99 / 28.42 | 3 / 1 | $0.0245 |
| guided | direct | 6 | 16792 / 571 | 2247 / 1988 | 4.16 / 5.08 | 0 / 0 | $0.0184 |
| guided | nine | 9 | 24826 / 745 | 2369 / 2152 | 4.25 / 6.37 | 0 / 0 | $0.0268 |
| guided | detour | 17 | 47707 / 1280 | 2344 / 2067 | 4.14 / 6.20 | 0 / 0 | $0.0507 |
| guided | echo | 9 | 28868 / 784 | 2215 / 2164 | 4.06 / 5.44 | 1 / 0 | $0.0307 |
| guided | notebook | 9 | 28756 / 774 | 2792 / 2320 | 4.51 / 23.69 | 0 / 1 | $0.0306 |
| hybrid | direct | 6 | 11807 / 120 | 2824 / – | 2.98 / 3.77 | 0 / 0 | $0.0116 |
| hybrid | nine | 9 | 18244 / 195 | 2531 / 1588 | 2.40 / 5.25 | 0 / 0 | $0.0180 |
| hybrid | detour | 17 | 33446 / 612 | 2210 / – | 2.07 / 21.84 | 0 / 1 | $0.0342 |
| hybrid | echo | 9 | 21114 / 266 | 3100 / – | 3.04 / 4.09 | 0 / 0 | $0.0210 |
| hybrid | notebook | 9 | 20583 / 188 | 4679 / – | 2.54 / 33.96 | 0 / 1 | $0.0202 |
| selective | direct | 6 | 11807 / 192 | 2566 / – | 2.45 / 3.36 | 0 / 0 | $0.0120 |
| selective | nine | 9 | 18226 / 450 | 3209 / 2442 | 2.97 / 5.74 | 0 / 0 | $0.0192 |
| selective | detour | 17 | 21689 / 472 | 3192 / – | 1.77 / 10.50 | 0 / 0 | $0.0225 |
| selective | echo | 9 | 10282 / 160 | 2849 / – | 0.01 / 3.56 | 0 / 0 | $0.0104 |
| selective | notebook | 9 | 4874 / 79 | 2589 / – | 0.00 / 20.33 | 0 / 1 | $0.0049 |

Reproduce with the [opt-in commands](../../../scripts/classic/README.md#optional-live-testing). The matrix followed the schema fix. Later probes exercised the additional spellings and symbols separately. Keep operational diagnostics free of commands and replies.
