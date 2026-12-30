# AI Adventure Kit

**AI Adventure Kit** is an open-source toolkit for creating text adventures and RPGs with optional illustrations, video and audio, run by an AI Game Master.

You write a [plain-English adventure](authoring/thinking/README.md) in `module.md`, much like a tabletop RPG module. Players describe what they want to try in their own words. The AI Game Master uses your module to describe the world, play the characters and decide what happens on each turn. The harness gives the Game Master tools to run your game, including a private notebook to track changes and a calculator to work out results.

You decide how much design help you want from a desktop AI assistant. You can make every creative decision yourself and use the assistant like a modern compiler. It assembles your files, connects scenes to your artwork and recordings, and checks that the game runs. If you want help designing the game, ask it to suggest puzzles, develop characters or playtest your ideas.

The [npm package](https://www.npmjs.com/package/ai-adventure-kit) includes the Thinking engine, a browser player, a game server, command-line tools, a sample adventure and author guides. Run games locally, build them into your own app or website, or explore the [Take a Lantern Catalog](https://github.com/twiddlingbits/take-a-lantern-catalog).

To design a classic-style text adventure with rules written in either TypeScript or JSON, try our sister project, [Classic Adventure Kit](https://github.com/twiddlingbits/classic-adventure-kit).

## Play a sample with one prompt

[Play AI games hosted on Take a Lantern](https://www.takealantern.com/) or try [*The Last Ferry*](authoring/thinking/RPG.md#a-complete-module), the adventure included with the kit. The last ferry is pulling away. Can you get the captain’s attention? Will you stop to help a postman save his letters?

The guides use this same adventure throughout. To play and edit your own copy, open an empty folder in a desktop AI assistant with terminal access and [Node.js 24 or newer](https://nodejs.org/). Give it this prompt.

> Install ai-adventure-kit from npm. Create the included example, The Last Ferry, in a folder named the-last-ferry. Follow its AGENTS.md to run the game and be my Game Master.

Your assistant uses its existing session. No separate API key is needed. Keep the assistant running while you play.

After you play, open `the-last-ferry/tests/rehearsal.md` for a checklist of things to test. For example, catch the ferry twice. Help the postman the first time and leave him to manage on his own the second time. Does the ending change?

[Write an adventure](authoring/README.md) · [Review a playtest](authoring/PLAYTEST.md) · [Share your game](authoring/PUBLISH.md)

## Setup instructions for the desktop AI assistant

Use a fresh folder name if `the-last-ferry` already exists. For a project dependency, [use the local CLI](#use-the-toolkit-in-an-existing-project). Stop if a command fails.

```sh
npm install --global ai-adventure-kit
aak create the-last-ferry --thinking
cd the-last-ferry
aak check
aak test
aak play --assistant
```

Read the generated `AGENTS.md`. Leave the preview running and open its local URL. In a second terminal in the same folder, start `aak gm next --wait` immediately. Answer with `aak gm reply` and repeat until the player stops. Answer the opening before waiting for a move. Keep private notes and solutions out of chat. Ctrl+C ends the temporary game.

**Prefer the OpenAI API?** Put `OPENAI_API_KEY` in a private `.env` beside the story and run `aak play --openai` instead. The opening and moves send story context to OpenAI and incur charges. Keep keys out of Git and chat. [Compare both ways to play](authoring/PLAY.md).

## Write your own adventure

Change one fact in `the-last-ferry/module.md` and restart the preview. Does the captain respond differently? Learn how to [write a scene for the Game Master](authoring/thinking/README.md) and [design a puzzle the Game Master can judge](authoring/thinking/CLASSIC.md). To add artwork, start by [illustrating the opening](authoring/thinking/ILLUSTRATIONS.md).

More Thinking guides · [Video](authoring/thinking/ILLUSTRATIONS.md#make-a-video-with-the-toolkit) · [Recorded narration](authoring/thinking/NARRATION.md) · [Live voices](authoring/thinking/VOICES.md) · [Sound effects and music](authoring/thinking/EFFECTS.md)

Run `aak check` after editing. `aak test` runs the same file checks and adds a reminder to rehearse. Neither command plays through the scenarios in `tests/`. Try them yourself or ask another player. Add `--playtest` to either play command for [private GM feedback](authoring/PLAYTEST.md). Keep `.ai-adventure/` private.

## Publish your adventure

To submit your adventure for free publication on [Take a Lantern](https://www.takealantern.com/), open a pull request in the [Take a Lantern Catalog](https://github.com/twiddlingbits/take-a-lantern-catalog#submit-an-adventure). Submissions are public, including solutions. You can also [host your own game](authoring/PUBLISH.md), package a desktop app with Electron or connect a mobile client to a hosted server.

## Use the toolkit in an existing project

Run `npm install ai-adventure-kit`. Your project instructions stay untouched. You can add this to your project’s `AGENTS.md`, adjusting the path for a shared installation.

> For AI Adventure Kit, read `node_modules/ai-adventure-kit/AGENTS.md` and the story’s own instructions. Use `npm exec --offline -- aak` to run the installed CLI.

Run `npm exec --offline -- aak guide --thinking`. With a global install, use `aak guide --thinking` directly. In a development build, read the matching files under `authoring/` and `toolkit/` in the installation. Web links follow the published release.

## Use the package in an app

The [app integration guide](toolkit/APPS.md) covers imports, browser templates, game handlers, storage and Electron. [Upgrade an existing game](toolkit/UPGRADING.md) for changes to the package name, story files and media.

## Contribute to the kit

Use the [checkout guide](docs/local-development.md) to build and test the engine, player and examples. Read the [architecture](docs/architecture/README.md) and [development workflow](docs/development.md) before submitting a change.

[Source and issues](https://github.com/twiddlingbits/ai-adventure-kit) · [GitHub Releases](https://github.com/twiddlingbits/ai-adventure-kit/releases) · [npm versions](https://www.npmjs.com/package/ai-adventure-kit?activeTab=versions) · [MIT license](LICENSE)
