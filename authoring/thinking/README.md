---
title: Choose a style of play
order: 4
description: Choose how much freedom to give the Game Master, then check your module and its public starting scene.
---

# Write a Thinking adventure

In Thinking, you write a short Markdown file called a **module**. Your writing assistant can help you draft it. During play, an AI Game Master reads the whole module on every move, decides what happens and describes the result. Your first decision is how much freedom to give it.

## Choose a guide

Imagine the last ferry pulling away. The player needs to ring the pier bell, but the clapper is missing. You pictured them using a wooden spoon. They take off a boot instead.

- **[Write a classic text adventure](CLASSIC.md)** if the fun is working out a puzzle you designed. You decide which solutions work and give the player the clues to find them. The Game Master recognizes different ways of describing the same action.
- **[Write an open-ended RPG](RPG.md)** if the fun is seeing what the player invents. You decide what the captain can hear, why she might return and what happens if the player delays. The Game Master judges the boot by the sound it could make.

Each guide has a complete version of *Closing Time* to copy, a prompt for your writing assistant and a short playtest. Choose one and start there. Come back here to check the file.

Both styles use Thinking. Tell the Game Master which style you want in the private directions. There’s no switch to set. You can make an exception, such as a lock in an RPG that opens only to an exact phrase. For puzzles that need rules enforced by code, see the [Classic engine](../classic/README.md).

## What the player sees

Keep the module within 12,000 characters. Begin with a title such as `# Closing Time`. Use the following headings once each, in this order.

| Heading | What goes there | Who sees it |
| --- | --- | --- |
| `## Opening for the player` | The first passage of the story, exactly as you want it to appear. | The player and the Game Master. |
| `## Private directions` | Your choice of style, the facts of the world and how to judge a move. | The Game Master, with one public section below. |
| `### Starting scene` | A fenced `json` block with the six fields shown below. | Its contents appear on the player’s panel immediately. |

Use `###` for any other headings in the private directions. Keep secrets out of both the opening and the starting scene. For instance, the player can see a sealed letter without knowing who signed it.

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

The Game Master updates the panel as play continues. It also sees the last two exchanges and keeps a private notebook of lasting changes. Check that the panel and the story agree after a move. If the player leaves the bag on the boat, both letters should go with it.

## Plan pictures for your adventure

Illustrated play is being explored; the current module and browser do not yet accept an image catalog. When planning pictures with your assistant, decide what each image should show and when the player should see it. Keep that plan separate from the public opening and the starting scene.

For example, in a beekeeper’s kitchen:

| Picture | What it shows | When to show it |
| --- | --- | --- |
| Kitchen | The stove, window, table and open door to the yard. | While the player is in the kitchen. |
| Almanac, key and smoker | Separate pictures of the movable objects. | While each object is visible or carried, as appropriate. |
| Lit smoker | The same smoker with smoke coming from its spout. | After it is lit. |
| Almanac page | The written clue on the page. | Only after the player reads or examines it. |

Keep a location picture true after an object is picked up. One way is to paint the permanent room without movable objects and show those separately. A scene drawn for a particular moment can instead appear once in the story. Check how it reads after the player leaves or changes something.

Give your assistant a consistent visual style and a short description of each finished image. Check the result for accidental clues, misleading objects and text that is hard to read. Let the player enlarge a picture and revisit a discovered handout. If exact words matter, provide a readable text version as well. Test the opening, an object moving into inventory, a changed object, discovery and undo. Keep undiscovered images and their descriptions private until the player has earned them.

## How time passes

Acting, looking around, waiting and making a failed attempt each cost one step. Answering a question from known facts or asking for clarification costs none. The player can read the panel for free.

A single command can take several steps. Suppose you’ve put down the bag and blown out the lantern. You type “pick up the bag, cross the gangplank and light the lantern.” If the crossing is blocked, you’re still on the quay holding the bag. The lantern stays unlit. The Game Master skips the rest of the command and waits for your next move.

## Check the file and play it

Save your draft under `adventures/thinking/test/`. From the project folder, run the following command with your filename in place of `my-story.md`.

```sh
node scripts/thinking/check-module.mjs adventures/thinking/test/my-story.md
```

The free local check verifies the title, length, headings and starting panel. Only a playtest can tell you whether the adventure makes sense or gives away a secret.

Ask your assistant to register the module for private play. The browser lists only selected adventures. Run `npm run dev:thinking` for the local browser. Live moves cost money and create a private local transcript. Use fictional details. After editing the module, start a fresh game on the revised server.

Keep test commands and expected results outside the module. Give a fresh reader the opening without your walkthrough. The first time they see a choice you didn’t expect, ask what gave them the idea.
