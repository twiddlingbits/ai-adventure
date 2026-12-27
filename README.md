# AI Adventure

The guard won’t open the gate. You offer to finish his shift so he can get home before dark. Does he hand you the key?

**AI Adventure** is the open-source toolkit behind [Take a Lantern](https://www.takealantern.com/). Players say what they want to try in their own words. As the author, you decide how much of the answer to write in advance.

| Engine | What you write | Who decides what happens |
| --- | --- | --- |
| [Classic](authoring/classic/README.md) | Rooms, objects and rules in `adventure.json` | The AI interprets the request. The engine checks your rules. If the gate requires a key, the player still needs one. |
| [Thinking](authoring/thinking/README.md) | An adventure module in plain English in `module.md` | The AI Game Master plays the guard, weighs the offer against your story and remembers the deal. |

Both work as text adventures. Thinking also supports [illustrations and video](authoring/thinking/ILLUSTRATIONS.md), [narration](authoring/thinking/NARRATION.md), [music and sound effects](authoring/thinking/EFFECTS.md).

## Play a sample with one prompt

[Play in a browser](https://www.takealantern.com/) or make a game you can edit. Open an empty folder in a desktop AI assistant with terminal access and [Node.js 24 or newer](https://nodejs.org/). Ask it to do this.

> Install ai-adventure from npm, create a Thinking starter in river-crossing, then follow its AGENTS.md to run The Waiting Boat and be my Game Master.

Your assistant can run the game without a separate API key. Try to signal the ferryman. Then lower the bell rope in `module.md`, restart and see what happens.

[Run the commands yourself](toolkit/README.md#setup-instructions-for-the-desktop-ai-assistant) · [Write an adventure](authoring/README.md) · [Playtest it](authoring/PLAYTEST.md) · [Share it](authoring/PUBLISH.md)

## What’s in this repository?

This repository builds the [npm package](https://www.npmjs.com/package/ai-adventure). Start with the part you want to change.

| Area | Where to look |
| --- | --- |
| How a move works | [Classic rules](engine/classic/), [Thinking sessions](engine/thinking/) and the [game server](game-server/) that connects them to a model and storage |
| What players see | The [browser players](player/) and [how to use them in your app](toolkit/APPS.md) |
| What authors use | The [command-line toolkit](toolkit/README.md), [author guides](authoring/README.md) and [test games](examples/README.md) |
| Published adventures | The separate [community catalog](https://github.com/twiddlingbits/ai-adventure-catalog) includes two editions of *Colossal Cave Adventure* and accepts submissions. Its sources contain spoilers. |

## Build and play locally

To work on the engine, read [AGENTS.md](AGENTS.md) and [the architecture](docs/architecture/README.md). Run these commands in your clone.

```sh
npm ci
npm run dev
```

Open the printed address and press Enter to step through *The Last Tram*. This offline demo replays six moves without a key. For free-form play, checks and debugging, see [running the engine locally](docs/local-development.md).

## Test with the published games

Use a compatible [catalog](https://github.com/twiddlingbits/ai-adventure-catalog) checkout beside this repo and run `npm run test:all`. For unreleased formats, [select the matching preview revision](docs/local-development.md#test-with-the-published-games) first. Test games stay here in `examples/`.

## Contributing and releases

Open a pull request for changes to the engines, players, toolkit, guides or examples. The [development workflow](docs/development.md) covers review and testing. Each [npm release](https://www.npmjs.com/package/ai-adventure) has a matching [GitHub Release](https://github.com/twiddlingbits/ai-adventure/releases). Take a Lantern builds its author pages from the guides in the released package.

[MIT license](LICENSE)
