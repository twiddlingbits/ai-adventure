---
title: Write your own adventure
slug: /
order: 1
description: Create a text adventure or RPG with an AI Game Master. Write rules or a tabletop-style module, then playtest your first scene.
---

# Write your own adventure

AI Adventure is an open-source toolkit for creating text adventures and RPGs with optional illustrations, video and audio, run by an AI Game Master. Players tell the Game Master what they want to try in their own words.

Use a **desktop AI assistant** to put your designs into a working game. You can write every word and design every puzzle yourself, or ask your assistant to brainstorm with you and playtest the result. With the right tools, it can also create illustrations, video, voices and sound effects under your direction.

The popular tools are all excellent, each with its own strengths and trade-offs. We built AI Adventure, the adventures and *Take a Lantern* with Codex (mostly Astra, with some Terra). We chose Codex in part for the quality of its writing and illustrations. We used Google Veo for the videos and ElevenLabs for narration and sound effects.

Open an empty folder in an assistant that can edit files and run commands. With Node.js 24 or newer installed, paste one of the prompts below. Each one downloads the toolkit from npm and creates a playable starter in a new folder.

## Classic

[**Write a Classic text adventure**](classic/README.md). Want the last tram to arrive only after two signals? You write the rules in `adventure.json`. The AI parses a short command or longer sentence into one or more calls to the engine. Your rules determine which actions are allowed and whether each succeeds. The AI narrates the result.

**Getting started**

```text
Run npx -y ai-adventure create lost-kite --classic
```

[Design puzzles](classic/PRINCIPLES.md) · [Walk through The Last Tram](classic/TRAM.md) · [Follow a turn](classic/ENGINE.md) · [Look up JSON](classic/FORMAT.md)

## Thinking

[**Write an illustrated Thinking adventure**](thinking/README.md). What if a player tries to ring a bell with a boot? Write in plain English, much like a traditional tabletop RPG module. Save it in `module.md`. Its [short header](thinking/MODULE.md#write-for-the-game-master) gives the public ID and title. The AI plays the Game Master, using your module to run the world, judge each move and keep notes. Players can type, drag objects or click a marked exit in a room illustration. [Start with text](thinking/README.md#start-simple), then illustrate the bell or show the ferry arriving. Video, spoken narration, music and sound effects are optional.

**Getting started**

```text
Run npx -y ai-adventure create river-crossing --thinking
```

[Module reference](thinking/MODULE.md) · [Plan the illustrations](thinking/ILLUSTRATIONS.md) · [Design a puzzle with a set solution](thinking/CLASSIC.md) · [Write an open-ended RPG](thinking/RPG.md)

When you create or revise art, [keep a prompt history](thinking/ILLUSTRATIONS.md#keep-a-prompt-history) beside the adventure. Ask a fresh reviewer to [describe the finished illustrations](thinking/ILLUSTRATIONS.md#describe-the-finished-illustrations) before your assistant updates the Game Master’s picture list.

## Playtest your own adventure

Ask your assistant to open the new folder, read `AGENTS.md` and help you change the sample. If you used a prompt above, your assistant can run each `ai-adventure` command below with `npx -y ai-adventure` in place of `ai-adventure`. Here’s a brief for the Thinking starter.

> Help me make a Thinking adventure on a foggy pier. Let me try one playable scene before we expand it. Ask how hard the puzzle should be. Plan the opening picture and what changes when the ferry arrives. Follow the generated AGENTS.md and be my Game Master without an API key.

To install the toolkit globally and create a starter yourself, run these commands in a terminal. Choose a new folder name. For Classic, replace `--thinking` with `--classic`.

```sh
npm install --global ai-adventure
ai-adventure create river-crossing --thinking
cd river-crossing
ai-adventure check
ai-adventure test
```

You can also install a [GitHub release](https://github.com/twiddlingbits/ai-adventure/releases) by passing its `.tgz` URL to `npm install --global`.

Thinking starts with *The Waiting Boat*. Classic starts with a small playable example. [Choose a Game Master and play](PLAY.md) before replacing the sample with your own story.

**One file is enough to play.** Classic needs `adventure.json`. Thinking needs `module.md`. The toolkit uses your folder name to set the story ID once. Keep that ID even if you rename the folder or change the title. When you’re ready to [submit to Take a Lantern](PUBLISH.md#submit-to-take-a-lantern), add a `listing.json` for the catalog.

## Test your adventure

[Playtesting your adventure](PLAYTEST.md) shows how to try unexpected moves, check the pictures and collect private feedback from the Thinking Game Master.

For Thinking, add `--playtest` to either play command to keep a [private history](PLAYTEST.md#read-the-playtest-history) in `.ai-adventure/playtests/`. Ask your assistant to compare the latest runs and always report the GM’s ideas separately from what it observed, including any gaps in feedback.

Keep a `tests/` folder beside your story file. Write down a solution, a failed approach and a way to recover. Run `ai-adventure check` and `ai-adventure test` in the adventure folder. Classic replays authored cases. For Thinking, play through the scenarios separately and compare the results with your notes.

[Play and test your adventure](PLAY.md) covers both Game Master options. [Publishing your adventure](PUBLISH.md) compares local play, Take a Lantern, your own website, Electron and mobile apps. [Working on the engine itself?](PLAY.md#in-an-engine-checkout) Use the repository commands there.

## For your AI assistant

Start in the adventure folder. Read its `AGENTS.md`, then run `ai-adventure guide --classic` for `adventure.json` or `ai-adventure guide --thinking` for `module.md`. Read the file at the printed path and follow its relative links. Preserve the author’s work. Agree on the first playable change, check it and report what you actually tried. Keep solutions out of the player’s opening and test answers out of the Game Master’s instructions.
