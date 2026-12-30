# AI Adventure Kit

**AI Adventure Kit** is an open-source toolkit for creating text adventures and RPGs with optional illustrations, video and audio, run by an AI Game Master.

With **Thinking**, you write an adventure in plain English, much like a traditional tabletop RPG module. The AI plays the Game Master, using your module as its guide to describe the world, play the characters and decide what happens. The AI Adventure Kit harness gives it a private notebook, a note editor and a calculator. It also handles saved games, undo, illustrations, video, narration, sound effects and background music.

Use a desktop AI assistant to put your designs into a working game. You can write every word and design every puzzle yourself, or ask your assistant to brainstorm with you and playtest the result. With the right tools, it can also create illustrations, video, voices and sound effects under your direction.

The npm package includes a browser player, a game server, a starter adventure, command-line tools and author guides. Run games locally, build your own app or website, or submit a game for free publication on [Take a Lantern](https://www.takealantern.com/).

[Author guides](https://www.takealantern.com/authoring/index.html) · [Source and issues](https://github.com/twiddlingbits/ai-adventure-kit) · [Adventure Catalog of Games](https://github.com/twiddlingbits/take-a-lantern-catalog)

**Moving from `ai-adventure`?** For Thinking games, [switch to `ai-adventure-kit`](UPGRADING.md) and use the `aak` command. For Classic games, see [Classic Adventure Kit](https://github.com/twiddlingbits/classic-adventure-kit). Older Classic stories and saves need a separate migration.

## Play a sample with one prompt

Open an empty folder in a desktop AI assistant that can edit files and run terminal commands. With [Node.js 24 or newer](https://nodejs.org/) installed, ask it to do this.

> Install ai-adventure-kit from npm, create a Thinking starter in river-crossing, then follow its AGENTS.md to run The Waiting Boat and be my Game Master.

Your assistant uses its existing session. No separate API key is needed. Keep the assistant running while you play.

## Setup instructions for the desktop AI assistant

Use a fresh folder name if `river-crossing` already exists. If you already installed the CLI globally, skip the install. For a project dependency, [use the local CLI](#use-the-toolkit-in-an-existing-project). Stop if a command fails.

```sh
npm install --global ai-adventure-kit
aak create river-crossing --thinking
cd river-crossing
aak check
aak test
aak play --assistant
```

Read the generated `AGENTS.md`. Leave the preview running and open its local URL. In a second terminal in the same folder, start `aak gm next --wait` immediately. Answer with `aak gm reply` and repeat until the player stops. Answer the opening before waiting for a move. Keep private notes and solutions out of chat. Ctrl+C ends the temporary game.

**Prefer the OpenAI API?** Put `OPENAI_API_KEY` in a private `.env` beside the story and run `aak play --openai` instead. The opening and moves send story context to OpenAI and incur charges. Keep keys out of Git and chat. [Compare both ways to play](../authoring/PLAY.md).

## Write your own adventure

Edit the [Thinking starter](../authoring/thinking/README.md) in `module.md` and restart the game to try your changes. You can [design a puzzle with a set solution](../authoring/thinking/CLASSIC.md) or [write an open-ended RPG](../authoring/thinking/RPG.md). To add artwork, start by [illustrating the opening](../authoring/thinking/ILLUSTRATIONS.md).

More Thinking guides · [Video](../authoring/thinking/ILLUSTRATIONS.md#make-a-video-with-the-toolkit) · [Recorded narration](../authoring/thinking/NARRATION.md) · [Live voices](../authoring/thinking/VOICES.md) · [Sound effects and music](../authoring/thinking/EFFECTS.md)

After edits, run `aak check` and `aak test`, then play through the story. Keep scenarios in `tests/`. Add `--playtest` to a Thinking play command for [private GM feedback](../authoring/PLAYTEST.md). Keep `.ai-adventure/` private.

## Publish your adventure

[Submit to Take a Lantern](https://github.com/twiddlingbits/take-a-lantern-catalog#submit-an-adventure) so people can play without a key. Submissions are public, including solutions. You can also [host your own game](../authoring/PUBLISH.md), package a desktop app with Electron or connect a mobile client to a hosted server.

## Use the toolkit in an existing project

Run `npm install ai-adventure-kit`. Your project instructions stay untouched. You can add this to your project’s `AGENTS.md`, adjusting the path for a shared installation.

> For AI Adventure Kit, read `node_modules/ai-adventure-kit/AGENTS.md` and the story’s own instructions. Use `npm exec --offline -- aak` to run the installed CLI.

Run `npm exec --offline -- aak guide --thinking`. With a global install, use `aak guide --thinking` directly. In a development build, read the matching files under `authoring/` and `toolkit/` in the installation. Web links follow the published release.

## Use the package in an app

The [app integration guide](APPS.md) covers imports, browser templates, game handlers, storage and Electron. [Upgrade an existing game](UPGRADING.md) for changes to the package name, story files and media.

[GitHub Releases](https://github.com/twiddlingbits/ai-adventure-kit/releases) · [npm versions](https://www.npmjs.com/package/ai-adventure-kit?activeTab=versions)
