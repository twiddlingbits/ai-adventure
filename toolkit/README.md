# AI Adventure

Build text adventures and illustrated RPGs that players can explore in their own words. Write a story in Markdown or define puzzles in JSON. An AI Game Master interprets what the player tries and narrates what happens next.

[Play in your browser](https://www.takealantern.com/) · [Browse adventure source files (spoilers)](https://github.com/twiddlingbits/ai-adventure-catalog) · [Read the authoring guides](https://github.com/twiddlingbits/ai-adventure/tree/main/authoring)

## Play your first adventure

The last boat is leaving. A bell hangs by the river, but the rope is just out of reach. What do you try?

Install [Node.js 24 or newer](https://nodejs.org/), then create a playable copy of **The Waiting Boat** in a new folder.

```sh
npm install --global @twiddlingbits/ai-adventure
ai-adventure create river-crossing --thinking
cd river-crossing
ai-adventure check
ai-adventure test
ai-adventure play --assistant
```

Leave the server running and open the address it prints. Open the same folder in your coding assistant and give it this prompt.

> Read AGENTS.md and run the Game Master loop in a second terminal. I’ll play in the browser.

Assistant mode uses your existing session and needs no separate API key. The assistant must keep running to answer each move. It reads requests with `ai-adventure gm next --wait` and responds with `ai-adventure gm reply`.

**Prefer the OpenAI API?** Stop the preview, put your own `OPENAI_API_KEY` in a private `.env` file beside the story and run `ai-adventure play --openai`. This sends moves and story context to OpenAI and incurs API charges. Each preview process allows up to 100 model requests.

## Write your own interactive fiction

| If you want to… | Start here |
| --- | --- |
| Write a mystery or an open-ended role-playing game | **Thinking** lets the Game Master judge actions using your Markdown directions and a private notebook. Edit `module.md` in `river-crossing` and try changing how the ferryman responds. Run `ai-adventure guide --thinking` for the guide. |
| Design a puzzle with exact rules | **Classic** checks moves against your JSON rules. From the parent folder, run `ai-adventure create lost-kite --classic`, then edit `lost-kite/adventure.json`. Run `ai-adventure guide --classic` for the guide. |

Run `ai-adventure check` and `ai-adventure test` from your story folder after edits. Keep `.env`, `.ai-adventure/` and private notes out of submissions. Public players use the host’s Game Master.

## Build and share

Run `ai-adventure build` in the source folder. The output is in a sibling `dist/<engine>/<id>/` directory. Use `--out <folder>` for another output root outside the source. Share a reviewed source folder with its tests for catalog submission. Keep builds server-side because they contain private story directions.

## Use the package in an app

Run `npm install @twiddlingbits/ai-adventure` in your app. Choose the entry point that fits your project.

| Import from | Use it for |
| --- | --- |
| `@twiddlingbits/ai-adventure` | Check, replay or build a story folder. `startPreviewServer(folder, {send})` serves one adventure on loopback for a browser. |
| `…/classic` and `…/thinking` | Run the rules or manage a notebook session in your own client or tests. |
| `…/game-server` | Create private, single-player games with `createLocalGame` or hosted request handlers with `createClassicHandler` and `createThinkingHandler`. |
| `…/pglite` and `…/postgres` | Use local PGlite or hosted PostgreSQL. Install only the driver you use, `@electric-sql/pglite` or `pg`. |
| `…/player/classic` and `…/player/thinking` | Bundle the browser entry points with the [matching page templates](https://github.com/twiddlingbits/ai-adventure/tree/main/player). These modules attach controls to an existing document. |

For a packaged Electron app, use the local player directly in the main process. Register the secure scheme before Electron starts. After it is ready, connect the window's session to your built adventure.

```js
import { createLocalGame } from "@twiddlingbits/ai-adventure/game-server";
import { pgliteStore } from "@twiddlingbits/ai-adventure/pglite";

const store = await pgliteStore(profileDirectory);
const handle = createLocalGame(builtFolder, { send, store });
window.webContents.session.protocol.handle("adventure", handle);
await window.loadURL("adventure://game/");
```

The app supplies `send(body, signal)`, which takes a serialized model request and returns a compatible Fetch response. The app controls credentials and spending. Keep developer keys out of distributed games. Players can inspect any solutions shipped with the app. Use a hosted game server if you need to keep them private.

The default in-memory store lasts for the life of the handler. Give each player a private writable directory for persistent PGlite saves. Close the store with `await store.close()` on exit. See the [complete Electron test](https://github.com/twiddlingbits/ai-adventure/tree/main/tests/electron) for registration, window security and reopening saves.

On a website, check the requesting origin, supply the reviewed catalog and enforce spending limits on the server. Apply `postgresMigrations` in order before opening a hosted store. Mount the handlers at `/api/classic` and `/api/thinking`. The website can render the Markdown under `authoring/` beside the installed package manifest.

Version 0.4 replaces `startPreview` with `startPreviewServer`. Use the public exports above in place of raw source paths.
