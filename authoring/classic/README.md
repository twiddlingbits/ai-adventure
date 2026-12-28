---
title: Write a Classic text adventure
order: 2
description: Play a two-room puzzle, change the clue and use the installed toolkit to test a win, a mistake and a second chance.
---

# Write a Classic text adventure

A red kite flutters in the grass. A rusty bolt holds the garden gate shut. A player says, “Slide the bolt and go south.” Should they win?

They can reach the garden. But if they left the kite on the dunes, they still owe a child a kite.

In **Classic**, you decide exactly what counts as a win. The AI Game Master acts as a sophisticated natural-language parser. It interprets the player’s words and asks the engine to try each action. The engine applies the rules in `adventure.json` and remembers what changed. The Game Master describes the result.

## How to use this guide

Start by playing *The Kite Line*, a complete two-room adventure. Then change one clue, test it and use the same process to write your own story. You can do all of this by talking to a desktop AI assistant that can edit files and run commands.

Already writing? Jump to [planning a puzzle](#review-the-plan-in-player-terms), [testing a draft](#test-the-draft-locally) or the [Classic JSON reference](FORMAT.md).

## Play The Kite Line

With the [toolkit installed](../PLAY.md), ask your assistant to run these commands in your workspace. Choose a new folder name if `lost-kite` already exists.

```sh
ai-adventure create lost-kite --classic
cd lost-kite
ai-adventure check
ai-adventure test
ai-adventure play --assistant
```

The first command creates your own copy of [The Kite Line](templates/starter.json). The checks validate the file and play three recorded paths offline. The last command starts a browser preview. Open the local address it prints.

**Ask your assistant to run the game.** No separate API key is needed. The preview waits for your assistant to answer each move.

> Leave the preview running. Read `AGENTS.md` in `lost-kite`. In another terminal in that folder, follow its instructions to act as my Game Master until I stop playing. Keep the solution to yourself.

To play without an active assistant, use [the paid OpenAI option](../PLAY.md) with your own key in a private `.env` file beside `adventure.json`.

Try “Examine the gate,” then “Slide the bolt and go south.” Look at your inventory. Go north, take the kite and walk south again. What changed the second time you reached the garden?

## Change one clue

The gate’s examination tells the player “The bolt slides sideways.” Try making that discovery a little harder. Stop the preview with Ctrl+C and give your assistant this request.

> In `adventure.json`, change the gate’s examination to “A bright horizontal scratch runs through the rust beside the bolt.” Keep the rules and the ending the same. Run `ai-adventure check` and `ai-adventure test`. Restart the preview and be my Game Master again.

The same paths should still work. Ask a new player to try the puzzle. Do they work out which way to move the bolt? A recorded test can check whether the gate opens. A player can tell you whether the clue helped.

## Give your assistant a brief

To start your own adventure, choose a fresh folder and give your assistant a short description of the game. Here’s the brief behind *The Kite Line*.

> Help me write a short Classic adventure. A child has lost a red kite on the dunes. I want the player to get it back to the garden before the wind picks up. Keep it warm and brisk. The puzzle is noticing how to open the garden gate. Let the player forget the kite and come back for it.
>
> Ask about any choices that change how it plays. Show me the map, the winning path and one recoverable mistake. Tell me which ideas the current format supports. Wait for my approval before you write the file.

“Before the wind picks up” could mean a deadline. In this version, the wind sets the mood and the player has time to explore. Deciding that now changes what your assistant needs to build.

Agree on the challenge before writing the puzzles. What does the player need to notice, understand and do? Rate the main route for someone playing for the first time. Use the [same scale as Thinking](../thinking/README.md#how-hard-should-the-game-be). Revisit the rating and play time after watching someone play without help. Both estimates belong in the [catalog listing](../PUBLISH.md#write-a-catalog-listing).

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

> Create a new Classic draft with `ai-adventure create` and the folder name we chose. Read the new folder’s `AGENTS.md`. Replace the sample story in `adventure.json` and its cases in `tests/` with our adventure and its tests. Keep the folder’s ID. Run the checks and show me the winning path, one blocked move, a repeat and a recovery. Tell me what you actually ran and which ideas still need a playtest.

You can play with `adventure.json` alone. Keep the ID that the toolkit generated from the folder name. Set `title` and write the opening `premise` in this file. Keep a `tests/` subfolder and your notes alongside it. You can remove the sample `cover.webp` or replace it with a wide picture of the setting that leaves the solution a mystery. Classic uses this illustration on the menu. Play itself is text only.

When reading a rule, look at the braces. An `if` controls the entire rule, including its effects and text. The fields can appear in any order. In an ordered list such as `firstMatch`, put specific cases before the fallback. See [the lamp example](FORMAT.md#a-consequence-on-arrival).

## Test the draft locally

From the folder containing `adventure.json`, run these commands after every change.

```sh
ai-adventure check
ai-adventure test
```

The first checks that the adventure loads. The second runs each `tests/*.case.json` in filename order with a fresh game. Neither needs a server or an API key. Here’s what your copy of *The Kite Line* tests.

| Case | What the player does | What to check |
| --- | --- | --- |
| [win.case.json](templates/tests/win.case.json) | Take the kite, open the gate and head south. | The player wins in the garden. |
| [visit.case.json](templates/tests/visit.case.json) | Open the gate and head south empty-handed. | The player reaches the garden. The kite stays on the dunes. The story continues. |
| [return.case.json](templates/tests/return.case.json) | Return north for the forgotten kite and bring it south. | The mistake is reversible and the player wins. |

**Test the consequence.** A test that checks only `"won": false` also passes if the player never leaves the dunes. Ask your assistant to check where the player and kite end up. To prove a win, check `"won": true` inside `expect.state`.

### Inspect one case

The first turn of the [winning case](templates/tests/win.case.json) pairs “take kite” with the pickup call. The following part of the case checks that the action succeeded, the player is still on the dunes and the kite is now in hand.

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

In [A Whale in Blue](https://github.com/twiddlingbits/ai-adventure/tree/main/examples/classic/last-proof), for a location named “Print Shop” with ID `shop`, check `"location": "shop"`. To check an item, look under `positions` using its ID. A held item has `kind` equal to `held`. Check just the facts that matter to the puzzle.

Use `steps` to check mechanics or `replies` to supply recorded calls and narration. See [how to write a test case](FORMAT.md#how-to-write-a-test-case) for both formats. The runner skips optional `tests/commands.json` files, which contain sample player inputs for separate playtests.

### Read a failed check

A failure identifies the file and, for a move, the step. For example, make a temporary copy of `tests/win.case.json` as `tests/typo.case.json` in your sample folder. Change the first call’s target from `kite` to `kiet` and run `ai-adventure test`. Leave the expectation and player words unchanged. Look for this message after the file name.

```text
Walkthrough step 1 failed. The Game Master returned an invalid interpretation. Request 1. Offered targets: kite, gate. not_offered
```

The first mismatch is the unoffered target. Compare it with the offered IDs, correct the call to `"targetId":"kite"` and run the copied case again. It reaches the garden with the kite and wins. An offered ID identifies a possible target, but the engine still checks whether the action is legal. This fixes the recorded call. It does not show whether a live Game Master understood the words “take kite.”

**What does “wording not checked” mean?** The test supplies the decision. A script can pair “take gate” with a call to take the kite and still pass. Use the live Game Master separately to find out whether it understands the player’s words. Ask a new player whether the puzzle feels fair.

Remove the temporary case once you’ve checked the correction.

### Test timing and recovery

For a dark passage, try entering with a lamp, without it and with a second way to see. Check [what the player remembers](FORMAT.md#light-and-automatic-changes) when the light fails and what Undo restores.

For a game with random draws, put a nonnegative integer such as `"seed":23` at the top of the case file alongside `version` and `turns`. The offline runner uses the same seed on restart and defaults to zero. Try several seeds. Check whether the game stays fair if a [patrol](FORMAT.md#world-rules-after-movement) finds the player much earlier.

A case entry can also test a control without advancing time. Use `{"control":"undo"}` to rewind one decision, `{"control":"restoreStart"}` for the original opening or `{"control":"restart"}` for a fresh game. Give `save` and `restore` the same `slot` name to try a named save.

When the world moves items on its own, use an [automatic transfer](FORMAT.md#automatic-transfers). Give a thief a list of treasures with `objectIds`. Use `all: true` to move every portable item from several rooms when they join. To recall a single item wherever the player dropped it, use `"from": {"system": "anyRoom"}`.

## Decide what to revise

Ask someone who hasn’t seen the solution to play. Where did they look first? Did the bolt seem worth examining? If they tried a plausible action that failed, ask what they expected to happen.

Give that one exchange to your assistant. Ask it to identify whether the problem lies in the clue, the rule or the Game Master's interpretation. Change one thing and replay both the failed attempt and the original winning path.

## Share a finished adventure

For a [Take a Lantern submission](../PUBLISH.md#submit-to-take-a-lantern), include `listing.json` beside your source and tests. For your own server, run `ai-adventure build` in the draft folder. The build goes into a sibling `dist/classic/<id>/` folder and includes the rules and any cover. Keep the rules on the server and private files such as `.env` out of submissions. See [playtesting](../PLAY.md).

**Next** · [Design fair Classic puzzles](PRINCIPLES.md) or follow [The Last Tram, move by move](TRAM.md). For implementation details, see [how Classic handles a move](ENGINE.md) and the [Classic JSON reference](FORMAT.md).

## Advanced tools for an engine checkout

Working in a clone of the engine? See [Classic development tools](https://github.com/twiddlingbits/ai-adventure/blob/main/docs/classic-development.md) to trace a rule, find clues affected by a change and replay the example cases. You can write and test a standalone game with the installed toolkit alone.
