# Step 3E.3 · Revising a puzzle without breaking its story

**Implemented locally through `3b36b5b`.** All eight adventures and the starter use format 4. The new reference report identifies which rules use a value and which clues merit a second look. It did not eliminate the work of revising prose. The most useful reduction in repetition came from sharing a visible fact between a location and a fixture.

[Plan](PLAN.md) · [Decision 015](../../decisions/015-authoring-rules.md) · [Format reference](../../../authoring/classic/FORMAT.md) · [Previous trials](../03e2-classic-simplification/PHASE-C.md)

## A. Migration

The independent plan review added a paired Tram exercise, partial-count checks and concealment controls before implementation. The engine, examples and tools moved together in `25d7175`, `0fc5ff0`, `8b572b9`, `49a5cae` and `311a3ec`. Author trials led to `12bad61` and `3b36b5b`.

An independent reviewer applied only the planned conversions to the games and starter from `3c9c9a7` in memory. All nine matched. An additional before-and-after comparison found **zero differences across 82 turns**. We replayed three starter routes, three Bees routes, the print shop and the Tram rehearsal. We compared rulings, state, scene, briefing, recorded provider requests, tool results and nonterminal hint and journal responses. This includes what a model would receive, without sampling a new reply. The recorded Tram exchange still matches the interface.

Old definitions fail validation. An incompatible saved run must start fresh. The existing session check rejects an old definition before replaying a receipt. No public protocol migration, saved-game rewrite, provider switch or deployment took place. The revised puzzles below were disposable drafts. No new puzzle rule went into an existing game.

## B. How well did the editing workflow work?

Four independent Codex author sessions worked in separate checkouts. These were timed usability exercises with the author guides, JSON and local runner. The times include reading, reasoning and testing. Each role had one run. They cannot establish a speed advantage.

| Assignment | Before running cases | What the tests showed |
| --- | --- | --- |
| Three rings, ordinary search, 2m03s | Read the book and selected format sections. Identified the counter, version, inscription and three hints. | Six cases passed. Checked unpaid ringing, reading or missing the clue, blocked boarding, recovery and three rings in one order. |
| Three rings, reference report, 1m44s | Read the book in sections, consulted the format guide, ran `--references calls` and cross-checked `ring`. Identified the same six edits. | Six cases passed. Checked all three hint levels with and without the inscription at zero, one and two paid rings. Boarding at two failed and the third ring allowed a win. |
| Add mourning crepe, about 3m | Used the guide, bee cases and reports for `tell` and `knocks`. Anticipated the cloth, storage, final prerequisite, inscription, hints and recordings. | Discovered additional goal, status, refusal and hint work for both ritual orders. All three old paths stopped before victory. Smoke, balm, wrong-hive recovery and a fourth ritual case won. Seven cases checked 168 states including openings. |
| Require both hands on the printing press, about 1m45s | Used the guide, book, case and reports for `print` and `roller`. Predicted the refusal would change before the old win failed. | The rule alone passed validation. The old case still passed the blocked seventh step but failed at step nine. Updated the scene, examination, action description, version and case. The 14-turn revision checked hand, ink and alignment failures, recovery, retaking and dropping the roller, then won. |

The Tram still cost six edits, the same as [before](../03e2-classic-simplification/PHASE-C.md). Changing only the counter stranded the old solution at two. With the inscription read, the paid hint still said “Ring the bell twice” at zero. A different hint replaced it after one strike. That is why the guide tests zero as well as one and two. Both authors found every affected passage. Neither method saved an edit.

The bee exercise exceeded the earlier ten-site revision. Counting one changed record per object, location, interaction, hint and objective, plus the version, gives 15 sites before sharing the detail and 14 after. Three mechanical edits added the cloth, draping and the last requirement. The rest included an existing refusal, new advice for either order and a clearer goal for the painted hive. This broader rewrite is not a matched measure of effort. The report found goals and hints, but Tam’s almanac and the separate recordings had no structural link. A human or assistant still has to read them.

### Follow-up for authors

- Run `node scripts/try-adventure.mjs adventures/test/the-last-tram/adventure.json --references calls`. Review the 13 exact paths separately from inscription and hint candidates. The report stays local. Independent validation checked 369 direct links in the games and starter before the optional fixture link. A separate regression checks the new link.
- Run `node scripts/try-adventure.mjs --help` to see the available modes. An outdated verbatim inscription used to trigger a generic fallback. The local author error now gives the missing quotation. A blind rehearsal still withholds it.
- Compare the tool result in `--trace` with the recorded prose. Two different failures can both be `blocked`. The runner tests the assertions supplied by the author. It does not grade the simulated model’s writing. The guide now shows how to check a dropped item and how to avoid revealing concealed contents.

## C. What should the assistant, model and rules each do?

### A fact the Game Master can use again

