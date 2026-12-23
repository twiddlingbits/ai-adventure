# Step 3E.2 · Classic simplification and authoring readiness

**Implementation, author guide review and browser recovery checks are complete through `2469a95`. Newcomer playtests remain open.** The two new games are selected only by a fresh local live server. No deployment, public game listing or Adaptive work is part of this step.

| Phase | Evidence | Implementation |
| --- | --- | --- |
| A · One action vocabulary | [Migration and baseline](PHASE-A.md) | `c372fdd`, checkpoint `d9230ef` |
| B · Compound orders | [Matched trials and envelope sizes](PHASE-B.md) | `570c670`, `e6c1d07`, `b579d57` |
| C · Simpler rules | [Format trials and deferred decisions](PHASE-C.md) | `b849c64`, `6b9d3af` |
| D · Author and player checks | Guide, examples and independent exercises below | `458c8b1`, `e167d0f`, `84ca85c` |

## What an author can do

Use [the guide](../../../authoring/classic/README.md) to build a game with a local assistant, record a case, test a deliberately wrong operation and ask a separate assistant to act as Game Master. The local runner handles explicit calls and results. There is no English pattern matcher. A passing replay proves the recorded rules and recovery, not a language model's understanding. The offline browser uses one labelled Tram recording. Free-form play requires an explicitly selected live server.

A fresh independent GPT-6 assistant reported 159 seconds from start to finish. Its precise variant and effort were unavailable. It read the guide, principles, relevant parts of both references and the templates. It had no engine source, prior solution or live service. It wrote [A Whale in Blue](../../../adventures/classic/test/last-proof/adventure.json) and ran the CLI itself. Its first game loaded immediately. Two edits corrected an assertion that used a display name and an invented inventory field. The guide now pairs a real starter assertion with the distinction between summary labels and stored IDs.

The first route won in seven turns. The author added a crooked paper guide, its visible condition, an alignment action and a prerequisite on printing. The old win failed at turn seven. The [revised case](../../../adventures/classic/test/last-proof/tests/print.case.json) verifies the refusal, straightens the guide and wins on turn nine. Both adapters replay it. No help or engine extension was needed. This two-location exercise was smaller than the three-location bee review. Neither exercise measures the savings against building from scratch.

## What live testing added

The lead ran the synthetic inputs through direct OpenAI Responses, GPT-6.1 Terra at default service with the same local meter throughout. Each comparison used the same initial state and player wording. The 281 requests across B–D had receipts, no transport timeouts and no narration fallbacks. The local estimate rose from $4.365392 to $4.846373, an increase of $0.480981. We used a 300-request screen and increased the persistent local OpenAI limit from $5 to $7. This is not an invoice or a cloud billing change. The Gemini comparison was offline only. Its separate timeout investigation remains open.

| Exercise | Result |
| --- | --- |
| Blind assistant vs Terra | The assistant saw only the next request for “Open the chest and take whatever is inside.” Both opened, learned the ruby ID, took it and described the empty chest. |
| Author vs Terra | The author knew the solution. “Give that long lever a good yank.” led both to `print` on `press`. Both mentioned a blank page and missing ink. The author began with “Clack.” Terra described the lever coming down. |
| Bee solutions | Smoke won in 17 turns and balm in 19, each with 30 model requests. The separate wrong-hive test emptied the painted hive and transferred the bees to the straw one. A fresh question without recent exchanges correctly recalled two knocks. |
| Clues and recovery | A guessed hidden passage did not open it. An early hint request originally had no applicable nudge. After the edit, the same input pointed to the stragglers without revealing the gap. A recorded test checks visibility before and after examination. |
| Cave language | Two of three control runs took the notebook unnecessarily. Clarifying that the backlight action handles the page in place gave the intended single action in three of three trials. “Take stone slab” left the sunstone alone. The first scorer referenced the wrong object ID. We corrected the scorer and repeated the test. |
| Tram | A fresh [walkthrough](../../../authoring/classic/TRAM.md) won in seven turns, twelve requests and six tool calls. `east` ran locally. The published excerpts are checked against the [recorded exchange](../../../authoring/classic/examples/tram.json). |

The full live wins preceded final edits to wording, the early nudge and pending-choice handling. We reran the affected scenarios separately and replayed the complete paths offline. These small samples support the specific changes. They cannot establish a general improvement in writing or speed.

## Bee playtest follow-up

The [argument correction decision](../../decisions/014-tool-corrections.md) was implemented in `6d64c9d` and `0350a95`. The initial log established only an invalid combination. Injecting an extra item alongside a count reproduced a failure before any ruling. The six offline cases in `31f5be2` failed on the previous version and passed on both provider adapters after the change. They cover a counted action, a refusal and one undo across a pickup and correction.

