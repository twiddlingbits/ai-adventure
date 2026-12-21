# Step 3E.2 · What changed for authors

## Reuse the rule you already wrote

In The Last Tram the fare box already declares the accepted fare. Six places used to repeat both ends of the transfer. Telling the Bees repeated 13 placements after Phase B. These excerpts compare the same decision in each book.

| Question | Before | Now |
| --- | --- | --- |
| Has a fare been paid? | `{"inside":"token","container":"box"}` | `{"stored":"insert"}` |
| Are the bees in the old hive? | `{"inside":"swarm","container":"hive"}` | `{"stored":"house"}` |
| Is the painted hive empty? | `{"inside":"swarm","container":"box","not":true}` | `{"stored":"house-box","not":true}` |

`stored` checks the current position of an item accepted by that specific transfer. Emptying the hive reverses the test. A landing elsewhere cannot qualify. For a particular object in a particular container use the direct placement form. The reference lets us add a second accepted fare in one place. The regression adds a pass, pays in either order, refuses double payment and wins with either fare. The wording and clues would still need editorial work in a published game.

An independent comparison against `b579d57` replayed 69 operations across smoke (17), balm (19), painted-hive recovery (21) and Tram (12). The positions, rulings, hints and journal agreed at every step. Removing misleading inventory notes reduced the three Bees peak serialized callable briefings by 36 characters each, from 4,870 / 4,229 / 4,720. Tram stayed at 2,138. The basket is needed to gather the swarm. Dropping it afterward cannot leave inventory or delivery text claiming it is still carried. Subsequent review also replaced two stale descriptions that contradicted the painted hive's occupants and the silence after three knocks.

## Mistakes and revisions

The tests translate obsolete fields in memory. Of the 15 historical mistakes, 13 now stop at JSON parsing or validation. The runner locates the trailing comma even near quoted punctuation. The validator distinguishes an unknown ID from a known object missing `portable` and rejects an unused pickup failure event. The parser-only `implicit` requirement is gone, so that example wins. The impossible gate still loads. The actual smoke case now asserts the gate result and finds the first wrong ruling on step 10 of the original route. All three corrected copies win. See [author mistakes](../../../tests/classic/author-diagnostics.test.mjs) and [route checks](../../../tests/classic/adventure-replay.test.mjs).

A separate assistant prototyped whole replacement books and translated them back into engine input for comparison. These trials used the pre-edit books and synthetic operations. They measure design choices, not human learning time.

- Adding mourning crepe still touched ten sites including version, with three mechanical changes, one exact inscription and six other edits. Changing the Tram to three rings touched six sites including version, the counter, the inscription and three hints. In both exercises changing only the rule broke the old clue-following win. Changing rule and clue broke the old quotation assertion. Revising the player actions and assertions restored the wins.
- Signed predicate repetitions stayed at 28 of 47 in the bee trial and 15 of 25 in Tram. References remove repeated *definitions*, not all uses. A flat `any` saved 49 compact characters in the earlier bee book. Named conditions added 89. Neither reduced late edits. A global objective and a location-specific hint often have different scopes. Keep them independent.
- Two recipients worked for both the hives and a playbill offered to two musicians, including wrong recipients, reversed lists, numbered choices and undo. Grouping still needed distinct IDs, outcomes and refusals. The shared gate needed one switch, a bolt reachable on one side, a refusal on the other and two routes. Keep visibility independent of passage.
- Shaking a branch and tearing a sling could be deliberate switch interactions with consequences. Automatically applying such consequences to a failed pickup would change compound stops and implied pickup behavior. Defer conditional effects and per-count narration. Recorded progress already distinguishes individual knocks from the threshold.
- On a monument and a signal box, bypassing the one-exact-quotation check lost the second quotation in fallback even though the journal kept it. One combined quotation and a paraphrasable observation survived narration, omissions, warnings and fallback. Keep the limit until the entire evidence path can honor both quotations.

## Proposed cutover for discussion only

The trials did not justify a second parser or a new rule language. A future single cutover could make placement read `{"item":"swarm","inside":"hive"}`, make every `if` a list, and replace `"repeat":"continue","after":"The doors stay open."` with `"onRepeat":"The doors stay open."`. An omitted repeat line would mean stop. Keep separate prerequisites when refusals differ. Consider one `text` and `verbatim` vocabulary for discoveries. Preserve model-visible names separately.

The other naming candidates were `choiceText`, `actionDescription`, `initialNotice`, `outOfReach`, `carriedNote`, `failureEvent`, `countPhrase`, `waysOutText`, `afterWin` and `givesLightIf`. “First notice” implies one sighting even though the initial text repeats until the item moves. A lit win replaces details and exits but preserves the base description, so “after ending” would overpromise. None of these proposed names are legal fields today. Keep format 3 pending owner review.
