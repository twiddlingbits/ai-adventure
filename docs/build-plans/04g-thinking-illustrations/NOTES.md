# Illustrated play · design notebook

**Can an illustration give the player something worth noticing while the story still reads beautifully?** Start with [Tam’s kitchen](preview/index.html) in [Thinking](../../architecture/thinking.md). Try to answer that question before settling the adventure format. Use this file to record what we learn and why we change direction.

[Study plan](PLAN.md) · [First results](RESULTS.md) · [Requirements](../../requirements/shared.md#screen-and-conversation) · [Scene and voice decision](../../decisions/044-thinking-scene-and-voice.md)

**What we built.** [04G.1](../04g1-illustrated-thinking/PLAN.md) takes Journal and Storybook into live play. The [author guide](https://github.com/twiddlingbits/ai-adventure-kit/blob/89159b12e8bddba0725c5fe8ab1fce74a3d9d22f/authoring/thinking/README.md#illustrate-your-adventure) describes the current file format. The earlier alternatives below record the design study. Keep fixed landmarks such as the two hives in the location illustration. Show a different view when a prominent feature changes, as with the swarm leaving the pear tree.

## What we have agreed

- The author chooses whether an adventure uses 2D graphics. Players get the experience the author designed. There is no graphics switch in play.
- A clue may appear only in an image. A player should be able to inspect it closely and revisit it after discovery. An image that fails to load should be recoverable without replaying the move.
- Start with a location illustration, visible objects, inventory, known exits, narrative and a command area. Keep conversation central and the controls usable on phones.
- The first experiment is Thinking only. The longer-term goal includes Classic. A classic-style adventure running in Thinking still uses the Thinking approach.

## What the kitchen tests

Keep the stove, window and doorway in the location illustration. Show the almanac, door key and smoker as separate objects. When the key moves into inventory, the illustration stays true. The smoker gets a second illustration when lit. The almanac page appears in the story when read. Its wording comes from [the module](https://github.com/twiddlingbits/ai-adventure-kit/blob/5b0ad27b22d87d4160f2c8d3199efa1697151b23/adventures/thinking/catalog/telling-the-bees/module.md). Until then the player sees only a small illustration of the book.

There are two reasonable approaches to fixed illustrations. Omit movable objects by default. If the author wants a rich opening tableau containing them, try placing it once in the transcript, where it describes a moment in the past. A player who studies the persistent scene for clues should be able to trust it. Test that assumption with players before choosing a rule.

## A candidate Thinking design

Keep a short, private image catalog with the module. Group images by location, object and story moment. For each, give the Game Master enough context to choose it. An authoring assistant can generate the art, check it for accidental clues and write a description based on the finished image. Use the same visual references for the whole adventure.

| Example image | What the Game Master needs to know |
| --- | --- |
| `kitchen.webp` | Tam’s kitchen with a cooling stove and an open door to the yard. The permanent setting. |
| `smoker.webp` | Cold tin smoker with brown bellows. |
| `smoker-lit.webp` | The same smoker giving off a white plume. Use while lit. |
| `almanac-page.webp` | Tam’s final entry. Reveal on reading or examining the book. Preserve the exact wording and distinguish it from what the player has deduced. |

These are examples of a possible catalog. The layout study uses a location illustration, a sheet of four object illustrations and a page image. It has no catalog parser.

**Persistent scene.** Today the public scene provides a location name, description, exits, inventory strings, objective and optional objectives. The Game Master returns a complete scene or `null`. Try adding a location image reference and named entries for visible and carried objects. Keep a stable identity when a smoker moves or changes appearance. Use one inventory entry for a loaded basket with its known contents. A player cannot see into a closed container just because the Game Master knows what it holds.

**Moments in the story.** Let the Game Master interleave prose and selected illustrations in one response. A handout belongs at the point of discovery. A stable reference lets the player inspect the same sheet later. Consider a list of text and image parts for illustrated replies. Test whether the extra response structure is worth its cost.

**Keep the boundary small.** Supply only references from the catalog. Resolve them on the server. Keep undiscovered art, revealing filenames and private descriptions out of the browser. Check the opening, failed turns, restore and undo. A file check can reject a nonexistent image. A playtest must still catch a plausible image shown too early. This local mockup is a design reference with bundled sample art, unsuitable for testing server privacy.

## Questions to answer in play

1. Can the player locate the current room, their possessions and the most recent reply at a glance? Does the illustration still earn its space after several moves?
2. Is a handout legible on a phone? Can a player using a screen reader get equivalent evidence without an interpretation of the puzzle?
3. Can the model select an image and answer questions from the catalog alone? For a detail missing from the description, compare an author-verified description with letting the model inspect the actual image.
4. How should an improvised object look? For example, if someone borrows a cap the author never listed, show its name immediately. Compare a simple placeholder with generating and caching a new picture in the background. A late result must match the current object and playthrough even after undo.
5. Can a gesture express the same intent as typing? Try tapping an exit, moving the smoker into inventory and using an item on a container. Preserve normal rulings, time and refusal. Give dragging a tap alternative. Avoid menus that reveal a puzzle solution.

## Suggested order after the comparison

- Choose the layout together. Try that design in one local Thinking playthrough with a small set of prepared images. Compare the public scene with the story and notebook across turns. Keep the existing text games playable.
- Try actions on objects and areas of a picture. Reveal only what the player can already observe. Check decisions in the dark in *The Hollow That Answers*.
- Test artwork for new situations where a prepared picture would be insufficient. Measure time to the first playable reply, time to the finished picture, actual spend per adventure and visual consistency. Start with landscape art around 1536 × 864 and item assets delivered around 256 pixels square. Compare four icons on a sheet against separate generations before standardizing.
- Revisit Classic after the Thinking trial. A Classic author could use conditions to select art. Share display behavior once we have evidence of what both engines need.

## Design references

[Wonderland’s manual](https://magneticscrolls.net/feelies/wonderland/wonderland-manual.pdf#page=39) separates items in the room from inventory and supports moving objects between them. [Eric the Unready](https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1006450/manuals/manual.pdf?t=1731356514#page=4) combines a typed command line with actions on the picture. [Return to Monkey Island](https://arstechnica.com/gaming/2022/09/review-return-to-monkey-island-is-must-play-point-and-click-brilliance/) offers a comparison for contextual actions. [AI Dungeon’s See mode](https://help.voyage.io/prompt-guide) illustrates a moment during play. Recheck the [image generation options and costs](https://developers.openai.com/api/docs/guides/image-generation#cost-and-latency) before a live generation trial.
