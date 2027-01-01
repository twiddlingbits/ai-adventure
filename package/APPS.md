# Use AI Adventure Kit in an app

Run `npm install ai-adventure-kit` in your app. From a story folder inside your project, run `npx aak build`. The default output is a sibling `dist/thinking/<id>/` directory. Use `--out <folder>` for another output root outside the source.

Choose the entry point that fits your project.

| Import from | Use it for |
| --- | --- |
| `ai-adventure-kit` | Read or build an adventure, or start a local browser preview. |
| `…/engine` | Use the native Thinking API or the [shared UAI session](#use-a-shared-uai-player). |
| `…/helpers` | Turn public reply parts into plain text in a terminal or browser. |
| `…/game-server` | Create private, single-player games with `createLocalGame` or hosted request handlers with `createThinkingHandler`. |
| `…/pglite` and `…/postgres` | Use local PGlite or hosted PostgreSQL. Install only the driver you use, `@electric-sql/pglite` or `pg`. |
| `…/player/terminal` | Launch a [terminal game published on npm](../authoring/PUBLISH.md#publish-a-terminal-game-on-npm) with `play(import.meta.url)`. |
| `…/player/web` | Bundle the browser entry point and styles. Use the HTML from the same installation. |
| `…/player/web/body.html` | Read the matching HTML body at build time. It includes the player’s menus, controls and dialogs. |

The older `/player/thinking` and `/player/thinking.html` imports resolve to the same two files. If you use 0.9.2, use those names with that release.

## Build your own player

This native Thinking example runs in a trusted Node.js process. It needs a game folder and a Game Master. You can use a terminal, a desktop window or a custom web interface. Only the web interface needs a way to send requests to the process.

```js
import { readThinkingFolder } from "ai-adventure-kit"
import { aboutEngine, createSession } from "ai-adventure-kit/engine"
import { formatReply } from "ai-adventure-kit/helpers"
import { openAITransport } from "ai-adventure-kit/game-server"

const adventure = readThinkingFolder("./the-last-ferry")
const provider = { send: openAITransport(process.env.OPENAI_API_KEY) }
const game = createSession(adventure, { provider })

console.log(aboutEngine())             // { type: "thinking", version: "…" }
console.log(game.getPlayerView().title)
const opening = await game.start()
console.log(formatReply(opening.parts))
const move = await game.execute("I wave my coat at the captain.")
console.log(formatReply(move.parts))
const view = game.getPlayerView()
if (view.screen !== "title") console.log(view.location.name)
```

This example uses paid OpenAI requests. Supply the key in the process environment. The CLI reads the adventure’s private `.env` when you choose `--openai`. The library takes a transport from your app. Keep that transport, the loaded adventure, the private save and diagnostic data outside the player interface.

JavaScript needs no type imports. TypeScript infers the session type from `createSession()`. You can also name the types when writing a function that takes a session or draws a reply.

```ts
import type { GameSession, PlayerView, ReplyPart, Result } from "ai-adventure-kit/engine"
import { formatReply } from "ai-adventure-kit/helpers"

function renderReply(parts: ReplyPart[]) {
  return formatReply(parts)
}
```

For a browser UI, send only the public view and reply parts to the browser. The helpers run there without a server dependency. The engine runs in the trusted process. A host that supplies its own Game Master can also import the lower-level `start`, `submit`, `undo`, `validScene` and `validEnvelope` functions from `ai-adventure-kit/engine`.

| Call | What the host receives |
| --- | --- |
| `getPlayerView()` | A title screen before play, then the current scene or ending. Redraw it as often as needed. |
| `await start()` | The opening reply. Calling it again during play returns `blocked`. |
| `await execute(prose)` | The reply to the player’s words and a `createsUndoPoint` flag. Wait for it to finish before submitting another move. |
| `getTranscript()` | Opening and subsequent entries with public reply parts, player input and available narration. |
| `undo()` | Return to the last undo point. Check `canUndo` on the view first. |
| `snapshot()` and `restore(save)` | Capture or restore private JSON for this adventure. Accept saves only from trusted storage. |
| `await reset()` | Ask the Game Master for a new opening. The host handles confirmation. |
| `await openMedia(ref)` | A content type and readable byte stream. Use a reference from the current view, result or transcript. |

The view has `screen` (`title`, `play` or `end`) and `title`. During play it includes `turn`, `location.name`, `location.description`, `exits[].label`, `inventory[].name`, optional `visibleObjects`, `objective`, `optionalObjectives`, `solvedPuzzles` and `canUndo`. An ending adds `outcome`. A text-only adventure can describe nearby objects in prose.

A reply contains `status` and ordered `parts`. Each part has a `type` and public text. A text player can call `formatReply(parts)`. A graphical player can show an illustration in place of its text fallback. Keep explicit replies in the transcript even if they repeat the current description.

The title can have a cover. A location can have an `illustration` and a `reverseView`. Items and replies can have illustrations too. Each has `kind` (`image` or `video`), `ref` and an optional public `caption`. A video may specify `loopStart` and `stillAt` in seconds. A host showing one picture uses the frame at `stillAt`, then falls back to `loopStart` or the final frame if neither is set. Zero selects the first frame. Video playback ignores `stillAt`. The Game Master’s selection descriptions stay private. Resolve exit and object markers by index in the current view.

Refresh media references after every change. Play a reply’s optional `narration` and `soundEffect` once. For background sound, keep the current loop while `ambience.key` stays the same. Use `ambience.ref` to start it. Redrawing a scene never requires another move.

## Use a shared UAI player

A host that runs several engines can use the experimental Universal Adventure Interface (UAI). Import the named `engine` from `ai-adventure-kit/engine`. The native `createSession` above takes a loaded adventure and a provider. The UAI factory takes a game source and host services.

- `source.entry` is `module.aak.md`. Supply `source.listing` when opening a [listing](../authoring/PUBLISH.md#write-a-catalog-listing). Hosts can display the publisher’s `updated` date. The engine checks save compatibility separately. The host confines `source.read(relativePath)` to the game folder and returns a promise for the file bytes. Reject a missing file with `code: 'ENOENT'` so a text game can omit `images/images.json`. Propagate other errors.
- `services.callLanguageModel` takes private instructions, input and a cancellation signal and returns a promise for the model’s answer as text. Thinking requires this service even for text games. Keep credentials, model choice and spending limits in the trusted host.

With a local build of UAI, a custom player can start a session and route input through the shared controls.

```js
import { engine } from 'ai-adventure-kit/engine'
import { createHostControls } from 'universal-adventure-interface'

export async function openThinking(source, services) {
  const session = await engine.createSession(source, services)
  const controls = createHostControls(session, {
    createSession: () => engine.createSession(source, services)
  })
  const opening = await session.start()
  return { controls, opening }
}
```

Display `opening.parts` and read `const view = controls.session.getPlayerView()`. When `view.input.kind` is `line`, pass the player’s words to `await controls.submit({ kind: 'line', text })`. Read the current session from `controls.session` after a restart. The controls manage undo, redo and named saves. A host managing its own history can call `await session.submit({ kind: 'line', text })` directly. Route each move through one path only.

Keep the source, notebook, model requests and checkpoints private. Isolate saves by player, game, build and edition. Use the current session’s `openMedia(ref, signal)` for an illustration the player has discovered. Refresh references after each change. Close the session when play ends. The portable factory supports text and illustrations.

For model tools, recorded narration and sound effects, use `configuredGame` in a trusted process. Load the game once. Pass the same provider options as for the native session. Add `speech` only when the host can provide live narration.

```js
import { readThinkingFolder } from "ai-adventure-kit"
import { configuredGame } from "ai-adventure-kit/engine"
import { createGameHandler } from "universal-adventure-interface/server"

export function handler(folder, provider, { store, owner, namespace }) {
  const story = readThinkingFolder(folder)
  const game = configuredGame(story, { provider })
  return createGameHandler({ ...game, title: story.title, store, owner, namespace })
}
```

The host supplies a transactional store, a function that identifies the player from each request and a namespace for this build and edition. Mount the handler on the game and media routes for that edition. It creates a fresh session as needed, restores the private position and calls the kit’s observer once per committed action. Opening the menu does not call the Game Master.

See `universal-adventure-interface/examples/terminal/README.md` in the local UAI checkout for the shared launcher. Its public release link is pending. `runTerminal` manages the controls and starts a fresh session itself. Pass it an unstarted session, the same `services` and a `createSession` factory for restart.

## Build a browser player

For example, a host can build the Thinking page with Node.js. Insert this body into a document with a viewport meta tag and load your bundled `import "ai-adventure-kit/player/web"` entry as a module. Build with Vite in production mode. Serve the Thinking page at `/` as the story picker.

To support links that players can copy, also serve the Thinking page at `/thinking.html` and add `data-story-links` to the `<html>` element of both the picker and that page. The home address always opens the picker, even with a saved game. The player uses `/thinking.html?story=harbor`. The ID selects the adventure. The recipient plays their own journey. Thinking opens a matching save or offers **Begin the story** before calling the Game Master.

```js
import { readFileSync } from "node:fs";

const template = new URL(import.meta.resolve("ai-adventure-kit/player/web/body.html"));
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
