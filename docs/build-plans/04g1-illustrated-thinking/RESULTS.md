# 04G.1 · Illustrated Thinking results

**Keep the filename approach.** The model selected the pictures within its regular response on all 60 live moves. Both solutions to *Telling the Bees* worked in both themes. Start with Storybook for this story. Journal uses the same controls and offers a darker reading surface. The tests checked behavior. A reader still needs to judge which presentation suits a long game.

[Plan](PLAN.md) · [Decision](../../decisions/045-illustrated-thinking.md) · [Author guide](../../../authoring/thinking/README.md#illustrate-your-adventure) · [Bees pictures](../../../adventures/thinking/test/telling-the-bees/images.json)

## What changed

Implementation through `15fe679` includes Engine `8b3e581` and Experience `ac6e612`, `d81c722` and `e8580e6`. One interface uses an author-selected theme. Four views of three places, thirteen object pictures and one handwritten page occupy 3.49 MiB in WebP. Only descriptions and filenames travel to the Game Master with the adventure. The server reads the saved view and surviving handouts to decide which files the browser may request.

Ordinary inspection is free in the local study and live game. In live play a drag or explicit Take or Drop sends one ordinary move. An unsent draft survives a drag. On narrow screens the player can jump between the latest reply and the scene. The earlier kitchen study remains a scripted layout comparison.

## Five browser runs

These were synthetic commands through the local browser, real provider and private per-run storage. The four complete games used two different paths. The fifth tested interactions and disclosure. Times include the server’s work on the move. Charges are estimates from receipts and exclude creating the artwork. The runs used different commands for different model settings, so they do not rank model quality or isolate the cost of pictures.

| Theme and path | Model | Moves | Median | Longest | Estimated cost | Result |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| Storybook, smoke | Astra Low | 15 | 7.02 s | 11.29 s | $0.3132 | Won |
| Journal, smoke | Astra Low | 15 | 7.25 s | 10.08 s | $0.3076 | Won |
| Storybook, lemon balm | Terra Low | 11 | 4.84 s | 6.45 s | $0.0288 | Won |
| Journal, lemon balm | Terra Low | 11 | 5.33 s | 7.56 s | $0.0245 | Won |
| Storybook, free play | Terra High | 8 | 6.91 s | 12.81 s | $0.0233 | Stopped by test |

All 60 moves finished on their first model request, with no private repairs, timeouts or unverified receipts. Total $0.6974, median 5.82 seconds. The largest request measured 21,142 bytes. The longest answer used 648 output tokens of 1,024.

- **Smoke.** Look around, then ask to go west and read the book. Neither attempt revealed the entry. Reading it directly did. Pick up the key and lit smoker, find the hive and orchard, smoke the swarm and catch it. Undo, catch again, set down the full basket, inspect it, take it through the gate and finish the story. The branch cleared on capture and filled again on undo. The basket moved as one object. In the first run the model named the stove without a picture. We added a stove close-up for the other runs.
- **Lemon balm.** Repeat the [paired balm case](../../../tests/shared/cases/paired-stories.mjs), including the painted hive and recovery. The basket first filled on the ground. The picture then followed the player. The open gate replaced the closed gate. Neither route showed a second loose swarm after capture.
- **Free play.** Drag the key into inventory and use the keyboard to drop it. Ask hypothetically about the almanac, pocket it unopened, walk outside and read it there. The page appeared only at the reading. Continue with an improvised request and examine the hive.

## Checks and limits

The independent plan review identified risks around text fixtures, equality, correction and cookie scope. The independent implementation review exercised rejected moves, retries, story changes, undo and a deliberately early handout. We added persistent checks for withdrawn pictures and changed versions. Its UI finding led to a text inspection option whenever a thumbnail fails. A phone reload also exposed a zero-size handout, and a screenshot exposed low caption contrast. We reserved space for the thumbnail and corrected dialog colors.

Chrome checks with controlled replies passed in Journal at 390 and 1,280 pixels and Storybook at 360 and 1,366 pixels. Checks covered zoom, touch emulation, drag in both directions, refusal, draft preservation, failed image load and retry, lost reply and same-request recovery, page reload, undo, victory and switching to the text-only Hollow. A parallel browser launch timed out before loading the page once. The isolated repeat and the final four checks passed.

`npm run check` and all 695 tests passed. The guide example passed the picture loader. `npm run docs:build` checked and built nine pages after retrying an intermittent Windows rename failure. The [module check](../../../scripts/thinking/check-module.mjs) accepted all 18 pictures. Classic, the terminal games and the paired text comparisons retain their own existing paths.

The server can reject an unknown or wrongly classified picture. A valid handout returned too soon by a substitute Game Master became visible. Undo withdrew it. A live model could make the same mistake even though the tested cases passed. Keep premature disclosure in the playtest checklist. The next useful test is a human playthrough to see whether people can discover, read and revisit the clue without instructions.

## Human playtest follow-up

The player found that the Game Master supplied a puzzle solution, the yard painting made a sightline hard to believe and enlarging an object felt like examining it. The [revised module](../../../adventures/thinking/test/telling-the-bees.md) leaves the choice of heat source to the player. Grass now hides the foot of the hedge in the yard painting. A separate view from hive height shows what the player can see when they stoop. The adventure now has 19 pictures.

Through `a73e548`, both themes gained a larger painting above the story on wide screens, separate scrolling for the story and location, and full-width rows for nearby and carried objects. Opening a picture is free. **Examine** sends a move, as do the exit buttons and arrows on the doors. The player can see the pending move while the Game Master thinks.

The [smoker and discovery rehearsals](../../../scripts/thinking/rehearse-guide.mjs) passed on Astra Low and Terra Low, nine live moves apiece. Both asked how to light the smoker, stopped the compound order to wait for an answer and accepted a source the player supplied. In a separate four-move Astra browser check, examining the almanac showed its page, the door arrow led to the yard, the painted hive kept the gap hidden and the straw hive revealed the new view and exit. These are observations of individual runs. The model still decides when a valid picture appears.

Controlled browser checks covered both themes, phones and six desktop viewport sizes, including a 921 × 540 window. Checks included the waiting state, dragging, keyboard use, undo, the final reply and a text-only adventure. `npm run check`, all 697 tests and the nine-page author guide build passed.
