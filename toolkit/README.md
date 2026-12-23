# AI Adventure

Write a Classic puzzle in JSON or a Thinking adventure module in English. Play either in a browser with your coding assistant as Game Master or with paid OpenAI API calls. Use Node.js 24 or newer.

```sh
npm install --global @twiddlingbits/ai-adventure
ai-adventure create river-crossing --thinking
cd river-crossing
ai-adventure check
ai-adventure test
ai-adventure play --assistant
```

For Classic use `ai-adventure create lost-kite --classic`. The generated `AGENTS.md` explains playtesting. Use `ai-adventure guide --classic` or `ai-adventure guide --thinking` to find the bundled authoring guides.

### Two ways to play locally

- **Your coding assistant.** Leave `ai-adventure play --assistant` running and open the printed address. In the same project ask your assistant to read `AGENTS.md` and run the Game Master loop in a second terminal. It reads pending requests with `ai-adventure gm next --wait` and responds with `ai-adventure gm reply`. This uses your assistant's existing session. No API key is required. This is the default for `play`.
- **Paid OpenAI API.** Put `OPENAI_API_KEY=your-key-here` in a private `.env` beside your story file. Supply your own key locally and run `ai-adventure play --openai`. The local server sends moves and story context to OpenAI. It limits each preview process to 100 model requests.

The local game lasts until you stop the preview. Keep `.env`, `.ai-adventure/` and any private notes out of submissions. Public players use the host's Game Master. Authors never need to submit API credentials.

### Build and share

Run `ai-adventure build` in the source folder. The output is in a sibling `dist/<engine>/<id>/` directory. Use `--out <folder>` for another output root outside the source. Share a reviewed source folder with its tests for catalog submission. Keep builds server-side because they contain private story directions.

## Use the package in an app

Install `@twiddlingbits/ai-adventure` as an app dependency. Choose the entry point that fits your project.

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
