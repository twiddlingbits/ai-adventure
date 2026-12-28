# Use AI Adventure in an app

Run `npm install ai-adventure` in your app. From a story folder inside your project, run `npm exec --offline -- ai-adventure build`. The default output is a sibling `dist/<engine>/<id>/` directory. Use `--out <folder>` for another output root outside the source.

Choose the entry point that fits your project.

| Import from | Use it for |
| --- | --- |
| `ai-adventure` | Check, replay or build a story folder. `startPreviewServer(folder, {send})` serves one adventure on loopback for a browser. |
| `…/classic` and `…/thinking` | Run the rules or manage a notebook session in your own client or tests. |
| `…/game-server` | Create private, single-player games with `createLocalGame` or hosted request handlers with `createClassicHandler` and `createThinkingHandler`. |
| `…/pglite` and `…/postgres` | Use local PGlite or hosted PostgreSQL. Install only the driver you use, `@electric-sql/pglite` or `pg`. |
| `…/player/classic` and `…/player/thinking` | Bundle the browser entry point and styles for your engine. Use the HTML from the same installation. |
| `…/player/classic.html` and `…/player/thinking.html` | Read the matching HTML body at build time. Both include their own menus, controls and dialogs. |

## Build a browser player

For example, a host can build the Thinking page with Node.js. Insert this body into a document with a viewport meta tag and load your bundled `import "ai-adventure/player/thinking"` entry as a module. Build with Vite in production mode. Serve the Thinking page at `/` as the shared picker and Classic at `/classic.html`.

To support links that players can copy, also serve the Thinking page at `/thinking.html` and add `data-story-links` to the `<html>` element of both the picker and that page. The home address always opens the picker, even with a saved game. The player uses `/thinking.html?story=harbor` and `/classic.html?story=harbor`. The ID selects the adventure. The recipient plays their own journey. Thinking opens a matching save or offers **Begin the story** before calling the Game Master.

```js
import { readFileSync } from "node:fs";

const template = new URL(import.meta.resolve("ai-adventure/player/thinking.html"));
const body = readFileSync(template, "utf8")
  .replace("<!--header-->", '<header class="masthead"><a href="/">My stories</a></header>')
  .replace("<!--footer-->", '<footer><small class="hosting-credit">My studio</small></footer>');
```

Use trusted HTML for those two slots. A compact Thinking menu can display the optional `.hosting-credit` element. Leave the rest of the body intact. Serve the player and the matching game handler on the same origin.

## Package an Electron game

For a packaged Electron app, run the local game handler in the main process. Register the secure scheme before Electron starts. After it is ready, connect the window's session to your built adventure.

```js
import { createLocalGame } from "ai-adventure/game-server";
import { pgliteStore } from "ai-adventure/pglite";

const store = await pgliteStore(profileDirectory);
const handle = createLocalGame(builtFolder, { send, store });
window.webContents.session.protocol.handle("adventure", handle);
await window.loadURL("adventure://game/");
```

The app supplies `send(body, signal)`, which takes a serialized model request and returns a compatible Fetch response. The app controls credentials and spending. Keep developer keys out of distributed games. Players can inspect any solutions shipped with the app. Use a hosted game server if you need to keep them private.

## Start a Thinking game

In Thinking, have `send` ready before a new game starts. The first request uses `phase: "start"` with an empty notebook and no prior scene or player command. The Game Master supplies the opening and a complete scene in one response. Starting costs no in-game time and creates no move or undo point. Undoing the first change restores the original opening.

## Save progress

The default in-memory store lasts for the life of the handler. Give each player a private writable directory for persistent PGlite saves. Close the store with `await store.close()` on exit. See the [complete Electron test](https://github.com/twiddlingbits/ai-adventure/tree/main/tests/electron) for registration, window security and reopening saves.

## Host a website

On a website, check the requesting origin, supply the reviewed catalog and enforce spending limits on the server. Apply `postgresMigrations` in order before opening a hosted store. Mount the handlers at `/api/classic` and `/api/thinking`. The website can render the Markdown under `authoring/` beside the installed package manifest.

Each handler supplies its own public cards. Pass Classic rules in `adventures` and any menu information in `listings`, keyed by adventure ID. Each value can include `description`, `difficulty`, `duration` and the public `cover` filename. Thinking reads its own folder entries. Keep the private game files on the server.

The shared menu loads both shelves by default. When hosting only Thinking, set `data-engine="thinking"` on the menu's `<html>` element. Use `data-engine="classic"` for a Classic-only menu.

## Add live narration

For hosting, import `createThinkingCast`, `createElevenLabsVoiceLibrary` and `createElevenLabsSpeech` from `ai-adventure/game-server`. Pass `speech: { ...speechProvider, casting }` to `createThinkingHandler` or `createLocalGame`. A cast takes private `bindings` keyed by story ID then cast name, an optional `library` of approved voices, and optional `lookup` and `design` callbacks. Use durable, atomic reservations keyed by run and slot across retries and workers. A design callback must return an existing choice on replay. Enforce a host budget for speech and designs independently of model calls. Keep host credentials out of client and author folders.

## Rehearse privately

For a private multi-story rehearsal, the root package exports `playtestHistory(directory, sourceDir)` and `openSpeech(directory)`. Use the source folder for the Git revision and keep reports in the private directory. Pass `history.record` as `onPlaytest` to `createThinkingHandler` and call `history.close()` when done. The callback opts into private GM feedback. Use a private directory outside your public files. Supply `speech` only when live narration is enabled and budgeted. Omit the callback for public play.

For a private Thinking rehearsal, use `startPreviewServer(folder, {send, playtest: true})`. The result includes `playtestDirectory`. Pass `onPlaytest(row)` too if you want each accepted event as it happens. A callback alone requests observations in memory without saving files. Keep the feedback out of the player interface. Close the server when finished.
