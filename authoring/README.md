---
title: Choose how to author
slug: /
order: 1
description: Pick a format for your story and start a first draft with an AI assistant.
---

# Write an adventure with AI

AI Adventure lets you work with an AI assistant to turn a story idea into a playable text adventure. You decide what the world is like, what the player can change and how the story can end. The format you pick determines who judges each move.

## Playtest your own adventure

Install Node.js 24 or newer. Run these commands in a terminal to install the toolkit and start a Thinking adventure. For Classic, replace `--thinking` with `--classic`.

```sh
npm install --global @twiddlingbits/ai-adventure
ai-adventure create lighthouse --thinking
cd lighthouse
ai-adventure check
ai-adventure test
```

You can also install a [GitHub release](https://github.com/twiddlingbits/ai-adventure/releases) by passing its `.tgz` URL to `npm install --global`.

**Choose your Game Master.** Run one of these commands in the adventure folder, then open the address printed in the terminal.

| Game Master | Command | Setup |
| --- | --- | --- |
| Your coding assistant (default) | `ai-adventure play --assistant` | No API key. Leave the preview running. Ask your assistant to read the generated `AGENTS.md` and answer moves from a second terminal in this folder. |
| OpenAI API | `ai-adventure play --openai` | Create a private `.env` next to `adventure.json` or `module.md`. Put `OPENAI_API_KEY=your-key-here` on one line, replacing the placeholder yourself. OpenAI bills your API account. |

For assistant play, you can paste this into the coding tool you already use.

> Be my Game Master. Read AGENTS.md and run the Game Master loop in this folder. Keep answering moves until I stop.

The assistant needs terminal access and an active session. Its usual usage limits apply. The server cannot start a chat for you. With OpenAI, the server sends the moves and game context directly to the API. Each preview allows up to 100 API calls. A move can take several calls.

Both previews keep progress in memory until you stop the server with Ctrl+C. Keep `.env` and `.ai-adventure/` private. Published games use the host’s credentials. You can submit an adventure without a key.

Run `ai-adventure build` to create a server-side copy without your tests or local settings. The `npm run` commands and local menu instructions later in these guides apply only when working in a clone of the engine repository.

## Classic

Choose [Classic](classic/README.md) when a puzzle needs precise rules. Your assistant creates a JSON file that the engine can check and play back. For example, you can require exactly two signals before a tram arrives. The Game Master interprets what the player says and narrates the result.

Start with [a playable draft](classic/README.md), then use the [authoring principles](classic/PRINCIPLES.md) to refine it. The [Tram walkthrough](classic/TRAM.md), [turn diagrams](classic/ENGINE.md) and [format reference](classic/FORMAT.md) explain how the rules work.

## Thinking

In [Thinking](thinking/README.md), you describe the adventure in Markdown. The AI Game Master judges each move and keeps a notebook of what changes. Choose the guide that fits the experience you want.

- [Write a classic text adventure](thinking/CLASSIC.md) for a puzzle with solutions you design.
- [Write an open-ended RPG](thinking/RPG.md) for a world where the Game Master can respond to plans you never imagined.

## Test your adventure

Keep a `tests/` folder beside your story file. Save a solution, an approach that should fail and a way to recover. Write the result you expect before testing. When you copy the source, those examples go with it. The game build leaves them behind.

For an engine checkout, use Node.js 24 and run `npm ci` at the repository root. You and your coding assistant can then use these commands without a model key.

| What to check | Example |
| --- | --- |
| Replay every Classic case in a folder | `npm run test:adventure -- authoring/classic/templates` |
| Check a game’s files and build a playable copy in either engine | `npm run build:adventure -- adventures/thinking/test/bell-in-the-fog` |

For **Classic**, replace the example folder with your own. The [shared runner](classic/README.md#test-the-draft-locally) reads each `tests/*.case.json` and checks its expectations against a fresh game. You can do this before adding a draft to the menu.

For **Thinking**, the build checks the module and its files. Use the [Thinking guide](thinking/README.md) to rehearse your sample moves and compare what happens with your notes. Choose the assistant loop or paid OpenAI play described above. Keep the expected results out of the prompt.
