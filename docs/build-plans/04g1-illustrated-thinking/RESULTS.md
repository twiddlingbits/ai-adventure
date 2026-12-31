# 04G.1 · Illustrated Thinking results

**Keep the filename approach.** The model selected the pictures within its regular response on all 60 live moves. Both solutions to *Telling the Bees* worked in both themes. Start with Storybook for this story. Journal uses the same controls and offers a darker reading surface. The tests checked behavior. A reader still needs to judge which presentation suits a long game.

[Plan](PLAN.md) · [Decision](../../decisions/045-illustrated-thinking.md) · [Author guide](https://github.com/twiddlingbits/ai-adventure-kit/blob/89159b12e8bddba0725c5fe8ab1fce74a3d9d22f/authoring/thinking/README.md#illustrate-your-adventure) · [Bees pictures](https://github.com/twiddlingbits/ai-adventure-kit/blob/5b0ad27b22d87d4160f2c8d3199efa1697151b23/adventures/thinking/catalog/telling-the-bees/images/images.json)

## What changed

Implementation through `15fe679` includes Engine `8b3e581` and Experience `ac6e612`, `d81c722` and `e8580e6`. One interface uses an author-selected theme. Four views of three places, thirteen object illustrations and one handwritten page occupy 3.49 MiB in WebP. Only descriptions and filenames travel to the Game Master with the adventure. The server reads the saved view and surviving handouts to decide which files the browser may request.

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
- **Lemon balm.** Repeat the [paired balm case](https://github.com/twiddlingbits/ai-adventure-kit/blob/89159b12e8bddba0725c5fe8ab1fce74a3d9d22f/tests/shared/cases/paired-stories.mjs), including the painted hive and recovery. The basket first filled on the ground. The picture then followed the player. The open gate replaced the closed gate. Neither route showed a second loose swarm after capture.
- **Free play.** Drag the key into inventory and use the keyboard to drop it. Ask hypothetically about the almanac, pocket it unopened, walk outside and read it there. The page appeared only at the reading. Continue with an improvised request and examine the hive.

## Checks and limits

The independent plan review identified risks around text fixtures, equality, correction and cookie scope. The independent implementation review exercised rejected moves, retries, story changes, undo and a deliberately early handout. We added persistent checks for withdrawn pictures and changed versions. Its UI finding led to a text inspection option whenever a thumbnail fails. A phone reload also exposed a zero-size handout, and a screenshot exposed low caption contrast. We reserved space for the thumbnail and corrected dialog colors.

Chrome checks with controlled replies passed in Journal at 390 and 1,280 pixels and Storybook at 360 and 1,366 pixels. Checks covered zoom, touch emulation, drag in both directions, refusal, draft preservation, failed image load and retry, lost reply and same-request recovery, page reload, undo, victory and switching to the text-only Hollow. A parallel browser launch timed out before loading the page once. The isolated repeat and the final four checks passed.

`npm run check` and all 695 tests passed. The guide example passed the picture loader. `npm run docs:build` checked and built nine pages after retrying an intermittent Windows rename failure. The [module check](https://github.com/twiddlingbits/ai-adventure-kit/blob/89159b12e8bddba0725c5fe8ab1fce74a3d9d22f/scripts/thinking/check-module.mjs) accepted all 18 pictures. Classic, the terminal games and the paired text comparisons retain their own existing paths.

The server can reject an unknown or wrongly classified picture. A valid handout returned too soon by a substitute Game Master became visible. Undo withdrew it. A live model could make the same mistake even though the tested cases passed. Keep premature disclosure in the playtest checklist. The next useful test is a human playthrough to see whether people can discover, read and revisit the clue without instructions.

## Human playtest follow-up

The player found that the Game Master supplied a puzzle solution, the yard illustration made a sightline hard to believe and enlarging an object felt like examining it. The [revised module](https://github.com/twiddlingbits/ai-adventure-kit/blob/5b0ad27b22d87d4160f2c8d3199efa1697151b23/adventures/thinking/catalog/telling-the-bees/module.md) leaves the choice of heat source to the player. Grass now hides the foot of the hedge in the yard illustration. A separate view from hive height shows what the player can see when they stoop. The adventure now has 19 pictures.

Through `a73e548`, both themes gained a larger illustration above the story on wide screens, separate scrolling for the story and location, and full-width rows for nearby and carried objects. Opening a picture is free. **Examine** sends a move, as do the exit buttons and arrows on the doors. The player can see the pending move while the Game Master thinks.

The [smoker and discovery rehearsals](https://github.com/twiddlingbits/ai-adventure-kit/blob/89159b12e8bddba0725c5fe8ab1fce74a3d9d22f/scripts/thinking/rehearse-guide.mjs) passed on Astra Low and Terra Low, nine live moves apiece. Both asked how to light the smoker, stopped the compound order to wait for an answer and accepted a source the player supplied. In a separate four-move Astra browser check, examining the almanac showed its page, the door arrow led to the yard, the painted hive kept the gap hidden and the straw hive revealed the new view and exit. These are observations of individual runs. The model still decides when a valid picture appears.

Controlled browser checks covered both themes, phones and six desktop viewport sizes, including a 921 × 540 window. Checks included the waiting state, dragging, keyboard use, undo, the final reply and a text-only adventure. `npm run check`, all 697 tests and the nine-page author guide build passed.

## Named doors and an orchard reverse view

In `fab20df`, the Game Master pairs a visible exit with a named marker in the same response that describes the scene. This lets it vary the wording of an exit without losing its place in the picture. If the match is missing or ambiguous, the player can still use the Exits list. The model decides when the player discovers a way through.

The orchard is the one place in *Telling the Bees* where the player can **Turn around**. A view of the pear tree gives the player no way to see the gate behind them. The second illustration shows that gate and the gap. The yard fits the hives, kitchen door and gate in one view. Looking back costs no move and keeps any unfinished command.

Live browser rehearsals covered Storybook on a desktop with Astra Low and Journal at phone width with Terra Low. Each used five moves and two undos. The gap stayed hidden until discovered. Its close-up led to the orchard and lost its active door after the move. Turning around sent no request. Opening the gate changed the illustration and the player could return through the open gate. These checks establish what the models did on those runs, without guaranteeing the timing of future discoveries.

Controlled browser checks included partial lines at the scroll boundary, keyboard controls, pending and blocked moves, the footer at 360 pixels, returning from **All adventures**, and a text-only game. Both previews served the updated footer. Type checking, all 703 tests and the nine-page author guide build passed.

<details>
<summary>Illustrations and generation prompts</summary>

The built-in image generation tool produced these four illustrations. The WebP files are part of the adventure’s 22-picture collection.

**[yard.webp](https://github.com/twiddlingbits/ai-adventure-kit/blob/5b0ad27b22d87d4160f2c8d3199efa1697151b23/adventures/thinking/catalog/telling-the-bees/images/yard.webp)**

> Edit the first image, the cottage bee yard, in exactly its existing landscape 16:9 format. The second image is a design reference for one small wrought-iron gate between old red brick pillars with stone caps. Insert that CLOSED pedestrian gate at the far end of the garden path in the flowering hedge, near 72 percent across the frame from the left and about 46 percent down, at a natural scale about one third of the frame high. The path should meet the gate, and we see a sunlit pear orchard beyond its vertical bars. To the right of the gate keep an unbroken wide stretch of flowering hawthorn hedge with thick long grass against its base, no holes or visible gaps underneath. Match the original hand-painted brushwork and warm dappled light meticulously. Leave the whole left side intact, the open green door, timber posts, two hives on their wooden shelf (one straw, the other white wood), and the beautiful gold and green foliage. Preserve high clarity, rustic storybook atmosphere, composition and proportions, no characters, no letters, no UI symbols, no other changes.

**[yard-open.webp](https://github.com/twiddlingbits/ai-adventure-kit/blob/5b0ad27b22d87d4160f2c8d3199efa1697151b23/adventures/thinking/catalog/telling-the-bees/images/yard-open.webp)**

> Edit the first original cottage garden picture exactly as it is, preserving the wide 16:9 composition and every detail of the cottage, hives, flowering hedge and summery golden light. Change ONLY the wrought iron garden gate, on the right. The two red brick pillars must stay identical. Swing the iron gate leaf fully open, on a hinge at the RIGHT brick pillar, so it is at an angle in perspective as in the second reference image. There must be an unambiguously clear opening from this garden into the grass of the sunny pear orchard beyond. No gate barring the path. No people or text.

**[orchard-return.webp](https://github.com/twiddlingbits/ai-adventure-kit/blob/5b0ad27b22d87d4160f2c8d3199efa1697151b23/adventures/thinking/catalog/telling-the-bees/images/orchard-return.webp)**

> Make a NEW reverse angle landscape illustration for this storybook, matching the two existing paintings. 16:9 format, warm summer sunlight, incredibly beautiful dappled shadows on golden grass, loose painterly naturalism. We are in the orchard of the second image looking BACK TOWARD THE COTTAGE through the little closed iron gate of the first image. This is NOT the same view from in the yard. Our eye level is about waist high. Fill the horizontal middle of the painting side-to-side with one continuous leafy, flower-studded, thick hawthorn hedge, glowing with little flecks of ivory blossom. Slightly to the right of center (65 percent of picture width) a legible CLOSED black iron gate, curved top with spear-shaped finials, between TWO red brick gateposts with pyramid stone caps. Gate is quite close and almost half of the picture height and has a rusty horizontal slide bolt on our side on the LEFT edge. Warm cottage tiled roof and a chimney above hedge in the distance through foliage, a glimpse of the yard and of hives at the far side of the yard through iron bars. Lower left (25 percent across) a very low small badger-sized arched opening at ground level under the hawthorn, with a narrow track of trampled grass running under the boughs into the light of the yard. Low enough that a person could just crawl through on hands and knees. Long grasses and meadow flowers in the foreground. A few pear boughs with golden green pears reaching in from above. No swarm, no visible bees, no text, no signage, no UI elements or symbols, no people. Make this an inviting, coherent, paintable space, a simple glance back to where we've come from.

**[orchard-return-open.webp](https://github.com/twiddlingbits/ai-adventure-kit/blob/5b0ad27b22d87d4160f2c8d3199efa1697151b23/adventures/thinking/catalog/telling-the-bees/images/orchard-return-open.webp)**

> Edit this wide 16:9 hand-painted orchard image in place. Change ONLY the black iron gate. The bolt has been drawn back, and the gate leaf has swung away so that the way into the cottage yard is now fully open. The tall iron gate is still hinged to the RIGHT red brick pillar; see it steeply foreshortened at an angle next to that pillar. There must be a wide and clearly open pedestrian passage between the two identical brick pillars. Preserve everything else, especially the little tunnel under the hedge in the lower left, the tiled roof, the two small hives, the pear tree canopy, summer lighting and all the lovely gold and green foliage. Same exact image and composition, no lettering or interface.

</details>

## Using objects, compact exits, puzzle history and Fast mode

Implementation `901fd11` adds a generic “Use X on Y” move to illustrated Thinking. The player can drag one tile onto another or choose **Use on…** in the viewer. The same target appears for a useful pair and a poor one. Empty space or the other heading still transfers an object. Every known route has a compact text control even if it is behind the player. **Puzzles solved so far** numbers the Game Master’s public labels from accepted turns.

The first Standard Astra rehearsal reached the second knock before the 04D meter refused the next reservation. The illustrated guide trials now share a separate $3 allowance. The first Fast Terra run asked how to use the key on three successive attempts. We clarified in the module that an unspecified use on a hive is one knock. We also shortened the model’s object and accomplishment labels after reading the first successful runs.

The final [synthetic use rehearsal](https://github.com/twiddlingbits/ai-adventure-kit/blob/89159b12e8bddba0725c5fe8ab1fce74a3d9d22f/scripts/thinking/rehearse-guide.mjs) took the key and cold smoker to the orchard, tried the wrong tool on the bolt, tested cold and lit smoke, brought the swarm back and performed the ritual. Both models won with one verified Fast request per move. Times measure API calls, including the response body.

| Model at low effort | Moves | Median | Longest | Total cost | Labels |
| --- | ---: | ---: | ---: | ---: | ---: |
| Astra | 14 | 3.21 s | 4.79 s | $0.674 | 9 |
| Terra | 14 | 2.17 s | 3.36 s | $0.065 | 7 |

The two Game Masters grouped related successes differently. Both recorded the ritual only after the third knock. These runs establish that the requested tier worked. A matched Standard comparison would be needed to measure a speedup.

Independent review and local Chrome checks covered both themes, narrow and wide displays, real dragging, keyboard and touch, draft preservation, cancellation, retry, reload, undo and ending controls. A refused correction reservation now reports the budget, and a failed gesture no longer tells the player to resubmit an unrelated draft. Type checks, 711 offline tests and all nine pages of the guide passed. The first full run revealed a test teardown ordering error on Windows. Closing the disposable session before cleaning its folder fixed it.

### Interactive objects and puzzle history

An author can mark an object once in a location or reverse view. The browser offers the same close-up as its thumbnail and name. Dropping another object on it submits the same Use command as the list. Only current unambiguous objects are eligible. The model's image briefing stays unchanged.

An independent check found that a doorway could obscure the gate in the illustration on phones. Moving the symbol above the gate left room to select either. The controls in the close-up have equal emphasis. How to Play precedes the mode label, and the exit links sit under their own heading.

Chrome checks with a local substitute covered Storybook and Journal at 320, 390 and 1440 pixels. Selecting the swarm from the illustration, thumbnail or name opened identical controls without a move. Keyboard selection, dragging, draft preservation, the reverse gate, the bare branch, undo and viewing after victory passed. Runs with 8 and 48 solved puzzles checked the three-entry preview, full history, resize, undo and reload. Type checks, 713 offline tests and the nine-page guide build passed.

### Picking up a fixture

A pickup gesture can be mistaken for choosing a route when the object is also an exit. Both the button and the drag to inventory now ask the Game Master to pick up the quoted object. In the synthetic `pickup` rehearsal, Astra and Terra each left the gate shut and the loaded basket with the player in the orchard. Both entered the yard when explicitly asked to open the gate and go through. Each model ran once, with two requests per run and a combined cost of $0.06478. The Game Master still judges attempts. Isolated browser checks verified both themes, the two gestures, ordinary items, exit wording and typed commands.
