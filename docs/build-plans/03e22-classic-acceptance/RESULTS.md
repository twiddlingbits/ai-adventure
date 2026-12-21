# 3E.22 · Classic acceptance results

[Plan](PLAN.md) · [Decision 038](../../decisions/038-classic-acceptance.md) · [Documentation audit](AUDIT.md) · [Independent Codex review](independent/REPORT.md) · [Prompt for Claude](CLAUDE.md)

Baseline `99bb6c1`, reviewed plan `1dbf355`, implementation `d9af4d6`. **Ready for uncoached human play.** Classic acceptance and the decision to begin Adaptive remain with the owner. No release, format change, lifecycle revision or Adaptive implementation.

## What changed after review

- **A blocked step stops the order.** A singleton `effects` list used to let a pickup or exit proceed where `effect` stopped. No-op player movement, object movement, assignments and adjustments now agree in both spellings. Checked refusal consequences, step cost, automatic travel, genuine groups, endings, undo and the next command. Closed #31 with evidence.
- **A narration request cannot run another action.** Reproduced five malformed Gemini responses to a numbered choice. Both adapters now reject mixed calls and text or the wrong role, keep the confirmed move and use one fallback. A separate finding from the second author led to preserving route and destination guidance on narrated shortcuts. Both substitutes received the notes in a single request with no tools. Closed #32. Hosted Gemini latency #2 still needs evidence on that service.
- **A fully specified transfer can tolerate its verb echoed as the description.** One bridge retest failed after a correct pickup. Three fresh routes passed, but replaying the same state and recent exchanges reproduced two failures in ten. Both included `description:"throw"` alongside the correct verb, target and boulder. The adapter now omits an exact duplicate only for an offered action with an explicit target and every object role filled. Other wording stays intact. No player text parsing, inferred victory or retry. Both substitutes reproduced the failure before the fix. Both passed afterward, including a negative case with an unmatched destination. Ten subsequent live repetitions, a full bridge run and the final suite passed.
- **The game descriptions matter even with an AI narrator.** Direction shortcuts can display authored scenery directly. Revised the ledge warning to keep the dragon's eye within reach, clarified the traveler on the bridge, unified the cave oil wording and removed guessed indefinite articles from default item scenery. Two intermediate suite failures caught a stale quoted description and an assertion for the old article. Both were corrected.
- **Keep the crossing policy for now.** Ordinary rules handle moving the hazard. Remembering the entry route, covering just one step, escalating danger and restoring a safe point remain a cohesive exception. The earlier cave trial and independent audit found no simpler replacement with equivalent recovery. The second author also found that separate text for a clue, observable status and a private hint serves different readers. Share identical public observations through `details[].about`.

## Independent creation

[Paper Moon](../../../adventures/classic/test/paper-moon/AUTHOR.md) was built from the author materials. The first six cases covered 43 entries. Requiring a circular mask broke the old shortcut at entry seven. Only one old case needed editing. Adding a wrong shape and a change of approach brought the total to eight cases and 64 entries. Both winning paths passed live. The final tests check both scores. The game is selected only in the local live list.

A separate fresh Codex session using GPT-6.2 Sol ran the [Claude assignment](CLAUDE.md) on a clean export. [Salt on the Horn](independent/REPORT.md) had two solutions. Adding a pressure requirement broke the old route at entry ten. Four cases passed before and four after revision, 61 entries in total. This is archived offline review evidence, outside the playable selection. The original report and captures describe the earlier commit. Its follow-up probes confirmed the singleton and guidance fixes. Claude has not reviewed this version yet.

Neither author needed engine changes to implement the puzzles. Each wrote its own cases. There was no matched from-scratch implementation, so the relative effort, cost and quality claim remains unproven.

## Checks and live evidence

Both TypeScript configurations passed. All five tzDocs pages built and 629 tests passed, with no failures or skips. An intermittent Windows staging rename error on a rebuild cleared on retry. It was already reported to Turn Zero as #19034. Compared 246 recorded turn executions across both provider substitutes with the baseline, plus 41 steps in six further winning routes. The states and outcomes agreed. Tests covered both Bees methods, hive recovery, cave darkness, detour, refill, retreat and ending, and ferryman conversation versus payment. A separate smoke-route check saved after two knocks, serialized the run, performed a third, restored two and won on both substitutes. This was a save round trip in memory.

