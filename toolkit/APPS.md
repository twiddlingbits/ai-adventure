# Use AI Adventure Kit in an app

Run `npm install ai-adventure-kit` in your app. From a story folder inside your project, run `npm exec --offline -- aak build`. The default output is a sibling `dist/thinking/<id>/` directory. Use `--out <folder>` for another output root outside the source.

Choose the entry point that fits your project.

| Import from | Use it for |
| --- | --- |
| `ai-adventure-kit` | Check or build a story folder. `startPreviewServer(folder, {send})` serves one adventure on loopback for a browser. |
| `…/thinking` | Manage a notebook session in your own client or tests. |
| `…/game-server` | Create private, single-player games with `createLocalGame` or hosted request handlers with `createThinkingHandler`. |
| `…/pglite` and `…/postgres` | Use local PGlite or hosted PostgreSQL. Install only the driver you use, `@electric-sql/pglite` or `pg`. |
| `…/player/thinking` | Bundle the browser entry point and styles. Use the HTML from the same installation. |
| `…/player/thinking.html` | Read the matching HTML body at build time. It includes the player’s menus, controls and dialogs. |

## Build a browser player

For example, a host can build the Thinking page with Node.js. Insert this body into a document with a viewport meta tag and load your bundled `import "ai-adventure-kit/player/thinking"` entry as a module. Build with Vite in production mode. Serve the Thinking page at `/` as the story picker.

To support links that players can copy, also serve the Thinking page at `/thinking.html` and add `data-story-links` to the `<html>` element of both the picker and that page. The home address always opens the picker, even with a saved game. The player uses `/thinking.html?story=harbor`. The ID selects the adventure. The recipient plays their own journey. Thinking opens a matching save or offers **Begin the story** before calling the Game Master.

```js
import { readFileSync } from "node:fs";

const template = new URL(import.meta.resolve("ai-adventure-kit/player/thinking.html"));
const body = readFileSync(template, "utf8")
  .replace("<!--header-->", '<header class="masthead"><a href="/">My stories</a></header>')
  .replace("<!--footer-->", '<footer><small class="hosting-credit">My studio</small></footer>');
```

Use trusted HTML for those two slots. A compact Thinking menu can display the optional `.hosting-credit` element. Leave the rest of the body intact. Serve the player and the matching game handler on the same origin.

## Package an Electron game

For a packaged Electron app, run the local game handler in the main process. Register the secure scheme before Electron starts. After it is ready, connect the window's session to your built adventure.

```js
import { createLocalGame } from "ai-adventure-kit/game-server";
import { pgliteStore } from "ai-adventure-kit/pglite";

const store = await pgliteStore(profileDirectory);
const handle = createLocalGame(builtFolder, { send, store });
window.webContents.session.protocol.handle("adventure", handle);
await window.loadURL("adventure://game/");
```

The app supplies `send(body, signal)`, which takes a serialized model request and returns a compatible Fetch response. The app controls credentials and spending. Keep developer keys out of distributed games. Players can inspect any solutions shipped with the app. Use a hosted game server if you need to keep them private.

## Start a Thinking game

In Thinking, have `send` ready before a new game starts. The first request uses `phase: "start"` with an empty notebook and no prior scene or player command. The Game Master supplies the opening and a complete scene in one response. Starting costs no in-game time and creates no move or undo point. Undoing the first change restores the original opening.

## Save progress

An embedded desktop profile keeps one save per story. A hosted browser guest has one active Thinking journey. Starting another replaces that guest’s previous journey. [Check save compatibility](UPGRADING.md#check-compatibility-first) before updating a story.

The default in-memory store for a local game lasts for the life of the handler. Give each player a private writable directory for persistent PGlite saves. Close the store with `await store.close()` on exit. See the [complete Electron test](https://github.com/twiddlingbits/ai-adventure-kit/tree/main/tests/electron) for registration, window security and reopening saves.

## Host a website

Serve the [browser player](#build-a-browser-player) and the game API on the same HTTPS origin. The example below handles the API and public cover art. Your web framework serves the player and passes Fetch `Request` objects for `/api/thinking` and `/covers/*` to this function.

Save this as `host.mjs` alongside the `the-last-ferry` folder. Set `GAME_ORIGIN` to your site’s HTTPS origin and `OPENAI_API_KEY` in the server environment. This example uses one process and a shared limit of 100 paid model requests. Starting a game can incur charges.

```js
import { readThinkingFolder } from "ai-adventure-kit";
import { createThinkingHandler, memoryStore } from "ai-adventure-kit/game-server";

const origin = new URL(process.env.GAME_ORIGIN).origin;
const apiKey = process.env.OPENAI_API_KEY;
if (!apiKey) throw new Error("Set OPENAI_API_KEY on the server");

const story = readThinkingFolder("the-last-ferry");
const store = memoryStore();
const play = createThinkingHandler({
  stories: [story],
  store,
  apiKey,
  reserve: () => store.reserveCall(100)
});

export default function handle(request) {
  const url = new URL(request.url);
  if (url.origin !== origin ||
      (request.method === "POST" && request.headers.get("origin") !== origin)) {
    return new Response(null, { status: 403 });
  }
  if (url.pathname === "/api/thinking") return play(request);
  if (request.method === "GET" && story.coverBytes &&
      url.pathname === "/covers/" + story.cover) {
    return new Response(story.coverBytes, {
      headers: { "Content-Type": "image/webp" }
    });
  }
  return new Response(null, { status: 404 });
}
```

Start the host from the folder containing `the-last-ferry`. Forward the response headers, including `Set-Cookie`, to the browser. A first GET to `/api/thinking` should return the story picker data without calling the model. If you supplied a cover, check that it loads. Keep the story folder, private media descriptions and playtest records outside the public directory.

Create the handler once per process. Every outbound model request, including tool follow-ups and corrections, uses one reservation. Replaying an already accepted request reuses its result. Restarting this example clears the saves and resets the budget. For production, use shared storage and an atomic spending limit across all workers. Apply `postgresMigrations` in order before opening a hosted PostgreSQL store.

## Add live narration

For hosting, import `createThinkingCast`, `createElevenLabsVoiceLibrary` and `createElevenLabsSpeech` from `ai-adventure-kit/game-server`. Pass `speech: { ...speechProvider, casting }` to `createThinkingHandler` or `createLocalGame`. A cast takes private `bindings` keyed by story ID then cast name, an optional `library` of approved voices, and optional `lookup` and `design` callbacks. Use durable, atomic reservations keyed by run and slot across retries and workers. A design callback must return an existing choice on replay. Enforce a host budget for speech and designs independently of model calls. Keep host credentials out of client and author folders.

## Rehearse privately

For a private multi-story rehearsal, the root package exports `playtestHistory(directory, sourceDir)` and `openSpeech(directory)`. Use the source folder for the Git revision and keep reports in the private directory. Pass `history.record` as `onPlaytest` to `createThinkingHandler` and call `history.close()` when done. The callback opts into private GM feedback. Use a private directory outside your public files. Supply `speech` only when live narration is enabled and budgeted. Omit the callback for public play.

For a private Thinking rehearsal, use `startPreviewServer(folder, {send, playtest: true})`. The result includes `playtestDirectory`. Pass `onPlaytest(row)` too if you want each accepted event as it happens. A callback alone requests observations in memory without saving files. Keep the feedback out of the player interface. Close the server when finished.
