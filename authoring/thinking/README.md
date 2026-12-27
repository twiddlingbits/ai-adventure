---
title: Write a Thinking adventure
order: 8
description: Give an AI Game Master a world to run, illustrate the first scene and decide how to judge unexpected ideas.
---

# Write a Thinking adventure

Write the adventure you’d hand to a friend to run as a Game Master. Describe the places, the people, the objects that matter and how you imagine the player solving the puzzles. Give the Game Master enough to judge an unexpected idea, then leave room for creativity. Be prescriptive only about the things that matter to your plot or story.

## Start simple

All you need is one file, `module.md`. Give it a [short header](MODULE.md#write-for-the-game-master) with the adventure’s ID and title, then write the adventure in plain English. The AI Game Master reads it, introduces the story and judges each move. You can play the whole adventure in text.

**Adding illustrations is a good first step.** Try [illustrating the opening scene](ILLUSTRATIONS.md#illustrate-your-first-location) so players can see where they are and click things to explore. Include handout and object illustrations. Add [video](ILLUSTRATIONS.md#make-a-video-with-the-toolkit), [spoken narration](#speaking-the-story), [sound effects or background music](EFFECTS.md) in any combination, whenever you like.

## Make your first scene

Imagine a brass bell on a river landing. The rope hangs a foot beyond the player’s reach. A long branch lies on the planks. Across the river, a light burns in the ferryman’s window. What could a player try? Which details would help the Game Master decide whether it works?

1. [Create the Thinking starter](../#playtest-your-own-adventure) and [play it](../PLAY.md). In *The Waiting Boat*, try to reach the bell with your bare hand. Then look for something longer.
2. Open `module.md`. Change one fact, such as how high the rope hangs. Restart the preview. Does the introduction reflect the change? Does your puzzle still work?
3. [Illustrate the landing](ILLUSTRATIONS.md). [Record each prompt](ILLUSTRATIONS.md#keep-a-prompt-history) in `ART-PROMPTS.md` beside `module.md` and [have a fresh reviewer describe the exported art](ILLUSTRATIONS.md#describe-the-finished-illustrations). Try looking behind you. Then signal the ferryman. Decide what a player should see when the boat arrives.
4. Start a fresh game. Compare a typed move with the same action using the pictures. What could a player tell from the art that the opening never said?

You can also play with text alone. Leave out the `images/` folder and make sure every clue still works in words.

## Choose a guide

The two guides below tell a different ferry story, *Closing Time*. They use the same opening problem so you can compare how each Game Master responds.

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

Put the adventure’s public ID and title in the [YAML header](MODULE.md#write-for-the-game-master). Change the title if you like, but keep the ID. Below the header, describe what the player knows at the start, what they can try and what changes when they succeed or fail. Use headings for places, people and puzzles if they help. Keep specific commands and expected results in [your playtests](../PLAYTEST.md).

## What the player sees

The Game Master introduces the story and fills in the scene before the player acts. Compare the opening with your module. Can the player tell where they are, what they carry and why they need to act? If they leave an object by the river and board the boat, is it still within reach?

See [the opening scene and notebook](MODULE.md#what-the-player-sees) for a worked example, what the Game Master remembers and what Undo restores.

## What should the player figure out?

In your notes for each location, name any puzzle there. Say what the player must work out, what they can notice and which details the Game Master can supply once they have the idea. Skip this for locations without a puzzle.

For example, here’s a note for *Telling the Bees*.

> **Kitchen · Lighting the smoker.** Embers glow behind the stove grate. One ember and a few squeezes of the bellows will get the smoker going. Finding a source of heat is the player’s puzzle.

If the puzzle spans locations, give it one shared note under a heading such as `### Returning the swarm`. Put the clues where players can find them. The yard might describe the scent of a herb and the orchard the restless bees. Explain what calms the swarm once in the shared note. That way, changing a solution won’t leave two locations with different rules.

Test a request that names only the goal, then one that supplies the missing idea in the player’s own words. The first should leave the choice open. The second should work without a special phrase.

## Images, voices, narration and sound effects

When the bell rings, a player might see a boat emerge from the mist, hear one clear note over the water and catch the ferryman’s greeting. Choose any of those details. Keep the clues in the text, too. The [media file reference](MODULE.md#images-voices-narration-and-sound-effects) explains how to offer the Game Master those choices.

## Illustrate your adventure

For motion, [prepare a downloaded video](ILLUSTRATIONS.md#prepare-a-downloaded-clip) or [generate a shot with Google Veo](ILLUSTRATIONS.md#generate-a-shot-with-google-veo). Check the [prerequisites](ILLUSTRATIONS.md#prerequisites) for your choice.

[Illustrate a location and its reverse view](ILLUSTRATIONS.md), add clickable objects and exits, then test the changes after a move and after Undo. The [quay example](ILLUSTRATIONS.md#prepare-the-files) uses the [delivery adventure opening](MODULE.md#what-the-player-sees).

Use an object for something the player can interact with now. Use a handout for a discovery the player can revisit in the story. See [Choose an object or a handout](ILLUSTRATIONS.md#choose-an-object-or-a-handout) for an example that uses both.

## Speaking the story

**Spoken narration is optional.** The Game Master writes the story whether or not anyone reads it aloud. You can supply [recorded passages](NARRATION.md), enable [live speech](VOICES.md#try-it-without-choosing-a-cast) or mix both. For example, record the ferryman’s greeting once and let live voices answer the player’s questions.

Players don’t need an ElevenLabs account or speech key to hear recordings. For live speech, the computer or service running the adventure needs [access to speech generation](../PUBLISH.md#who-pays-for-speech). You can [choose the voices](VOICES.md) or let the Game Master cast them. If a detail matters, say it in ordinary prose. For example, “The ferryman tells even the worst news with the cheerful calm of a weather announcer.”

Try a line of dialogue surrounded by narration. Listen for the same narrator on both sides, even if the mood changes. Check handout clues word for word.

You can also [prepare music and sound effects](EFFECTS.md) for the GM to choose during play. Try a background loop of water against the pilings and a single knock at the post office door. Under **Audio**, **Narration/SFX** controls GM replies and one-time sounds. **Background** controls music and ambience. Both start on. The three squares set the background level. The browser remembers that level and both checkboxes across games on the same site. Item and handout readings wait for **Play**.

## How time passes

If the ferry leaves after three steps, what can the player do before it sails? Describe when the countdown starts and how the player can tell time is running out. See [steps, questions and interrupted moves](MODULE.md#how-time-passes) for how the Game Master handles them.

## Check the file and play it

Run `ai-adventure check` in your adventure folder. The free check verifies the header, prose length and any listing or picture files. [Playtest the module](../PLAY.md) to check what the Game Master actually reveals. If you work in the engine repository, see [the checkout commands](../PLAY.md#in-an-engine-checkout).

For [Take a Lantern](../PUBLISH.md#write-a-catalog-listing), add `listing.json` beside `module.md` with exactly `description`, `difficulty` and `duration`. Keep the ID and title in the header. A standalone game without a listing has no menu description. The menu detects **Illustrations**, **Video** and **Audio** from playable media and live narration. A game with only cover art is **Text only**.

Choose a cover that feels like the adventure. Save it as `cover.webp` next to `module.md` in a wide 16∶9 frame, up to 4 MiB. Everyone can see the cover before playing. Leave surprise discoveries for the game. If you omit the cover, the menu shows a lantern.

[Updating an older draft?](MODULE.md#update-an-older-draft) Check the header, opening and picture list before starting a new game.

## Keep playtests beside your adventure

When you change what the player can see, [review the affected scenes](ILLUSTRATIONS.md#check-the-story-against-each-view) even if the art files didn’t change. Check the main illustration and the object close-ups separately.

Create a `tests/` folder next to `module.md`. For example, `tests/crossing.md` might list a blocked crossing, the clue a player should see, then a second attempt that succeeds. For an illustrated adventure, include which picture should appear and which secrets should stay hidden.

Use Markdown for a walkthrough or JSON for a scripted rehearsal. Keep only fictional examples here. Leave executable checks in the shared test tools and keep real transcripts and saves private. The build leaves `tests/` out of the playable copy, and the Game Master never sees the walkthrough. Adding a file alone does not run it.

Ask a [fresh reader to check the module](../PLAYTEST.md#get-a-fresh-reading-of-a-thinking-module) before play. Start twice and compare the facts. Give a different person the opening without your walkthrough. When they try something you didn’t expect, ask what gave them the idea.

Compare the opening task with the ending. If the task is to deliver two letters, does boarding the mail boat really finish the job? Check the task and the bag after delivery, then Undo and try again. Keep [short notes by turn](../PLAYTEST.md#keep-brief-notes-by-turn) so a [reviewer can compare both attempts](../PLAYTEST.md#review-the-run-independently) before reading the GM’s feedback.

Use `--playtest` for a [private report per game](../PLAYTEST.md#read-the-playtest-history). Compare the story hash and Git revision before drawing conclusions across drafts. Ask your assistant to summarize the GM’s issues, ideas for fun and optional challenges after each run, even when a category is empty. Keep that history away from the GM and fresh players.
