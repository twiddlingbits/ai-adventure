---
title: Write a Thinking adventure
order: 8
description: Give an AI Game Master a world to run, illustrate the first scene and decide how to judge unexpected ideas.
---

# Write a Thinking adventure

A bell hangs just out of reach. Across the river, the ferryman’s window is lit. In your first illustration, where will you put the rope? Can a player tell why they can’t reach it?

In Thinking, you write an **adventure module** in `module.md`. The AI Game Master reads it on every move, judges the player’s ideas and keeps a private notebook. You supply the pictures and tell the Game Master when each one fits. Players can type a plan, click an object or drag one thing onto another.

## Make your first scene

1. [Create the Thinking starter](../#playtest-your-own-adventure) and [play it](../PLAY.md). In *The Waiting Boat*, try to reach the bell with your bare hand. Then look for something longer.
2. Open `module.md`. Read the public opening, the starting panel and the private directions together. Change one fact, such as how high the rope hangs. Does your puzzle still work?
3. [Illustrate the landing](ILLUSTRATIONS.md). Try looking behind you. Then signal the ferryman. Decide what a player should see when the boat arrives.
4. Start a fresh game. Compare a typed move with the same action using the pictures. What could a player tell from the art that the opening never said?

You can also play with text alone. Leave out the `images/` folder and make sure every clue still works in words.

## Choose a guide

The two examples below tell a different ferry story, *Closing Time*. They use the same opening problem so you can compare how each Game Master responds.

Imagine the last ferry pulling away. The player needs to ring the pier bell, but the clapper is missing. You pictured them using a wooden spoon. They take off a boot instead.

- **[Design a puzzle with a set solution](CLASSIC.md)** if the fun is working out a puzzle you designed. You decide which solutions work and give the player the clues to find them. The Game Master recognizes different ways of describing the same action.
- **[Write an open-ended RPG](RPG.md)** if the fun is seeing what the player invents. You decide what the captain can hear, why she might return and what happens if the player delays. The Game Master judges the boot by the sound it could make.

Each guide has a complete version of *Closing Time* to copy, a prompt for your writing assistant and a short playtest.

Both styles use Thinking. Tell the Game Master which style you want in the private directions. There’s no switch to set. You can make an exception, such as a lock in an RPG that opens only to an exact phrase. For puzzles that need rules enforced by code, see the [Classic engine](../classic/README.md).

## How hard should the game be?

Before you write the opening or plan the pictures, agree with your AI writing assistant on who will play and how hard you want the game to be. Pick a puzzle and ask three questions from the player’s point of view.

1. **Discovery** — What objects are worth investigating?
2. **Understanding** — What purpose might they serve?
3. **Problem solving** — How do I use them together?

An illustrated game makes discovery much easier. The object list names things worth a closer look, and the painting lets the player select them. Understanding their purpose and working out how to use them together still take thought.

Decide where you want the challenge to be. A spoon lying beside the bell is easy to find. A spoon inside a closed hamper takes some looking for. Either way, the player still has to think of using it as a clapper. If you hide the spoon, check that the painting, object list and labels all keep it hidden until the player opens the hamper.

Watch a new player try the scene. Ask what gave them the idea. If trying every pair of objects worked without reading a clue, was that the experience you wanted?

Rate the main route for a first-time player. Use the clues the player actually gets, including what they can see in pictures. Leave optional challenges out of the rating unless they’re central to the experience.

| Difficulty | What a player can expect |
| --- | --- |
| Easy | A clear goal and a few steps with clues close at hand. |
| Moderate | Several steps that call for connecting observations or trying combinations. |
| Hard | Clues spread across places, or choices that depend on timing and scarce resources. |
| Expert | Several demanding puzzles whose solutions depend on each other. Expect to revisit assumptions. |

Estimate time separately. A short game can be difficult. Playtest the version players will see and adjust the menu estimates. They have no effect on the Game Master or the rules.

## What the player sees

Keep the module within 12,000 characters. Begin with a title such as `# Closing Time`. Use the following headings once each, in this order.

| Heading | What goes there | Who sees it |
| --- | --- | --- |
| `## Opening for the player` | The first passage of the story, exactly as you want it to appear. | The player and the Game Master. |
| `## Private directions` | Your choice of style, the facts of the world and how to judge a move. | The Game Master, with one public section below. |
| `### Starting scene` | A fenced `json` block with the six fields shown below. | Its contents appear on the player’s panel immediately. |

Use `###` for any other headings in the private directions. Keep secrets out of both the opening and the starting scene. For instance, the player can see a sealed letter without knowing who signed it.

## What should the player figure out?

In your private notes for each location, name any puzzle there. Say what the player must work out, what they can notice and which details the Game Master can supply once they have the idea. Skip this for locations without a puzzle.

For example, here’s a note for *Telling the Bees*.

> **Kitchen · Lighting the smoker.** The player must choose a source of heat. They can see embers glowing behind the stove grate. If they just ask to light the smoker, leave it cold and ask how. Once they choose the stove or its embers, describe how they work the bellows.

If the puzzle spans locations, give it one shared note under a heading such as `### Returning the swarm`. Put the clues where players can find them. The yard might describe the scent of a herb and the orchard the restless bees. Explain what calms the swarm once in the shared note. That way, changing a solution won’t leave two locations with different rules.

Test a request that names only the goal, then one that supplies the missing idea in the player’s own words. The first should leave the choice open. The second should work without a special phrase.

## Fill in the panel

Here’s the starting scene for a delivery adventure. The empty list means the player has yet to discover an optional goal.

````markdown
### Starting scene

```json
{
  "location": "Quay",
  "description": "A mail boat nudges the pilings under the post office window.",
  "exits": ["North to the post office", "Gangplank to the mail boat"],
  "inventory": ["Canvas bag (contains two letters)", "Lantern (lit, 6 units of oil)"],
  "objective": "Deliver the letters before high tide",
  "optionalObjectives": []
}
```
````

Use a single line of plain text for each value. The location can have up to 100 characters, the description 420 and the objective 180. Each list can have up to 16 entries of 160 characters each. Use `[]` for an empty list. Include known exits even if blocked, and say what blocks them.

The built-in player shows each known exit as a button. Use a short route description such as “North to the post office.” Selecting it asks the Game Master to try that route. A locked door can still block the way.

The Game Master updates the panel as play continues. It also sees the last two exchanges and keeps a private notebook of lasting changes. Check that the panel and the story agree after a move. If the player leaves the bag on the boat, both letters should go with it.

## Illustrate your adventure

[Paint a location and its reverse view](ILLUSTRATIONS.md), add clickable objects and exits, then test the changes after a move and after Undo. The [quay example](ILLUSTRATIONS.md#prepare-the-files) uses the starting scene above.

## How time passes

Acting, looking around, waiting and making a failed attempt each cost one step. Answering a question from known facts or asking for clarification costs none. The player can read the panel for free.

A single command can take several steps. Suppose you’ve put down the bag and blown out the lantern. You type “pick up the bag, cross the gangplank and light the lantern.” If the crossing is blocked, you’re still on the quay holding the bag. The lantern stays unlit. The Game Master skips the rest of the command and waits for your next move.

For a timed puzzle, write down **when the clock starts, what costs time, what the player notices and what happens when time runs out**. In *The Dragon’s Small Lair*, arriving on the ledge leaves two actions. Looking around spends one. The warning appears in the words and in the painting. Asking what you’re carrying costs nothing.

Say what happens to the rest of a command when a scene interrupts it. Try “jump and strike” as well as “jump” followed by “strike.” If the leap requires a fresh decision, explain the pause to the player and discard the earlier attack. Test a failed action too. Describe the attempt, the landing and its consequence in that order.

## Check the file and play it

Run `ai-adventure check` in your adventure folder. The free check verifies the title, length, headings and starting panel. Play through the story to find out whether it makes sense or gives away a secret.

For the menu, add `listing.json` next to `module.md`. For example, use `{"id":"misty-quay","description":"The last ferry has sailed. A bell rings out in the fog.","difficulty":"Moderate","duration":"10–20 min"}`. Choose a unique ID made of lowercase letters, digits and hyphens. Start with a letter or digit and keep the ID stable so players can resume. The title comes from the first heading in your module.

Both estimates are optional. Use a [difficulty from the table](#how-hard-should-the-game-be) and a nonempty, single-line duration of up to 40 characters. The menu detects **Illustrated** or **Text only** from the pictures used during play. A cover alone counts as text only.

Choose a cover that feels like the adventure. Save it as `cover.webp` next to `module.md` in a wide 16∶9 frame, up to 4 MiB. Everyone can see the cover before playing. Leave surprise discoveries for the game. If you omit the cover, the menu shows a lantern.

[Playtest the module and build a copy](../PLAY.md). If you work in the engine repository, see [the checkout commands](../PLAY.md#in-an-engine-checkout).

## Keep playtests beside your adventure

Create a `tests/` folder next to `module.md`. For example, `tests/crossing.md` might list a blocked crossing, the clue a player should see, then a second attempt that succeeds. For an illustrated adventure, include which picture should appear and which secrets should stay hidden.

Use Markdown for a walkthrough or JSON for a scripted rehearsal. Keep only fictional examples here. Leave executable checks in the shared test tools and keep real transcripts and saves private. The build leaves `tests/` out of the playable copy, and the Game Master never sees the walkthrough. Adding a file alone does not run it.

Give a fresh reader the opening without your walkthrough. The first time they see a choice you didn’t expect, ask what gave them the idea.
