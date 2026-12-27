# Run AI Adventure from a checkout

For an author working in a story folder, use the [installed toolkit](../toolkit/README.md). These instructions cover the engine repository. Start with [project instructions](../AGENTS.md).

## Build and play locally

Install Node.js 24 or newer and run `npm ci` in this repository. The engine, its test games and the authoring tools work on their own.

### Offline test mode · No API key required

```sh
npm run dev
```

`npm run dev` starts the local development server in test mode. Open the address printed in your terminal (normally `http://127.0.0.1:5173/`) and start *The Last Tram*. Press **Enter** or click **Send** to advance through six scripted moves.

The Classic engine applies the adventure’s rules. The [walkthrough](../examples/classic/the-last-tram/tests/demo.case.json) supplies the player’s commands, engine calls and replies. The command box is read-only. This mode only runs *The Last Tram* and doesn’t accept an adventure path.

To test your own Classic adventure offline, pass its source folder to the test runner. For example, this checks the same six moves and their expected results without starting a server.

```sh
npm run test:adventure -- examples/classic/the-last-tram
```

The runner checks every `tests/*.case.json` in that folder. It can tell you whether the engine accepted the fare. You need live play to find out whether the model understood “Pay with the token.”

### Full development server with OpenAI

The repository’s multi-adventure server reads `game-server/.env`. The standalone toolkit reads the individual adventure’s `.env`. To use OpenAI with the full server, add this line to `game-server/.env`, replacing the placeholder with your own API key.

```dotenv
OPENAI_API_KEY=your_openai_api_key_here
```

Git ignores this file. Keep it private. OpenAI bills your account for local play.

Start the local server with both engines.

```sh
npm run dev:adventures
```

Open the address printed in your terminal (normally `http://127.0.0.1:5203/`) and choose an adventure from the menu. See the [Classic](../scripts/classic/README.md) and [Thinking](../scripts/thinking/README.md) setup guides for costs and limits.

### Build and test adventures

Run `npm run build:adventure` to validate the local menu and build its games in `dist/adventures/`. To build a single adventure, pass its source folder after `--`. For example, this builds *The Bell in the Fog*.

```sh
npm run build:adventure -- examples/thinking/bell-in-the-fog
```

Edit the source files and rebuild after changes.

Run `npm run check` and `npm test` to check the code, build the local player and run the offline tests. Run `npm run docs:check` to check the author guides. See the [architecture](architecture/), [design decisions](decisions/) and [build plans](build-plans/). Some examples contain puzzle solutions.

### Test with the published games

Choose a [catalog](https://github.com/twiddlingbits/ai-adventure-catalog) revision that matches your engine. For example, an engine that requires YAML headers in Thinking modules cannot run an older catalog whose modules start with a heading. For the usual case where the two default branches are compatible, run these commands in the engine checkout.

```sh
git clone https://github.com/twiddlingbits/ai-adventure-catalog.git ../ai-adventure-catalog
npm run test:all
```

For an unreleased format, use a separate checkout of the matching catalog revision. Set `AI_ADVENTURE_CATALOG` to that directory before running either test command or starting the local menu. If you have only the engine, leave the variable unset and use `npm test` without a sibling catalog.

`npm test` includes the catalog when present. `npm run test:all` requires it. Both commands read your local checkout without fetching or changing it. The website is a separate project.

See [Classic development tools](classic-development.md) for tracing rules, debugging cases and inspecting clues.
