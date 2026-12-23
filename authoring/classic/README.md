---
title: From idea to playable draft
order: 2
description: Give an AI assistant a creative brief, review its proposed rules and test a playable Classic adventure.
---

# Writing your adventure with AI

**Using the installed toolkit?** Start with `ai-adventure create lighthouse --classic` and `cd lighthouse`. Run `ai-adventure check`, `ai-adventure test` and `ai-adventure build` there. The test command runs the recorded cases in `tests/`.

For a preview, choose `ai-adventure play --assistant` and ask your coding assistant to follow the generated `AGENTS.md` (no API key), or put `OPENAI_API_KEY=your-key-here` in a private `.env` beside `adventure.json` and run `ai-adventure play --openai` (paid). See [both play options](../#playtest-your-own-adventure). Skip the repository setup, local menu and `npm run` instructions below unless you are working in an engine checkout.

AI Adventure lets you create a playable text adventure by describing it to an AI assistant in plain English. You design the world, the puzzles and the experience you want players to have. You don’t need to write code or learn the file format.

Give your assistant this guide, the starter file and your idea. Together you decide what players can do and what should happen when they try. The assistant turns those decisions into an **adventure file**. You play a draft, tell the assistant what you’d like to change and try it again.

Agree on the challenge before writing the puzzles. What does the player need to notice, understand and do? Rate the main route for someone playing for the first time. Use the [same scale as Thinking](../thinking/README.md#how-hard-should-the-game-be). Put the optional `difficulty` and `duration` in `adventure.json`. Revisit both estimates after watching someone play without help.

When someone plays, the adventure file serves as the Game Master’s book. The AI Game Master interprets the player’s words and tells the story. The game engine applies your rules and remembers what changed.

## How to use this guide

- **Writing your adventure with AI** starts below. Follow the example from a first conversation to a playable draft, then use the [authoring principles](PRINCIPLES.md) to refine puzzles and clues.
- **How it works under the hood** is optional. Follow [a live playthrough of The Last Tram](TRAM.md), explore the [engine diagrams](ENGINE.md) or look up a field in the [JSON reference](FORMAT.md).

## Give your assistant a brief

In a **Classic** adventure, you decide which actions can change the world. Players can ask for those actions in their own words. For example, “draw back the bolt” and “open the gate” might both trigger the same rule.

An assistant working in this project can read the files in `authoring/` directly. Otherwise, attach the guide and [The Kite Line starter file](templates/starter.json) to your conversation. Here’s a first request you can adapt.

For the local checks below, use an assistant that can read files and run commands in this project. It can create a draft, run a case and show you the result. The case runner works without a model connection. Each resolved player action advances one step, including a look or blocked attempt. A question or internal lookup does not. Step rules use the action’s result at its starting location before travel. Eligible rules can change a distant place, though its private readings and messages stay local. Entry, reactions and endings settle before the next action. An interruption stops the rest of the command after the current step settles. An action-bearing command then runs turn-end rules once before the next turn starts, unless play has ended. Undo returns to before the last command that made meaningful progress. A separate live playtest is needed to judge the deployed Game Master's understanding and narration.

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

Give the main objective one stable purpose. Use observations to show progress, including when a player returns or resumes. For an [optional goal](FORMAT.md#objectives), tell your assistant when players should learn about it and what counts as complete. Ask what happens if they leave halfway through or finish the main story without it.

If a change is visible from across the room and on closer inspection, write it once. A location detail with `"about":"gate"` can describe the open gate both when the player returns and when they examine it. Test both views before and after opening it.

For a second example, [The Night Ferry](FORMAT.md#locations-and-routes) shows a visible blocked crossing, two accepted fares and a shortcut that appears after a discovery.

## Give the storyteller a voice

Tell your assistant how the Game Master should sound on an ordinary move and when the player does something unexpected. The adventure stores that direction in `gmVoice`. You can also give the storyteller a name. Here’s how you might describe the voice for a different adventure, *The Customs Shed*.

> Call the storyteller Kit. Enjoy the absurdity of customs paperwork, but keep routine actions brief. If someone tries to eat a jewel, acknowledge the joke and make it clear where the jewel stayed.

Ask “Who are you?” and “Can you hand me the treasure?” A named narrator can chat with the player. To give someone in the world the power to hand over treasure, design a character and a rule for the exchange.

## Ask for a playable file

> Use the starter as a model. Write my adventure as one complete Classic JSON file in a new draft. Keep the starter intact. Check the format, run the winning path and try a blocked move, a repeat and a recovery. Show me the commands you ran, the replies and the final state. Identify anything you could only review on paper.

A usable handoff includes the file, a short list of test results and any unresolved design choices. Open the [complete starter](templates/starter.json) to see what the finished file looks like.

When reading a rule, look at the braces. An `if` controls the entire rule, including its effects and text. The fields can appear in any order. In an ordered list such as `firstMatch`, put specific cases before the fallback. See [the lamp example](FORMAT.md#a-consequence-on-arrival).

When the world moves items on its own, use an [automatic transfer](FORMAT.md#automatic-transfers). Give a thief a list of treasures with `objectIds`. Use `all: true` to move every portable item from several rooms when they join. To recall a single item wherever the player dropped it, use `"from": {"system": "anyRoom"}`.

Keep your `adventure.json`, a `tests/` subfolder and your notes together. For the menu, you can add a wide `cover.webp` showing the setting without giving away a solution. Run `npm run build:adventure -- adventures/classic/test/my-story` with your folder name to check the draft and create a playable copy. The copy includes the rules and cover. It leaves test cases and notes behind.

For a local live playtest, add the folder path to the `classic` list in `adventures/local-menu.json` and restart `npm run dev:adventures`. This lists the game locally. Live play requires a configured model and incurs usage costs.

## Test the draft locally

Ask your assistant to write a case for each path you want to check. Here’s a prompt you can use.

> Put a winning route in `tests/win.case.json`. In `tests/recovery.case.json`, leave the kite behind, check that I reach the garden without winning, go back for the kite and win. Run both cases and tell me the first move where the actual result differs from what we expected.

Run these examples from the project root with Node 24 after `npm ci`. Replace the folder with your own to test a new adventure. No menu entry, server or API key is required.

```sh
npm run test:adventure -- authoring/classic/templates
npm run test:adventure -- adventures/classic/test/the-last-tram
```

The shared runner reads the rules and plays each `*.case.json` directly inside `tests/` in filename order. Each case starts with a fresh game. A failure identifies the file and, for a move, the step. A pass means the recorded actions ran and the stated expectations held. To prove a win, check `"won": true` inside `expect.state`.

Use `steps` to check mechanics or `replies` to supply recorded calls and narration. The [six-move Tram demo](https://github.com/twiddlingbits/ai-adventure/blob/main/adventures/classic/test/the-last-tram/tests/demo.case.json) uses `replies`. The browser command `npm run dev` plays that same file. For your own game, write JSON data and reuse the runner. No JavaScript goes in the adventure. Optional `tests/commands.json` files contain sample player inputs for separate playtests. The offline runner skips those files.

### Inspect one case

Start with [a winning case](templates/tests/win.case.json). The first turn says “take kite” and supplies the pickup call. The engine checks that the kite is within reach and can be carried.

```sh
node scripts/classic/try-adventure.mjs authoring/classic/templates/starter.json --case authoring/classic/templates/tests/win.case.json
node scripts/classic/try-adventure.mjs authoring/classic/templates/starter.json --case authoring/classic/templates/tests/visit.case.json
node scripts/classic/try-adventure.mjs authoring/classic/templates/starter.json --case authoring/classic/templates/tests/return.case.json
```

The first case wins. The second reaches the garden without the kite. The third returns for it and wins. Each command starts fresh. Run just the adventure path to check that the file loads.

The final summary is written for the player. It shows location names and a list of inventory labels. When testing `state`, use the IDs you gave the engine. The first turn of the winning case checks the player is still on the dunes and holds the kite.

```json
{
  "expect": {
    "outcome": "succeeded",
    "state": {
      "location": "dunes",
      "positions": { "kite": { "kind": "held" } }
    }
  }
}
```

In [A Whale in Blue](https://github.com/twiddlingbits/ai-adventure/tree/main/adventures/classic/test/last-proof), for a location named “Print Shop” with ID `shop`, check `"location": "shop"`. To check an item, look under `positions` using its ID. A held item has `kind` equal to `held`. Check just the facts that matter to the puzzle.

### Read a failed check

Ask your assistant to make a scratch copy of the winning case at `authoring/classic/templates/tests/bad.json` and change the first call's target from `kite` to `kiet`. Leave the expectation and player words unchanged. Run the copy with `--case authoring/classic/templates/tests/bad.json`. The local runner reports the following.

```text
Walkthrough step 1 failed. The Game Master returned an invalid interpretation. Request 1. Offered targets: kite, gate. not_offered
```

The first mismatch is the unoffered target. Compare it with the offered IDs, correct the call to `"targetId":"kite"` and run the copied case again. It reaches the garden with the kite and wins. An offered ID identifies a possible target, but the engine still checks whether the action is legal. This fixes the recorded call. It does not show whether a live Game Master understood the words “take kite.”

**What does “wording not checked” mean?** The test supplies the decision. A script can pair “take gate” with a call to take the kite and still pass. Use the live Game Master separately to find out whether it understands the player’s words. Ask a new player whether the puzzle feels fair.

Add `--trace` to inspect each request, the recorded replies and the result. A trace can reveal answers. Add `--check-live` for a local estimate of whether the opening briefing fits. A long sequence may still exceed the request limit later in the turn.

For a dark passage, try entering with a lamp, without it and with a second way to see. Check [what the player remembers](FORMAT.md#light-and-automatic-changes) when the light fails and what Undo restores.

For a game with random draws, put a nonnegative integer such as `"seed":23` at the top of the case file alongside `version` and `turns`. The offline runner uses the same seed on restart and defaults to zero. Try several seeds. Check whether the game stays fair if a [patrol](FORMAT.md#world-rules-after-movement) finds the player much earlier.

A case entry can also test a control without advancing time. Use `{"control":"undo"}` to rewind one decision, `{"control":"restoreStart"}` for the original opening or `{"control":"restart"}` for a fresh game. Give `save` and `restore` the same `slot` name to try a named save.

### Try an adventure with two solutions

[Telling the Bees](https://github.com/twiddlingbits/ai-adventure/tree/main/adventures/classic/test/telling-the-bees) adds a hidden route, two ways to gather a swarm and a mistake the player can recover from. The three cases use the same adventure file. Run them from the project directory.

```sh
node scripts/classic/try-adventure.mjs adventures/classic/test/telling-the-bees/adventure.json --case adventures/classic/test/telling-the-bees/tests/smoke.case.json --check-live
node scripts/classic/try-adventure.mjs adventures/classic/test/telling-the-bees/adventure.json --case adventures/classic/test/telling-the-bees/tests/balm.case.json
node scripts/classic/try-adventure.mjs adventures/classic/test/telling-the-bees/adventure.json --case adventures/classic/test/telling-the-bees/tests/wrong-hive.case.json
```

Each path should win. The swarm travels inside the carried basket. Examine the basket before and after gathering it, then drop and recover the loaded basket. Check that both hive deposits and recovery from the painted hive preserve the swarm’s position. `carrying` tests direct possession, so check the basket and its contents separately. In the smoke case, find the `unbolt gate` turn. Its case checks both that the action succeeded and that `state.properties["gate.open"]` became `true`, so if you change the rule the runner can identify the first disagreement. In the third case, notice how emptying one hive makes it possible to try the other. For a shorter example of two items that can pay the same toll, see [The Night Ferry](https://github.com/twiddlingbits/ai-adventure/blob/main/adventures/classic/test/night-ferry/adventure.json).

**Test the consequence.** An action can succeed without delivering what the player expected. Reaching the garden without the kite and never leaving the dunes both give `won: false`. The [visit case](templates/tests/visit.case.json) also checks that the player is in the garden and the kite is still on the dunes. See [how to write a test case](FORMAT.md#how-to-write-a-test-case) for shortcuts, reply types and assertions.

### Let your assistant try the Game Master's role

Ask your assistant to create a temporary local file named `case.json` in the project root with the following contents. Keep incomplete cases and intermediate replies out of the suite.

```json
{"version":1,"turns":[{"text":"Open the gate and go south."}]}
```

The assistant can now act as the Game Master one request at a time. The runner stays offline and never calls a paid provider to fill a gap. The assistant's own service may use a network and may charge for its work.

1. Run `node scripts/classic/try-adventure.mjs authoring/classic/templates/starter.json --case case.json --next`. Give the acting Game Master only the returned `request`. Keep the answer key and assertions separate.
2. Save the returned `key` and one model reply in `reply.json`. For example, use `{"key":"…","reply":{"call":{"name":"attempt_action","arguments":{"verb":"open","targetId":"gate"}}}}`. Replace the ellipsis with the actual key.
3. Run `node scripts/classic/try-adventure.mjs authoring/classic/templates/starter.json --case case.json --append reply.json --out next-case.json`. The runner writes a new case without displaying the answer key. Run `--next` on that new case, save the new key with the next reply, and append again to a fresh output path. The updated request shows whether the move south is possible.
4. After both actions succeed, append a final reply such as `{"text":"You slide the bolt and step into the garden."}` inside the same key-and-reply wrapper. A numbered choice may instead ask for `{"narration":{"outcome":"succeeded","line":"…"}}`. When the runner reports completion, replay the completed case without `--next` to read the player transcript.

Each append replays from the start and writes a new file. It does not keep a running session. If a reply is missing, the case is incomplete, even if earlier actions succeeded. If a key is stale, run `--next` again. Advance `revision` by one when manually editing or rewinding a case. The append command advances it automatically.

Add expectations to the completed case and save it under your adventure’s `tests/` as `crossing.case.json`. Run the folder again. Discard the scratch files and keep real player transcripts private.

A fresh assistant that has never seen your draft makes a better test of the briefing. Record which assistant acted and what it could see. Its success does not prove that the live Game Master will make the same choices. Repeat the same words with the intended live model before judging the dialogue.

## Decide what to revise

Ask someone who hasn’t seen the solution to play. Where did they look first? Did the bolt seem worth examining? If they tried a plausible action that failed, ask what they expected to happen.

Give that one exchange to your assistant. Ask it to identify whether the problem lies in the clue, the rule or the Game Master's interpretation. Change one thing and replay both the failed attempt and the original winning path.

### Find the clues affected by a change

Suppose you want the [last tram](TRAM.md) to arrive after three paid rings. Ask your assistant to work on a copy.

> Before editing, show me which rules count the rings or check for arrival. List the clues, private solution outline and tests you suspect will be wrong, and tell me why. Change the rule in the copy and try the old solution. Can the player still recover and board?

The bell records its count in `bell.ringCount`. Your assistant can look it up in the original game with this local command.

```sh
node scripts/classic/try-adventure.mjs adventures/classic/test/the-last-tram/adventure.json --references bell.ringCount
```

The [reference report](FORMAT.md#review-a-change-by-id) separates direct links from related material to reread. The boarding rule checks the property directly. It can stay as written. The inscription never names the property, but “One fare. Two rings.” would now mislead the player. Update the objective’s private `gmSolution` outline too. Check gentle and stronger help and the offered solution immediately after paying, after one ring and after two, both with and without reading the inscription. Offline recorded replay does not synthesize live hints. Try boarding after two rings, ring once more and confirm that boarding works.

For natural phrasing, humor and surprises, arrange a live Game Master test with an agreed budget. The offline run alone cannot tell you how the live Game Master will respond. The default AI model for live games is GPT-6.1 Terra.

Continue with [authoring principles](PRINCIPLES.md) for a puzzle review or follow [The Last Tram](TRAM.md) through the engine.
