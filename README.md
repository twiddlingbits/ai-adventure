# AI Adventure Kit

**AI Adventure Kit** is an open-source toolkit for creating text adventures and RPGs with optional illustrations, video and audio, run by an AI Game Master.

You write a [plain-English adventure](authoring/FIRST-GAME.md) in `module.aak.md`, much like a tabletop RPG module. Players describe what they want to try in their own words. The AI Game Master uses your module to describe the world, play the characters and decide what happens on each turn. The harness gives the Game Master tools to run your game, including a private notebook to track changes and a calculator to work out results.

You decide how much design help you want from a desktop AI assistant. You can make every creative decision yourself and use the assistant like a modern compiler. It assembles your files, connects scenes to your artwork and recordings, and checks that the game runs. If you want help designing the game, ask it to suggest puzzles, develop characters or playtest your ideas.

The [npm package](https://www.npmjs.com/package/ai-adventure-kit) includes the Thinking engine, terminal and browser players, a game server, command-line tools, a sample adventure and author guides. Run games locally, build them into your own app or website, or explore the [UAI Adventure Catalog](https://github.com/twiddlingbits/universal-adventure-catalog).

You can also [publish a lightweight ANSI terminal game on npm](authoring/PUBLISH.md#publish-a-terminal-game-on-npm). Players launch it from a modern shell with one `npx` command and use their coding assistant as the AI Game Master.

To design a classic-style text adventure with rules written in either TypeScript or JSON, try our sister project, [Classic Adventure Kit](https://github.com/twiddlingbits/classic-adventure-kit).

## Play a sample with one prompt

[Play AI games hosted on Take a Lantern](https://www.takealantern.com/) or try [*The Last Ferry*](authoring/RPG.md#a-complete-module), the adventure included with AI Adventure Kit. The last ferry is pulling away. Can you get the captain’s attention? Will you stop to help a postman save his letters?

The guides use this same adventure throughout. To play and edit your own copy, open an empty folder in a desktop AI assistant with terminal access and [Node.js 24 or newer](https://nodejs.org/). Give it this prompt.

> Run npx -y ai-adventure-kit create the-last-ferry. Follow AGENTS.md in the new folder. Run npx aak serve, open the game in my browser and be my Game Master.

Your assistant uses its existing session. No separate API key is needed. Keep the assistant running while you play.

After you play, open `the-last-ferry/tests/rehearsal.md` for a checklist of things to test. For example, catch the ferry twice. Help the postman the first time and leave him to manage on his own the second time. Does the ending change?

[Write an adventure](authoring/README.md) · [Review a playtest](authoring/PLAYTEST.md) · [Share your game](authoring/PUBLISH.md)

## Create a game from the terminal

Use Node.js 24 or newer. Choose a new folder name if `the-last-ferry` already exists. If your assistant created the game, open that folder and skip the first two commands.

```sh
npx -y ai-adventure-kit create the-last-ferry
cd the-last-ferry
npx aak play
```

The new folder contains your editable game, tests, instructions for your assistant and a local installation of AI Adventure Kit. The project keeps the version that created it.

**`npx aak play` starts the game in your terminal.** For a browser preview, run `npx aak serve` instead and open the address it prints. Press Ctrl+C to stop either player.

**Keep your assistant connected.** Ask it to follow `AGENTS.md` and be your Game Master. It needs a second terminal in this folder to answer the opening and each move.

**Prefer the OpenAI API?** Put `OPENAI_API_KEY` in a private `.env` beside the story and run `npx aak play --openai` or `npx aak serve --openai`. The opening and moves send story context to OpenAI and incur charges. Keep keys out of Git and chat. [Choose a player and Game Master](authoring/PLAY.md).

## Command reference

Run these commands inside your game folder.

| Command | What it does |
| --- | --- |
| `npx aak play` | Play in a scrolling terminal. |
| `npx aak play --ansi` | Keep the current scene above the story in a full-screen terminal. |
| `npx aak serve` | Start a local browser preview. |
| `npx aak check` | Validate the module and its media references. |
| `npx aak test` | Run the file checks and remind you to rehearse the scenarios in `tests/`. |
| `npx aak guide` | Print the path to the installed authoring guide. |
| `npx aak --help` | List commands and options. |
| `npx aak --version` | Show the installed version of AI Adventure Kit. |

In a new project, `npm start` runs the terminal player and `npm run serve` starts the browser preview. You can also use `npm run check` and `npm test`.

## Write your own adventure

Change one fact in `module.aak.md` and restart the game. Does the captain respond differently? Learn how to [write a scene for the Game Master](authoring/FIRST-GAME.md) and [design a puzzle the Game Master can judge](authoring/PUZZLES.md). To add artwork, start by [illustrating the opening](authoring/ILLUSTRATIONS.md).

More Thinking guides · [Video](authoring/ILLUSTRATIONS.md#make-a-video-with-the-toolkit) · [Recorded narration](authoring/NARRATION.md) · [Live voices](authoring/VOICES.md) · [Sound effects and music](authoring/EFFECTS.md)

Play through your scenarios yourself or ask another player. Add `--playtest` to `play` or `serve` for [private GM feedback](authoring/PLAYTEST.md). Keep `.ai-adventure/` private.

## Publish your adventure

To submit your adventure for free publication on [Take a Lantern](https://www.takealantern.com/), open a pull request in the [UAI Adventure Catalog](https://github.com/twiddlingbits/universal-adventure-catalog#submit-an-adventure). Submissions are public, including solutions. You can also [host your own game](authoring/PUBLISH.md), package a desktop app with Electron or connect a mobile client to a hosted server.

## Use the toolkit in an existing project

Run `npm install ai-adventure-kit`. Your project instructions stay untouched. You can add this to your project’s `AGENTS.md`, adjusting the path for a shared installation.

> For AI Adventure Kit, read `node_modules/ai-adventure-kit/AGENTS.md` and the story’s own instructions. Use `npx aak` to run the installed CLI.

Run `npx aak guide` to find the local authoring guide. In a development build, read the matching files under `authoring/` and `package/` in the installation. Web links follow the published release.

## Use the package in an app

For a native Thinking player, import `createSession` from `ai-adventure-kit/engine` and `formatReply` from `ai-adventure-kit/helpers`. A host using the Universal Adventure Interface (UAI) imports the named `engine` from `ai-adventure-kit/engine` and supplies a language service. The [app integration guide](package/APPS.md) covers both session APIs, browser templates, storage and Electron.

[Upgrading an existing game?](package/UPGRADING.md) Rename `module.md` to `module.aak.md` once. The kit reads only the new filename.

## Contribute to AI Adventure Kit

Use the [checkout guide](docs/local-development.md) to build and test the engine, player and examples. Read the [architecture](docs/architecture/README.md) and [development workflow](docs/development.md) before submitting a change.

[Source and issues](https://github.com/twiddlingbits/ai-adventure-kit) · [GitHub Releases](https://github.com/twiddlingbits/ai-adventure-kit/releases) · [npm versions](https://www.npmjs.com/package/ai-adventure-kit?activeTab=versions) · [MIT license](LICENSE)
