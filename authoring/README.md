---
title: Choose how to author
slug: /
order: 1
description: Pick a format for your story and start a first draft with an AI assistant.
---

# Write an adventure with AI

AI Adventure lets you work with an AI assistant to turn a story idea into a playable text adventure. You decide what the world is like, what the player can change and how the story can end. The format you pick determines who judges each move.

## Classic

Choose [Classic](classic/README.md) when a puzzle needs precise rules. Your assistant creates a JSON file that the engine can check and play back. For example, you can require exactly two signals before a tram arrives. The Game Master interprets what the player says and narrates the result.

Start with [a playable draft](classic/README.md), then use the [authoring principles](classic/PRINCIPLES.md) to refine it. The [Tram walkthrough](classic/TRAM.md), [turn diagrams](classic/ENGINE.md) and [format reference](classic/FORMAT.md) explain how the rules work.

## Thinking

In [Thinking](thinking/README.md), you describe the adventure in Markdown. The AI Game Master judges each move and keeps a notebook of what changes. Choose the guide that fits the experience you want.

- [Write a classic text adventure](thinking/CLASSIC.md) for a puzzle with solutions you design.
- [Write an open-ended RPG](thinking/RPG.md) for a world where the Game Master can respond to plans you never imagined.

## Test your adventure

Keep a `tests/` folder beside your story file. Save a solution, an approach that should fail and a way to recover. Write the result you expect before testing. When you copy the source, those examples go with it. The game build leaves them behind.

The toolkit runs from the repository root. Install Node.js 24 and run `npm ci` once. You and your coding assistant can then use these commands without a model key.

| What to check | Example |
| --- | --- |
| Replay every Classic case in a folder | `npm run test:adventure -- authoring/classic/templates` |
| Check a game’s files and build a playable copy in either engine | `npm run build:adventure -- adventures/thinking/catalog/the-dragons-small-lair` |

For **Classic**, replace the example folder with your own. The [shared runner](classic/README.md#test-the-draft-locally) reads each `tests/*.case.json` and checks its expectations against a fresh game. You can do this before adding a draft to the menu.

For **Thinking**, the build checks the module and its files. Use the [Thinking guide](thinking/README.md) to rehearse your sample moves and compare what happens with your notes. A live Game Master uses paid model calls. Keep the expected results out of the prompt.
