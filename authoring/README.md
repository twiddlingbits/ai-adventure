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

## Test the draft locally

Ask your assistant to create a separate case file with the player’s words, the tool calls and replies it wants to try, and the outcome each turn should produce. It can replay the same case whenever you change a rule. The runner needs Node 24 and local access to this project. These checks use no account, hosting or live model.

Start with [a winning case](templates/win.case.json). The first turn says “take kite” and supplies the pickup call. The engine checks that the kite is within reach and can be carried. Try changing the target to the gate while keeping the expected success. The runner should flag the mismatch.

```sh
node scripts/try-adventure.mjs authoring/templates/starter.json --case authoring/templates/win.case.json
node scripts/try-adventure.mjs authoring/templates/starter.json --case authoring/templates/visit.case.json
node scripts/try-adventure.mjs authoring/templates/starter.json --case authoring/templates/return.case.json
```

The first case wins. The second reaches the garden without the kite. The third returns for it and wins. Each command starts fresh. Run just the adventure path to check that the file loads.

**What does “wording not checked” mean?** The test supplies the decision. A script can pair “take gate” with a call to take the kite and still pass. Use the live Game Master separately to find out whether it understands the player’s words. Ask a new player whether the puzzle feels fair.

Add `--trace` to inspect each request, the recorded replies and the result. A trace can reveal answers. Add `--check-live` for a local estimate of whether the opening briefing fits. A long sequence may still exceed the request limit later in the turn.

A turn can also be a control. Use `{"control":"undo"}` to rewind one decision, `{"control":"restore"}` for the latest safe point or `{"control":"restart"}` for a fresh game. Give `save` and `restore` the same `slot` name to try a named save.

### Let your assistant try the Game Master's role

Start a separate case with `{"version":1,"turns":[{"text":"Open the gate and go south."}]}`. An assistant with local tools can run the following steps. The runner stays offline, although the assistant's own service may charge for its work.

1. Run `node scripts/try-adventure.mjs authoring/templates/starter.json --case case.json --next`. Give the acting Game Master only the returned `request`. Keep the answer key and assertions separate.
2. Save the returned key and one model reply in `reply.json`. For example, use `{"key":"…","reply":{"call":{"name":"attempt_action","arguments":{"verb":"open","target":"gate"}}}}`. Replace the ellipsis with the actual key.
3. Replace `--next` with `--append reply.json --out next-case.json`. The runner writes a new case without displaying the answer key. Choose a fresh output path for each step. Repeat with that file. The new request shows whether the move south is possible.
4. Finish with a text reply such as `{"text":"You slide the bolt and step into the garden."}` only if both actions succeeded. A numbered choice may instead ask for `{"narration":{"outcome":"succeeded","line":"…"}}`. When the runner reports completion, replay without `--next` to read the player transcript.

Advance `revision` by one when manually editing or rewinding a case. The append command advances it automatically. A fresh assistant that has never seen your draft makes a better test of the briefing. Repeat the same words with the intended live model before judging the dialogue.

## Decide what to revise

Ask someone who hasn’t seen the solution to play. Where did they look first? Did the bolt seem worth examining? If they tried a plausible action that failed, ask what they expected to happen.

Give that one exchange to your assistant. Ask it to identify whether the problem lies in the clue, the rule or the Game Master's interpretation. Change one thing and replay both the failed attempt and the original winning path.

For natural phrasing, humor and surprises, arrange a live Game Master test with an agreed budget. The offline run alone cannot tell you how the live Game Master will respond. The default AI model for live games is GPT-6.1 Terra.

Continue with [authoring principles](PRINCIPLES.md) for a puzzle review or follow [The Last Tram](TRAM.md) through the engine.
