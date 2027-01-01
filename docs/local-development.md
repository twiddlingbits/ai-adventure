# Run AI Adventure Kit from a checkout

For an author working in a story folder, use the [installed toolkit](../README.md). These instructions cover the engine repository. Start with [project instructions](../AGENTS.md).

## Build and play locally

Install Node.js 24 or newer and run `npm ci` in this repository. The engine, its test games and the authoring tools work on their own.

### Offline checks

Run `npm test` to build the player and exercise the engine with simulated model replies. To run one group, pass the name of its folder under `tests/`. For example, `npm test -- terminal` runs the terminal checks. You can also check and build one adventure without a key. To try the game with a coding assistant, [run a standalone preview](../authoring/PLAY.md#choose-your-game-master) in the story folder.

### Run the starter from a checkout

After `npm ci`, run these commands at the repository root to check *The Last Ferry* and build the CLI and browser preview.

```sh
npm run build:adventure -- templates/the-last-ferry
npm run toolkit:pack
```

Choose how to play the starter. Both commands use the local build and wait for your coding assistant to act as Game Master. Neither requires a model key.

| Host | Command |
| --- | --- |
| Terminal | `node dist/npm/cli/main.mjs play templates/the-last-ferry` |
| Browser | `node dist/npm/cli/main.mjs serve templates/the-last-ferry` |

Have the assistant follow [the Game Master instructions](../package/AUTHOR.md) in a second terminal. From `templates/the-last-ferry`, use `node ../../dist/npm/cli/main.mjs` in place of `npx aak`. Keep [the rehearsal](../templates/the-last-ferry/tests/rehearsal.md) separate from the Game Master prompt.

### Development server with OpenAI

The repository’s multi-adventure server reads `game-server/.env`. The standalone toolkit reads the individual adventure’s `.env`. To use OpenAI with the full server, add this line to `game-server/.env`, replacing the placeholder with your own API key.

```dotenv
OPENAI_API_KEY=your_openai_api_key_here
```

Git ignores this file. Keep it private. OpenAI bills your account for local play.

Use the development server for a menu of local games. Use `aak serve` in a single adventure folder to preview that game.

```sh
npm run dev
```

Open the address printed in your terminal (normally `http://127.0.0.1:5188/`) and choose an adventure from the menu. Start with *The Bell in the Fog* or *The Night Post*. See [browser and terminal play](../scripts/dev/README.md) for costs and limits. Opening a new game uses a paid request.

### Build and test adventures

Run `npm run build:adventure` to validate the local menu and build its games in `dist/adventures/`. To build a single adventure, pass its source folder after `--`. For example, this builds *The Bell in the Fog*.

```sh
npm run build:adventure -- examples/bell-in-the-fog
```

Edit the source files and rebuild after changes.

Run `npm run check` and `npm test` to check the code, build the local player and run the offline tests. Run `npm run docs:check` to check the author guides. See the [architecture](architecture/), [design decisions](decisions/) and [build plans](build-plans/). Some examples contain puzzle solutions.

### Test with the published games

Use the `lantern-games` publisher source checkout for game files and their tests. The [UAI Adventure Catalog](https://github.com/twiddlingbits/universal-adventure-catalog) provides discovery and submission guidance. The publisher’s root `package.json` maps each selector to a relative listing path in `uai.listings`. The local menu and tests use the Thinking editions. The distribution archive omits the tests.

Place `lantern-games` beside this checkout or point `AI_ADVENTURE_CATALOG` at the source directory before running tests or starting the local menu. For example, in PowerShell from a kit worktree, use the path to your own checkout.

```powershell
$env:AI_ADVENTURE_CATALOG = 'C:/lantern-games'
npm run test:all
```

Use `npm run test:catalog` to run just the Thinking catalog suites. Use `npm run test:all` before a release to include the local games and the full engine suite. Both commands require the publisher source. For engine-only checks, leave the variable unset and use `npm test` without the sibling checkout.

For every new Thinking game, maintainers add a sample scene in `tests/opening.json` beside the module before release. The offline checks open every listed game with its sample scene and simulate a move. Rehearse fictional outcomes separately with a Game Master.

`npm test` includes the publisher games when present. All three commands read your local checkout without fetching or changing it. [Classic Adventure Kit](https://github.com/twiddlingbits/classic-adventure-kit#test-classic-adventure-kit) runs the same commands for the Classic games. The website is a separate project.

### Rehearse the shared browser player locally

Use a reviewed local build of Universal Adventure Interface that includes the browser assets and the `/server`, `/web` and `/walk` exports. Install its archive in this development checkout. Leave the package manifest and lockfile unchanged. The rehearsal is opt-in. Plain `aak serve` continues to use the native preview.

```powershell
npm install --offline --ignore-scripts --no-save --package-lock=false --no-audit --no-fund ./path-to-local-uai.tgz
$env:AI_ADVENTURE_CATALOG = 'C:/lantern-games'
npm run test:uai
node tests/uai/dragon-preview.mjs
```

Open the printed loopback address. Choose **Begin**, **Listen**, **Climb** and **Undo**. This rehearsal uses the published game's media and scripted answers. It needs no keys. Stop the server with Ctrl+C.

For a game with your coding assistant, use `node cli/main.mjs serve templates/the-last-ferry --uai`. Keep the assistant running in the adventure folder for the usual `aak gm` exchange. Starting the server and opening its page make no Game Master request. Begin starts play. The optional `--openai` and `--voice` flags can incur charges. Use `--playtest` for private observations. See [what the offline checks cover](build-plans/uai-8/RESULTS.md).
