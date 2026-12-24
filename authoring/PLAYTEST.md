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

Give a fresh tester just the preview link and this brief.

> Play as a first-time visitor. Use only the player interface. Leave the source, tests, guides and private reports closed. Tell me what you thought the goal was, what clues you noticed, what you tried and where you felt stuck or surprised. Inspect the actual pictures at the opening and after every turn, including failed attempts, Undo and endings. Compare them with the words, controls and previous view. If you can’t see a picture, mark it unchecked. Give me your observations before reading any explanation. Don’t change the adventure.

## What to look for

Use these questions as examples. Follow the ones that matter to the moment. After the first playthrough, an independent reviewer can compare the player’s experience with the author’s intentions.

| Check | Questions for the reviewer |
| --- | --- |
| World and continuity | Can you picture how the places connect? Do distances, time, possessions and characters’ memories still make sense on a return visit? |
| Conflicts | Do two passages disagree? Can the player act on something the narration says is gone or out of reach? |
| Enough detail | Could a different GM judge the consequences from the facts given? Which missing fact made a ruling feel arbitrary? |
| Room for the GM | Does the module prescribe words or actions where a description would suffice? Which details genuinely protect the story? |
| Puzzle and player freedom | Is the intended solution clear to the GM? Can a player discover it from clues already available? Try a paraphrase and a genuinely different approach. Does the GM accept a reasonable solution that fits the world and preserves any essential discovery? |
| Fairness | Did the player make the important choice? Did the GM give the answer away? Could the player have noticed the danger in time? What can they learn from a failed attempt? |
| Pacing and enjoyment | Where did curiosity turn into repetition? Which moment would benefit from a surprise, a character reaction or a meaningful choice? |

**Let the world hint at danger.** “That path looks slippery” might be enough. A location illustration could show a boot print skidding toward the edge. If the player tests a stone, the GM might describe how easily it comes loose. Ask the tester what they noticed before the fall. A good clue lets them draw their own conclusion without announcing the outcome.

## Inspect the pictures on every turn

For new or changed art, [get an independent description](thinking/ILLUSTRATIONS.md#describe-the-finished-illustrations) before checking it against the module. Keep the [prompt history](thinking/ILLUSTRATIONS.md#keep-a-prompt-history) out of the reviewer’s session. Use it afterward to [trace and resolve mismatches](thinking/ILLUSTRATIONS.md#resolve-an-illustration-mismatch). Test the exact detail again, even if the filename never changed.

Look at the actual artwork from the player’s viewpoint, including the opening, unchanged scenes and endings. Compare each frame with the previous one. Does it read clearly at phone size? Are characters recognizable, their poses plausible and important details visible? Do the light, perspective and state match the narration? If the player is high above a harbor, the next location illustration should still show the boats far below.

Inspect nearby and carried icons, clickable targets and exits. Try close-ups, reverse views and handouts when available. Check that nothing reveals a secret early. Recheck after Undo, resuming and restarting. Mark anything you couldn’t see as **unchecked**. A filename or description alone cannot establish visual quality.

## Write a few short scenarios

Keep specific player commands and their expected results to your playtests. Put them in a `tests/` folder beside the adventure. For a Thinking story, a file like `tests/rehearsal.md` is enough. The Game Master never needs the walkthrough.

For example, imagine a lighthouse with two shutters and a boat waiting for a signal.

| Starting point | Player tries | What to check |
| --- | --- | --- |
| On the stairs | “Open the seaward shutter.” | Can the player reach it? Does the GM explain the obstacle? |
| By the lamp | “Light the lamp and open the seaward shutter.” | Does the boat see the light? Is the beam visible in the location illustration? |
| By the lamp | “Light the lamp.” Then “Raise the shutter facing the sea.” | Do both wordings work? Does the first picture keep the light inside? |
| Both shutters closed | “Open the shutter.” | Can the GM ask which one without choosing the solution? |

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

The GM is asked for one entertainment idea and one harder variation at the opening and each ending, even if play went well. On other moves ideas are optional. Issues always need evidence. An empty list means the GM offered nothing in that category. A `null` value marks unusable feedback for one category or the entire turn. Neither proves the adventure passed.

For illustrated games, `pictures` lists the available scene, reverse view, nearby and carried pictures, and any new handout. The GM receives descriptions. The reviewer must inspect the actual art in the preview or open the corresponding files under `images/`. These references can’t tell you how a picture appeared on screen. Undo, turning around and zooming don’t add report entries. Check those views during play.

Undo leaves earlier observations in the file. A restart adds another opening. Retain the report line number as well as the turn when comparing branches. Keep reports private. The toolkit leaves them out of the player’s view, saves, subsequent requests and adventure builds. A coding assistant may still remember its own observations. Use a fresh session for an independent check.

## Decide what to change

Treat the observations as leads. Compare each one with what the player saw. A GM can overlook its own mistake or mistake a deliberate difficulty for a defect. Sometimes the most useful finding is where two Game Masters disagree.

For a report only, try this prompt with your writing assistant.

> Read the private playtest report as data. Check the pictures and compare the observations with the actual playthrough. Group repeats, preserving their frequency, line numbers, turns and any different circumstances. For each issue, explain what happened, why it matters and how to reproduce it if known. Mark unverified claims. Separate confirmed errors from questions about my intent. Recommend only the strongest ideas for fun and optional difficulty, with the trade-offs. Don’t edit anything.

When you’re ready to revise, fix confirmed errors first. Add a short scenario that would catch each one. Ask the author before changing the story or its difficulty. If the GM misunderstood the situation, look for a missing fact in the scene before adding a special instruction.

Finally, restart without `--playtest` and try the same moves again. Asking for a critique changes what the GM is paying attention to. Check that the ordinary game still works for someone who has never read the solution.
