# AI Adventure

**AI Adventure** is an open-source toolkit for writing, testing and running text adventures with an AI Game Master. It includes two engines.

- **Classic** uses AI to interpret the player’s commands. The engine runs the rules you write in JSON to decide what happens.
- **Thinking** lets the AI Game Master decide what happens based on an adventure module you write in plain English. You can keep the game text-only or add illustrations, video and audio, including narration, sound effects and music.

The npm package includes a browser player, a game server, starter adventures, command-line tools and author guides. Use it to play locally, build your own app or write a game for [Take a Lantern](https://www.takealantern.com/).

[Author guides](https://www.takealantern.com/authoring/index.html) · [Source and issues](https://github.com/twiddlingbits/ai-adventure) · [Adventure catalog](https://github.com/twiddlingbits/ai-adventure-catalog)

## Play a sample with one prompt

Open an empty folder in a desktop AI assistant that can edit files and run terminal commands. With [Node.js 24 or newer](https://nodejs.org/) installed, ask it to do this.

> Install ai-adventure from npm, create a Thinking starter in river-crossing, then follow its AGENTS.md to run The Waiting Boat and be my Game Master.

Your assistant uses its existing session. No separate API key is needed. Keep the assistant running while you play.

## Setup instructions for the desktop AI assistant

Use a fresh folder name if `river-crossing` already exists. If you already installed the CLI globally, skip the install. For a project dependency, [use the local CLI](#use-the-toolkit-in-an-existing-project). Stop if a command fails.

```sh
npm install --global ai-adventure
ai-adventure create river-crossing --thinking
cd river-crossing
ai-adventure check
ai-adventure test
ai-adventure play --assistant
```

Read the generated `AGENTS.md`. Leave the preview running and open its local URL. In a second terminal in the same folder, start `ai-adventure gm next --wait` immediately. Answer with `ai-adventure gm reply` and repeat until the player stops. Answer the opening before waiting for a move. Keep private notes and solutions out of chat. Ctrl+C ends the temporary game.

**Prefer the OpenAI API?** Put `OPENAI_API_KEY` in a private `.env` beside the story and run `ai-adventure play --openai` instead. The opening and moves send story context to OpenAI and incur charges. Keep keys out of Git and chat. [Compare both ways to play](../authoring/PLAY.md).

## Write your own adventure

| Engine | How it runs your adventure |
| --- | --- |
| [Thinking](../authoring/thinking/README.md) | The AI Game Master reads your plain-English `module.md` and decides what happens on each turn. AI Adventure provides a harness that gives the Game Master a private notebook, a note editor and a calculator. |
| [Classic](../authoring/classic/README.md) | The AI interprets the player’s words. The engine runs a rule interpreter that applies the JSON rules in `adventure.json` and updates the game state. |

Edit the starter’s `module.md` and restart to try your changes. For a Classic starter, run `ai-adventure create lost-kite --classic` from the parent folder.

Start with text. For Thinking, [illustrate the opening](../authoring/thinking/ILLUSTRATIONS.md) or add [video](../authoring/thinking/ILLUSTRATIONS.md#make-a-video-with-the-toolkit), [recorded narration](../authoring/thinking/NARRATION.md), [live voices](../authoring/thinking/VOICES.md) or [sound effects and music](../authoring/thinking/EFFECTS.md). Each is optional.

After edits, run `ai-adventure check` and `ai-adventure test`, then play through the story. Keep scenarios in `tests/`. Add `--playtest` to a Thinking play command for [private GM feedback](../authoring/PLAYTEST.md). Keep `.ai-adventure/` private.

## Publish your adventure

[Submit to Take a Lantern](https://github.com/twiddlingbits/ai-adventure-catalog#submit-an-adventure) so people can play without a key. Submissions are public, including solutions. You can also [host your own game](../authoring/PUBLISH.md), package a desktop app with Electron or connect a mobile client to a hosted server.

## Use the toolkit in an existing project

Run `npm install ai-adventure`. Your project instructions stay untouched. You can add this to your project’s `AGENTS.md`, adjusting the path for a shared installation.

> For AI Adventure, read `node_modules/ai-adventure/AGENTS.md` and the story’s own instructions. Use `npm exec --offline -- ai-adventure` to run the installed CLI.

Run `npm exec --offline -- ai-adventure guide --thinking` or substitute `--classic`. With a global install, use `ai-adventure guide --thinking` directly. In a development build, read the matching files under `authoring/` and `toolkit/` in the installation. Web links follow the published release.

## Use the package in an app

The [app integration guide](APPS.md) covers imports, browser templates, game handlers, storage and Electron. [Upgrade an existing game](UPGRADING.md) for changes to the package name, story files and media.

[GitHub Releases](https://github.com/twiddlingbits/ai-adventure/releases) · [npm versions](https://www.npmjs.com/package/ai-adventure?activeTab=versions)
