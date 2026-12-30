# AI Adventure Kit

**AI Adventure Kit** is an open-source toolkit for creating text adventures and RPGs with optional illustrations, video and audio, run by an AI Game Master.

Use a desktop AI assistant to put your designs into a working game. You can write every word and design every puzzle yourself, or ask your assistant to brainstorm with you and playtest the result. With the right tools, it can also create illustrations, video, voices and sound effects under your direction.

The [npm package](toolkit/README.md) includes the Thinking engine, a browser player, a game server, command-line tools and author guides. Run games locally, integrate them into your own app or website, or submit them for free publication on [Take a Lantern](https://www.takealantern.com/). Explore the [Adventure Catalog of Games](https://github.com/twiddlingbits/take-a-lantern-catalog).

With [Thinking](authoring/thinking/README.md), you write a plain-English adventure in `module.md`, much like a tabletop RPG module. The AI Game Master uses it to run the world, play the characters and judge each move. A private notebook records the consequences of the player’s choices.

You can [design puzzles with set solutions](authoring/thinking/CLASSIC.md) or [let the Game Master improvise](authoring/thinking/RPG.md). Start with text and add [illustrations and video](authoring/thinking/ILLUSTRATIONS.md), [narration](authoring/thinking/NARRATION.md) or [music and sound effects](authoring/thinking/EFFECTS.md).

**Moving from `ai-adventure`?** For Thinking games, [switch to `ai-adventure-kit`](toolkit/UPGRADING.md) and use the `aak` command. For Classic games, see [Classic Adventure Kit](https://github.com/twiddlingbits/classic-adventure-kit). Older Classic stories and saves need a separate migration.

## Play a sample with one prompt

[Play in a browser](https://www.takealantern.com/) or make a game you can edit. Open an empty folder in a desktop AI assistant with terminal access and [Node.js 24 or newer](https://nodejs.org/). Ask it to do this.

> Install ai-adventure-kit from npm, create a Thinking starter in river-crossing, then follow its AGENTS.md to run The Waiting Boat and be my Game Master.

Your assistant can run the game without a separate API key. Edit `module.md` and restart to try your changes.

[Run the commands yourself](toolkit/README.md#setup-instructions-for-the-desktop-ai-assistant) · [Write an adventure](authoring/README.md) · [Playtest it](authoring/PLAYTEST.md) · [Share it](authoring/PUBLISH.md)

## What’s in this repository?

| Area | Where to look |
| --- | --- |
| How a move works | [Thinking sessions](engine/thinking/) and the [game server](game-server/) that connects them to a model and storage |
| What players see | The [browser player](player/) and [how to use it in your app](toolkit/APPS.md) |
| What authors use | The [command-line toolkit](toolkit/README.md), [author guides](authoring/README.md) and [test games](examples/README.md) |

## Build and play locally

To work on the engine, read [AGENTS.md](AGENTS.md) and [the architecture](docs/architecture/README.md). With Node.js 24 or newer, install dependencies and run the offline checks in your clone.

```sh
npm ci
npm test
```

To play *The Bell in the Fog* or *The Night Post*, [configure the local development server](docs/local-development.md#build-and-play-locally) and run `npm run dev`. It uses paid OpenAI calls. For assistant play, [use the toolkit](toolkit/README.md#setup-instructions-for-the-desktop-ai-assistant).

## Test with the published games

Use a compatible [catalog](https://github.com/twiddlingbits/take-a-lantern-catalog) checkout beside this repo and run `npm run test:all`. For unreleased formats, [select the matching preview revision](docs/local-development.md#test-with-the-published-games) first. Test games stay here in `examples/`.

## Contributing and releases

Open a pull request for changes to the engine, player, toolkit, guides or examples. The [development workflow](docs/development.md) covers review and testing. Each [version on npm](https://www.npmjs.com/package/ai-adventure-kit?activeTab=versions) has a matching [GitHub Release](https://github.com/twiddlingbits/ai-adventure-kit/releases). Take a Lantern builds its author pages from the guides in the released package.

[MIT license](LICENSE)
