# AI Adventure

AI Adventure is an open-source toolkit with two game engines for writing and running text adventures and illustrated RPGs. Work with a desktop AI assistant to design the world, write puzzles and test your story. Players describe what they want to try in their own words, and an AI Game Master narrates what happens next.

Play your game locally, publish it on your own website or [submit it for publication](https://github.com/twiddlingbits/ai-adventure-catalog#submit-an-adventure) on [Take a Lantern](https://www.takealantern.com/). You can also [package it as a desktop app with Electron](toolkit/README.md#use-the-package-in-an-app) or build a mobile app that connects to your hosted game server.

## Play a sample with one prompt

Open a folder in a desktop AI assistant that can edit files and run terminal commands. With [Node.js 24 or newer](https://nodejs.org/) installed, paste this prompt.

```text
Use this guide to run The Waiting Boat locally and be my Game Master.
https://raw.githubusercontent.com/twiddlingbits/ai-adventure/main/toolkit/README.md
```

**The Waiting Boat** is one of the sample adventures included in the npm package for playtesting. The last boat is leaving, and the bell rope hangs just out of reach. How will you signal the ferryman?

[Play in your browser](https://www.takealantern.com/) · [Write your own adventure](authoring/README.md) · [Use the toolkit in an existing project](toolkit/README.md#use-the-toolkit-in-an-existing-project) · [Develop the engine](AGENTS.md)

## What’s in this repository?

- The [Classic](engine/classic/) and [Thinking](engine/thinking/) adventure engines.
- The [game server](game-server/) connects the engines to an AI model and saves each player’s progress. The [player](player/) displays the story and sends moves.
- The [toolkit](toolkit/README.md) creates, checks, builds and runs adventures. It includes the [authoring guides](authoring/README.md).
- [Example games](examples/README.md) exercise the engines. The [catalog](https://github.com/twiddlingbits/ai-adventure-catalog) holds the published games, including the original and 350-point editions of *Colossal Cave Adventure*, each rewritten from Fortran as a single Classic JSON file.

The [Take a Lantern website](https://github.com/twiddlingbits/take-a-lantern) uses a published npm release and a reviewed catalog revision. It turns the Markdown guides from that release into web pages.

## How AI Adventure works

### Classic

The Classic rules engine is a modern cousin of the [Micro Adventure Language](https://github.com/twiddlingbits/anthonys-early-code/tree/main/TRS-80/micro-adventure-language) I wrote in high school.

The author describes the rooms, objects and rules in a single [JSON file](authoring/classic/templates/starter.json). The AI translates what you type in English into one or more calls to the Classic engine. Say you type “Pick up the brass key, unlock the gate and go through.” The engine handles each action in order, applying the rules the author coded into the JSON file. If the key doesn’t fit, you’re still on the same side of the gate. Classic adventures are text only.

### Thinking

The author writes an [adventure module](https://github.com/twiddlingbits/ai-adventure-catalog/blob/main/thinking/telling-the-bees/module.md) in plain English, much like one you’d prepare for a tabletop RPG. It describes the world, the places you can explore, the characters and the puzzles.

The AI model is the Game Master. At the start of a new game it reads the module, introduces the story in the author’s voice and shows the player where they are, what they carry and where they can go. On each turn it reads the module and a private notebook it keeps in plain text. You tell it what you do. It plays the characters, decides what happens and makes notes for the next turn.

What if you try to talk the guard into letting you through? The author might write, “The guard never opens the gate. The player must find the brass key.” Or the module might say, “The guard is desperate to get home before dark.” In that version, the Game Master can decide whether your offer to finish the guard’s shift is convincing.

Thinking adventures can be text only or illustrated. In an illustrated adventure, you can click on an object for a closer look, click an exit to travel or drag an item from your pack onto something you’d like to use it on.

## Authoring docs

Start with [the authoring guide](authoring/README.md). When you’re ready to share, see [Publishing your adventure](authoring/PUBLISH.md). For Classic, see the [JSON reference](authoring/classic/FORMAT.md) and [starter game](authoring/classic/templates/starter.json). For Thinking, [plan illustrations and reverse views](authoring/thinking/ILLUSTRATIONS.md) and choose between [puzzles with specific solutions](authoring/thinking/CLASSIC.md) and [an open-ended RPG](authoring/thinking/RPG.md).

## How to create your own adventure

I used Codex to build AI Adventure, the sample adventures and the *Take a Lantern* website. Any coding assistant that can read and write files on your computer will work. I recommend Codex because it writes well and makes great illustrations. I used its artwork in several adventures.

Point your assistant at this repository and try a prompt like this.

> Help me write a ten-minute mystery in a lighthouse. The light has gone out, the keeper is missing and a ship is approaching the rocks. Read the authoring guide, help me choose an engine and ask me how hard I want the puzzles to be. Then build the first scene and show me how to play it.

## Playtest your own adventure

Install Node.js 24 or newer. Run these commands in a terminal to install the toolkit and start a Thinking adventure. For Classic, replace `--thinking` with `--classic`.

```sh
npm install --global ai-adventure
ai-adventure create lighthouse --thinking
cd lighthouse
ai-adventure check
ai-adventure test
```

The toolkit is on [npm](https://www.npmjs.com/package/ai-adventure).

**Choose your Game Master.** Run one of these commands in the adventure folder, then open the address printed in the terminal.

| Game Master | Command | Setup |
| --- | --- | --- |
| Your coding assistant (default) | `ai-adventure play --assistant` | No API key. Leave the preview running. Ask your assistant to read the generated `AGENTS.md` and answer requests from a second terminal in this folder. |
| OpenAI API | `ai-adventure play --openai` | Create a private `.env` next to `adventure.json` or `module.md`. Put `OPENAI_API_KEY=your-key-here` on one line, replacing the placeholder yourself. OpenAI bills your API account. |

For assistant play, you can paste this into the coding tool you already use.

> Be my Game Master. Read AGENTS.md and run the Game Master loop in this folder. Keep answering requests until I stop.

The assistant needs terminal access and an active session. Its usual usage limits apply. The server cannot start a chat for you. With OpenAI, the server sends the moves and game context directly to the API. Each preview allows up to 100 API calls. A move can take several calls.

**Start the Game Master before you begin a Thinking game.** Each new game needs a request for the introduction and scene, even before you type a move. With OpenAI, this counts toward the limit and costs one call, plus one more if the Game Master needs to correct its answer. Resuming a saved game reuses the opening.

Both previews keep progress in memory until you stop the server with Ctrl+C. Keep `.env` and `.ai-adventure/` private. Published games use the host’s credentials. You can submit an adventure without a key.

## Submit an adventure

Open a pull request in the [community catalog](https://github.com/twiddlingbits/ai-adventure-catalog). Include the game’s source folder, art and tests, and add it to `catalog.json`. Leave out local instructions, keys, saves and builds. Submissions are public, including solutions. A maintainer reviews and playtests each story before release.

## For your AI

For a standalone draft, follow the generated `AGENTS.md` in the adventure folder. Run `ai-adventure guide --classic` or `ai-adventure guide --thinking` to find the installed documentation. The rest of this section is for developers working in a clone of this repository.

Read [AGENTS.md](AGENTS.md) and the guide for the chosen engine, [Classic](authoring/classic/README.md) or [Thinking](authoring/thinking/README.md). Create one [source folder](examples/README.md) in the engine’s test directory. Add the draft to the [local menu](examples/local-menu.json). Keep it out of the public catalog until the author approves it.

Put the adventure’s walkthroughs, sample moves and expected results in a `tests/` folder alongside `adventure.json` or `module.md`. Use the shared [authoring tools](authoring/README.md#test-your-adventure) to check your work. Include a solution, a failed attempt and a way to recover. Keep real player transcripts private.

### Ship your own app

Run `ai-adventure build` in your adventure folder. For a desktop game, package the resulting folder with your app. The [Electron example](tests/electron/README.md) uses `createLocalGame` inside Electron and stores progress in PGlite without opening a network port. For a web app, keep that folder on the server and use the same game handlers with a hosted store. See the [package API](toolkit/README.md#use-the-package-in-an-app).

### Build and play locally

Install Node.js 24 or newer and run `npm ci` in this repository. The engine, its test games and the authoring tools work on their own.

#### Offline test mode · No API key required

```sh
npm run dev
```

`npm run dev` starts the local development server in test mode. Open the address printed in your terminal (normally `http://127.0.0.1:5173/`) and start *The Last Tram*. Press **Enter** or click **Send** to advance through six scripted moves.

The Classic engine applies the adventure’s rules. The [walkthrough](examples/classic/the-last-tram/tests/demo.case.json) supplies the player’s commands, engine calls and replies. The command box is read-only. This mode only runs *The Last Tram* and doesn’t accept an adventure path.

To test your own Classic adventure offline, pass its source folder to the test runner. For example, this checks the same six moves and their expected results without starting a server.

```sh
npm run test:adventure -- examples/classic/the-last-tram
```

The runner checks every `tests/*.case.json` in that folder. It can tell you whether the engine accepted the fare. You need live play to find out whether the model understood “Pay with the token.”

#### Full development server with OpenAI

The repository’s multi-adventure server reads `game-server/.env`. The standalone toolkit above reads the individual adventure’s `.env`. To use OpenAI with the full server, add this line to `game-server/.env`, replacing the placeholder with your own API key.

```dotenv
OPENAI_API_KEY=your_openai_api_key_here
```

Git ignores this file. Keep it private. OpenAI bills your account for local play. The hosted *Take a Lantern* website uses a key stored in Turn Zero’s vault.

Start the local server with both engines.

```sh
npm run dev:adventures
```

Open the address printed in your terminal (normally `http://127.0.0.1:5203/`) and choose an adventure from the menu. See the [Classic](scripts/classic/README.md) and [Thinking](scripts/thinking/README.md) setup guides for costs and limits.

#### Build and test adventures

Run `npm run build:adventure` to validate the local menu and build its games in `dist/adventures/`. To build a single adventure, pass its source folder after `--`. For example, this builds *The Bell in the Fog*.

```sh
npm run build:adventure -- examples/thinking/bell-in-the-fog
```

Edit the source files and rebuild after changes.

Run `npm run check` and `npm test` to check the code, build the local player and run the offline tests. Run `npm run docs:check` to check the author guides. See the [architecture](docs/architecture/), [design decisions](docs/decisions/) and [build plans](docs/build-plans/). Some examples contain puzzle solutions.

#### Test with the published games

Clone the [catalog](https://github.com/twiddlingbits/ai-adventure-catalog) beside the engine to include the published games in the local menu and regression tests. Run these commands from the engine folder.

```sh
git clone https://github.com/twiddlingbits/ai-adventure-catalog.git ../ai-adventure-catalog
npm run test:all
```

`npm test` includes the catalog when present. `npm run test:all` requires it. If your catalog lives elsewhere, set `AI_ADVENTURE_CATALOG` to its directory. Both commands read your local checkout without fetching or changing it. The website is a separate project.

## Contributing and releases

Open a pull request for engine, toolkit, player or example changes. Merging updates the source. The [release checklist](docs/development.md#npm-releases) pairs a published npm version with a GitHub Release from the same commit and a tested website dependency update.

[MIT license](LICENSE)
