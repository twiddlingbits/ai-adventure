---
title: From idea to playable draft
slug: /
order: 1
description: Give an AI assistant a creative brief, review its proposed rules and test a playable Classic adventure.
---

# Writing your adventure with AI

AI Adventure lets you create a playable text adventure by describing it to an AI assistant in plain English. You design the world, the puzzles and the experience you want players to have. You don’t need to write code or learn the file format.

Give your assistant this guide, the starter file and your idea. Together you decide what players can do and what should happen when they try. The assistant turns those decisions into an **adventure file**. You play a draft, tell the assistant what you’d like to change and try it again.

When someone plays, the adventure file serves as the Game Master’s book. The AI Game Master interprets the player’s words and tells the story. The game engine applies your rules and remembers what changed.

## How to use this guide

- **Writing your adventure with AI** starts below. Follow the example from a first conversation to a playable draft, then use the [authoring principles](PRINCIPLES.md) to refine puzzles and clues.
- **How it works under the hood** is optional. Follow [a live playthrough of The Last Tram](TRAM.md), explore the [engine diagrams](ENGINE.md) or look up a field in the [JSON reference](FORMAT.md).

## Give your assistant a brief

In a **Classic** adventure, you decide which actions can change the world. Players can ask for those actions in their own words. For example, “draw back the bolt” and “open the gate” might both trigger the same rule.

An assistant working in this project can read the files in `authoring/` directly. Otherwise, attach the guide and [The Kite Line starter file](templates/starter.json) to your conversation. Here’s a first request you can adapt.

> Help me write a short Classic adventure. A child has lost a red kite on the dunes. I want the player to get it back to the garden before the wind picks up. Keep it warm and brisk. The puzzle is noticing how to open the garden gate. Let the player forget the kite and come back for it.
>
> Ask about any choices that change how it plays. Show me the map, the winning path and one recoverable mistake. Tell me which ideas the current format supports. Wait for my approval before you write the file.

“Before the wind picks up” could mean a deadline. In this version, the wind sets the mood and the player has time to explore. Deciding that now changes what your assistant needs to build.

## Review the plan in player terms

Ask the assistant to describe an actual playthrough. Read it as a player would. You can catch a surprising number of mistakes before looking at any code.

| What you ask | What a good answer establishes |
| --- | --- |
| What draws my eye? | A red kite flutters in the grass. A rusty bolt holds a rattling gate shut. |
| How could I figure it out? | A closer look reveals that the bolt slides sideways. |
| What happens when I slide it? | The gate opens. I can go south. The kite stays where I left it. |
| What if I leave empty-handed? | I arrive in the garden. I can head north and retrieve the kite. |
| Exactly when do I win? | I enter the garden carrying the kite. |

If climbing the fence should also work, ask the assistant to add that route and show you how the player would discover it.

## Give the storyteller a voice

Tell your assistant how the Game Master should sound on an ordinary move and when the player does something unexpected. You can also give the storyteller a name. Here’s how you might describe the voice for a different adventure, *The Customs Shed*.

> Call the storyteller Kit. Enjoy the absurdity of customs paperwork, but keep routine actions brief. If someone tries to eat a jewel, acknowledge the joke and make it clear where the jewel stayed.

Ask “Who are you?” and “Can you hand me the treasure?” A named narrator can chat with the player. To give someone in the world the power to hand over treasure, design a character and a rule for the exchange.

## Ask for a playable file

> Use the starter as a model. Write my adventure as one complete Classic JSON file in a new draft. Keep the starter intact. Check the format, run the winning path and try a blocked move, a repeat and a recovery. Show me the commands you ran, the replies and the final state. Identify anything you could only review on paper.

A usable handoff includes the file, a short list of test results and any unresolved design choices. Open the [complete starter](templates/starter.json) to see what the finished file looks like. Saving a draft does not list it on the website.

## Play the draft locally

An assistant with access to the project and Node 24 can run these commands from the repository root. You can also run them yourself. Each command starts a fresh, disposable game. The local interpreter recognizes a limited vocabulary. These tests use no account, hosting or live model.

```sh
node scripts/try-adventure.mjs authoring/templates/starter.json "take kite" "slide bolt" south
node scripts/try-adventure.mjs authoring/templates/starter.json "slide bolt" south
node scripts/try-adventure.mjs authoring/templates/starter.json "slide bolt" south north "take kite" south
```

The first run should end with `"won": true`. The second should end in the garden with `"won": false` and a route north. The third should win after the return trip. All three commands can exit successfully, so check the final scene.

Substitute your draft's path and moves. Use the file path alone to check that the draft loads. To see the action, outcome and changes for moves that produce a game event, put `--trace` immediately after the path.

```sh
node scripts/try-adventure.mjs authoring/templates/starter.json --trace "slide bolt" "slide bolt"
```

To check how much room the Game Master needs for the scene, add `--check-live`. This runs locally without contacting a model. With `--trace`, you’ll see how many characters each briefing uses and whether a long inventory needed shortening.

```sh
node scripts/try-adventure.mjs authoring/templates/starter.json --check-live --trace "slide bolt" "slide bolt"
```

Look for `succeeded` after the first slide and `blocked` after the second. The gate should stay open. Both results appear in the `outcome` field.

The `meaningful` flag tells you whether the move counts as progress. Reading a label that’s already visible can return `meaningful: false`. Learning a new clue for the journal counts as progress.

To test recovery, append `undo` to rewind one decision at a time, up to 20. Try inspecting a clue, checking `journal`, undoing the discovery and checking the journal again.

Use `restore` to return to the most recent safe point, or the start if there isn’t one. The game can mark a safe point just before danger, an item loss or a win. Use `restart` for a fresh game. Named saves are available on the website.

## Decide what to revise

Ask someone who hasn’t seen the solution to play. Where did they look first? Did the bolt seem worth examining? If they tried a plausible action that failed, ask what they expected to happen.

Give that one exchange to your assistant. Ask it to identify whether the problem lies in the clue, the rule or the Game Master's interpretation. Change one thing and replay both the failed attempt and the original winning path.

For natural phrasing, humor and surprises, arrange a live Game Master test with an agreed budget. The offline run alone cannot tell you how the live Game Master will respond. The default AI model for live games is GPT-6.1 Terra.

Continue with [authoring principles](PRINCIPLES.md) for a puzzle review or follow [The Last Tram](TRAM.md) through the engine.
