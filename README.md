# AI Adventure

**AI Adventure** is an open-source toolkit for creating text adventures and RPGs with optional illustrations, video and audio, run by an AI Game Master.

Use a desktop AI assistant to put your designs into a working game. You can write every word and design every puzzle yourself, or ask your assistant to brainstorm with you and playtest the result. With the right tools, it can also create illustrations, video, voices and sound effects under your direction.

The [npm package](toolkit/README.md) includes both engines, browser players, a game server, command-line tools and author guides. Run games locally, integrate them into your own app or website, or submit them for free publication on [Take a Lantern](https://www.takealantern.com/). Explore the [Adventure Catalog of Games](https://github.com/twiddlingbits/ai-adventure-catalog).

| Engine | What you write | Who decides what happens |
| --- | --- | --- |
| [Classic](authoring/classic/README.md) | Rooms, objects and rules in `adventure.json` | The AI acts as a sophisticated natural-language parser, translating the player’s words into one or more calls to the Classic engine. Your rules determine which actions are allowed and whether each succeeds. |
| [Thinking](authoring/thinking/README.md) | A plain-English adventure, much like a tabletop RPG module | The AI plays the Game Master, using your module to run the world, play the characters and judge each move. The harness gives it a private notebook, a note editor and a calculator. |

Both work as text adventures. Thinking also supports [illustrations and video](authoring/thinking/ILLUSTRATIONS.md), [narration](authoring/thinking/NARRATION.md), [music and sound effects](authoring/thinking/EFFECTS.md).

## Play a sample with one prompt

[Play in a browser](https://www.takealantern.com/) or make a game you can edit. Open an empty folder in a desktop AI assistant with terminal access and [Node.js 24 or newer](https://nodejs.org/). Ask it to do this.

> Install ai-adventure from npm, create a Thinking starter in river-crossing, then follow its AGENTS.md to run The Waiting Boat and be my Game Master.

Your assistant can run the game without a separate API key. Edit `module.md` and restart to try your changes.

[Run the commands yourself](toolkit/README.md#setup-instructions-for-the-desktop-ai-assistant) · [Write an adventure](authoring/README.md) · [Playtest it](authoring/PLAYTEST.md) · [Share it](authoring/PUBLISH.md)

## What’s in this repository?

| Area | Where to look |
| --- | --- |
| How a move works | [Classic rules](engine/classic/), [Thinking sessions](engine/thinking/) and the [game server](game-server/) that connects them to a model and storage |
| What players see | The [browser players](player/) and [how to use them in your app](toolkit/APPS.md) |
| What authors use | The [command-line toolkit](toolkit/README.md), [author guides](authoring/README.md) and [test games](examples/README.md) |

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

Open a pull request for changes to the engines, players, toolkit, guides or examples. The [development workflow](docs/development.md) covers review and testing. Each [version on npm](https://www.npmjs.com/package/ai-adventure?activeTab=versions) has a matching [GitHub Release](https://github.com/twiddlingbits/ai-adventure/releases). Take a Lantern builds its author pages from the guides in the released package.

[MIT license](LICENSE)
