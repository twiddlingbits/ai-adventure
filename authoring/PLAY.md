---
title: Play, test and share
order: 12
description: Run a text adventure on your computer with AI Adventure Kit. Use your coding assistant or the OpenAI API as Game Master and test your changes.
---

# Play, test and share

[Install the toolkit and create your adventure](./#playtest-your-own-adventure) first. In a terminal, open the folder that contains `module.md`. Use the same folder for every command on this page unless you’re developing the engine.

## Choose your Game Master

Run one of these commands in the adventure folder, then open the address printed in the terminal.

| Game Master | Command | Setup |
| --- | --- | --- |
| Your coding assistant (default) | `npx aak play` | No API key. Leave the preview running. Ask your assistant to read the generated `AGENTS.md` and answer requests from a second terminal in this folder. |
| OpenAI API | `npx aak play --openai` | Create a private `.env` next to `module.md`. Put `OPENAI_API_KEY=your-key-here` on one line, replacing the placeholder yourself. OpenAI bills your API account. |

For optional Thinking audio, use Play beside a reply or handout or inside the item close-up. The arrival reply covers the room. [Pre-recorded narration](thinking/NARRATION.md) works without a speech key. A reply that mixes recorded and live lines needs live speech enabled. For paid live narration and automatic playback choices, see [Cast a Thinking adventure](thinking/VOICES.md).

For assistant play, you can paste this into the coding tool you already use.

> Be my Game Master. Read AGENTS.md and run the Game Master loop in this folder. Keep answering requests until I stop.

The assistant needs terminal access and an active session. Its usual usage limits apply. The server cannot start a chat for you. With OpenAI, the server sends the moves and game context directly to the API. Each preview allows up to 100 API calls. A move can take several calls.

**Start the Game Master before you begin a Thinking game.** Each new game needs a request for the introduction and scene, even before you type a move. A Thinking opening or move normally uses one model request. Up to three optional tool calls and one correction can raise that to five. Each OpenAI request counts toward your preview budget. For example, an opening that takes one request and a move that takes two leave 97 calls. Resuming a saved game reuses the opening.

A separate [journey limit](thinking/MODULE.md#how-time-passes) counts moves. That same opening and move use just one of the journey’s 100 moves.

Both previews keep progress in memory until you stop the server with Ctrl+C. Keep `.env` and `.ai-adventure/` private. Published games use the host’s credentials. You can submit an adventure without a key.

## Test a change

Read [Playtesting your adventure](PLAYTEST.md) to plan a session, collect private Game Master notes in Thinking and check what changed.

Run `npx aak check` to catch file problems. `npx aak test` performs the same checks and reminds you to rehearse. Neither command reads or runs the scenarios in `tests/`. After an edit, restart the preview and begin a fresh game.

Rehearse each scenario yourself or with an independent player. In [*The Last Ferry*](thinking/RPG.md#a-complete-module), check that the introduction shows the empty hook inside the bell. Pull the rope, then strike the rim with something hard. Which attempt brings the captain back? Check the [pictures](thinking/ILLUSTRATIONS.md#check-the-pictures) and the notebook’s effects by returning to the scene.

## Share your adventure

[Publishing your adventure](PUBLISH.md) walks you through local play, submitting to Take a Lantern, hosting a site, packaging an Electron game and building a mobile app.

## In an engine checkout

Engine contributors use Node.js 24 and run `npm ci` at the repository root. You and your coding assistant can then use these commands without a model key.

```sh
npm run build:adventure -- toolkit/templates/thinking
```

This builds *The Last Ferry* from the same files the kit gives a new author. Use the [Thinking guide](thinking/README.md) to rehearse your sample moves and compare what happens with your notes. Choose the assistant loop or paid OpenAI play described above. Keep the expected results out of the prompt.