Live Terra received a synthetic bad first call in two further trials. It corrected the arguments and earned exactly three knocks or the ordinary refusal, as appropriate. Separate natural-language trials succeeded without requiring a correction. Gemini was tested with recorded responses only. The model is instructed to keep technical feedback out of narration. As with other prose, this relies on model behavior.

Before the change, a plural inspection prompted a choice and a broad search repeated the scene. With the revised instructions, three singular trials prompted a choice. A further three plural trials verified both target IDs and both descriptions. Three kitchen searches used the public scene, highlighted visible details and left discoveries untouched. These are small samples. Run `npm run eval:tools -- cases tools "^bees-" gpt-6.1-terra --serial` for the paid language checks. The offline suite exercises correction without depending on the model making a mistake.

Type checks, 317 automated tests and the five-page guide build passed. The follow-up does not change the adventure format or the outstanding human checks below.

### Completed playthrough and ending

The player could start without seeing the catalog, which contained the reason for the errand. In `566e7a5`, the public premise appears once in the opening transcript. The final objective names the news, the Game Master explains what was said and the victory heading confirms the outcome. A portable almanac replaces a fixed piece of scenery. The two hive interiors, departing bees and final hint now reflect the current stage. The smoke, balm and wrong-hive routes still win. In `6980e73`, an explicit wrong item gets the appropriate refusal even after an earlier transfer used the accepted item.

Two live Terra replays used all 29 saved inputs in order, each from a fresh state with new model replies. Both reached victory on move 29. The second run took 55 model requests and about $0.14 at the local meter’s rates. It examined both hives, kept the balm after housing the bees and described the news and its consequence. The failed tool request had no saved turn and was tested separately above. No private transcripts are included here.

All 20 focused live Terra trials passed on the last run. A request for advice may get a direct answer or the current authored hint. An earlier check wrongly rejected the hint, which also pointed back to a completed step. The revised test accepts either path while requiring that the ritual remain unfinished. Scripted checks cover the new hint, hive occupancy through recovery and direct starts. Type checks, 321 automated tests and the five-page guide build passed. These replays test behavior with known inputs. A fresh reader still needs to judge clarity.

### Independent author guide audit

At `1333bf2`, three fresh reviewers checked the guide against the implementation, searched the implementation for undocumented author features and checked the walkthrough and diagrams. The format reference covered all eight effects and nine condition tests. The largest gaps involved interpreting recorded tests. A garden route looping back to the dunes and a successful action leaving the orchard gate shut both passed their original step checks. The revised cases now assert the destination, kite placement and gate switch. Tests deliberately introduce both mistakes and require the examples to fail at that step.

A fourth assistant given just the format reference for a design task used a single transfer that accepted a scroll or a book. It correctly identified what would happen if either or both gifts were returned. The [worked example](../../../authoring/classic/FORMAT.md#how-a-later-rule-checks-a-transfer) now runs as a regression test. This was a single exercise in reading the reference. It does not measure how often other models will succeed.

## Verification and remaining work

- After the audit, `npm run check` and all 324 tests in `npm test` passed. Earlier phase checks also covered rejected actions, retry, undo, save, restore, session isolation and stale revisions. The order, expedition, discovery and supply scripts passed 63 offline scenarios. All 93 initial live evaluation starting states constructed successfully. Those 93 setups were not 93 live trials.
- The Engine and Experience sessions contributed the preflight, choice handling and author guides. Independent reviewers checked the implementation, including 69 state comparisons for the format changes and 28 choice checks across adapters and list orders. Review found and we fixed stale receipts, read-before-rejection handling, misleading hive descriptions, missing author diagnostics and ambiguity caused by matching an internal verb ID.
- `npm run docs:build` built five pages with tzDocs. In headless Chrome at 1280 and 375 pixels, all pages had both navigation groups, loaded their images and fit the viewport. Checked 100 distinct local URLs and anchors without a missing target. Inspected the corrected code contrast and tool paths in the rendered diagrams.
- A fresh offline server from `1333bf2` and isolated Chrome sessions at 1280 and 375 pixels passed keyboard submission, a lost response after a successful request followed by retry, a stale second tab, reload and resume, undo after a blocked ring and restart. The refusal created no undo point. Undo returned the player to the waiting room with the token. These checks used the recorded Tram route.
- A human completed one bee route. Still check the revised ending with a fresh player and observe the missed clue, wrong-hive recovery, knock progress and both solutions. Carry forward newcomer sessions for the ferry and cave. Address any blocking problems before Step 4. Keep format 3 unless the owner approves a [breaking change](PHASE-C.md#proposed-cutover-for-discussion-only). The optional Gemini latency issue is separate from the verified Terra path.
