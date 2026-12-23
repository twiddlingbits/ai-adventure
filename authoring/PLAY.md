---
title: Play, test and share
order: 12
description: Start a local game, test changes and choose how to share the finished adventure.
---

# Play, test and share

[Install the toolkit and create your adventure](./#playtest-your-own-adventure) first. In a terminal, open the folder that contains `adventure.json` or `module.md`. Use the same folder for every command on this page unless you’re developing the engine.

## Choose your Game Master

Run one of these commands in the adventure folder, then open the address printed in the terminal.

| Game Master | Command | Setup |
| --- | --- | --- |
| Your coding assistant (default) | `ai-adventure play --assistant` | No API key. Leave the preview running. Ask your assistant to read the generated `AGENTS.md` and answer moves from a second terminal in this folder. |
| OpenAI API | `ai-adventure play --openai` | Create a private `.env` next to `adventure.json` or `module.md`. Put `OPENAI_API_KEY=your-key-here` on one line, replacing the placeholder yourself. OpenAI bills your API account. |

For assistant play, you can paste this into the coding tool you already use.

> Be my Game Master. Read AGENTS.md and run the Game Master loop in this folder. Keep answering moves until I stop.

The assistant needs terminal access and an active session. Its usual usage limits apply. The server cannot start a chat for you. With OpenAI, the server sends the moves and game context directly to the API. Each preview allows up to 100 API calls. A move can take several calls.

Both previews keep progress in memory until you stop the server with Ctrl+C. Keep `.env` and `.ai-adventure/` private. Published games use the host’s credentials. You can submit an adventure without a key.

## Test a change

Run `ai-adventure check` to catch file problems, then `ai-adventure test`. Leave the preview running only while you play. After an edit, restart it and begin a fresh game.

- **Classic** replays the actions in [your cases](classic/README.md#test-the-draft-locally) against a fresh game. Check the puzzle once with the wrong item and once with the right one. Try a paraphrase with a Game Master too. Replaying engine actions skips the language step.
- **Thinking** checks the adventure files. Rehearse each scenario in `tests/` yourself or with an independent player. In *The Waiting Boat*, first shout across the river, then try to ring the bell. Does the ferryman react to the right sound? Check the [pictures](thinking/ILLUSTRATIONS.md#check-the-pictures) and the notebook’s effects by returning to the scene.

## Share your adventure

Run `ai-adventure build` to make a playable server copy. It excludes tests and local settings but contains the solutions. Keep it on the server. For your own app, see the [package interfaces](https://github.com/twiddlingbits/ai-adventure/blob/main/toolkit/README.md#use-the-package-in-an-app).

To reach players on Take a Lantern, [submit the source folder and tests for review](https://github.com/twiddlingbits/ai-adventure-catalog#submit-an-adventure). Submissions are public, including solutions. Leave out keys, transcripts and personal details. The website provides the Game Master after publication.

## In an engine checkout

Engine contributors use Node.js 24 and run `npm ci` at the repository root. You and your coding assistant can then use these commands without a model key.

| What to check | Example |
| --- | --- |
| Replay every Classic case in a folder | `npm run test:adventure -- authoring/classic/templates` |
| Check a game’s files and build a playable copy in either engine | `npm run build:adventure -- examples/thinking/bell-in-the-fog` |

For **Classic**, replace the example folder with your own. The [shared runner](classic/README.md#test-the-draft-locally) reads each `tests/*.case.json` and checks its expectations against a fresh game. You can do this before adding a draft to the menu.

For **Thinking**, the build checks the module and its files. Use the [Thinking guide](thinking/README.md) to rehearse your sample moves and compare what happens with your notes. Choose the assistant loop or paid OpenAI play described above. Keep the expected results out of the prompt.
