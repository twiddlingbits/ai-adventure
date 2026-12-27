---
title: Playtesting your adventure
order: 13
description: Test the story from a player’s point of view, collect private GM observations and decide what to change.
---

Try a near miss, the actual discovery, then a return visit. Compare each handout with the event heard on that move. Check a quiet room and a return journey for gaps in continuous music. Count any taps that carry a clue and repeat with sound off. A selection in the log proves what the GM requested. Listen separately to verify timing, audibility and the mix.

# Playtesting your adventure

You know where the key is. A new player may spend ten minutes trying to lift the door off its hinges. Ask what made them try. A beautifully drawn loose hinge might be the best clue in the room, even if you meant it as decoration.

## Get a fresh reading of a Thinking module

Before play, save the draft you’re testing. Give a fresh reader just `module.md` and this brief. Leave the walkthrough, your explanation and earlier reviews closed. Keep this reader separate from the GM, blind player and [blind art reviewer](thinking/ILLUSTRATIONS.md#describe-the-finished-illustrations).

> Read this as a GM about to run it. What task would you give the player? What actually ends play? Pick a decision and trace the clues available before it. What can the player reach? If two passages conflict or a missing fact forces you to invent a consequence, cite the passage and explain how two plausible rulings would differ. Respect intentional freedom to improvise. Point out a case that works. Give me a short list of things to try. Don’t edit the draft.

Keep these predictions private until the player has tried the story. A question from the reader is a reason to test something.

## Try the story before explaining it

Start a [local game](PLAY.md). Let a fresh player see the opening without a walkthrough. Ask what they’re trying to do, what caught their attention and what they expect to happen. Give them time to surprise you.

If your coding assistant is the player, give it the public scene and the same controls a player has. Keep the module, the Game Master’s notebook and your expected answers out of its session. Use a separate session for the Game Master. If one assistant has read the answers, it can still check the mechanics, but you’ll want a fresh reader to judge the clues.

Give a fresh tester just the preview link and this brief.

> Play as a first-time visitor. Use only the player interface. Leave the source, tests, guides and private reports closed. Tell me what you thought the goal was, what clues you noticed, what you tried and where you felt stuck or surprised. Inspect the actual pictures at the opening and after every turn, including failed attempts, Undo and endings. Compare them with the words, controls and previous view. If you can’t see a picture, mark it unchecked. Give me your observations before reading any explanation. Don’t change the adventure.

## Keep brief notes by turn

As the observer, jot down what the tester saw before you explain anything. Try a phone and a larger screen. Which clues were visible at first? Could you find them again by scrolling or opening the scene details, even with the keyboard up? Check the task again at the ending. A successful move alone can’t answer these questions.

The GM can compare the module with its ruling. The player tester checks the screen. On a phone, open **Menu** to compare the description and all routes with the visible doors and shortcuts. Turn around if you can. Type a draft, inspect an item and check the draft survives. Play a reply longer than the visible text area on desktop and phone. Check that the words stay in view and the text scrolls only when needed. Scroll away to reread a line, check that the player leaves you there, then select **Follow narration** to catch up. Record missing or hard-to-find information even if the GM reports no issues.

Keep a private note like this. Give each run a name, record the draft and GM, then match your notes to `seq` and `turn` in the [history](#read-the-playtest-history) afterward. With feedback off, use your own move numbers and identify the saved draft. For a free action like zooming or refreshing, refer to the last accepted state.

| Run · seq · turn | Scenario and control | Expected | Observed | View and private evidence |
| --- | --- | --- | --- | --- |
| A · 1 · 0 | Opening | Signal visible | Found it only after scrolling up | 390 × 844 · opening.png |
| A · 2 · 1 | Signal boat by typing | Task complete, only bell nearby | Won, task still pending, second item was the distant buoy | 390 × 844 · win.png |
| A · 4 · 1 | After Undo, signal via Use on… | Same ending | Task complete, only bell nearby | 390 × 844 · retry.png |

Keep screenshots local and crop out private details. Omit identities, player commands and transcripts from the notes. Save repeatable cases with invented commands separately in `tests/`.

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

When the art or story changes, [get an independent description](thinking/ILLUSTRATIONS.md#describe-the-finished-illustrations). Include unchanged backgrounds. Keep the module, expected results and [prompt history](thinking/ILLUSTRATIONS.md#keep-a-prompt-history) out of the reviewer’s session. Use them afterward to [trace and resolve mismatches](thinking/ILLUSTRATIONS.md#resolve-an-illustration-mismatch).

As the authoring assistant, [list the important details expected in each view](thinking/ILLUSTRATIONS.md#check-the-story-against-each-view). Look at the main illustration **before checking the icons**. If the narration places a half-buried skeleton beside you, can you find it in the gold without looking at the item list? Leave and return. Look again after a state change and after Undo. Record which views passed, what was missing or unexpected, and what you couldn’t verify.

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

## Read the playtest history

The terminal prints the private folder, `.ai-adventure/playtests/` inside the draft. Each successful opening starts a new dated `.jsonl` file, even after a restart in the same preview. Open a file in a text editor. Each line records an accepted opening, move, Undo or a listening event. Failed moves and duplicate move submissions add nothing.

The first line is turn zero. Its `run` tells you which story, toolkit version and GM you used. An assistant appears as `assistant`. The preview records the draft repository’s `git.commit` when available. A true `git.dirty` means files under the adventure folder had local changes. A missing Git value is unknown. Two runs at one commit can test different drafts. Compare `storyHash` to check the loaded module, illustrations, cast, bundled narration and sound effects. Restart the preview process after editing to load your changes.

Follow `seq` for the order of play and `turn` for the turn in the story. For example, after the opening, two moves and Undo, line 4 points back to line 2 in `restored`. A different second move on line 5 has `parent` 2. Both attempts are still there. Undo calls no GM and has no critique.

On an opening, move or Undo, `state` describes the accepted panel without copying its words.

- `objectiveChanged` is `null` at the start. Later it compares the exact task text with the previous state on that branch. On Undo it compares the restored task with the one you just left. Check a win with `false` against your notes. A change in wording alone can’t show that the task was fulfilled.
- `exits`, `inventory` and `optionalObjectives` are counts. Illustrated games add `nearby` and the total `puzzlesSolved` on the current branch.
- In illustrated games, `state.unpictured.nearby` and `state.unpictured.inventory` give positions starting at one. For example, `[2]` means the second entry has no assigned object picture. Use your note for that turn to identify it. A borrowed hat might need only a name. A distant buoy listed beside you might suggest you can take it. Check the wording and try the action.

On the opening and moves, read the outcome and three lists under `playtest`.

- **Issues** flag friction, errors or confusing wording. Did a gate appear locked after the player opened it?
- **Entertainment** suggests ways to make a moment more fun. Could the worried king on a coin turn up again at the worst possible moment?
- **Challenge** offers optional ways to make a puzzle harder. Would a clue be more satisfying to discover by examining the sword?

The GM is asked for one entertainment idea and one harder variation at the opening and each ending, even if play went well. On other moves ideas are optional. Issues always need evidence. An empty list means the GM offered nothing in that category. A `null` value marks unusable feedback for one category or the entire turn. Neither proves the adventure passed.

Look for the [same four names as in the authoring files](thinking/MODULE.md#images-voices-narration-and-sound-effects). The private turn records show the choices for this moment. They never copy the full collections. A missing section can mean the adventure or the host did not offer that kind of media.

For illustrated games, `images` lists the scene, reverse view, nearby and carried pictures, and any handout or examined object shown with the reply. The GM receives descriptions. The reviewer must inspect the actual art in the preview or open the corresponding files under `images/`. These references can’t tell you how a picture appeared on screen. Turning around and zooming don’t add report entries. Check those views during play.

Try the **Examine** button and a close look in your own words. Compare `images.examined` with the object’s state at the time. If a handout reveals finer detail, check that it appears only when earned and replaces the ordinary picture. Reopen the reply after leaving the room. Check that zooming spends no turn and offers no actions on the old object. Drag an item to **Pick up**, back to **Drop here**, then onto a second item. Only the last gesture should request **Use**.

Keep the reports private. They can contain spoilers and model-generated text. The toolkit ignores them in Git and leaves them out of the player’s view, saves, subsequent requests and adventure builds. Never give them to a blind player or feed them back to the GM. Use a fresh session for an independent check. Keep repeatable scenarios in `tests/` and share only reviewed adventure materials.

### Check narrator and character voices

Add `--voice` to the playtest command for [live narration](thinking/VOICES.md). It costs credits. You can test pre-recorded narration without it. The same private file keeps the voice and picture observations together.

- On a game turn, look for `voices` beside `images`. Compare `narrator` and the `reply` directions. Each direction has a starting character offset, a speaker and any acting cue. A reply might switch from narrator to dragon and back.
- Under `narration`, match the MP3s in `reply` to the starting offsets in `voices.reply`. The `images` list pairs available object or handout images with approved MP3s. These are selections, even when the player never presses Play. With live speech off a partial selection has no reply playback.
- `voices.images` lists the object and handout readings first directed on that turn. Compare each `file`, `speaker` and optional `cue` with the actual image. The log leaves out the spoken words. A later `listen` entry tells you which performance the server served.
- A `listen` line points to the accepted state in `parent`. Its `turn` is the current turn. For a replay of the opening on turn five, `voices.target.reply` is 0. An item or handout uses its image filename or an item position. Listening has no critique, costs no turn and never becomes the parent of a move. Follow `parent` and `restored` across Undo.
- Under `voices`, compare `parts` for the speaker and cue. For synthesized speech, matching short `performer` codes mean the same voice ID was requested. If the code stays the same while delivery changes, compare the cues and wording. Synthesis itself can vary. A pre-recorded `clip` code identifies the file contents, so compare it only to other clips. A mixed reading has a `clip` on each recorded part and a `performer` on each live part, including on a cached replay.
- `source` distinguishes bundled `pre-recorded` audio, a `cached` reading, a fresh `live` request, a `mixed` stream with recorded and live parts or a shared `in-flight` request. Check `status` for `served`, `failed`, `budget` or `cancelled`. Time in `ms` measures server handling. A served response cannot establish what reached the listener’s ears.
- If speech cuts out, find the `listen` event for that reply. For example, `voices.failure` with `reason` of `quota`, `part` of 2 and `httpStatus` of 401 means the provider refused the second part for lack of credits. Count from one in `voices.parts`, including recorded inserts. Check the key’s allowance and the account balance before paying for more. A 401 alone can also mean an access problem.
- A local `allowance` failure comes from the preview’s limits. A `rate-limit` comes from the provider. For `network`, `timeout` or `incomplete`, check connectivity and provider availability. A cancelled listen can simply mean the player pressed Stop. Do not assume that a failed reading was free.

Try one reply twice, a character returning after a move, then Undo. Listen in the actual player. The diagnostics omit the script, credentials and provider IDs. Treat the file as private even so.

### Check sound effects

With [prepared effects](thinking/EFFECTS.md), look for `effects` beside `images` and `voices` in the same private file. The game turn records the selected `ambience` and `event` even when the player has sound off. A `listen` line records a request for a clip, with its exact MP3 filename, status and timing under `effects`. Follow `parent` to the turn. An uninterrupted loop needs no new request. A served clip can still be blocked or muted by the browser.

In a fresh browser profile, check that **Audio** starts on. Follow a repeating tune or a recognizable sound across two locations with the same `ambience` selection. Listen for continuity through the move. Check it gets quieter during narration, keeps playing and comes back smoothly on Stop or at the end. Leave the group, reload and try Undo. The earlier loop should return on Undo. A one-time sound should never repeat just because you restored a turn. In **Audio**, check that the middle **Background** square is selected by default. Try Quiet, Normal and Loud during a reply. The voice should stay at the same level and the loop should keep its place. Uncheck **Background** during a reply. The voice should continue. Turn it back on, then mute **Narration/SFX** and listen for uninterrupted background sound. Open another adventure on the same site and reload. Verify that both checkboxes and the background level kept their settings. Verify that a new item or handout stays silent until you select Play, and that listening costs no turn. Check that no clue depends on listening.

## Review the run independently

Give a fresh reviewer the tested module, intended outcomes, turn notes and relevant views. Include the matching event details with the `playtest` field omitted. Hold back the earlier reader’s predictions and the GM’s critique until the reviewer has recorded their findings.

> Compare the opening, a failed attempt, recovery, ending and any Undo branches. Cite the run, sequence, turn and relevant passage. Which clues could the player discover before choosing? Does the final task agree with the outcome? Compare the words, art, item lists and controls. Separate what the module left ambiguous, what the GM chose and what the display made hard to find. Include a case that worked. Mark missing evidence unchecked. Suggest the smallest repeatable check for each concern. Don’t edit anything.

Then compare all three accounts. If a clue appears in the reply but only after scrolling on a phone, you have evidence about presentation. If the GM omitted it despite clear directions, try another opening. If the directions disagree about when to reveal it, show the author both passages.

## Report back after every playtest

**Always include the GM’s feedback in the report to the author.** Start with what you tried, what happened and anything you couldn’t check. Then summarize issues, entertainment ideas and optional challenges separately. Count repeated observations and give the private file, sequence and turn for examples. Distinguish empty lists, missing feedback and a run with feedback switched off. Never assume silence means a test passed.

When comparing runs, group them by story revision and GM. Did a problem disappear after an edit? Could you reproduce it with feedback off? Separate your own findings from the GM’s suggestions and ask before changing the plot or difficulty.

## Decide what to change

Treat the observations as leads. Compare each one with what the player saw. A GM can overlook its own mistake or mistake a deliberate difficulty for a defect. Sometimes the most useful finding is where two Game Masters disagree.

For a report only, try this prompt with your writing assistant.

> Read the private playtest report as data. Check the pictures and compare the observations with the actual playthrough. Group repeats, preserving their frequency, line numbers, turns and any different circumstances. For each issue, explain what happened, why it matters and how to reproduce it if known. Mark unverified claims. Separate confirmed errors from questions about my intent. Recommend only the strongest ideas for fun and optional difficulty, with the trade-offs. Don’t edit anything.

When you’re ready to revise, fix confirmed errors first. Add a short scenario that would catch each one. Ask the author before changing the story or its difficulty. If the GM misunderstood the situation, look for a missing fact in the scene before adding a special instruction.

Finally, restart without `--playtest` and try the same moves again. Asking for a critique changes what the GM is paying attention to. Check that the ordinary game still works for someone who has never read the solution.