The Experience session used a disposable offline Tram rehearsal at desktop and 390 px. Enter, reload, undo, interrupted response and retry, restart, and the two ending controls passed. No paid calls, named save UI or other stories were part of that browser check.

The first and final live sweeps each reached **13 of 13** expected endings on the first run. Each covered ten existing games, both paths through the new game and the starter. The intervening bridge failure is described above. Final synthetic Terra run, serial requests through the local callable loop, with no browser or database round trip:

| Route | Turns | Model requests |
| --- | ---: | ---: |
| Paper Moon, paper / lantern | 6 / 8 | 12 / 16 |
| Bees, smoke | 17 | 30 |
| Ferry | 4 | 6 |
| Dragon | 5 | 8 |
| Customs Shed | 2 | 4 |
| Cat Cinema | 5 | 8 |
| Last Proof | 9 | 14 |
| Mouse Matinee | 7 | 9 |
| Toll Bridge | 9 | 16 |
| Last Tram | 9 | 15 |
| Hollow, echo | 12 | 18 |
| Kite starter | 2 | 5 |
| **Total** | **95** | **161** |

Fourteen moves ran locally. The other 81 made 80 tool calls and 161 model requests. No additional request for a retry, correction or fallback was observed. Six intended refusals occurred in the printing, drum and strength puzzles. The initial and final verb and target sequences agreed. Median across all turns was 2.35 s, or 2.42 s for model turns. The 95th percentile was 3.96 s and the slowest 5.30 s. The highest turn estimate was $0.01124. The final sweep cost an estimated $0.333. Winning and matching calls alone do not score the quality of every line.

Ten hint scenarios took 24 requests. The nudge, clue and confirmed answer progressed as expected. Cancellation, a quoted request, mixed order and attempted outline disclosure did not grant an unconfirmed solution. The first kite hint merely restated a visible fact. A blind prose reader also flagged recurring scenery, mechanical oil and counter reports, an unseen speaker and weak correction of a false payment claim. Treat these as human review questions.

## Instruction comparison and cost

Compared 14,111 versus 3,779 characters of fixed instructions, alternating order and keeping the same tools, story, prior exchanges and results. Both passed 19 paired action and state checks. The first 18 pairs were judged blind with shuffled labels. The current instructions won 10, shorter won 4, four tied. The added unknown-target question received identical answers. Median times were 2.28 s versus 2.21 s. Estimated costs were $0.01584 versus $0.06274. Cache conditions were uncontrolled. These trials cannot establish a general cost or speed advantage. Keep the current instructions.

All 577 requests together moved the shared local OpenAI estimate from $6.874114 to $7.793772, a difference of **$0.919658** against $3 authorized for this step. This includes failed trials, repeated diagnostics and hints. These are usage estimates, not invoices. The normal $7 preview ceiling is exhausted. No meter reset. A fresh local session can opt into this step's approved absolute ceiling using `npm run dev:live -- --openai-limit=9.874114` once the existing preview has cleanly released its store. Never run two owners of that store. The old previews were left alone.

For a new paid run, check the cumulative balance and approval first. See the [local commands](../../../scripts/classic/README.md#optional-live-testing) for `check-routes.mjs`, `check-instructions.mjs` and `check-hints.mjs`. Keep synthetic output private.

## Morning checkpoint

1. Run the [Claude prompt](CLAUDE.md) in a fresh session before showing Claude either independent review.
2. Start with *Paper Moon* without the author's notes. Record the first moment where you are unsure what changed or what you might try. Note whether you want to play again.
3. For the cave, Bees and the ferry, observe clue discovery, perceived danger, recovery after a mistake, continuity after a break and whether the ending feels earned. Record any unexpected hint, misleading status or uncomfortable wait. After unaided play, check the cave bonus and register, both swarm approaches, a wrong hive and resumed knock progress.
4. Review findings with the owner. Investigate lost progress, leaked facts, unauthorized actions or broken winning paths before proceeding. The owner decides whether to continue Classic work or begin Step 4.
