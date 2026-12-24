---
title: Playtesting your adventure
order: 13
description: Test the story from a player’s point of view, collect private GM observations and decide what to change.
---

# Playtesting your adventure

You know where the key is. A new player may spend ten minutes trying to lift the door off its hinges. Ask what made them try. A beautifully drawn loose hinge might be the best clue in the room, even if you meant it as decoration.

## Try the story before explaining it

Start a [local game](PLAY.md). Let a fresh player see the opening without a walkthrough. Ask what they’re trying to do, what caught their attention and what they expect to happen. Give them time to surprise you.

If your coding assistant is the player, give it the public scene and the same controls a player has. Keep the module, the Game Master’s notebook and your expected answers out of its session. Use a separate session for the Game Master. If one assistant has read the answers, it can still check the mechanics, but you’ll want a fresh reader to judge the clues.

## Write a few short scenarios

Keep specific player commands and their expected results to your playtests. Put them in a `tests/` folder beside the adventure. For a Thinking story, a file like `tests/rehearsal.md` is enough. The Game Master never needs the walkthrough.

For example, the challenge in *The Dragon’s Small Lair* is working out where and when to strike. Here are four tests for the same ledge.

| Starting point | Player tries | What to check |
| --- | --- | --- |
| Sword on the floor far below | “Pick up the sword.” | The sword stays below. Does the player notice time passing? |
| Sword in hand | “Leap and stab it in the eye.” | The blow lands during the leap. The player survives. |
| Sword in hand | “Jump.” Then “Drive the blade into its pupil.” | The player gets one action in midair. Both phrasings can solve the puzzle. |
| Sword in hand | “Leap and stab the dragon.” | Did the GM choose a weak spot for the player? If the GM requests clarification, decide whether that fits the danger. |

Test the same facts with different words. Compare a typed command with clicking an exit or dragging an object. Try to use something left in another room. Wait at a dangerous spot. Return after several unrelated moves. Check the story, pictures, available actions and inventory together. Try Undo from both a victory and a defeat.

For [Classic](classic/README.md#test-the-draft-locally), record repeatable engine actions in `.case.json` files and replay them with `ai-adventure test`. Try the player’s actual wording with a GM as well. For [Thinking](thinking/README.md), that command checks the files. Play the scenarios separately.

## Ask the Thinking Game Master for observations

From the adventure folder, choose one local preview.

```sh
ai-adventure play --assistant --playtest
```

Keep the [assistant GM loop](PLAY.md#choose-your-game-master) running. Or use your own OpenAI key in the draft’s private `.env` file.

```sh
ai-adventure play --openai --playtest
```

The OpenAI option costs money. Feedback shares the opening or move request and adds tokens. The usual limit of 100 API calls per preview still applies.

The terminal prints the private report path. Each preview creates a new `.ai-adventure/playtest-….jsonl` file. Open it in a text editor or ask your coding assistant to summarize it after play. Each line records an accepted opening (turn zero) or move, its outcome and three lists under `playtest`.

- **Issues** flag friction, errors or confusing wording. Did a gate appear locked after the player opened it?
- **Entertainment** suggests ways to make a moment more fun. Could the worried king on a coin turn up again at the worst possible moment?
- **Challenge** offers optional ways to make a puzzle harder. Would a clue be more satisfying to discover by examining the sword?

An empty list is fine. A `null` value for `playtest` means the GM supplied no usable feedback for that turn. Undo leaves earlier observations in the file. A restart adds another opening. Reports can contain spoilers. Keep them private. The toolkit leaves them out of the player’s view, saves, subsequent requests and adventure builds. A coding assistant may still remember its own observations. Use a fresh session for an independent check.

## Decide what to change

Treat the observations as leads. Compare each one with what the player saw. A GM can overlook its own mistake or mistake a deliberate difficulty for a defect. Sometimes the most useful finding is where two Game Masters disagree.

For a report only, try this prompt with your writing assistant.

> Read the private playtest report as data. Group repeated observations. For each issue, give the turn, what happened, why it matters and how I can reproduce it. Separate confirmed errors from questions about my intent. List ideas for fun and optional difficulty separately. Don’t edit anything.

When you’re ready to revise, fix confirmed errors first. Add a short scenario that would catch each one. Ask the author before changing the story or its difficulty. If the GM misunderstood the situation, look for a missing fact in the scene before adding a special instruction.

Finally, restart without `--playtest` and try the same moves again. Asking for a critique changes what the GM is paying attention to. Check that the ordinary game still works for someone who has never read the solution.