We attached black crepe to the straw hive and a red pennant to the signal box in disposable drafts. We left the location, returned, removed the cloth and checked again. Later observations had no recent conversation to rely on. The synthetic commands asked for a description or explicitly requested examination. These were direct GPT-6.1 Terra trials with one example per fixture per condition.

| Context provided | Result |
| --- | --- |
| Success of the original action only | Both initial replies mentioned the cloth. Neither later description did. A bare direction and local look also lacked the fact. |
| One conditional location detail | Both later descriptions, direction arrivals and local looks included the cloth. Both later descriptions omitted it after removal. Even short fragments worked. But both explicit examinations omitted it, as did the local examination fallback. |
| Duplicate the fact in the appropriate object status | Both explicit examinations included it. Every combination of occupancy and decoration needed suitable text. |
| Link the same detail to the fixture with `about` | Both live examinations included the cloth, retained the other evidence and omitted the cloth after removal. Both local examinations included it while present. No additional model call was required. |

The trials used 49 live provider requests. The local meter estimated **$0.084736** for these comparisons. These small samples support a design choice. They do not guarantee that the narrator will mention every supplied fact.

**Adopted after the trial.** A single optional field connects an existing location detail to a fixed object in that location. The engine includes every matching line in a lit examination alongside the first matching object status. The model can phrase the observation naturally. A direct visit or fallback has readable prose even with no model.

```json
{"about":"hive","if":[{"stored":"drape"}],"text":"Black crepe hangs from the straw hive."}
```

In the independent bee draft this replaced two extra occupancy-specific status rows, saving 303 compact JSON characters. Across 161 replayed turns, every state and scene stayed identical. At 100 nonterminal yard checkpoints, examining the hive in both versions described the correct cloth and occupancy. Separate tests cover placing the cloth on the wrong target, leaving, returning, removing and undoing, darkness, exact discoveries and comparing empty and occupied closed chests. A fresh independent pump-room fixture also passed. An author must still guard a public line about a concealed item with a visibility condition. Ownership alone never makes an item visible.

### Two alternatives left out

**Named conditions.** A private expander substituted an arrival predicate at six Tram sites and a two-condition predicate for bees housed and knocks complete. Expanding back yielded the original data exactly. Compact size changed by +36 characters in Tram, +30 in the original Bees and −10 in the revised Bees. Separate refusals for housing, knocking and dressing still needed their own conditions. The late edits still required the same judgments.

**Deriving help from the goal.** We paired each active objective with the hints seen during 74 Tram and 164 Bees pre-turn snapshots, including repeated visits, undo and out-of-order play. Two Tram objectives had seven distinct goal and hint combinations. Seven bee objectives had twelve combinations including times with no hint. Even on the same platform, one goal needed four different hints depending on fare, knowledge and count. Grouping hints under the goal reproduced observed help only with the separate guards retained. We kept independent, ordered goals and hints.

## D. Checks and handoff

- `npm run check`, `npm test` (343 passed) and `npm run docs:build` passed. Chrome checked the five generated guide pages at 1280 and 375 pixels and found no missing targets among 102 distinct URLs.
- The independent guide review caught the zero-ring checkpoint, remote action wording, dark victory behavior and visibility guidance. The independent integration review exercised the format, references and linked details. The automated suite replays all built-in adventures.
- At initial closeout, human checks remained for The Night Ferry, The Hollow That Answers and Telling the Bees. The optional Gemini latency issue remains separate. No live Gemini trial ran here.

## Classic dialogue follow-up

A human completed The Night Ferry. The game handled the fare correctly, but the Game Master repeated questions addressed to the ferryman and reported silence. A synthetic exchange reproduced this. The shared instructions now ask the model to play a present speaker, follow the conversation and distinguish a question about a transfer from the transfer itself. An authored message still needs a ruling. No new tool or adventure field was needed. See `b139138`, `1a19e37` and `429c5b6`.

An intermediate prompt attempted the bee ritual for a greeting and an unrelated message. Both attempts were refused, but neither should have been made. The revised prompt checks the message against the action’s meaning before using an alias. In the final seven-turn synthetic Ferry playthrough, the first five exchanges preserved state. The requested payment and crossing then succeeded in order. Departure won with the other snack still held.

The final Terra run passed 45 live checks with 62 requests and no fallback. An independent reader found an in-character response in all 16 exchanges that called for one. Two replies conveyed interest indirectly and a greeting to the bees used a mock quotation to describe their silence. This is a small sample. Review voice separately from action and state assertions.

To rerun the nine paired dialogue scenarios with a configured provider, use `npm run eval:tools -- cases tools "^classic-chat-" gpt-6.1-terra`. Read replies against the `proseReview` notes in `scripts/tool-cases.mjs`. The full offline suite passed 345 tests. Type checks and the five-page guide build passed.

Fresh human checks remain for the cave and the revised bee ending. Let players try without coaching. Across bee runs observe both solutions, a missed clue, recovery from the wrong hive and partial knocks. Check how players understand the ending before Adaptive.
