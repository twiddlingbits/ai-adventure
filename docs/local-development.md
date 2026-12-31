# Run AI Adventure Kit from a checkout

For an author working in a story folder, use the [installed toolkit](../README.md). These instructions cover the engine repository. Start with [project instructions](../AGENTS.md).

## Build and play locally

Install Node.js 24 or newer and run `npm ci` in this repository. The engine, its test games and the authoring tools work on their own.

### Offline checks

Run `npm test` to build the player and exercise the engine with simulated model replies. You can also check and build one adventure without a key. To try the game with a coding assistant, [run a standalone preview](../authoring/PLAY.md#choose-your-game-master) in the story folder.

### Development server with OpenAI

The repository’s multi-adventure server reads `game-server/.env`. The standalone toolkit reads the individual adventure’s `.env`. To use OpenAI with the full server, add this line to `game-server/.env`, replacing the placeholder with your own API key.

```dotenv
OPENAI_API_KEY=your_openai_api_key_here
```

Git ignores this file. Keep it private. OpenAI bills your account for local play.

Start the local server with either `npm run dev:thinking` or its shorter equivalent.

```sh
npm run dev
```

Open the address printed in your terminal (normally `http://127.0.0.1:5188/`) and choose an adventure from the menu. Start with *The Bell in the Fog* or *The Night Post*. See [browser and terminal play](../scripts/thinking/README.md) for costs and limits. Opening a new game uses a paid request.

### Build and test adventures

Run `npm run build:adventure` to validate the local menu and build its games in `dist/adventures/`. To build a single adventure, pass its source folder after `--`. For example, this builds *The Bell in the Fog*.

```sh
npm run build:adventure -- examples/thinking/bell-in-the-fog
```

Edit the source files and rebuild after changes.

Run `npm run check` and `npm test` to check the code, build the local player and run the offline tests. Run `npm run docs:check` to check the author guides. See the [architecture](architecture/), [design decisions](decisions/) and [build plans](build-plans/). Some examples contain puzzle solutions.

### Test with the published games

Choose a [catalog](https://github.com/twiddlingbits/take-a-lantern-catalog) revision that matches your engine. For example, an engine that requires YAML headers in Thinking modules cannot run an older catalog whose modules start with a heading. For the usual case where the two default branches are compatible, run these commands in the engine checkout.

```sh
git clone https://github.com/twiddlingbits/take-a-lantern-catalog.git ../take-a-lantern-catalog
npm run test:all
```

For an unreleased format, use a separate checkout of the matching catalog revision. Set `AI_ADVENTURE_CATALOG` to that directory before running either test command or starting the local menu. If you have only the engine, leave the variable unset and use `npm test` without a sibling catalog.

Use `npm run test:catalog` to run just the Thinking catalog suites. Use `npm run test:all` before a release to include the local games and the full engine suite. Both commands require a catalog checkout.

For every new Thinking game, maintainers add a sample scene in `tests/opening.json` beside the module before release. The offline checks open every listed game with its sample scene and simulate a move. Rehearse fictional outcomes separately with a Game Master.

`npm test` includes the catalog when present. All three commands read your local checkout without fetching or changing it. [Classic Adventure Kit](https://github.com/twiddlingbits/classic-adventure-kit#test-classic-adventure-kit) runs the same commands for the Classic games. The website is a separate project.
