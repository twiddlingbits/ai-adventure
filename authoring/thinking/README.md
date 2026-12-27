---
title: Write a Thinking adventure
order: 8
description: Give an AI Game Master a world to run, illustrate the first scene and decide how to judge unexpected ideas.
---

# Write a Thinking adventure

Write the adventure you’d hand to a friend to run as a Game Master. Describe the places, the people, the objects that matter and how you imagine the player solving the puzzles. Give the Game Master enough to judge an unexpected idea, then leave room for creativity. Be prescriptive only about the things that matter to your plot or story.

## Start simple

All you need is one file, `module.md`. Give it a [short header](#write-for-the-game-master) with the adventure’s ID and title, then write the adventure in plain English. The AI Game Master reads it, introduces the story and judges each move. You can play the whole adventure in text.

**Adding illustrations is a good first step.** Try [illustrating the opening scene](ILLUSTRATIONS.md#illustrate-your-first-location) so players can see where they are and click things to explore. Include handout and object illustrations. Add [video](ILLUSTRATIONS.md#make-a-video-with-the-toolkit), [spoken narration](#speaking-the-story), [sound effects or background music](EFFECTS.md) in any combination, whenever you like.

## Make your first scene

Imagine a brass bell on a river landing. The rope hangs a foot beyond the player’s reach. A long branch lies on the planks. Across the river, a light burns in the ferryman’s window. What could a player try? Which details would help the Game Master decide whether it works?

1. [Create the Thinking starter](../#playtest-your-own-adventure) and [play it](../PLAY.md). In *The Waiting Boat*, try to reach the bell with your bare hand. Then look for something longer.
2. Open `module.md`. Change one fact, such as how high the rope hangs. Restart the preview. Does the introduction reflect the change? Does your puzzle still work?
3. [Illustrate the landing](ILLUSTRATIONS.md). [Record each prompt](ILLUSTRATIONS.md#keep-a-prompt-history) in `ART-PROMPTS.md` beside `module.md` and [have a fresh reviewer describe the exported art](ILLUSTRATIONS.md#describe-the-finished-illustrations). Try looking behind you. Then signal the ferryman. Decide what a player should see when the boat arrives.
4. Start a fresh game. Compare a typed move with the same action using the pictures. What could a player tell from the art that the opening never said?

You can also play with text alone. Leave out the `images/` folder and make sure every clue still works in words.

## Choose a guide

The two examples below tell a different ferry story, *Closing Time*. They use the same opening problem so you can compare how each Game Master responds.

Imagine the last ferry pulling away. The player needs to ring the pier bell, but the clapper is missing. You pictured them using a wooden spoon. They take off a boot instead.

- **[Design a puzzle with a set solution](CLASSIC.md)** if the fun is working out a puzzle you designed. You decide which solutions work and give the player the clues to find them. The Game Master recognizes different ways of describing the same action.
- **[Write an open-ended RPG](RPG.md)** if the fun is seeing what the player invents. You decide what the captain can hear, why she might return and what happens if the player delays. The Game Master judges the boot by the sound it could make.

Each guide has a complete version of *Closing Time* to copy, a prompt for your writing assistant and a short playtest.

Both styles use Thinking. Tell the Game Master which style you want in the module. There’s no switch to set. You can make an exception, such as a lock in an RPG that opens only to an exact phrase. For puzzles that need rules enforced by code, see the [Classic engine](../classic/README.md).

## How hard should the game be?

Before you plan the opening or the pictures, agree with your AI writing assistant on who will play and how hard you want the game to be. Pick a puzzle and ask three questions from the player’s point of view.

1. **Discovery** — What objects are worth investigating?
2. **Understanding** — What purpose might they serve?
3. **Problem solving** — How do I use them together?

An illustrated game makes discovery much easier. The object list names things worth a closer look, and the illustration lets the player select them. Understanding their purpose and working out how to use them together still take thought.

Decide where you want the challenge to be. A spoon lying beside the bell is easy to find. A spoon inside a closed hamper takes some looking for. Either way, the player still has to think of using it as a clapper. If you hide the spoon, check that the illustration, object list and labels all keep it hidden until the player opens the hamper.

Watch a new player try the scene. Ask what gave them the idea. If trying every pair of objects worked without reading a clue, was that the experience you wanted?

Rate the main route for a first-time player. Use the clues the player actually gets, including what they can see in pictures. Leave optional challenges out of the rating unless they’re central to the experience.

| Difficulty | What a player can expect |
| --- | --- |
| Easy | A clear goal and a few steps with clues close at hand. |
| Moderate | Several steps that call for connecting observations or trying combinations. |
| Hard | Clues spread across places, or choices that depend on timing and scarce resources. |
| Expert | Several demanding puzzles whose solutions depend on each other. Expect to revisit assumptions. |

Estimate time separately. A short game can be difficult. Playtest the version players will see and adjust the menu estimates. They have no effect on the Game Master or the rules.

## Write for the Game Master

You can play with just `module.md`. Start the file with a short YAML header, called front matter. Here’s the start of *Closing Time*.

```markdown
---
id: closing-time
title: "Closing Time"
---
Start on the pier. The last ferry is pulling away. The bell has lost its clapper.
```

The two `---` lines enclose exactly two public fields, in either order. Put each on its own line without indentation. Nested YAML and extra keys aren’t supported.

- **`id`** identifies the adventure. Write it without quotes. Start with a lowercase letter and use only lowercase letters, digits and hyphens, up to 40 characters in all. The toolkit sets it once from the lowercase folder name. Keep it even if you move the folder or change the title.
- **`title`** is the name players see. Use one line of plain text or put it in double quotes, as above.

Everything after the second `---` is private prose for the Game Master during play. Write 1 to 12,000 characters after the game normalizes line endings and trims surrounding whitespace. The header is outside that limit. Headings are optional. Leave JSON out of the prose. **Keep specific player commands and their expected results to your [playtests](../PLAYTEST.md).**

Here’s one way to organize a module. Use the parts that help you tell the story.

- **Opening** gives the player a reason to act. Where are they? What can they see? What do they have with them?
- **Running the adventure** gives the Game Master a feel for the tone and the few things the story depends on.
- **Locations** get their own headings. Describe the scene, ways out, objects, characters and what changes on a return visit. A ledge above a cave floor might deserve a separate entry even though both are in the same room.
- **Puzzles** explain the trick and the clues that make it fair. Describe the route you had in mind and why it works. In an open-ended RPG the Game Master may find other convincing routes.
- **Endings** explain what resolves the story and what becomes of the people in it.

## What the player sees

On a new game, the Game Master reads the full prose and any picture list. It writes an introduction in the voice you describe and fills in the player’s panel. Give it a sense of the place, a reason to act and the clues a newcomer should notice. You can draft a passage to suggest the tone. Quote any words that must survive a retelling, such as an inscription.

Here’s one way to open a delivery adventure.

> Begin on the quay in the brisk voice of a harbor pilot. A mail boat nudges the pilings beneath the post office window. The player must deliver two letters before high tide. They carry both in a canvas bag and have a lit lantern with six units of oil. They can go north to the post office or cross the gangplank to the boat. Save the timetable for someone who goes aboard and reads it.

Check the panel. Does it show the quay, the boat, both exits, the bag with its letters, the lit lantern and the delivery goal? Keep optional goals hidden until the player learns about them. The built-in player turns each known exit into a button. Include visible obstacles, so the player can tell when a door is locked.

**Seeing something and reaching it are separate questions.** The hoard glitters far below the ledge. A purse left among those coins is out of reach. A purse the player carried up is still in their hand. Play the climb both ways and check the pictures and inventory. Come back down and see what’s still there.

The Game Master starts with an empty notebook and can record details it establishes in the introduction. The player has yet to act. No time passes, no puzzle is solved and no handout appears. The game saves this opening separately from the moves. Resume brings it back unchanged. Undoing the first change restores it, including the initial notes. A fresh game may tell it differently.

During play, the Game Master sees the last two exchanges and keeps notes on lasting changes. It also sees the introduction on the first two moves. Check that the panel and the story agree after a move. If the player leaves the bag on the boat, both letters should go with it.

The GM has an 8,000-character notebook. For complicated moves it can try edits on a private draft and calculate quantities before it answers. For instance, it can check how many ferry trips the remaining fuel permits, record the new fuel level, then update the passenger list. Describe the rules in prose. The GM chooses whether to use these tools, up to three calls combined. It saves the final result once. Test that Undo restores all the quantities together.

## What should the player figure out?

In your notes for each location, name any puzzle there. Say what the player must work out, what they can notice and which details the Game Master can supply once they have the idea. Skip this for locations without a puzzle.

For example, here’s a note for *Telling the Bees*.

> **Kitchen · Lighting the smoker.** Embers glow behind the stove grate. One ember and a few squeezes of the bellows will get the smoker going. Finding a source of heat is the player’s puzzle.

If the puzzle spans locations, give it one shared note under a heading such as `### Returning the swarm`. Put the clues where players can find them. The yard might describe the scent of a herb and the orchard the restless bees. Explain what calms the swarm once in the shared note. That way, changing a solution won’t leave two locations with different rules.

Test a request that names only the goal, then one that supplies the missing idea in the player’s own words. The first should leave the choice open. The second should work without a special phrase.

## Images, voices, narration and sound effects

Give the Game Master choices that express the intent of `module.md`. Use any combination of these four collections or none. The author supplies the choices. The GM decides what fits the current moment as it writes the turn. A description helps it choose. The module and what happened in play decide what is true.

| Collection and file | Required list | What goes in each entry | What the GM chooses |
| --- | --- | --- | --- |
| [Images](ILLUSTRATIONS.md) in `images/images.json` | `images` | `file`, `kind`, `description`, public `caption`, optional [`loopStart` in seconds for video](ILLUSTRATIONS.md#direct-a-looping-video) | A location, objects and a newly revealed handout. The player controls the reverse view. |
| [Voices](VOICES.md) in `voices/voices.json` | `voices` | `name`, `description`, preset `fallback` | Performers and acting directions for live narration. The narrator stays consistent between lines of dialogue. |
| [Narration](NARRATION.md) in `narration/narration.json` | `narration` | `file` and `kind` with `description` and exact `text` for replies or `image` for captions | Recorded passages to mix with live speech. Object and handout clips follow their images. |
| [Music and sounds](EFFECTS.md) in `effects/effects.json` | `effects` | `file`, `kind`, `description` | One music or environmental loop, a one-time event, both or silence. |

Each JSON file holds one object. Its named list is an array of objects. All the entry fields above are strings. Give each GM choice a private `description` on one line, up to 320 characters. Describe what a player will see or hear and any difference that matters when choosing. Leave technical generation instructions out. Public image text goes in `caption`. Supply it for handouts, reverse views and objects with a recording. Omit it elsewhere if it would repeat the story. A reverse image uses a `from` list in place of `description` because the player turns around.

Keep each prepared WebP, [silent WebM video](ILLUSTRATIONS.md#direct-a-looping-video) or MP3 beside its list. Use its exact filename in `file`. Before the extension use 1–59 lowercase letters, digits or hyphens, starting with a letter or digit. Avoid reserved device names. Use regular files without links. A voice has a `name` because it can perform many readings. Its finished pre-recorded narration goes in `narration/`. Keep account IDs, keys, auditions and private bindings out of all four lists.

For example, when the landing bell rings, the GM might show the boat arriving, have the ferryman call out and play a single bell strike over the water. The module can suggest the mood in a sentence. No script of triggers is required. A player who cannot see or hear the scene should still have the evidence needed to act.

Run `ai-adventure check` and build into a fresh folder. Play through the moment and Undo it. Compare the player’s experience with `images`, `voices`, `narration` and `effects` in the same [private playtest history](../PLAYTEST.md#read-the-playtest-history).

## Illustrate your adventure

For motion, [prepare a downloaded video](ILLUSTRATIONS.md#prepare-a-downloaded-clip) or [generate a shot with Google Veo](ILLUSTRATIONS.md#generate-a-shot-with-google-veo). Check the [prerequisites](ILLUSTRATIONS.md#prerequisites) for your choice.

[Illustrate a location and its reverse view](ILLUSTRATIONS.md), add clickable objects and exits, then test the changes after a move and after Undo. The [quay example](ILLUSTRATIONS.md#prepare-the-files) uses the opening above.

Use an object for something the player can interact with now. Use a handout for a discovery the player can revisit in the story. See [Choose an object or a handout](ILLUSTRATIONS.md#choose-an-object-or-a-handout) for an example that uses both.

## Speaking the story

**Spoken narration is optional.** The Game Master writes the story whether or not anyone reads it aloud. You can supply [recorded passages](NARRATION.md), enable [live speech](VOICES.md#try-it-without-choosing-a-cast) or mix both. For example, record the ferryman’s greeting once and let live voices answer the player’s questions.

Players don’t need an ElevenLabs account or speech key to hear recordings. For live speech, the computer or service running the adventure needs [access to speech generation](../PUBLISH.md#who-pays-for-speech). You can [choose the voices](VOICES.md) or let the Game Master cast them. If a detail matters, say it in ordinary prose. For example, “The ferryman tells even the worst news with the cheerful calm of a weather announcer.”

Try a line of dialogue surrounded by narration. Listen for the same narrator on both sides, even if the mood changes. Check handout clues word for word.

You can also [prepare music and sound effects](EFFECTS.md) for the GM to choose during play. Try a background loop of water against the pilings and a single knock at the post office door. Under **Audio**, **Narration/SFX** controls GM replies and one-time sounds. **Background** controls music and ambience. Both start on. The three squares set the background level. The browser remembers that level and both checkboxes across games on the same site. Item and handout readings wait for **Play**.

## How time passes

Acting, looking around, waiting and making a failed attempt each cost one step. Answering a question from known facts or asking for clarification costs none. The player can read the panel for free.

A single command can take several steps. Suppose you’ve put down the bag and blown out the lantern. You type “pick up the bag, cross the gangplank and light the lantern.” If the crossing is blocked, you’re still on the quay holding the bag. The lantern stays unlit. The Game Master skips the rest of the command and waits for your next move.

For a timed puzzle, describe **when the danger begins, what the player notices and what happens if they linger**. In *The Dragon’s Small Lair*, the player has two heartbeats on the ledge. After the first the dragon’s nostrils flare. After the second it looks up and breathes fire across the ledge.

The leap brings the open eye within reach for one action. That’s the important fact. A player might plan the whole attack from the ledge or decide where to strike in midair. [Try both in playtesting](../PLAYTEST.md). If a precise sequence matters to the plot, explain why.

## Check the file and play it

Run `ai-adventure check` in your adventure folder. The free check verifies the header, prose length and any listing or picture files. [Playtest the module](../PLAY.md) to check what the Game Master actually reveals. If you work in the engine repository, see [the checkout commands](../PLAY.md#in-an-engine-checkout).

For [Take a Lantern](../PUBLISH.md#write-a-catalog-listing), add `listing.json` beside `module.md` with exactly `description`, `difficulty` and `duration`. Keep the ID and title in the header. A standalone game without a listing has no menu description. The menu detects **Illustrations**, **Video** and **Audio** from playable media and live narration. A game with only cover art is **Text only**.

Choose a cover that feels like the adventure. Save it as `cover.webp` next to `module.md` in a wide 16∶9 frame, up to 4 MiB. Everyone can see the cover before playing. Leave surprise discoveries for the game. If you omit the cover, the menu shows a lantern.

**Updating an older draft?** Move the existing `id` and `title` from `listing.json` to the [header](#write-for-the-game-master) in `module.md`. Keep a complete three-field listing if you want menu details. Otherwise set the old listing aside outside the adventure folder. Leave existing prose intact. If the draft still has a starting scene block, turn it into prose, keeping the clues, carried items and exits. Remove any `opening` from `images/images.json` and describe when each picture belongs. Check the files and rebuild into a fresh output folder. Test any changes to the prose or pictures in a new game.

## Keep playtests beside your adventure

When you change what the player can see, [review the affected scenes](ILLUSTRATIONS.md#check-the-story-against-each-view) even if the art files didn’t change. Check the main illustration and the object close-ups separately.

Create a `tests/` folder next to `module.md`. For example, `tests/crossing.md` might list a blocked crossing, the clue a player should see, then a second attempt that succeeds. For an illustrated adventure, include which picture should appear and which secrets should stay hidden.

Use Markdown for a walkthrough or JSON for a scripted rehearsal. Keep only fictional examples here. Leave executable checks in the shared test tools and keep real transcripts and saves private. The build leaves `tests/` out of the playable copy, and the Game Master never sees the walkthrough. Adding a file alone does not run it.

Ask a [fresh reader to check the module](../PLAYTEST.md#get-a-fresh-reading-of-a-thinking-module) before play. Start twice and compare the facts. Give a different person the opening without your walkthrough. When they try something you didn’t expect, ask what gave them the idea.

Compare the opening task with the ending. If the task is to deliver two letters, does boarding the mail boat really finish the job? Check the task and the bag after delivery, then Undo and try again. Keep [short notes by turn](../PLAYTEST.md#keep-brief-notes-by-turn) so a [reviewer can compare both attempts](../PLAYTEST.md#review-the-run-independently) before reading the GM’s feedback.

Use `--playtest` for a [private report per game](../PLAYTEST.md#read-the-playtest-history). Compare the story hash and Git revision before drawing conclusions across drafts. Ask your assistant to summarize the GM’s issues, ideas for fun and optional challenges after each run, even when a category is empty. Keep that history away from the GM and fresh players.
